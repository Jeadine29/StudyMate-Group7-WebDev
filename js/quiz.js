document.addEventListener("DOMContentLoaded", function () {
    const STUDYMATE = window.StudyMate;

    const quizEmpty = document.querySelector("#quizEmpty");
    const quizAvailable = document.querySelector("#quizAvailable");
    const quizMaterials = document.querySelector("#quizMaterials");
    const quizPreview = document.querySelector("#quizPreview");
    const previewName = document.querySelector("#selectedMaterialName");
    const previewStatus = document.querySelector("#selectedMaterialStatus");
    const previewContent = document.querySelector("#quizPreviewContent");
    const closePreview = document.querySelector("#closeQuizPreview");

    if (
        !STUDYMATE ||
        !quizEmpty ||
        !quizAvailable ||
        !quizMaterials ||
        !quizPreview ||
        !previewContent
    ) {
        console.error("Quiz page elements or StudyMate are missing.");
        return;
    }

    const currentUser = STUDYMATE.getCurrentUser();

    if (!currentUser || !currentUser.email) {
        window.location.href = "../index.html";
        return;
    }

    const API_BASE_URL = "https://studymate-group7-webdev.onrender.com";
    const reviewerStorageKey =
        "studyMateReviewer_" + currentUser.email.toLowerCase();
    const MAX_ATTEMPTS = 3;

    let availableMaterials = [];
    let currentQuiz = [];
    let userAnswers = {};
    let currentQuestion = 0;
    let selectedReviewer = null;
    let selectedFile = null;
    let currentAttemptNumber = 0;
    let isGeneratingQuestions = false;

    function getUploadedFiles() {
        const files = STUDYMATE.getUserData("studyMateFiles", []);
        return Array.isArray(files) ? files : [];
    }

    function getSavedReviewers() {
        try {
            const saved = JSON.parse(
                localStorage.getItem(reviewerStorageKey) || "[]"
            );
            return Array.isArray(saved) ? saved : [];
        } catch (error) {
            return [];
        }
    }

    function getQuizResults() {
        const results = STUDYMATE.getUserData("studyMateQuizResults", []);
        return Array.isArray(results) ? results : [];
    }

    function getAttemptCount(reviewer) {
        if (!reviewer || !reviewer.fileId) return 0;
        const materialId = String(reviewer.fileId);
        return getQuizResults().filter(function (result) {
            return String(result.fileId || "") === materialId;
        }).length;
    }

    function buildLessonText(reviewer, file) {
        if (file && typeof file.text === "string" && file.text.trim().length >= 80) {
            return file.text.trim();
        }
        if (file && typeof file.content === "string" && file.content.trim().length >= 80) {
            return file.content.trim();
        }
        if (reviewer && typeof reviewer.lessonText === "string" && reviewer.lessonText.trim().length >= 80) {
            return reviewer.lessonText.trim();
        }

        const parts = [];
        if (reviewer?.lessonOverview) parts.push(reviewer.lessonOverview);
        if (reviewer?.summary) parts.push(reviewer.summary);

        if (Array.isArray(reviewer?.mainTopics)) {
            reviewer.mainTopics.forEach(function (topic) {
                if (topic?.heading) parts.push(topic.heading);
                if (topic?.explanation) parts.push(topic.explanation);
                if (Array.isArray(topic?.keyIdeas)) parts.push(topic.keyIdeas.join(". "));
                if (topic?.example) parts.push(topic.example);
            });
        }

        if (Array.isArray(reviewer?.keyTerms)) {
            reviewer.keyTerms.forEach(function (item) {
                if (item?.term && item?.definition) {
                    parts.push(item.term + ": " + item.definition);
                }
            });
        }

        return parts.join("\n\n").trim();
    }

    async function fetchAIQuiz(lessonText, subject, fileName) {
        const response = await fetch(API_BASE_URL + "/api/quiz", {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                lessonText: lessonText,
                subject: subject || "General",
                fileName: fileName || "Untitled Material",
                count: 32
            })
        });

        const data = await response.json().catch(function () {
            return {};
        });

        if (!response.ok || !data.success || !Array.isArray(data.questions)) {
            throw new Error(data.error || "Unable to generate quiz. Please try again later.");
        }

        return data.questions
            .map(function (q) {
                const options = Array.isArray(q.options)
                    ? q.options.map(function (opt) {
                        return String(opt || "").trim();
                    }).filter(Boolean)
                    : [];

                return {
                    question: String(q.question || "").trim(),
                    options: options,
                    answer: String(q.correctAnswer || "").trim(),
                    explanation: String(q.explanation || "").trim()
                };
            })
            .filter(function (q) {
                return q.question && q.options.length >= 2 && q.answer;
            })
            .slice(0, 35);
    }

    function saveQuizResult(correctCount, totalQuestions, percentage) {
        try {
            if (!selectedReviewer || !selectedReviewer.fileId) return false;

            const results = getQuizResults();
            const result = {
                id: "quiz_" + Date.now() + "_" + Math.random().toString(36).slice(2, 8),
                fileId: String(selectedReviewer.fileId),
                materialTitle: selectedReviewer.title || "Untitled Material",
                subject: selectedReviewer.subject || "Uncategorized",
                attempt: currentAttemptNumber,
                correctCount: correctCount,
                totalQuestions: totalQuestions,
                percentage: percentage,
                completedAt: new Date().toISOString(),
                questions: currentQuiz.map(function (question, index) {
                    return {
                        question: question.question,
                        userAnswer: userAnswers[index] || "",
                        correctAnswer: question.answer,
                        isCorrect: userAnswers[index] === question.answer,
                        explanation: question.explanation
                    };
                })
            };

            results.push(result);
            STUDYMATE.saveUserData("studyMateQuizResults", results);
            return true;
        } catch (error) {
            console.error("Unable to save quiz result:", error);
            return false;
        }
    }

    function escapeHTML(value) {
        return String(value ?? "").replace(/[&<>"']/g, function (character) {
            const entities = {
                "&": "&amp;",
                "<": "&lt;",
                ">": "&gt;",
                '"': "&quot;",
                "'": "&#039;"
            };
            return entities[character];
        });
    }

    function renderEmptyState(title, message, showUpload) {
        quizEmpty.hidden = false;
        quizAvailable.hidden = true;
        quizPreview.hidden = true;

        quizEmpty.innerHTML = `
            <div class="empty-icon">📝</div>
            <h2>${escapeHTML(title)}</h2>
            <p>${escapeHTML(message)}</p>
            ${
                showUpload
                    ? '<a href="upload.html" class="button">Upload Study Materials</a>'
                    : '<a href="reviewer.html" class="button">Go to Reviewer</a>'
            }
        `;
    }

    function renderMaterials() {
        const files = getUploadedFiles();
        const reviewers = getSavedReviewers();

        availableMaterials = files
            .map(function (file) {
                const reviewer = reviewers.find(function (item) {
                    return String(item.fileId) === String(file.id);
                });
                return {
                    file: file,
                    reviewer: reviewer || null
                };
            })
            .filter(function (item) {
                return item.reviewer !== null;
            });

        if (!files.length) {
            renderEmptyState(
                "No study materials yet",
                "Upload your lessons first before preparing for a quiz.",
                true
            );
            return;
        }

        if (!availableMaterials.length) {
            renderEmptyState(
                "No generated reviewers yet",
                "Generate and save a Reviewer first. Your Quiz will use your lesson content.",
                false
            );
            return;
        }

        quizEmpty.hidden = true;
        quizAvailable.hidden = false;
        quizPreview.hidden = true;

        quizMaterials.innerHTML = availableMaterials
            .map(function (item, index) {
                const file = item.file;
                const reviewer = item.reviewer;
                const attempts = getAttemptCount({ fileId: file.id });
                const remaining = Math.max(0, MAX_ATTEMPTS - attempts);

                return `
                    <article class="material-card">
                        <div class="material-icon">📘</div>
                        <div class="material-info">
                            <h3>${escapeHTML(reviewer.title || file.name || "Untitled Material")}</h3>
                            <p>${escapeHTML(reviewer.subject || file.subject || "Uncategorized")}</p>
                            <small>Reviewer Generated</small>
                            <small>${attempts}/${MAX_ATTEMPTS} attempts used · ${remaining} remaining</small>
                        </div>
                        <button
                            type="button"
                            class="button"
                            data-preview-material="${index}"
                        >
                            Prepare Quiz
                        </button>
                    </article>
                `;
            })
            .join("");
    }

    function displayMaterialSummary(reviewer, file) {
        previewContent.innerHTML = "";

        const heading = document.createElement("h3");
        heading.textContent = "Lesson Overview";
        previewContent.appendChild(heading);

        const overview = document.createElement("p");
        overview.textContent =
            reviewer.lessonOverview ||
            reviewer.summary ||
            "Ready to generate a quiz based strictly on this uploaded lesson.";
        previewContent.appendChild(overview);

        const attempts = getAttemptCount(reviewer);
        const remaining = Math.max(0, MAX_ATTEMPTS - attempts);

        const attemptText = document.createElement("p");
        attemptText.textContent =
            attempts + " of " + MAX_ATTEMPTS + " attempts used. " + remaining + " remaining.";
        previewContent.appendChild(attemptText);

        const startButton = document.createElement("button");
        startButton.type = "button";
        startButton.className = "button";

        if (attempts >= MAX_ATTEMPTS) {
            startButton.textContent = "Maximum Attempts Reached";
            startButton.disabled = true;
        } else {
            startButton.textContent =
                "Start Quiz (Attempt " + (attempts + 1) + " of " + MAX_ATTEMPTS + ")";
            startButton.addEventListener("click", function () {
                startQuiz(reviewer, file, attempts + 1);
            });
        }

        previewContent.appendChild(startButton);
    }

    function renderQuizRetryState(message, reviewer, file, attemptNumber) {
        previewContent.innerHTML = "";

        const msgEl = document.createElement("p");
        msgEl.textContent = message || "Unable to generate quiz. Please try again later.";
        previewContent.appendChild(msgEl);

        const retryButton = document.createElement("button");
        retryButton.type = "button";
        retryButton.className = "button";
        retryButton.textContent = "Generate Quiz";
        retryButton.addEventListener("click", function () {
            loadQuizQuestions(reviewer, file, attemptNumber);
        });
        previewContent.appendChild(retryButton);
    }

    async function loadQuizQuestions(reviewer, file, attemptNumber) {
        if (isGeneratingQuestions) return;

        const lessonText = buildLessonText(reviewer, file);

        if (!lessonText || lessonText.trim().length < 80) {
            renderQuizRetryState(
                "This material does not have enough lesson text to generate a quiz.",
                reviewer,
                file,
                attemptNumber
            );
            return;
        }

        isGeneratingQuestions = true;
        previewContent.innerHTML =
            "<p>Generating new lesson-grounded quiz questions...</p>";

        try {
            const generated = await fetchAIQuiz(
                lessonText,
                reviewer.subject,
                reviewer.title
            );

            if (!generated.length) {
                renderQuizRetryState(
                    "No quiz questions could be generated from this lesson.",
                    reviewer,
                    file,
                    attemptNumber
                );
                return;
            }

            currentAttemptNumber = attemptNumber;
            currentQuiz = generated;
            userAnswers = {};
            currentQuestion = 0;
            renderQuestion();
        } catch (error) {
            renderQuizRetryState(
                error.message || "Unable to generate quiz. Please try again later.",
                reviewer,
                file,
                attemptNumber
            );
        } finally {
            isGeneratingQuestions = false;
        }
    }

    async function startQuiz(reviewer, file, targetAttempt) {
        const attempts = getAttemptCount(reviewer);
        if (attempts >= MAX_ATTEMPTS) return;

        const nextAttempt = targetAttempt || attempts + 1;
        await loadQuizQuestions(reviewer, file, nextAttempt);
    }

    function renderQuestion() {
        const q = currentQuiz[currentQuestion];
        if (!q) return;

        const selectedOption = userAnswers[currentQuestion] || "";

        previewContent.innerHTML = `
            <p><strong>Attempt ${currentAttemptNumber} of ${MAX_ATTEMPTS} · Question ${currentQuestion + 1} of ${currentQuiz.length}</strong></p>
            <h3>${escapeHTML(q.question)}</h3>
            <div class="quiz-options">
                ${q.options
                    .map(function (opt) {
                        const checked = selectedOption === opt ? "checked" : "";
                        return `
                            <label class="quiz-option-item">
                                <input
                                    type="radio"
                                    name="quizOption"
                                    value="${escapeHTML(opt)}"
                                    ${checked}
                                >
                                <span>${escapeHTML(opt)}</span>
                            </label>
                        `;
                    })
                    .join("")}
            </div>
            <div class="quiz-action-buttons">
                <button type="button" id="prevQuestionBtn" class="button button-outline" ${
                    currentQuestion === 0 ? "disabled" : ""
                }>Previous</button>
                ${
                    currentQuestion < currentQuiz.length - 1
                        ? '<button type="button" id="nextQuestionBtn" class="button">Next</button>'
                        : '<button type="button" id="submitQuizBtn" class="button">Submit Quiz</button>'
                }
                <button type="button" id="generateNewSetBtn" class="button button-outline">
                    Generate New Set
                </button>
            </div>
        `;

        previewContent.querySelectorAll('input[name="quizOption"]').forEach(function (input) {
            input.addEventListener("change", function () {
                userAnswers[currentQuestion] = input.value;
            });
        });

        const prevBtn = previewContent.querySelector("#prevQuestionBtn");
        if (prevBtn) {
            prevBtn.addEventListener("click", function () {
                if (currentQuestion > 0) {
                    currentQuestion--;
                    renderQuestion();
                }
            });
        }

        const nextBtn = previewContent.querySelector("#nextQuestionBtn");
        if (nextBtn) {
            nextBtn.addEventListener("click", function () {
                if (currentQuestion < currentQuiz.length - 1) {
                    currentQuestion++;
                    renderQuestion();
                }
            });
        }

        const submitBtn = previewContent.querySelector("#submitQuizBtn");
        if (submitBtn) {
            submitBtn.addEventListener("click", finishQuiz);
        }

        const newSetBtn = previewContent.querySelector("#generateNewSetBtn");
        if (newSetBtn) {
            newSetBtn.addEventListener("click", function () {
                if (!selectedReviewer || !selectedFile) return;
                loadQuizQuestions(selectedReviewer, selectedFile, currentAttemptNumber);
            });
        }
    }

    function finishQuiz() {
        let correctCount = 0;

        currentQuiz.forEach(function (q, index) {
            if (userAnswers[index] === q.answer) {
                correctCount++;
            }
        });

        const totalQuestions = currentQuiz.length;
        const percentage = totalQuestions
            ? Math.round((correctCount / totalQuestions) * 100)
            : 0;

        saveQuizResult(correctCount, totalQuestions, percentage);

        const attemptsUsed = getAttemptCount(selectedReviewer);
        const remainingAttempts = Math.max(0, MAX_ATTEMPTS - attemptsUsed);

        previewContent.innerHTML = `
            <h3>Quiz Score: ${correctCount} / ${totalQuestions} (${percentage}%)</h3>
            <p><small>Attempt ${currentAttemptNumber} of ${MAX_ATTEMPTS} recorded · ${remainingAttempts} attempt(s) remaining</small></p>
            <div>
                ${currentQuiz
                    .map(function (q, index) {
                        const chosen = userAnswers[index] || "No answer";
                        const isRight = chosen === q.answer;
                        return `
                            <div class="quiz-review-item">
                                <p><strong>${index + 1}. ${escapeHTML(q.question)}</strong></p>
                                <p>Your Answer: ${escapeHTML(chosen)} ${isRight ? "✓" : "✗"}</p>
                                <p>Correct Answer: ${escapeHTML(q.answer)}</p>
                                <p><small>${escapeHTML(q.explanation)}</small></p>
                            </div>
                        `;
                    })
                    .join("")}
            </div>
            <div class="quiz-action-buttons">
                ${
                    remainingAttempts > 0
                        ? '<button type="button" id="nextAttemptBtn" class="button">New Attempt (' + (attemptsUsed + 1) + ' of ' + MAX_ATTEMPTS + ')</button>'
                        : ''
                }
                <a href="results.html" class="button">View My Results</a>
                <button type="button" id="backToListBtn" class="button button-outline">Back to Materials</button>
            </div>
        `;

        const nextAttemptBtn = previewContent.querySelector("#nextAttemptBtn");
        if (nextAttemptBtn) {
            nextAttemptBtn.addEventListener("click", function () {
                if (!selectedReviewer || !selectedFile) return;
                startQuiz(selectedReviewer, selectedFile, attemptsUsed + 1);
            });
        }

        const backBtn = previewContent.querySelector("#backToListBtn");
        if (backBtn) {
            backBtn.addEventListener("click", renderMaterials);
        }
    }

    function showMaterial(index) {
        const item = availableMaterials[index];
        if (!item || !item.reviewer) return;

        selectedFile = item.file;
        selectedReviewer = {
            ...item.reviewer,
            fileId: item.file.id,
            title: item.reviewer.title || item.file.name || "Untitled Material",
            subject: item.reviewer.subject || item.file.subject || "Uncategorized"
        };

        if (previewName) previewName.textContent = selectedReviewer.title;
        if (previewStatus) previewStatus.textContent = "Subject: " + selectedReviewer.subject;

        quizEmpty.hidden = true;
        quizAvailable.hidden = true;
        quizPreview.hidden = false;

        displayMaterialSummary(selectedReviewer, item.file);
    }

    quizMaterials.addEventListener("click", function (event) {
        const button = event.target.closest("[data-preview-material]");
        if (!button) return;
        const index = Number(button.getAttribute("data-preview-material"));
        showMaterial(index);
    });

    if (closePreview) {
        closePreview.addEventListener("click", renderMaterials);
    }

    renderMaterials();
});

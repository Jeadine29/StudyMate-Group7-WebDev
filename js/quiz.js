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

    const reviewerStorageKey =
        "studyMateReviewer_" + currentUser.email.toLowerCase();

    const MAX_ATTEMPTS = 3;

    let availableMaterials = [];
    let currentQuiz = [];
    let userAnswers = {};
    let currentQuestion = 0;
    let quizSubmitted = false;
    let selectedReviewer = null;
    let currentAttemptNumber = 0;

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
            console.error("Unable to read saved reviewers:", error);
            return [];
        }
    }

    function getQuizResults() {
        const results = STUDYMATE.getUserData(
            "studyMateQuizResults",
            []
        );

        return Array.isArray(results) ? results : [];
    }

    function getAttemptCount(reviewer) {
        if (!reviewer || !reviewer.fileId) return 0;

        const materialId = String(reviewer.fileId);

        return getQuizResults().filter(function (result) {
            return String(result.fileId || "") === materialId;
        }).length;
    }

    function saveQuizResult(correctCount, totalQuestions, percentage) {
        try {
            if (!selectedReviewer || !selectedReviewer.fileId) {
                console.error("No selected material was found.");
                return false;
            }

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
                        userAnswer: userAnswers[index],
                        correctAnswer: question.answer,
                        isCorrect: userAnswers[index] === question.answer,
                        explanation: question.explanation
                    };
                })
            };

            results.push(result);

            STUDYMATE.saveUserData("studyMateQuizResults", results);

            const savedResults = getQuizResults();

            const saved = savedResults.some(function (item) {
                return item.id === result.id;
            });

            if (!saved) {
                console.error("Quiz result was not found after saving.");
            }

            return saved;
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

    function cleanText(value) {
        return String(value ?? "")
            .replace(/^([-•●▪◦*]|\d+[.)])\s*/, "")
            .replace(/\s+/g, " ")
            .trim();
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

        availableMaterials = files.map(function (file) {
            const reviewer = reviewers.find(function (item) {
                return String(item.fileId) === String(file.id);
            });

            return {
                file: file,
                reviewer: reviewer || null
            };
        }).filter(function (item) {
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
                "Generate and save a Reviewer first. Your Quiz will use the saved Reviewer content.",
                false
            );
            return;
        }

        quizEmpty.hidden = true;
        quizAvailable.hidden = false;
        quizPreview.hidden = true;

        const sectionDescription = quizAvailable.querySelector(
            ".section-heading p"
        );

        if (sectionDescription) {
            sectionDescription.textContent =
                "Choose a material with a generated Reviewer to start your quiz.";
        }

        quizMaterials.innerHTML = availableMaterials.map(function (item, index) {
            const file = item.file;
            const reviewer = item.reviewer;

            const attempts = getAttemptCount({
                fileId: file.id
            });

            const remaining = Math.max(0, MAX_ATTEMPTS - attempts);

            return `
                <article class="material-card">
                    <div class="material-icon">📘</div>

                    <div class="material-info">
                        <h3>${escapeHTML(reviewer.title || file.name || "Untitled Material")}</h3>
                        <p>${escapeHTML(reviewer.subject || file.subject || "Uncategorized")}</p>
                        <small>Reviewer Generated</small>
                        <small>
                            ${attempts}/${MAX_ATTEMPTS} attempts used
                            · ${remaining} remaining
                        </small>
                    </div>

                    <button
                        type="button"
                        class="button"
                        data-preview-material="${index}"
                    >
                        View Reviewer
                    </button>
                </article>
            `;
        }).join("");
    }

    function addTextElement(parent, tag, text, className) {
        const element = document.createElement(tag);
        element.textContent = text;

        if (className) {
            element.className = className;
        }

        parent.appendChild(element);
        return element;
    }

    function addActionButtons(parent, buttons) {
        const wrapper = document.createElement("div");
        wrapper.className = "quiz-action-buttons";

        buttons.forEach(function (button) {
            wrapper.appendChild(button);
        });

        parent.appendChild(wrapper);
    }

    function createBackButton() {
        const button = document.createElement("a");
        button.href = "reviewer.html";
        button.className = "button button-outline";
        button.textContent = "Back to Reviewer";
        return button;
    }

    function createResultsButton() {
        const button = document.createElement("a");
        button.href = "results.html";
        button.className = "button button-outline";
        button.textContent = "View My Results";
        return button;
    }

    function displayReviewerPreview(reviewer) {
        previewContent.innerHTML = "";

        addTextElement(
            previewContent,
            "h3",
            "Lesson Overview",
            "quiz-preview-heading"
        );

        addTextElement(
            previewContent,
            "p",
            reviewer.summary || "No lesson overview available.",
            "quiz-preview-summary"
        );

        const sections = Array.isArray(reviewer.sections)
            ? reviewer.sections
            : [];

        sections.forEach(function (section) {
            const sectionCard = document.createElement("section");
            sectionCard.className = "quiz-reviewer-section";

            addTextElement(
                sectionCard,
                "h3",
                section.heading || "Lesson Topic"
            );

            const content = Array.isArray(section.content)
                ? section.content
                : [];

            content.forEach(function (line) {
                const cleaned = cleanText(line);

                if (cleaned) {
                    addTextElement(sectionCard, "p", cleaned);
                }
            });

            previewContent.appendChild(sectionCard);
        });

        const attempts = getAttemptCount(reviewer);
        const remaining = Math.max(0, MAX_ATTEMPTS - attempts);

        addTextElement(
            previewContent,
            "p",
            attempts + " of " + MAX_ATTEMPTS +
                " attempts used. " + remaining + " remaining.",
            "quiz-status"
        );

        const startButton = document.createElement("button");
        startButton.type = "button";
        startButton.className = "button";

        if (attempts >= MAX_ATTEMPTS) {
            startButton.textContent = "Maximum Attempts Reached";
            startButton.disabled = true;
        } else {
            startButton.textContent =
                "Start Quiz (Attempt " + (attempts + 1) +
                " of " + MAX_ATTEMPTS + ")";

            startButton.addEventListener("click", function () {
                startQuiz(reviewer);
            });
        }

        addActionButtons(previewContent, [
            startButton,
            createBackButton(),
            createResultsButton()
        ]);
    }

    function showMaterial(index) {
        const item = availableMaterials[index];

        if (!item || !item.reviewer) return;

        selectedReviewer = {
            ...item.reviewer,
            fileId: item.file.id,
            title: item.reviewer.title || item.file.name || "Untitled Material",
            subject: item.reviewer.subject || item.file.subject || "Uncategorized"
        };

        if (previewName) {
            previewName.textContent = selectedReviewer.title;
        }

        if (previewStatus) {
            previewStatus.textContent = "Subject: " + selectedReviewer.subject;
        }

        quizEmpty.hidden = true;
        quizAvailable.hidden = true;
        quizPreview.hidden = false;

        displayReviewerPreview(selectedReviewer);

        quizPreview.scrollIntoView({
            behavior: "smooth",
            block: "start"
        });
    }

    function addFact(facts, question, answer, explanation) {
        question = cleanText(question);
        answer = cleanText(answer);

        if (
            !question ||
            !answer ||
            question.length < 8 ||
            answer.length < 10 ||
            answer.length > 450
        ) {
            return;
        }

        const duplicate = facts.some(function (fact) {
            return (
                fact.answer.toLowerCase() === answer.toLowerCase() ||
                fact.question.toLowerCase() === question.toLowerCase()
            );
        });

        if (duplicate) return;

        facts.push({
            question: question,
            answer: answer,
            explanation: explanation || answer
        });
    }

    function extractFacts(reviewer) {
        const facts = [];

        if (Array.isArray(reviewer.definitions)) {
            reviewer.definitions.forEach(function (definition) {
                if (!definition.term || !definition.meaning) return;

                addFact(
                    facts,
                    "What does " + definition.term + " mean?",
                    definition.meaning,
                    definition.term + ": " + definition.meaning
                );
            });
        }

        const sections = Array.isArray(reviewer.sections)
            ? reviewer.sections
            : [];

        const excludedHeadings = [
            "lesson overview",
            "common mistakes",
            "common mistakes to avoid",
            "practice questions",
            "answer key",
            "answer key with explanations",
            "last-minute study checklist"
        ];

        sections.forEach(function (section) {
            const heading = section.heading || "this topic";

            if (
                excludedHeadings.includes(heading.toLowerCase().trim())
            ) {
                return;
            }

            const content = Array.isArray(section.content)
                ? section.content
                : [];

            content.forEach(function (line) {
                const text = cleanText(line);

                if (
                    !text ||
                    text.length < 25 ||
                    text.length > 350 ||
                    /^(#include|printf|scanf|return |int main|if\s*\(|else|switch\s*\(|case |break;)/i.test(text) ||
                    /^how to use|^how to study|^instructions?:|^study tips?:/i.test(text)
                ) {
                    return;
                }

                const definitionMatch = text.match(
                    /^(.{2,65}?)\s+(is|are|means|refers to|refers)\s+(.{10,})[.!]?$/
                );

                if (definitionMatch) {
                    const term = definitionMatch[1].trim();
                    const answer = text.replace(/[.!?]+$/, "");

                    addFact(
                        facts,
                        "What is " + term + "?",
                        answer,
                        answer
                    );

                    return;
                }

                if (/^[-•●▪◦*]\s+/.test(String(line).trim())) {
                    addFact(
                        facts,
                        "Which statement is correct about " + heading + "?",
                        text,
                        text
                    );
                }
            });
        });

        if (Array.isArray(reviewer.keyPoints)) {
            reviewer.keyPoints.forEach(function (point) {
                const text = cleanText(point);

                if (
                    text.length >= 25 &&
                    text.length <= 350 &&
                    !/^how to use|^how to study|^instructions?:/i.test(text)
                ) {
                    addFact(
                        facts,
                        "Which statement correctly describes the lesson?",
                        text,
                        text
                    );
                }
            });
        }

        return facts.slice(0, 30);
    }

    function shuffleArray(array) {
        const result = [...array];

        for (let i = result.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [result[i], result[j]] = [result[j], result[i]];
        }

        return result;
    }

    function createQuizQuestions(reviewer) {
        const facts = extractFacts(reviewer);

        if (facts.length < 2) {
            return [];
        }

        return facts.map(function (fact, index) {
            const otherAnswers = facts
                .filter(function (otherFact, otherIndex) {
                    return (
                        otherIndex !== index &&
                        otherFact.answer.toLowerCase() !== fact.answer.toLowerCase()
                    );
                })
                .map(function (otherFact) {
                    return otherFact.answer;
                });

            const distractors = shuffleArray(otherAnswers).slice(0, 3);

            const options = shuffleArray([
                fact.answer,
                ...distractors
            ]);

            return {
                question: fact.question,
                answer: fact.answer,
                explanation: fact.explanation,
                options: options
            };
        }).slice(0, 30);
    }

    function startQuiz(reviewer) {
        selectedReviewer = reviewer;

        const attempts = getAttemptCount(reviewer);

        if (attempts >= MAX_ATTEMPTS) {
            alert("You have already completed all 3 attempts for this material.");
            displayReviewerPreview(reviewer);
            return;
        }

        currentAttemptNumber = attempts + 1;
        currentQuiz = createQuizQuestions(reviewer);
        userAnswers = {};
        currentQuestion = 0;
        quizSubmitted = false;

        if (!currentQuiz.length) {
            previewContent.innerHTML = "";

            const message = document.createElement("div");
            message.className = "empty-state";

            addTextElement(
                message,
                "h3",
                "Not enough quiz content yet"
            );

            addTextElement(
                message,
                "p",
                "This Reviewer does not contain enough clear definitions or lesson facts to create reliable multiple-choice questions."
            );

            addActionButtons(message, [
                createBackButton()
            ]);

            previewContent.appendChild(message);
            return;
        }

        renderQuestion();
    }

    function renderQuestion() {
        if (quizSubmitted) return;

        const question = currentQuiz[currentQuestion];

        if (!question) return;

        const selectedAnswer = userAnswers[currentQuestion];

        previewContent.innerHTML = "";

        addTextElement(
            previewContent,
            "p",
            "ATTEMPT " + currentAttemptNumber + " OF " + MAX_ATTEMPTS,
            "eyebrow"
        );

        addTextElement(
            previewContent,
            "p",
            "QUESTION " + (currentQuestion + 1) + " OF " + currentQuiz.length,
            "eyebrow"
        );

        addTextElement(
            previewContent,
            "h3",
            question.question,
            "quiz-question"
        );

        const progress = document.createElement("div");
        progress.className = "quiz-progress";

        const progressBar = document.createElement("div");
        progressBar.className = "quiz-progress-bar";
        progressBar.style.width =
            ((currentQuestion + 1) / currentQuiz.length) * 100 + "%";

        progress.appendChild(progressBar);
        previewContent.appendChild(progress);

        const optionsContainer = document.createElement("div");
        optionsContainer.className = "quiz-options";

        question.options.forEach(function (option, index) {
            const optionButton = document.createElement("button");

            optionButton.type = "button";
            optionButton.className = "quiz-option button button-outline";
            optionButton.textContent =
                String.fromCharCode(65 + index) + ". " + option;

            if (selectedAnswer === option) {
                optionButton.classList.add("selected");
                optionButton.setAttribute("aria-pressed", "true");
            } else {
                optionButton.setAttribute("aria-pressed", "false");
            }

            optionButton.addEventListener("click", function () {
                if (quizSubmitted) return;

                userAnswers[currentQuestion] = option;
                renderQuestion();
            });

            optionsContainer.appendChild(optionButton);
        });

        previewContent.appendChild(optionsContainer);

        const controls = document.createElement("div");
        controls.className = "quiz-controls";

        const previousButton = document.createElement("button");
        previousButton.type = "button";
        previousButton.className = "button button-outline";
        previousButton.textContent = "Previous";
        previousButton.disabled = currentQuestion === 0;

        previousButton.addEventListener("click", function () {
            if (currentQuestion > 0) {
                currentQuestion--;
                renderQuestion();
            }
        });

        controls.appendChild(previousButton);

        if (currentQuestion < currentQuiz.length - 1) {
            const nextButton = document.createElement("button");
            nextButton.type = "button";
            nextButton.className = "button";
            nextButton.textContent = "Next";

            nextButton.addEventListener("click", function () {
                if (currentQuestion < currentQuiz.length - 1) {
                    currentQuestion++;
                    renderQuestion();
                }
            });

            controls.appendChild(nextButton);
        } else {
            const submitButton = document.createElement("button");
            submitButton.type = "button";
            submitButton.className = "button";
            submitButton.textContent = "Submit Quiz";

            submitButton.addEventListener("click", submitQuiz);

            controls.appendChild(submitButton);
        }

        previewContent.appendChild(controls);

        const answeredCount = currentQuiz.filter(function (question, index) {
            return (
                Object.prototype.hasOwnProperty.call(userAnswers, index) &&
                typeof userAnswers[index] === "string" &&
                userAnswers[index].trim() !== ""
            );
        }).length;

        addTextElement(
            previewContent,
            "p",
            answeredCount + " of " + currentQuiz.length + " questions answered",
            "quiz-status"
        );
    }

    function submitQuiz() {
        if (quizSubmitted || !currentQuiz.length) return;

        const firstUnansweredIndex = currentQuiz.findIndex(function (question, index) {
            return (
                !Object.prototype.hasOwnProperty.call(userAnswers, index) ||
                typeof userAnswers[index] !== "string" ||
                userAnswers[index].trim() === ""
            );
        });

        if (firstUnansweredIndex !== -1) {
            currentQuestion = firstUnansweredIndex;
            renderQuestion();

            alert("Please answer all questions before submitting.");
            return;
        }

        const correctCount = currentQuiz.filter(function (question, index) {
            return userAnswers[index] === question.answer;
        }).length;

        const totalQuestions = currentQuiz.length;
        const percentage = Math.round(
            (correctCount / totalQuestions) * 100
        );

        quizSubmitted = true;

        const savedSuccessfully = saveQuizResult(
            correctCount,
            totalQuestions,
            percentage
        );

        displayResults(
            correctCount,
            totalQuestions,
            percentage,
            savedSuccessfully
        );
    }

    function displayResults(
        correctCount,
        totalQuestions,
        percentage,
        savedSuccessfully
    ) {
        previewContent.innerHTML = "";

        const resultHeader = document.createElement("div");
        resultHeader.className = "quiz-result-header";

        addTextElement(
            resultHeader,
            "h2",
            "Quiz Results",
            "quiz-result-title"
        );

        addTextElement(
            resultHeader,
            "p",
            "Attempt " + currentAttemptNumber + " of " + MAX_ATTEMPTS,
            "quiz-status"
        );

        addTextElement(
            resultHeader,
            "p",
            correctCount + " out of " + totalQuestions + " correct answers",
            "quiz-result-score"
        );

        addTextElement(
            resultHeader,
            "h3",
            percentage + "%",
            "quiz-result-percentage"
        );

        addTextElement(
            resultHeader,
            "p",
            "Review your answers below to see which topics you need to study again."
        );

        addTextElement(
            resultHeader,
            "p",
            savedSuccessfully
                ? "✓ Your quiz result has been saved successfully."
                : "Your quiz was completed, but the result could not be saved. Please check your browser storage.",
            savedSuccessfully ? "quiz-correct-answer" : "quiz-wrong-answer"
        );

        previewContent.appendChild(resultHeader);

        currentQuiz.forEach(function (question, index) {
            const isCorrect = userAnswers[index] === question.answer;

            const resultCard = document.createElement("div");
            resultCard.className = "quiz-result-card";

            addTextElement(
                resultCard,
                "h4",
                (index + 1) + ". " + question.question
            );

            addTextElement(
                resultCard,
                "p",
                "Your answer: " + userAnswers[index],
                isCorrect ? "quiz-correct-answer" : "quiz-wrong-answer"
            );

            if (!isCorrect) {
                addTextElement(
                    resultCard,
                    "p",
                    "Correct answer: " + question.answer,
                    "quiz-correct-answer"
                );
            }

            addTextElement(
                resultCard,
                "p",
                "Explanation: " + question.explanation,
                "quiz-result-explanation"
            );

            previewContent.appendChild(resultCard);
        });

        const buttons = [];

        const attemptsUsed = getAttemptCount(selectedReviewer);
        const remainingAttempts = Math.max(
            0,
            MAX_ATTEMPTS - attemptsUsed
        );

        if (remainingAttempts > 0 && savedSuccessfully) {
            const retryButton = document.createElement("button");
            retryButton.type = "button";
            retryButton.className = "button";
            retryButton.textContent =
                "Retake Quiz (" + remainingAttempts + " remaining)";

            retryButton.addEventListener("click", function () {
                startQuiz(selectedReviewer);
            });

            buttons.push(retryButton);
        } else if (attemptsUsed >= MAX_ATTEMPTS) {
            addTextElement(
                previewContent,
                "p",
                "You have completed all 3 attempts for this material.",
                "quiz-status"
            );
        }

        buttons.push(createResultsButton());
        buttons.push(createBackButton());

        addActionButtons(previewContent, buttons);

        // Keep the results visible. Do not call renderMaterials() here.
    }

    quizMaterials.addEventListener("click", function (event) {
        const button = event.target.closest("[data-preview-material]");

        if (!button) return;

        showMaterial(Number(button.dataset.previewMaterial));
    });

    if (closePreview) {
        closePreview.addEventListener("click", function () {
            renderMaterials();
            quizPreview.hidden = true;
            quizAvailable.hidden = false;
        });
    }

    renderMaterials();
});

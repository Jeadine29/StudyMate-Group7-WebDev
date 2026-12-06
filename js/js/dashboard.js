document.addEventListener("DOMContentLoaded", function () {
    const STUDYMATE = window.StudyMate;

    if (!STUDYMATE) {
        console.error("StudyMate could not be loaded.");
        return;
    }

    const user = STUDYMATE.getCurrentUser();

    if (!user) {
        window.location.href = "../index.html";
        return;
    }

    const materialCount = document.getElementById("materialCount");
    const flashcardCount = document.getElementById("flashcardCount");
    const quizCount = document.getElementById("quizCount");
    const dashboardMaterials = document.getElementById("dashboardMaterials");

    const files = STUDYMATE.getUserData("studyMateFiles", []);
    const results = STUDYMATE.getUserData("studyMateQuizResults", []);

    const reviewerKey = "studyMateReviewer_" + user.email.toLowerCase();

    let reviewers = [];

    try {
        reviewers = JSON.parse(localStorage.getItem(reviewerKey) || "[]");

        if (!Array.isArray(reviewers)) {
            reviewers = [];
        }
    } catch (error) {
        reviewers = [];
    }

    function normalizeText(text) {
        return String(text || "")
            .replace(/\s+/g, " ")
            .replace(/[•●▪◦]/g, "")
            .trim();
    }

    function cleanStatement(text) {
        return normalizeText(text)
            .replace(/^([-*]|\d+[.)])\s*/, "")
            .replace(/^[•●▪◦]\s*/, "")
            .trim();
    }

    const excludedHeadingPattern =
        /^(how to use|how to study|how to review|instructions?|directions?|study tips?|reviewer guide|guide|learning objectives?|objectives?|references?|table of contents|contents|about this reviewer|reviewer overview|tips for students)/i;

    const excludedSentencePattern =
        /\b(read the notes|click the card|flip the card|use this reviewer|this reviewer|review this lesson|study the following|answer the questions|follow these steps|in this section|in this lesson|the purpose of this reviewer)\b/i;

    function isExcludedContent(text) {
        const value = normalizeText(text);

        if (!value) return true;

        return (
            excludedSentencePattern.test(value) ||
            /^(how to use|how to review|instructions?|study tips?|reviewer guide)/i.test(value)
        );
    }

    function isUsefulStatement(text) {
        const value = cleanStatement(text);

        if (value.length < 35 || value.length > 280) return false;
        if (!/[a-zA-Z]/.test(value)) return false;
        if (isExcludedContent(value)) return false;

        if (/^(chapter|unit|lesson|module|page)\s+\d+/i.test(value)) {
            return false;
        }

        if (/^(read|review|study|click|select|choose|answer|complete|follow)\b/i.test(value)) {
            return false;
        }

        return true;
    }

    function countFlashcards(reviewer) {
        if (!reviewer) return 0;

        let cards = [];

        function addCard(question, answer) {
            question = normalizeText(question);
            answer = normalizeText(answer);

            if (!question || !answer) return;
            if (question.length > 180 || answer.length > 500) return;
            if (question.length < 8 || answer.length < 5) return;

            if (isExcludedContent(question) || isExcludedContent(answer)) {
                return;
            }

            const duplicate = cards.some(function (card) {
                return (
                    card.question.toLowerCase() === question.toLowerCase() ||
                    card.answer.toLowerCase() === answer.toLowerCase()
                );
            });

            if (!duplicate) {
                cards.push({ question, answer });
            }
        }

        // Create definition cards
        if (Array.isArray(reviewer.definitions)) {
            reviewer.definitions.forEach(function (item) {
                if (!item || !item.term || !item.meaning) return;

                const term = normalizeText(item.term);
                const meaning = normalizeText(item.meaning);

                if (term.length > 65 || meaning.length < 5) return;
                if (isExcludedContent(term) || isExcludedContent(meaning)) return;

                addCard("What is " + term + "?", meaning);
            });
        }

        // Create concept cards
        if (Array.isArray(reviewer.sections)) {
            reviewer.sections.forEach(function (section) {
                if (!section || !Array.isArray(section.content)) return;

                const heading = normalizeText(section.heading);

                if (!heading || excludedHeadingPattern.test(heading)) return;

                section.content.forEach(function (line) {
                    const text = cleanStatement(line);

                    if (!isUsefulStatement(text)) return;
                    if (/^.{2,65}:\s+\S/.test(text)) return;

                    const sentences = text
                        .split(/(?<=[.!?])\s+/)
                        .map(cleanStatement);

                    sentences.forEach(function (sentence) {
                        if (!isUsefulStatement(sentence)) return;

                        const match = sentence.match(
                            /^(.{2,85}?)\s+(is|are|means|refers to|is defined as|is called|is known as|are called|are known as)\s+(.{3,220})$/i
                        );

                        if (!match) return;

                        const subject = normalizeText(match[1]);
                        const connector = match[2].toLowerCase();
                        const explanation = normalizeText(match[3]);

                        if (/^(it|this|that|these|those|they|there|which|who|he|she|we|you|the following|the above)$/i.test(subject)) {
                            return;
                        }

                        if (subject.split(" ").length > 10) return;

                        let question;

                        if (
                            connector === "means" ||
                            connector === "refers to" ||
                            connector === "is defined as"
                        ) {
                            question = "What does " + subject + " mean?";
                        } else if (
                            connector.includes("called") ||
                            connector.includes("known as")
                        ) {
                            question = "What is " + subject + " called?";
                        } else {
                            question = "What is " + subject + "?";
                        }

                        addCard(question, explanation);
                    });
                });
            });
        }

        return Math.min(cards.length, 20);
    }

    // Update dashboard statistics
    const latestReviewer = reviewers.length
        ? reviewers[reviewers.length - 1]
        : null;

    if (materialCount) {
        materialCount.textContent = Array.isArray(files) ? files.length : 0;
    }

    if (flashcardCount) {
        flashcardCount.textContent = countFlashcards(latestReviewer);
    }

    if (quizCount) {
        quizCount.textContent = Array.isArray(results) ? results.length : 0;
    }

    // Display recent uploaded materials
    function escapeHTML(value) {
        return String(value).replace(/[&<>"']/g, function (character) {
            return {
                "&": "&amp;",
                "<": "&lt;",
                ">": "&gt;",
                '"': "&quot;",
                "'": "&#39;"
            }[character];
        });
    }

    if (dashboardMaterials) {
        if (Array.isArray(files) && files.length > 0) {
            dashboardMaterials.innerHTML = files
                .slice(-5)
                .reverse()
                .map(function (file) {
                    return `
                        <div class="file-row">
                            <span>📄 ${escapeHTML(file.name || "Untitled Material")}</span>
                            <span class="helper-text">Uploaded lesson</span>
                        </div>
                    `;
                })
                .join("");
        } else {
            dashboardMaterials.innerHTML = `
                <div class="empty-state">
                    <h3>No materials uploaded yet.</h3>
                    <p>Upload your first lesson to start studying.</p>
                    <a href="upload.html" class="btn btn-primary">
                        Upload Material
                    </a>
                </div>
            `;
        }
    }
});

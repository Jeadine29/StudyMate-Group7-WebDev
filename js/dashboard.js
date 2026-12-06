document.addEventListener("DOMContentLoaded", function () {
    const STUDYMATE = window.StudyMate;

    if (!STUDYMATE) {
        console.error("StudyMate is not loaded.");
        return;
    }

    const user = STUDYMATE.getCurrentUser();

    if (!user || !user.email) {
        console.error("No logged-in user found.");
        return;
    }

    const materialCount = document.getElementById("materialCount");
    const flashcardCount = document.getElementById("flashcardCount");
    const quizCount = document.getElementById("quizCount");
    const dashboardMaterials = document.getElementById("dashboardMaterials");

    function escapeHTML(value) {
        return String(value ?? "").replace(/[&<>"']/g, function (character) {
            return {
                "&": "&amp;",
                "<": "&lt;",
                ">": "&gt;",
                '"': "&quot;",
                "'": "&#039;"
            }[character];
        });
    }

    function getFlashcards(reviewer) {
        if (!reviewer) return [];

        const cards = [];
        const seen = new Set();

        function addCard(question, answer) {
            question = String(question || "").trim();
            answer = String(answer || "").trim();

            if (!question || !answer) return;
            if (question.length < 10 || question.length > 200) return;
            if (answer.length < 10 || answer.length > 300) return;

            const key = question.toLowerCase() + "|" + answer.toLowerCase();

            if (seen.has(key)) return;

            seen.add(key);
            cards.push({ question, answer });
        }

        // Use saved definitions first.
        if (Array.isArray(reviewer.definitions)) {
            reviewer.definitions.forEach(function (item) {
                if (item && item.term && item.meaning) {
                    addCard("What is " + item.term + "?", item.meaning);
                }
            });
        }

        // Generate cards from reviewer sections.
        if (Array.isArray(reviewer.sections)) {
            reviewer.sections.forEach(function (section) {
                if (!section || !Array.isArray(section.content)) return;

                section.content.forEach(function (line) {
                    const sentences = String(line || "")
                        .split(/(?<=[.!?])\s+/);

                    sentences.forEach(function (sentence) {
                        sentence = sentence.trim();

                        const match = sentence.match(
                            /^(.{2,90}?)\s+(is|are|means|refers to|is defined as|is called|is known as|are called|are known as)\s+(.{10,})$/i
                        );

                        if (!match) return;

                        const term = match[1].trim();
                        const answer = match[3].trim();

                        addCard("What is " + term + "?", answer);
                    });
                });
            });
        }

        return cards.slice(0, 20);
    }

    function loadDashboard() {
        // Uploaded materials
        const files = STUDYMATE.getUserData("studyMateFiles", []);

        // Completed quiz attempts
        const quizResults = STUDYMATE.getUserData("studyMateQuizResults", []);

        // Saved reviewers
        const reviewerKey =
            "studyMateReviewer_" + user.email.toLowerCase();

        let reviewers = [];

        try {
            reviewers = JSON.parse(localStorage.getItem(reviewerKey) || "[]");
        } catch (error) {
            console.error("Unable to read saved reviewers:", error);
        }

        if (!Array.isArray(reviewers)) {
            reviewers = [];
        }

        // Update counters
        if (materialCount) {
            materialCount.textContent = Array.isArray(files)
                ? files.length
                : 0;
        }

        if (quizCount) {
            quizCount.textContent = Array.isArray(quizResults)
                ? quizResults.length
                : 0;
        }

        // Count flashcards from the latest saved reviewer,
        // following the same source used by the Flashcards page.
        if (flashcardCount) {
            const latestReviewer = reviewers.length
                ? reviewers[reviewers.length - 1]
                : null;

            flashcardCount.textContent =
                getFlashcards(latestReviewer).length;
        }

        // Display recent uploaded materials
        renderRecentMaterials(files);
    }

    function renderRecentMaterials(files) {
        if (!dashboardMaterials) return;

        if (!Array.isArray(files) || files.length === 0) {
            dashboardMaterials.innerHTML = `
                <div class="empty-state">
                    <h3>No materials uploaded yet.</h3>
                    <p>Upload your first lesson to start studying.</p>
                </div>
            `;
            return;
        }

        const recentFiles = [...files]
            .sort(function (a, b) {
                return new Date(b.uploadedAt || 0) -
                    new Date(a.uploadedAt || 0);
            })
            .slice(0, 5);

        dashboardMaterials.innerHTML = recentFiles.map(function (file) {
            const name = escapeHTML(file.name || "Untitled Material");
            const subject = escapeHTML(file.subject || "Uncategorized");
            const date = file.uploadedAt
                ? new Date(file.uploadedAt).toLocaleDateString()
                : "Date unavailable";

            return `
                <div style="
                    display:flex;
                    justify-content:space-between;
                    align-items:center;
                    gap:16px;
                    padding:16px 0;
                    border-bottom:1px solid var(--border);
                ">
                    <div style="min-width:0;">
                        <h3 style="margin-bottom:5px; overflow-wrap:anywhere;">
                            ${name}
                        </h3>
                        <p style="color:var(--muted); font-size:13px;">
                            ${subject}
                        </p>
                    </div>
                    <small style="
                        color:var(--muted);
                        white-space:nowrap;
                    ">${escapeHTML(date)}</small>
                </div>
            `;
        }).join("");
    }

    loadDashboard();
});

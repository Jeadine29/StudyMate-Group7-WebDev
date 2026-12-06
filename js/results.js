document.addEventListener("DOMContentLoaded", function () {
    const STUDYMATE = window.StudyMate;
    const resultContent = document.querySelector("#resultContent");

    if (!STUDYMATE || !resultContent) return;

    const currentUser = STUDYMATE.getCurrentUser();

    if (!currentUser || !currentUser.email) {
        window.location.href = "login.html";
        return;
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

    function getResults() {
        const results = STUDYMATE.getUserData("studyMateQuizResults", []);
        return Array.isArray(results) ? results : [];
    }

    function formatDate(value) {
        const date = new Date(value);

        if (isNaN(date.getTime())) return "Date unavailable";

        return date.toLocaleString([], {
            year: "numeric",
            month: "short",
            day: "numeric",
            hour: "numeric",
            minute: "2-digit"
        });
    }

    function createPerformancePie(results) {
        const correct = results.reduce(function (total, result) {
            return total + (Number(result.correctCount) || 0);
        }, 0);

        const total = results.reduce(function (sum, result) {
            return sum + (Number(result.totalQuestions) || 0);
        }, 0);

        const incorrect = Math.max(0, total - correct);

        const correctPercentage = total
            ? Math.round((correct / total) * 100)
            : 0;

        const incorrectPercentage = 100 - correctPercentage;

        return `
            <div class="performance-pie-container">
                <div class="performance-pie"
                    style="background: conic-gradient(
                        #6c5ce7 0% ${correctPercentage}%,
                        #ff7675 ${correctPercentage}% 100%
                    );">
                    <div class="performance-pie-center">
                        <strong>${correctPercentage}%</strong>
                        <span>Correct</span>
                    </div>
                </div>

                <div class="performance-pie-legend">
                    <div class="pie-legend-item">
                        <span class="pie-legend-color correct-color"></span>
                        <div>
                            <strong>${correct}</strong>
                            <p>Correct Answers</p>
                        </div>
                        <strong>${correctPercentage}%</strong>
                    </div>

                    <div class="pie-legend-item">
                        <span class="pie-legend-color incorrect-color"></span>
                        <div>
                            <strong>${incorrect}</strong>
                            <p>Incorrect Answers</p>
                        </div>
                        <strong>${incorrectPercentage}%</strong>
                    </div>
                </div>
            </div>
        `;
    }

    function createProgressChart(results) {
        const width = 700;
        const height = 260;
        const left = 45;
        const right = 25;
        const top = 25;
        const bottom = 45;

        const chartWidth = width - left - right;
        const chartHeight = height - top - bottom;

        const points = results.map(function (result, index) {
            const x = results.length === 1
                ? width / 2
                : left + (index / (results.length - 1)) * chartWidth;

            const score = Math.max(
                0,
                Math.min(100, Number(result.percentage) || 0)
            );

            const y = top + chartHeight - (score / 100) * chartHeight;

            return { x, y, score, attempt: index + 1 };
        });

        const gridLines = [0, 25, 50, 75, 100].map(function (value) {
            const y = top + chartHeight - (value / 100) * chartHeight;

            return `
                <line x1="${left}" y1="${y}" x2="${width - right}"
                    y2="${y}" stroke="#e8e6f0" />
                <text x="${left - 10}" y="${y + 4}"
                    text-anchor="end" font-size="11" fill="#777">
                    ${value}%
                </text>
            `;
        }).join("");

        const linePoints = points.map(function (point) {
            return point.x + "," + point.y;
        }).join(" ");

        const circles = points.map(function (point) {
            return `
                <circle cx="${point.x}" cy="${point.y}" r="5"
                    fill="#6c5ce7" />
                <text x="${point.x}" y="${point.y - 12}"
                    text-anchor="middle" font-size="11" fill="#6c5ce7">
                    ${point.score}%
                </text>
                <text x="${point.x}" y="${height - 12}"
                    text-anchor="middle" font-size="11" fill="#777">
                    ${point.attempt}
                </text>
            `;
        }).join("");

        return `
            <div class="result-chart-wrapper">
                <svg class="result-chart"
                    viewBox="0 0 ${width} ${height}"
                    role="img"
                    aria-label="Quiz score progress chart">
                    ${gridLines}
                    <polyline points="${linePoints}"
                        fill="none" stroke="#6c5ce7"
                        stroke-width="3" stroke-linecap="round"
                        stroke-linejoin="round" />
                    ${circles}
                </svg>
            </div>
        `;
    }

    function renderResults() {
        const results = getResults().sort(function (a, b) {
            return new Date(a.completedAt) - new Date(b.completedAt);
        });

        if (!results.length) {
            resultContent.innerHTML = `
                <div class="content-card empty-state">
                    <h2>No quiz results yet.</h2>
                    <p>Complete a quiz to see your learning progress here.</p>
                    <a href="quiz.html" class="button">Take Your First Quiz</a>
                </div>
            `;
            return;
        }

        const totalAttempts = results.length;

        const averageScore = Math.round(
            results.reduce(function (total, result) {
                return total + (Number(result.percentage) || 0);
            }, 0) / totalAttempts
        );

        const bestScore = Math.max.apply(
            null,
            results.map(function (result) {
                return Number(result.percentage) || 0;
            })
        );

        const latestScore = Number(
            results[results.length - 1].percentage
        ) || 0;

        const materialGroups = {};

        results.forEach(function (result) {
            const key = result.fileId || result.materialTitle;

            if (!materialGroups[key]) {
                materialGroups[key] = [];
            }

            materialGroups[key].push(result);
        });

        resultContent.innerHTML = `
            <section class="result-stat-grid">
                <article class="result-stat-card">
                    <p>Total Attempts</p>
                    <h2>${totalAttempts}</h2>
                </article>

                <article class="result-stat-card">
                    <p>Average Score</p>
                    <h2>${averageScore}%</h2>
                </article>

                <article class="result-stat-card">
                    <p>Best Score</p>
                    <h2>${bestScore}%</h2>
                </article>

                <article class="result-stat-card">
                    <p>Latest Score</p>
                    <h2>${latestScore}%</h2>
                </article>
            </section>

            <section class="content-card result-chart-card">
                <div class="section-heading">
                    <h2>Overall Learning Progress</h2>
                    <p>Your scores across completed quiz attempts.</p>
                </div>
                ${createProgressChart(results)}
            </section>

            <section class="content-card result-chart-card">
                <div class="section-heading">
                    <h2>Quiz Performance</h2>
                    <p>Overview of your correct and incorrect answers.</p>
                </div>
                ${createPerformancePie(results)}
            </section>

            <section class="content-card">
                <div class="section-heading">
                    <h2>Quiz Attempt Progress</h2>
                    <p>Track your attempts for each material.</p>
                </div>

                ${Object.keys(materialGroups).map(function (key) {
                    const attempts = materialGroups[key];
                    const latest = attempts[attempts.length - 1];
                    const remaining = Math.max(0, 3 - attempts.length);

                    return `
                        <article class="result-progress-item">
                            <div class="result-progress-heading">
                                <div>
                                    <h3>${escapeHTML(latest.materialTitle)}</h3>
                                    <p>${escapeHTML(latest.subject)}</p>
                                </div>
                                <strong>${attempts.length}/3 Attempts</strong>
                            </div>

                            <div class="result-progress-track">
                                <div class="result-progress-fill"
                                    style="width: ${Math.min(100, attempts.length / 3 * 100)}%">
                                </div>
                            </div>

                            <p class="result-attempt-note">
                                ${remaining > 0
                                    ? remaining + " retake(s) remaining"
                                    : "All attempts completed"}
                            </p>
                        </article>
                    `;
                }).join("")}
            </section>

            <section class="content-card">
                <div class="section-heading">
                    <h2>Quiz History</h2>
                    <p>Your saved quiz results, starting with the latest.</p>
                </div>

                <div class="result-history-list">
                    ${results.slice().reverse().map(function (result) {
                        return `
                            <article class="result-history-item">
                                <div class="result-history-info">
                                    <h3>${escapeHTML(result.materialTitle)}</h3>
                                    <p>${escapeHTML(result.subject)}</p>
                                    <small>${escapeHTML(formatDate(result.completedAt))}</small>
                                    <small>Attempt ${Number(result.attempt) || 1} of 3</small>
                                </div>

                                <div class="result-history-score">
                                    <strong>${Number(result.percentage) || 0}%</strong>
                                    <span>
                                        ${Number(result.correctCount) || 0}
                                        / ${Number(result.totalQuestions) || 0} correct
                                    </span>
                                </div>
                            </article>
                        `;
                    }).join("")}
                </div>
            </section>
        `;
    }

    renderResults();
});

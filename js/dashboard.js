<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <meta name="description" content="StudyMate Student Dashboard">
    <title>Student Dashboard | StudyMate</title>

    <link rel="preconnect" href="https://fonts.googleapis.com">
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
    <link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap" rel="stylesheet">

    <link rel="stylesheet" href="../css/main.css">
    <link rel="stylesheet" href="../css/dashboard.css">
    <link rel="stylesheet" href="../css/responsive.css">

    <script src="../js/studymate.js" defer></script>
    <script src="../js/dashboard.js" defer></script>
</head>

<body>

    <header class="main-header">
        <div class="container">
            <nav class="navbar">
                <a href="dashboard.html" class="logo">
                    <img src="../assets/icons/studymate-logo.svg" alt="StudyMate Logo">
                </a>

                <div class="nav-links">
                    <a href="dashboard.html" class="active">Dashboard</a>
                    <a href="subjects.html">Subjects</a>
                    <a href="schedule.html">Schedule</a>
                    <a href="upload.html">Upload</a>
                    <a href="reviewer.html">Reviewer</a>
                    <a href="flashcards.html">Flashcards</a>
                    <a href="quiz.html">Quiz</a>
                    <a href="results.html">Results</a>
                    <a href="login.html" class="logout-link">Log Out</a>
                </div>
            </nav>
        </div>
    </header>

    <main class="dashboard-page">

        <section class="welcome-section">
            <div class="container">
                <div class="welcome-content">
                    <div>
                        <p class="section-label">STUDY • FOCUS • LEARN</p>
                        <h1>Welcome, <span data-user-name>Student</span>!</h1>
                        <p>
                            Ready to make progress? Manage your study materials
                            and keep track of your learning journey.
                        </p>
                    </div>
                </div>
            </div>
        </section>

        <section class="dashboard-overview">
            <div class="container">

                <div class="stats-grid">

                    <article class="stat-card">
                        <div class="stat-icon">📚</div>
                        <div class="stat-info">
                            <strong id="materialCount">0</strong>
                            <small>Uploaded Materials</small>
                        </div>
                    </article>

                    <article class="stat-card">
                        <div class="stat-icon">🗂️</div>
                        <div class="stat-info">
                            <strong id="flashcardCount">0</strong>
                            <small>Available Flashcards</small>
                        </div>
                    </article>

                    <article class="stat-card">
                        <div class="stat-icon">📝</div>
                        <div class="stat-info">
                            <strong id="quizCount">0</strong>
                            <small>Completed Quizzes</small>
                        </div>
                    </article>

                </div>

            </div>
        </section>

        <section class="dashboard-content">
            <div class="container">

                <div class="content-card get-started-card">
                    <div class="content-card-header">
                        <div>
                            <p class="section-label">GET STARTED</p>
                            <h2>Ready to Study?</h2>
                            <p>
                                Upload your learning materials and let StudyMate
                                help you prepare for your lessons.
                            </p>
                        </div>
                    </div>

                    <div class="action-buttons">
                        <a href="upload.html" class="btn btn-primary">
                            Upload Materials
                        </a>

                        <a href="subjects.html" class="btn btn-secondary">
                            Explore Subjects
                        </a>
                    </div>
                </div>

                <section class="study-tools-section">
                    <div class="section-heading">
                        <div>
                            <p class="section-label">YOUR LEARNING SPACE</p>
                            <h2>My Study Tools</h2>
                            <p>Everything you need to organize your learning.</p>
                        </div>
                    </div>

                    <div class="tool-grid">

                        <a href="upload.html" class="tool-card">
                            <div class="tool-icon">📤</div>
                            <h3>Upload Materials</h3>
                            <p>Upload your lessons and study documents.</p>
                        </a>

                        <a href="reviewer.html" class="tool-card">
                            <div class="tool-icon">📖</div>
                            <h3>Reviewer</h3>
                            <p>Review summaries and important lesson points.</p>
                        </a>

                        <a href="flashcards.html" class="tool-card">
                            <div class="tool-icon">🗂️</div>
                            <h3>Flashcards</h3>
                            <p>Practice important terms and concepts.</p>
                        </a>

                        <a href="quiz.html" class="tool-card">
                            <div class="tool-icon">📝</div>
                            <h3>Take a Quiz</h3>
                            <p>Test your knowledge of your lessons.</p>
                        </a>

                        <a href="results.html" class="tool-card">
                            <div class="tool-icon">📊</div>
                            <h3>My Results</h3>
                            <p>Track your quiz scores and progress.</p>
                        </a>

                        <a href="schedule.html" class="tool-card">
                            <div class="tool-icon">📅</div>
                            <h3>Study Schedule</h3>
                            <p>Organize your classes and study time.</p>
                        </a>

                    </div>
                </section>

                <section class="recent-materials-section">
                    <div class="content-card">

                        <div class="content-card-header">
                            <div>
                                <p class="section-label">YOUR FILES</p>
                                <h2>My Recent Materials</h2>
                                <p>Recently uploaded study materials.</p>
                            </div>

                            <a href="upload.html" class="text-link">
                                View All Materials
                            </a>
                        </div>

                        <div id="dashboardMaterials">
                            <div class="empty-state">
                                <h3>No materials uploaded yet.</h3>
                                <p>
                                    Upload your first lesson to start studying.
                                </p>
                            </div>
                        </div>

                    </div>
                </section>

            </div>
        </section>

    </main>

    <footer class="main-footer">
        <div class="container">
            <p>© 2026 StudyMate. All rights reserved.</p>
            <p>STUDY • FOCUS • LEARN</p>
        </div>
    </footer>

</body>
</html>

document.addEventListener("DOMContentLoaded", function () {

            const currentUser = JSON.parse(
                localStorage.getItem("studyMateCurrentUser") || "null"
            );

            if (!currentUser) return;

            const loginNav = document.getElementById("loginNav");
            const registerNav = document.getElementById("registerNav");
            const getStartedNav = document.getElementById("getStartedNav");
            const heroGetStarted = document.getElementById("heroGetStarted");
            const createAccountBtn = document.getElementById("createAccountBtn");

            const destination = currentUser.role === "admin"
                ? "pages/admin.html"
                : "pages/dashboard.html";

            if (loginNav) loginNav.style.display = "none";
            if (registerNav) registerNav.style.display = "none";

            if (getStartedNav) {
                getStartedNav.href = destination;
                getStartedNav.textContent = "Go to Dashboard";
            }

            if (heroGetStarted) {
                heroGetStarted.href = destination;
                heroGetStarted.textContent = "Go to Dashboard";
            }

            if (createAccountBtn) {
                createAccountBtn.href = destination;
                createAccountBtn.textContent = "Continue to StudyMate";
            }

        });
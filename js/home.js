
document.addEventListener("DOMContentLoaded", function () {

    const loginNav = document.getElementById("loginNav");
    const registerNav = document.getElementById("registerNav");
    const getStartedNav = document.getElementById("getStartedNav");
    const heroGetStarted = document.getElementById("heroGetStarted");
    const createAccountBtn = document.getElementById("createAccountBtn");

    let currentUser = null;

    try {
        currentUser = JSON.parse(
            localStorage.getItem("studyMateCurrentUser") || "null"
        );
    } catch (error) {
        console.error("Unable to read user session:", error);
    }

    // Logged-out navigation
    if (!currentUser) {
        if (loginNav) loginNav.style.display = "";
        if (registerNav) registerNav.style.display = "";

        if (getStartedNav) {
            getStartedNav.href = "pages/login.html";
            getStartedNav.textContent = "Get Started";
        }

        if (heroGetStarted) {
            heroGetStarted.href = "pages/login.html";
            heroGetStarted.textContent = "Get Started";
        }

        if (createAccountBtn) {
            createAccountBtn.href = "pages/register.html";
            createAccountBtn.textContent = "Create an Account";
        }

        return;
    }

    // Logged-in navigation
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

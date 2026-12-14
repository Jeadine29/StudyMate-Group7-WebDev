(function syncStudyMateThemeEarly() {
    try {
        const savedTheme = localStorage.getItem("studyMateTheme") || "light";
        const mode = savedTheme === "dark" ? "dark" : "light";
        document.documentElement.setAttribute("data-theme", mode);
        if (document.body) {
            document.body.setAttribute("data-theme", mode);
        }
    } catch (error) {
        console.error("Theme sync error:", error);
    }
})();

/* Standalone Theme (Light / Dark Mode) controller */
(function () {
    const THEME_KEY = "studyMateTheme";

    function getSavedTheme() {
        try {
            return localStorage.getItem(THEME_KEY) === "dark" ? "dark" : "light";
        } catch (error) {
            console.error("Unable to read theme:", error);
            return "light";
        }
    }

    function updateThemeToggleLabels(mode) {
        const isDark = mode === "dark";
        document.querySelectorAll("[data-theme-toggle]").forEach(function (btn) {
            btn.textContent = isDark ? "☀️" : "🌙";
            btn.setAttribute("aria-pressed", String(isDark));
            btn.setAttribute(
                "aria-label",
                isDark ? "Switch to light mode" : "Switch to dark mode"
            );
            btn.setAttribute(
                "title",
                isDark ? "Switch to light mode" : "Switch to dark mode"
            );
        });
    }

    function applyTheme(theme) {
        const mode = theme === "dark" ? "dark" : "light";
        document.documentElement.setAttribute("data-theme", mode);
        if (document.body) {
            document.body.setAttribute("data-theme", mode);
        }

        try {
            localStorage.setItem(THEME_KEY, mode);
        } catch (error) {
            console.error("Unable to save theme:", error);
        }

        updateThemeToggleLabels(mode);
    }

    // Apply dayon ug i-attach ang click listener nga dili ma-block sa auth/page redirects
    applyTheme(getSavedTheme());

    document.addEventListener("DOMContentLoaded", function () {
        applyTheme(getSavedTheme());
    });

    document.addEventListener("click", function (event) {
        const toggleBtn = event.target.closest("[data-theme-toggle]");
        if (!toggleBtn) return;

        const current =
            document.documentElement.getAttribute("data-theme") || getSavedTheme();
        applyTheme(current === "dark" ? "light" : "dark");
    });

    window.addEventListener("storage", function (event) {
        if (event.key === THEME_KEY) {
            const nextMode = event.newValue === "dark" ? "dark" : "light";
            document.documentElement.setAttribute("data-theme", nextMode);
            if (document.body) {
                document.body.setAttribute("data-theme", nextMode);
            }
            updateThemeToggleLabels(nextMode);
        }
    });

    window.StudyMateTheme = {
        getTheme: getSavedTheme,
        applyTheme: applyTheme
    };
})();

document.addEventListener("DOMContentLoaded", function () {

    /* Storage helpers */

    function getData(key, fallback = []) {
        try {
            const saved = localStorage.getItem(key);
            return saved ? JSON.parse(saved) : fallback;
        } catch (error) {
            console.error("Storage error:", error);
            return fallback;
        }
    }

    function saveData(key, value) {
        try {
            localStorage.setItem(key, JSON.stringify(value));
            return true;
        } catch (error) {
            console.error("Unable to save data:", error);
            alert("Unable to save data. Browser storage may be full.");
            return false;
        }
    }

    function getCurrentUser() {
        return getData("studyMateCurrentUser", null);
    }

    function getUserKey(key) {
        const user = getCurrentUser();

        if (!user || !user.email) return null;

        return key + "_" + encodeURIComponent(user.email.toLowerCase());
    }

    function getUserData(key, fallback = []) {
        const userKey = getUserKey(key);

        if (!userKey) return fallback;

        return getData(userKey, fallback);
    }

    function saveUserData(key, value) {
        const userKey = getUserKey(key);

        if (!userKey) return false;

        return saveData(userKey, value);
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

    /* User Profile Picture */

    function loadUserAvatar() {
        const avatarData = getUserData("studyMateAvatar", "");
        if (!avatarData) return;

        document.querySelectorAll("[data-user-avatar], #userAvatarPreview").forEach(function (img) {
            img.src = avatarData;
        });
    }

    function initAvatarUpload() {
        loadUserAvatar();

        const fileInput = document.querySelector("#profileAvatarInput");
        if (!fileInput) return;

        fileInput.addEventListener("change", function () {
            const file = fileInput.files && fileInput.files[0];
            if (!file) return;

            if (!file.type.startsWith("image/")) {
                alert("Please select a valid image file (JPG, PNG, or WEBP).");
                fileInput.value = "";
                return;
            }

            const maxBytes = 1.5 * 1024 * 1024;
            if (file.size > maxBytes) {
                alert("Please choose an image smaller than 1.5 MB.");
                fileInput.value = "";
                return;
            }

            const reader = new FileReader();
            reader.onload = function () {
                const dataUrl = String(reader.result || "");
                if (saveUserData("studyMateAvatar", dataUrl)) {
                    loadUserAvatar();
                }
            };
            reader.readAsDataURL(file);
        });
    }

    /* Shared functions */

    window.StudyMate = Object.assign({}, window.StudyMate, {
        getData,
        saveData,
        getCurrentUser,
        getUserData,
        saveUserData,
        escapeHTML,
        applyTheme: window.StudyMateTheme.applyTheme,
        loadUserAvatar
    });

    /* Admin account */

    const ADMIN_NAME = "StudyMate Administrator";
    const ADMIN_EMAIL = "admin@studymate.com";
    const ADMIN_PASSWORD = "ChangeThisAdminPassword";

    /* Login protection */

    const isLoginPage = document.querySelector("#loginForm");
    const isRegisterPage = document.querySelector("#registerForm");
    const isPublicPage = isLoginPage || isRegisterPage;
    const currentUser = getCurrentUser();
    const isAdminPage = window.location.pathname.endsWith("/admin.html");

    if (!currentUser && !isPublicPage) {
        if (window.location.pathname.includes("/pages/")) {
            window.location.href = "login.html";
            return;
        }
    }

    if (currentUser && isAdminPage && currentUser.role !== "admin") {
        window.location.href = "dashboard.html";
        return;
    }

    if (
        currentUser &&
        currentUser.role === "admin" &&
        !isAdminPage &&
        !isPublicPage &&
        window.location.pathname.includes("/pages/")
    ) {
        window.location.href = "admin.html";
        return;
    }

    /* Register */

    const registerForm = document.querySelector("#registerForm");

    if (registerForm) {
        registerForm.addEventListener("submit", function (event) {
            event.preventDefault();

            const fullName =
                registerForm.elements.namedItem("fullname")?.value.trim() ||
                registerForm.elements.namedItem("name")?.value.trim();

            const email = registerForm.elements
                .namedItem("email")?.value.trim().toLowerCase();

            const password = registerForm.elements
                .namedItem("password")?.value;

            const confirmPassword = registerForm.elements
                .namedItem("confirmPassword")?.value;

            if (!fullName || !email || !password) {
                alert("Please complete all required fields.");
                return;
            }

            if (password.length < 6) {
                alert("Password must be at least 6 characters.");
                return;
            }

            if (
                confirmPassword !== undefined &&
                password !== confirmPassword
            ) {
                alert("Passwords do not match.");
                return;
            }

            const users = getData("studyMateUsers", []);

            const existingUser = users.find(function (user) {
                return user.email.toLowerCase() === email;
            });

            if (existingUser) {
                alert("This email is already registered.");
                return;
            }

            const newUser = {
                name: fullName,
                email: email,
                password: password,
                role: "student",
                createdAt: new Date().toISOString()
            };

            users.push(newUser);

            if (!saveData("studyMateUsers", users)) return;

            if (!saveData("studyMateCurrentUser", {
                name: newUser.name,
                email: newUser.email,
                role: "student"
            })) return;

            alert("Registration successful!");
            window.location.href = "dashboard.html";
        });
    }

    /* Login */

    const loginForm = document.querySelector("#loginForm");

    if (loginForm) {
        loginForm.addEventListener("submit", function (event) {
            event.preventDefault();

            const email = loginForm.elements
                .namedItem("email")?.value.trim().toLowerCase();

            const password = loginForm.elements
                .namedItem("password")?.value;

            if (!email || !password) {
                alert("Please enter your email and password.");
                return;
            }

            if (
                email === ADMIN_EMAIL.toLowerCase() &&
                password === ADMIN_PASSWORD
            ) {
                saveData("studyMateCurrentUser", {
                    name: ADMIN_NAME,
                    email: ADMIN_EMAIL,
                    role: "admin"
                });

                alert("Admin login successful!");
                window.location.href = "admin.html";
                return;
            }

            const users = getData("studyMateUsers", []);

            const account = users.find(function (user) {
                return (
                    user.email.toLowerCase() === email &&
                    user.password === password
                );
            });

            if (!account) {
                alert("Incorrect email or password.");
                return;
            }

            saveData("studyMateCurrentUser", {
                name: account.name,
                email: account.email,
                role: account.role || "student"
            });

            alert("Login successful!");
            window.location.href = account.role === "admin"
                ? "admin.html"
                : "dashboard.html";
        });
    }

    /* User name & avatar */

    document.querySelectorAll("[data-user-name]").forEach(function (element) {
        const user = getCurrentUser();

        if (user) {
            element.textContent = user.name;
        }
    });

    initAvatarUpload();

    /* Logout */

    document.querySelectorAll("[data-logout]").forEach(function (button) {
        button.addEventListener("click", function () {
            localStorage.removeItem("studyMateCurrentUser");
            window.location.href = "../index.html";
        });
    });

});

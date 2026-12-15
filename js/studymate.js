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
    const FLASH_MODAL_KEY = "studyMateFlashModal";

    /* Personalized Center Modal helpers */

    function showCenterModal(options) {
        const opts = options || {};
        const message = String(opts.message || "").trim();
        if (!message) return;

        const title = String(opts.title || "Notice");
        const type = opts.type || "info";
        const buttonText = String(opts.buttonText || "OK");
        const autoCloseMs = Number(opts.autoCloseMs || 0);
        const onClose = typeof opts.onClose === "function" ? opts.onClose : null;

        const existing = document.querySelector(".sm-modal-backdrop");
        if (existing) existing.remove();

        const backdrop = document.createElement("div");
        backdrop.className = "sm-modal-backdrop is-" + type;
        backdrop.setAttribute("role", "dialog");
        backdrop.setAttribute("aria-modal", "true");

        const modal = document.createElement("div");
        modal.className = "sm-center-modal";

        const icon = document.createElement("div");
        icon.className = "sm-modal-icon";
        icon.textContent = type === "success" ? "✓" : type === "warning" ? "!" : "i";

        const heading = document.createElement("h3");
        heading.textContent = title;

        const body = document.createElement("p");
        body.textContent = message;

        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "sm-modal-btn";
        btn.textContent = buttonText;

        let closed = false;
        function closeModal() {
            if (closed) return;
            closed = true;
            backdrop.classList.remove("is-visible");
            setTimeout(function () {
                backdrop.remove();
                if (onClose) onClose();
            }, 180);
        }

        btn.addEventListener("click", closeModal);
        backdrop.addEventListener("click", function (e) {
            if (e.target === backdrop) closeModal();
        });

        modal.appendChild(icon);
        modal.appendChild(heading);
        modal.appendChild(body);
        modal.appendChild(btn);
        backdrop.appendChild(modal);
        document.body.appendChild(backdrop);

        requestAnimationFrame(function () {
            backdrop.classList.add("is-visible");
            btn.focus();
        });

        if (autoCloseMs > 0) {
            setTimeout(closeModal, autoCloseMs);
        }
    }

    function setFlashModal(options) {
        try {
            sessionStorage.setItem(FLASH_MODAL_KEY, JSON.stringify(options || {}));
        } catch (error) {
            console.error("Flash modal error:", error);
        }
    }

    function consumeFlashModal() {
        try {
            const raw = sessionStorage.getItem(FLASH_MODAL_KEY);
            if (!raw) return;
            sessionStorage.removeItem(FLASH_MODAL_KEY);
            const parsed = JSON.parse(raw);
            if (!parsed || !parsed.message) return;

            const redirectUrl = parsed.redirectUrl || "";
            showCenterModal({
                title: parsed.title,
                message: parsed.message,
                type: parsed.type,
                buttonText: parsed.buttonText,
                autoCloseMs: parsed.autoCloseMs || 0,
                onClose: redirectUrl
                    ? function () {
                        window.location.href = redirectUrl;
                    }
                    : null
            });
        } catch (error) {
            console.error("Consume flash modal error:", error);
        }
    }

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
            showCenterModal({
                title: "Storage Full",
                message: "Unable to save data. Browser storage may be full.",
                type: "warning",
                buttonText: "OK"
            });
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
                showCenterModal({
                    title: "Invalid File",
                    message: "Please select a valid image file (JPG, PNG, or WEBP).",
                    type: "warning",
                    buttonText: "OK"
                });
                fileInput.value = "";
                return;
            }

            const maxBytes = 1.5 * 1024 * 1024;
            if (file.size > maxBytes) {
                showCenterModal({
                    title: "File Too Large",
                    message: "Please choose an image smaller than 1.5 MB.",
                    type: "warning",
                    buttonText: "OK"
                });
                fileInput.value = "";
                return;
            }

            const reader = new FileReader();
            reader.onload = function () {
                const dataUrl = String(reader.result || "");
                if (saveUserData("studyMateAvatar", dataUrl)) {
                    loadUserAvatar();
                    showCenterModal({
                        title: "Profile Updated",
                        message: "Your profile photo has been updated.",
                        type: "success",
                        buttonText: "Awesome",
                        autoCloseMs: 1800
                    });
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
        loadUserAvatar,
        showCenterModal,
        setFlashModal,
        consumeFlashModal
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
                showCenterModal({
                    title: "Missing Information",
                    message: "Please complete all required fields.",
                    type: "warning",
                    buttonText: "OK"
                });
                return;
            }

            if (password.length < 6) {
                showCenterModal({
                    title: "Weak Password",
                    message: "Password must be at least 6 characters.",
                    type: "warning",
                    buttonText: "OK"
                });
                return;
            }

            if (
                confirmPassword !== undefined &&
                password !== confirmPassword
            ) {
                showCenterModal({
                    title: "Password Mismatch",
                    message: "Passwords do not match.",
                    type: "warning",
                    buttonText: "OK"
                });
                return;
            }

            const users = getData("studyMateUsers", []);

            const existingUser = users.find(function (user) {
                return user.email.toLowerCase() === email;
            });

            if (existingUser) {
                showCenterModal({
                    title: "Email Already Registered",
                    message: "This email is already registered.",
                    type: "warning",
                    buttonText: "OK"
                });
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

            showCenterModal({
                title: "Registration Complete",
                message: "Welcome to StudyMate, " + newUser.name + "! Your account is ready.",
                type: "success",
                buttonText: "Go to Dashboard",
                onClose: function () {
                    window.location.href = "dashboard.html";
                }
            });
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
                showCenterModal({
                    title: "Missing Credentials",
                    message: "Please enter your email and password.",
                    type: "warning",
                    buttonText: "OK"
                });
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

                showCenterModal({
                    title: "Admin Login Successful",
                    message: "Welcome back, " + ADMIN_NAME + "!",
                    type: "success",
                    buttonText: "Continue",
                    onClose: function () {
                        window.location.href = "admin.html";
                    }
                });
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
                showCenterModal({
                    title: "Login Failed",
                    message: "Incorrect email or password.",
                    type: "warning",
                    buttonText: "Try Again"
                });
                return;
            }

            saveData("studyMateCurrentUser", {
                name: account.name,
                email: account.email,
                role: account.role || "student"
            });

            const targetPage = account.role === "admin"
                ? "admin.html"
                : "dashboard.html";

            showCenterModal({
                title: "Login Successful",
                message: "Welcome back, " + account.name + "! Ready to study?",
                type: "success",
                buttonText: "Continue",
                onClose: function () {
                    window.location.href = targetPage;
                }
            });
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
            const activeUser = getCurrentUser();
            const farewellName = activeUser && activeUser.name ? activeUser.name : "Student";

            localStorage.removeItem("studyMateCurrentUser");
            showCenterModal({
                title: "Logged Out",
                message: "See you soon, " + farewellName + ". You have been logged out.",
                type: "info",
                buttonText: "OK",
                onClose: function () {
                    window.location.href = "../index.html";
                }
            });
        });
    });

    /* Show any cross-page center modal saved before redirect */
    consumeFlashModal();
});

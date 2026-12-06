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

    /* Shared functions */

    window.StudyMate = {
        getData,
        saveData,
        getCurrentUser,
        getUserData,
        saveUserData,
        escapeHTML
    };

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

    /* User name */

    document.querySelectorAll("[data-user-name]").forEach(function (element) {
        const user = getCurrentUser();

        if (user) {
            element.textContent = user.name;
        }
    });

    /* Logout */

    document.querySelectorAll("[data-logout]").forEach(function (button) {
        button.addEventListener("click", function () {
            localStorage.removeItem("studyMateCurrentUser");
            window.location.href = "../index.html";
        });
    });

});

document.addEventListener("DOMContentLoaded", function () {

    const resetForm = document.getElementById("forgotPasswordForm");
    const emailInput = document.getElementById("resetEmail");
    const newPasswordInput = document.getElementById("newPassword");
    const confirmPasswordInput = document.getElementById("confirmPassword");
    const resetMessage = document.getElementById("resetMessage");

    resetForm.addEventListener("submit", function (event) {
        event.preventDefault();

        const email = emailInput.value.trim().toLowerCase();
        const newPassword = newPasswordInput.value;
        const confirmPassword = confirmPasswordInput.value;

        resetMessage.textContent = "";
        resetMessage.className = "reset-message";

        if (newPassword.length < 8) {
            showMessage("Password must be at least 8 characters long.", "error");
            return;
        }

        if (newPassword !== confirmPassword) {
            showMessage("Passwords do not match.", "error");
            return;
        }

        let users = [];

        try {
            users = JSON.parse(localStorage.getItem("studyMateUsers")) || [];
        } catch (error) {
            showMessage("Unable to access account data.", "error");
            return;
        }

        const userIndex = users.findIndex(function (user) {
            return user.email.toLowerCase() === email;
        });

        if (userIndex === -1) {
            showMessage("No account was found with that email address.", "error");
            return;
        }

        users[userIndex].password = newPassword;

        localStorage.setItem("studyMateUsers", JSON.stringify(users));

        showMessage(
            "Password successfully updated! You can now log in.",
            "success"
        );

        resetForm.reset();

        setTimeout(function () {
            window.location.href = "login.html";
        }, 2000);
    });

    function showMessage(message, type) {
        resetMessage.textContent = message;
        resetMessage.className = "reset-message " + type;
    }

});
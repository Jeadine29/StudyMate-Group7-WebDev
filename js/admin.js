document.addEventListener("DOMContentLoaded", function () {

    function getData(key, fallback = []) {
        try {
            const saved = localStorage.getItem(key);
            return saved ? JSON.parse(saved) : fallback;
        } catch (error) {
            console.error("Storage error:", error);
            return fallback;
        }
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

    function getStudentData(key, email) {
        const storageKey = key + "_" +
            encodeURIComponent(String(email || "").toLowerCase());

        const data = getData(storageKey, []);

        return Array.isArray(data) ? data : [];
    }

    function formatDate(date) {
        if (!date) return "—";

        const parsedDate = new Date(date);

        if (Number.isNaN(parsedDate.getTime())) {
            return "—";
        }

        return parsedDate.toLocaleDateString();
    }

    const currentUser = getData("studyMateCurrentUser", null);

    if (!currentUser || currentUser.role !== "admin") {
        alert("Access denied. Admin account required.");
        window.location.href = "login.html";
        return;
    }

    const users = getData("studyMateUsers", []).filter(function (user) {
        return user.role !== "admin";
    });

    const totalStudents = document.querySelector("#totalStudents");
    const totalMaterials = document.querySelector("#totalMaterials");
    const totalSchedules = document.querySelector("#totalSchedules");
    const totalResults = document.querySelector("#totalResults");

    const studentTableBody = document.querySelector("#studentTableBody");
    const studentCount = document.querySelector("#studentCount");
    const studentSearch = document.querySelector("#studentSearch");
    const recentMaterials = document.querySelector("#recentMaterials");

    function getStudentSummary(user) {
        return {
            materials: getStudentData("studyMateFiles", user.email),
            schedules: getStudentData("studyMateSchedule", user.email),
            results: getStudentData("studyMateResults", user.email)
        };
    }

    function updateOverview() {
        let materials = 0;
        let schedules = 0;
        let results = 0;

        users.forEach(function (user) {
            const summary = getStudentSummary(user);

            materials += summary.materials.length;
            schedules += summary.schedules.length;
            results += summary.results.length;
        });

        totalStudents.textContent = users.length;
        totalMaterials.textContent = materials;
        totalSchedules.textContent = schedules;
        totalResults.textContent = results;
    }

    function renderStudents(search = "") {
        const filteredUsers = users.filter(function (user) {
            const name = String(user.name || "").toLowerCase();
            const email = String(user.email || "").toLowerCase();

            return name.includes(search) || email.includes(search);
        });

        if (!filteredUsers.length) {
            studentTableBody.innerHTML = `
                <tr>
                    <td colspan="6" class="table-empty">
                        No student accounts found.
                    </td>
                </tr>
            `;
        } else {
            studentTableBody.innerHTML = filteredUsers.map(function (user) {
                const summary = getStudentSummary(user);

                return `
                    <tr>
                        <td>
                            <div class="student-name">
                                <div class="student-avatar">
                                    ${escapeHTML(
                                        (user.name || "S").charAt(0).toUpperCase()
                                    )}
                                </div>

                                <strong>
                                    ${escapeHTML(user.name || "Unnamed Student")}
                                </strong>
                            </div>
                        </td>

                        <td>${escapeHTML(user.email || "—")}</td>

                        <td>${summary.materials.length}</td>

                        <td>${summary.schedules.length}</td>

                        <td>${summary.results.length}</td>

                        <td>${escapeHTML(formatDate(user.createdAt))}</td>
                    </tr>
                `;
            }).join("");
        }

        studentCount.textContent =
            "Showing " + filteredUsers.length +
            " of " + users.length + " students";
    }

    function renderRecentMaterials() {
        let materials = [];

        users.forEach(function (user) {
            const studentMaterials = getStudentData(
                "studyMateFiles",
                user.email
            );

            studentMaterials.forEach(function (file) {
                materials.push({
                    name: file.name || "Untitled Material",
                    student: user.name || user.email,
                    email: user.email,
                    uploadedAt: file.uploadedAt || ""
                });
            });
        });

        materials.sort(function (a, b) {
            return new Date(b.uploadedAt || 0) -
                new Date(a.uploadedAt || 0);
        });

        materials = materials.slice(0, 8);

        if (!materials.length) {
            recentMaterials.innerHTML = `
                <div class="activity-empty">
                    No uploaded materials yet.
                </div>
            `;
            return;
        }

        recentMaterials.innerHTML = materials.map(function (file) {
            return `
                <div class="activity-item">

                    <div class="activity-file-icon">▤</div>

                    <div class="activity-details">
                        <strong>${escapeHTML(file.name)}</strong>

                        <p>
                            Uploaded by
                            ${escapeHTML(file.student)}
                        </p>

                        <small>${escapeHTML(file.email || "")}</small>
                    </div>

                    <small>${escapeHTML(formatDate(file.uploadedAt))}</small>

                </div>
            `;
        }).join("");
    }

    if (studentSearch) {
        studentSearch.addEventListener("input", function () {
            renderStudents(this.value.trim().toLowerCase());
        });
    }

    const currentDate = document.querySelector("#currentDate");

    if (currentDate) {
        currentDate.textContent = new Date().toLocaleDateString("en-US", {
            month: "long",
            day: "numeric",
            year: "numeric"
        });
    }

    const adminLogout = document.querySelector("#adminLogout");

    if (adminLogout) {
        adminLogout.addEventListener("click", function () {
            if (!confirm("Are you sure you want to log out?")) {
                return;
            }

            localStorage.removeItem("studyMateCurrentUser");
            window.location.href = "../index.html";
        });
    }

    updateOverview();
    renderStudents();
    renderRecentMaterials();

});
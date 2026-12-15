document.addEventListener("DOMContentLoaded", function () {
    const STUDYMATE = window.StudyMate || {};

    function readJson(key, fallback) {
        if (typeof STUDYMATE.getData === "function") {
            return STUDYMATE.getData(key, fallback);
        }
        try {
            const raw = localStorage.getItem(key);
            return raw ? JSON.parse(raw) : fallback;
        } catch (error) {
            console.error("Storage error:", error);
            return fallback;
        }
    }

    function escapeHTML(value) {
        if (typeof STUDYMATE.escapeHTML === "function") {
            return STUDYMATE.escapeHTML(value);
        }
        return String(value ?? "").replace(/[&<>"']/g, function (ch) {
            return {
                "&": "&amp;",
                "<": "&lt;",
                ">": "&gt;",
                '"': "&quot;",
                "'": "&#039;"
            }[ch];
        });
    }

    function getStudentData(email, key, fallback = []) {
        if (!email) return fallback;
        const normalized = String(email).trim().toLowerCase();
        const encodedKey = `${key}_${encodeURIComponent(normalized)}`;
        const encodedVal = readJson(encodedKey, null);
        if (encodedVal !== null) return encodedVal;
        return readJson(`${key}_${normalized}`, fallback);
    }

    function formatDate(dateInput) {
        if (!dateInput) return "—";
        const parsed = new Date(dateInput);
        if (Number.isNaN(parsed.getTime())) return String(dateInput);
        return parsed.toLocaleDateString("en-US", {
            month: "short",
            day: "numeric",
            year: "numeric"
        });
    }

    /* Current Date Header */
    const currentDateEl = document.getElementById("currentDate");
    if (currentDateEl) {
        currentDateEl.textContent = new Date().toLocaleDateString("en-US", {
            weekday: "long",
            month: "long",
            day: "numeric",
            year: "numeric"
        });
    }

    /* Load Students & Aggregate Metrics */
    function getStudentsWithStats() {
        const users = readJson("studyMateUsers", []);
        const students = Array.isArray(users)
            ? users.filter((u) => u && u.role !== "admin")
            : [];

        return students.map((student) => {
            const materials = getStudentData(student.email, "studyMateMaterials", []);
            const schedules = getStudentData(student.email, "studyMateSchedules", []);
            const results = getStudentData(student.email, "studyMateResults", []);

            return {
                name: student.name || "Student",
                email: student.email || "",
                createdAt: student.createdAt || "",
                materials: Array.isArray(materials) ? materials : [],
                schedules: Array.isArray(schedules) ? schedules : [],
                results: Array.isArray(results) ? results : []
            };
        });
    }

    const studentsData = getStudentsWithStats();

    const totalStudentsEl = document.getElementById("totalStudents");
    const totalMaterialsEl = document.getElementById("totalMaterials");
    const totalSchedulesEl = document.getElementById("totalSchedules");
    const totalResultsEl = document.getElementById("totalResults");

    const allMaterials = [];
    let totalSchedulesCount = 0;
    let totalResultsCount = 0;

    studentsData.forEach((student) => {
        totalSchedulesCount += student.schedules.length;
        totalResultsCount += student.results.length;
        student.materials.forEach((mat) => {
            allMaterials.push({
                ...mat,
                studentName: student.name,
                studentEmail: student.email
            });
        });
    });

    if (totalStudentsEl) totalStudentsEl.textContent = String(studentsData.length);
    if (totalMaterialsEl) totalMaterialsEl.textContent = String(allMaterials.length);
    if (totalSchedulesEl) totalSchedulesEl.textContent = String(totalSchedulesCount);
    if (totalResultsEl) totalResultsEl.textContent = String(totalResultsCount);

    /* Render Students Table */
    const tableBody = document.getElementById("studentTableBody");
    const studentCountEl = document.getElementById("studentCount");
    const searchInput = document.getElementById("studentSearch");

    function renderStudentsTable(filterText = "") {
        if (!tableBody) return;
        const query = filterText.trim().toLowerCase();

        const filtered = studentsData.filter((s) => {
            if (!query) return true;
            return (
                s.name.toLowerCase().includes(query) ||
                s.email.toLowerCase().includes(query)
            );
        });

        if (filtered.length === 0) {
            tableBody.innerHTML = `
                <tr>
                    <td colspan="6" class="table-empty">
                        ${query ? "No matching student accounts found." : "No registered students yet."}
                    </td>
                </tr>
            `;
        } else {
            tableBody.innerHTML = filtered
                .map((student) => {
                    const initial = escapeHTML(student.name.charAt(0).toUpperCase() || "S");
                    return `
                        <tr data-student-email="${escapeHTML(student.email)}" title="Click to view student breakdown">
                            <td>
                                <div class="student-name">
                                    <span class="student-avatar">${initial}</span>
                                    <strong>${escapeHTML(student.name)}</strong>
                                </div>
                            </td>
                            <td>${escapeHTML(student.email)}</td>
                            <td>${student.materials.length}</td>
                            <td>${student.schedules.length}</td>
                            <td>${student.results.length}</td>
                            <td>${escapeHTML(formatDate(student.createdAt))}</td>
                        </tr>
                    `;
                })
                .join("");
        }

        if (studentCountEl) {
            const label = filtered.length === 1 ? "student" : "students";
            studentCountEl.textContent = `Showing ${filtered.length} ${label}`;
        }
    }

    renderStudentsTable();

    if (searchInput) {
        searchInput.addEventListener("input", function () {
            renderStudentsTable(searchInput.value);
        });
    }

    /* Render Recent Uploaded Materials */
    const recentMaterialsEl = document.getElementById("recentMaterials");
    if (recentMaterialsEl) {
        if (allMaterials.length === 0) {
            recentMaterialsEl.innerHTML = `
                <div class="activity-empty">
                    No uploaded materials yet.
                </div>
            `;
        } else {
            const sortedMaterials = [...allMaterials].sort((a, b) => {
                const timeA = new Date(a.uploadedAt || a.createdAt || 0).getTime() || 0;
                const timeB = new Date(b.uploadedAt || b.createdAt || 0).getTime() || 0;
                return timeB - timeA;
            });

            recentMaterialsEl.innerHTML = sortedMaterials
                .slice(0, 12)
                .map((item) => {
                    const title = item.title || item.fileName || item.name || "Untitled Material";
                    const subject = item.subject ? ` · ${escapeHTML(item.subject)}` : "";
                    const dateLabel = formatDate(item.uploadedAt || item.createdAt);
                    return `
                        <div class="activity-item">
                            <div class="activity-file-icon">📄</div>
                            <div class="activity-details">
                                <strong>${escapeHTML(title)}</strong>
                                <p>Uploaded by ${escapeHTML(item.studentName)} (${escapeHTML(item.studentEmail)})${subject}</p>
                            </div>
                            <small>${escapeHTML(dateLabel)}</small>
                        </div>
                    `;
                })
                .join("");
        }
    }

    /* Export Students Summary to CSV */
    function exportStudentsCsv() {
        const rows = [
            ["Name", "Email", "Materials", "Schedules", "Quiz Attempts", "Created At"]
        ];

        studentsData.forEach((student) => {
            rows.push([
                student.name,
                student.email,
                student.materials.length,
                student.schedules.length,
                student.results.length,
                student.createdAt || ""
            ]);
        });

        const csvContent = rows
            .map((row) =>
                row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(",")
            )
            .join("\n");

        const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = "studymate-students-summary.csv";
        document.body.appendChild(link);
        link.click();
        link.remove();
        URL.revokeObjectURL(url);
    }

    ["adminExportCsvBtn", "adminExportCsvBtnDesktop"].forEach((id) => {
        const btn = document.getElementById(id);
        if (btn) btn.addEventListener("click", exportStudentsCsv);
    });

    /* Student Breakdown Modal */
    const modal = document.getElementById("studentDetailModal");
    const closeModalBtn = document.getElementById("closeStudentModal");

    function openStudentModal(email) {
        if (!modal || !email) return;
        const student = studentsData.find(
            (s) => s.email.toLowerCase() === String(email).toLowerCase()
        );
        if (!student) return;

        document.getElementById("studentModalName").textContent = student.name;
        document.getElementById("studentModalEmail").textContent = student.email;
        document.getElementById("modalMaterialsCount").textContent = String(student.materials.length);
        document.getElementById("modalSchedulesCount").textContent = String(student.schedules.length);
        document.getElementById("modalResultsCount").textContent = String(student.results.length);

        const materialsListEl = document.getElementById("modalMaterialsList");
        if (materialsListEl) {
            materialsListEl.innerHTML = "";
            if (student.materials.length > 0) {
                student.materials.slice(0, 10).forEach((item) => {
                    const li = document.createElement("li");
                    li.textContent =
                        item.title || item.fileName || item.name || "Uploaded Material";
                    materialsListEl.appendChild(li);
                });
            } else {
                const li = document.createElement("li");
                li.textContent = "No uploaded materials recorded.";
                materialsListEl.appendChild(li);
            }
        }

        const resultsListEl = document.getElementById("modalResultsList");
        if (resultsListEl) {
            resultsListEl.innerHTML = "";
            if (student.results.length > 0) {
                student.results.slice(0, 10).forEach((res) => {
                    const li = document.createElement("li");
                    const title = res.quizTitle || res.subject || "Quiz Attempt";
                    const score =
                        res.score !== undefined && res.total !== undefined
                            ? `${res.score}/${res.total}`
                            : res.percentage !== undefined
                            ? `${res.percentage}%`
                            : "Completed";
                    li.textContent = `${title} — ${score}`;
                    resultsListEl.appendChild(li);
                });
            } else {
                const li = document.createElement("li");
                li.textContent = "No quiz attempts recorded.";
                resultsListEl.appendChild(li);
            }
        }

        modal.hidden = false;
    }

    function closeStudentModal() {
        if (modal) modal.hidden = true;
    }

    if (tableBody) {
        tableBody.addEventListener("click", function (event) {
            const row = event.target.closest("tr[data-student-email]");
            if (!row) return;
            openStudentModal(row.getAttribute("data-student-email"));
        });
    }

    if (closeModalBtn) {
        closeModalBtn.addEventListener("click", closeStudentModal);
    }

    if (modal) {
        modal.addEventListener("click", function (event) {
            if (event.target === modal) closeStudentModal();
        });
    }

    document.addEventListener("keydown", function (event) {
        if (event.key === "Escape" && modal && !modal.hidden) {
            closeStudentModal();
        }
    });

    /* Sidebar Active Link Highlight */
    const navLinks = document.querySelectorAll(".admin-nav a");
    navLinks.forEach((link) => {
        link.addEventListener("click", function () {
            navLinks.forEach((item) => item.classList.remove("active"));
            link.classList.add("active");
        });
    });

    /* Logout (Desktop & Mobile) */
    function handleAdminLogout() {
        localStorage.removeItem("studyMateCurrentUser");
        window.location.href = "../index.html";
    }

    ["adminLogout", "adminMobileLogout"].forEach((id) => {
        const btn = document.getElementById(id);
        if (btn) btn.addEventListener("click", handleAdminLogout);
    });
});

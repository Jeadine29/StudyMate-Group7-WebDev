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
            console.error("Storage read error:", error);
            return fallback;
        }
    }

    function writeJson(key, value) {
        if (typeof STUDYMATE.setData === "function") {
            STUDYMATE.setData(key, value);
            return;
        }
        try {
            localStorage.setItem(key, JSON.stringify(value));
        } catch (error) {
            console.error("Storage write error:", error);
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

    function getStudentStorageKey(email, baseKey) {
        const normalized = String(email || "").trim().toLowerCase();
        const encodedKey = `${baseKey}_${encodeURIComponent(normalized)}`;
        if (localStorage.getItem(encodedKey) !== null) {
            return encodedKey;
        }
        return `${baseKey}_${normalized}`;
    }

    function getStudentData(email, baseKey, fallback = []) {
        if (!email) return fallback;
        const key = getStudentStorageKey(email, baseKey);
        return readJson(key, fallback);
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

    /* State */
    let studentsData = [];
    let allMaterials = [];

    const totalStudentsEl = document.getElementById("totalStudents");
    const totalMaterialsEl = document.getElementById("totalMaterials");
    const totalSchedulesEl = document.getElementById("totalSchedules");
    const totalResultsEl = document.getElementById("totalResults");
    const tableBody = document.getElementById("studentTableBody");
    const studentCountEl = document.getElementById("studentCount");
    const searchInput = document.getElementById("studentSearch");
    const recentMaterialsEl = document.getElementById("recentMaterials");
    const materialSearchInput = document.getElementById("materialSearch");

    function loadDashboardData() {
        const users = readJson("studyMateUsers", []);
        const students = Array.isArray(users)
            ? users.filter((u) => u && u.role !== "admin")
            : [];

        allMaterials = [];
        let totalSchedulesCount = 0;
        let totalResultsCount = 0;

        studentsData = students.map((student) => {
            const materials = getStudentData(student.email, "studyMateMaterials", []);
            const schedules = getStudentData(student.email, "studyMateSchedules", []);
            const results = getStudentData(student.email, "studyMateResults", []);

            const safeMaterials = Array.isArray(materials) ? materials : [];
            const safeSchedules = Array.isArray(schedules) ? schedules : [];
            const safeResults = Array.isArray(results) ? results : [];

            totalSchedulesCount += safeSchedules.length;
            totalResultsCount += safeResults.length;

            safeMaterials.forEach((mat, index) => {
                allMaterials.push({
                    ...mat,
                    _materialIndex: index,
                    studentName: student.name || "Student",
                    studentEmail: student.email || ""
                });
            });

            return {
                name: student.name || "Student",
                email: student.email || "",
                createdAt: student.createdAt || "",
                materials: safeMaterials,
                schedules: safeSchedules,
                results: safeResults
            };
        });

        if (totalStudentsEl) totalStudentsEl.textContent = String(studentsData.length);
        if (totalMaterialsEl) totalMaterialsEl.textContent = String(allMaterials.length);
        if (totalSchedulesEl) totalSchedulesEl.textContent = String(totalSchedulesCount);
        if (totalResultsEl) totalResultsEl.textContent = String(totalResultsCount);

        renderStudentsTable(searchInput ? searchInput.value : "");
        renderRecentMaterials(materialSearchInput ? materialSearchInput.value : "");
    }

    /* Render Students Table */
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
                    <td colspan="7" class="table-empty">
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
                            <td>
                                <button
                                    type="button"
                                    class="admin-delete-btn"
                                    data-delete-student="${escapeHTML(student.email)}"
                                    title="Delete student account"
                                >
                                    Delete
                                </button>
                            </td>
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

    /* Feature 1: Render & Filter Recent Uploaded Materials */
    function renderRecentMaterials(filterText = "") {
        if (!recentMaterialsEl) return;
        const query = filterText.trim().toLowerCase();

        const filteredMaterials = allMaterials.filter((item) => {
            if (!query) return true;
            const title = String(item.title || item.fileName || item.name || "").toLowerCase();
            const subject = String(item.subject || "").toLowerCase();
            const studentName = String(item.studentName || "").toLowerCase();
            const studentEmail = String(item.studentEmail || "").toLowerCase();
            return (
                title.includes(query) ||
                subject.includes(query) ||
                studentName.includes(query) ||
                studentEmail.includes(query)
            );
        });

        if (filteredMaterials.length === 0) {
            recentMaterialsEl.innerHTML = `
                <div class="activity-empty">
                    ${query ? "No materials match your filter." : "No uploaded materials yet."}
                </div>
            `;
            return;
        }

        const sortedMaterials = [...filteredMaterials].sort((a, b) => {
            const timeA = new Date(a.uploadedAt || a.createdAt || 0).getTime() || 0;
            const timeB = new Date(b.uploadedAt || b.createdAt || 0).getTime() || 0;
            return timeB - timeA;
        });

        recentMaterialsEl.innerHTML = sortedMaterials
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
                        <button
                            type="button"
                            class="admin-delete-btn"
                            data-delete-material-email="${escapeHTML(item.studentEmail)}"
                            data-delete-material-index="${item._materialIndex}"
                            data-delete-material-title="${escapeHTML(title)}"
                            title="Delete material"
                        >
                            Delete
                        </button>
                    </div>
                `;
            })
            .join("");
    }

    /* Feature 2: Delete Student Account & Delete Material (with Confirmation) */
    function deleteStudentAccount(email) {
        if (!email) return;
        const confirmed = window.confirm(
            `Are you sure you want to delete the student account "${email}" and all of their StudyMate data?`
        );
        if (!confirmed) return;

        const users = readJson("studyMateUsers", []);
        const updatedUsers = Array.isArray(users)
            ? users.filter(
                  (u) => String(u.email || "").toLowerCase() !== String(email).toLowerCase()
              )
            : [];
        writeJson("studyMateUsers", updatedUsers);

        const dataPrefixes = [
            "studyMateMaterials",
            "studyMateSchedules",
            "studyMateResults",
            "studyMateSubjects",
            "studyMateFlashcards",
            "studyMateReviewers",
            "studyMateAvatar"
        ];

        const normalized = String(email).trim().toLowerCase();
        dataPrefixes.forEach((prefix) => {
            localStorage.removeItem(`${prefix}_${encodeURIComponent(normalized)}`);
            localStorage.removeItem(`${prefix}_${normalized}`);
        });

        loadDashboardData();
    }

    function deleteStudentMaterial(email, index, title) {
        if (!email || Number.isNaN(index)) return;
        const confirmed = window.confirm(
            `Delete material "${title || "this material"}" from ${email}?`
        );
        if (!confirmed) return;

        const storageKey = getStudentStorageKey(email, "studyMateMaterials");
        const list = readJson(storageKey, []);
        if (Array.isArray(list) && index >= 0 && index < list.length) {
            list.splice(index, 1);
            writeJson(storageKey, list);
            loadDashboardData();
        }
    }

    if (searchInput) {
        searchInput.addEventListener("input", function () {
            renderStudentsTable(searchInput.value);
        });
    }

    if (materialSearchInput) {
        materialSearchInput.addEventListener("input", function () {
            renderRecentMaterials(materialSearchInput.value);
        });
    }

    if (recentMaterialsEl) {
        recentMaterialsEl.addEventListener("click", function (event) {
            const delBtn = event.target.closest("[data-delete-material-email]");
            if (!delBtn) return;

            const email = delBtn.getAttribute("data-delete-material-email");
            const index = Number(delBtn.getAttribute("data-delete-material-index"));
            const title = delBtn.getAttribute("data-delete-material-title");
            deleteStudentMaterial(email, index, title);
        });
    }

    /* Feature 3: JSON Data Backup & Restore */
    function backupJsonData() {
        const snapshot = {};
        for (let i = 0; i < localStorage.length; i++) {
            const key = localStorage.key(i);
            if (key && key.startsWith("studyMate")) {
                snapshot[key] = localStorage.getItem(key);
            }
        }

        const payload = {
            app: "StudyMate",
            exportedAt: new Date().toISOString(),
            data: snapshot
        };

        const blob = new Blob([JSON.stringify(payload, null, 2)], {
            type: "application/json;charset=utf-8;"
        });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = `studymate-backup-${new Date().toISOString().slice(0, 10)}.json`;
        document.body.appendChild(link);
        link.click();
        link.remove();
        URL.revokeObjectURL(url);
    }

    const restoreBtn = document.getElementById("adminRestoreJsonBtn");
    const restoreInput = document.getElementById("adminRestoreJsonInput");

    ["adminBackupJsonBtn", "adminBackupJsonBtnMobile"].forEach((id) => {
        const btn = document.getElementById(id);
        if (btn) btn.addEventListener("click", backupJsonData);
    });

    if (restoreBtn && restoreInput) {
        restoreBtn.addEventListener("click", function () {
            restoreInput.click();
        });

        restoreInput.addEventListener("change", function () {
            const file = restoreInput.files && restoreInput.files[0];
            if (!file) return;

            const reader = new FileReader();
            reader.onload = function (e) {
                try {
                    const parsed = JSON.parse(String(e.target.result || "{}"));
                    const records = parsed && parsed.data && typeof parsed.data === "object"
                        ? parsed.data
                        : parsed;

                    const keys = Object.keys(records).filter((k) => k.startsWith("studyMate"));
                    if (keys.length === 0) {
                        window.alert("Invalid StudyMate JSON backup file.");
                        return;
                    }

                    const confirmed = window.confirm(
                        `Restore ${keys.length} StudyMate storage entries? Existing matching keys will be overwritten.`
                    );
                    if (!confirmed) return;

                    keys.forEach((key) => {
                        const val = records[key];
                        localStorage.setItem(
                            key,
                            typeof val === "string" ? val : JSON.stringify(val)
                        );
                    });

                    loadDashboardData();
                    window.alert("StudyMate backup restored successfully!");
                } catch (err) {
                    console.error("Restore error:", err);
                    window.alert("Failed to read JSON backup file.");
                } finally {
                    restoreInput.value = "";
                }
            };
            reader.readAsText(file);
        });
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
            const deleteBtn = event.target.closest("[data-delete-student]");
            if (deleteBtn) {
                event.stopPropagation();
                deleteStudentAccount(deleteBtn.getAttribute("data-delete-student"));
                return;
            }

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

    /* Initial Load */
    loadDashboardData();
});

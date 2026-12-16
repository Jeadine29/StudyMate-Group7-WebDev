document.addEventListener("DOMContentLoaded", function () {
    const STUDYMATE = window.StudyMate || {};

    function parseJsonSafe(raw, fallback) {
        if (!raw) return fallback;
        try {
            return JSON.parse(raw);
        } catch (error) {
            return fallback;
        }
    }

    function readJson(key, fallback) {
        if (typeof STUDYMATE.getData === "function") {
            const val = STUDYMATE.getData(key, null);
            if (val !== null && val !== undefined) return val;
        }
        return parseJsonSafe(localStorage.getItem(key), fallback);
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

    function normalizeArray(data) {
        if (Array.isArray(data)) return data;
        if (data && typeof data === "object") {
            if (Array.isArray(data.items)) return data.items;
            if (Array.isArray(data.materials)) return data.materials;
            if (Array.isArray(data.files)) return data.files;
            if (Array.isArray(data.schedules)) return data.schedules;
            if (Array.isArray(data.results)) return data.results;
        }
        return [];
    }

    function getStudentRecords(email, baseKeys) {
        if (!email) return [];
        const normalized = String(email).trim().toLowerCase();
        const encoded = encodeURIComponent(normalized);

        for (let i = 0; i < baseKeys.length; i++) {
            const base = baseKeys[i];
            const candidates = [
                `${base}_${normalized}`,
                `${base}_${encoded}`,
                `${base}:${normalized}`,
                `${base}:${encoded}`
            ];

            for (let j = 0; j < candidates.length; j++) {
                const raw = localStorage.getItem(candidates[j]);
                if (raw !== null) {
                    const parsed = parseJsonSafe(raw, null);
                    const arr = normalizeArray(parsed);
                    if (arr.length > 0 || Array.isArray(parsed)) {
                        return arr;
                    }
                }
            }

            const viaHelper = readJson(`${base}_${normalized}`, null);
            const helperArr = normalizeArray(viaHelper);
            if (helperArr.length > 0) {
                return helperArr;
            }
        }

        // Fallback: scan localStorage keys containing email and matching base name
        for (let k = 0; k < localStorage.length; k++) {
            const storageKey = localStorage.key(k) || "";
            const lowerKey = storageKey.toLowerCase();
            if (!lowerKey.includes(normalized)) continue;

            const matchesBase = baseKeys.some((b) => lowerKey.includes(b.toLowerCase()));
            if (matchesBase) {
                const parsed = parseJsonSafe(localStorage.getItem(storageKey), null);
                const arr = normalizeArray(parsed);
                if (arr.length > 0) return arr;
            }
        }

        return [];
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
            const materials = getStudentRecords(student.email, [
                "studyMateFiles",
                "studyMateMaterials",
                "studyMateUploads"
            ]);
            const schedules = getStudentRecords(student.email, [
                "studyMateSchedules",
                "studyMateSchedule",
                "studyMateStudySchedule"
            ]);
            const results = getStudentRecords(student.email, [
                "studyMateQuizResults",
                "studyMateResults",
                "studyMateQuizHistory"
            ]);

            return {
                name: student.name || "Student",
                email: student.email || "",
                createdAt: student.createdAt || student.registeredAt || "",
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
                                    class="admin-tool-btn"
                                    data-view-student="${escapeHTML(student.email)}"
                                >
                                    View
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
                    const title = res.materialTitle || res.quizTitle || res.subject || "Quiz Attempt";
                    const score =
                        res.correctCount !== undefined && res.totalQuestions !== undefined
                            ? `${res.correctCount}/${res.totalQuestions}`
                            : res.score !== undefined && res.total !== undefined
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
            const viewBtn = event.target.closest("[data-view-student]");
            if (viewBtn) {
                openStudentModal(viewBtn.getAttribute("data-view-student"));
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

    /* Sidebar Tab Switching (Overview / Students / Activity) */
    const navLinks = document.querySelectorAll(".admin-nav a");
    const sections = document.querySelectorAll(".admin-section");

    function activateAdminTab(targetHash, showAll = false) {
        const cleanId = (targetHash || "#overview").replace(/^#/, "");

        navLinks.forEach((item) => {
            const linkTarget = (item.getAttribute("href") || "").replace(/^#/, "");
            item.classList.toggle("active", linkTarget === cleanId);
        });

        if (showAll) {
            sections.forEach((sec) => {
                sec.hidden = false;
            });
            return;
        }

        sections.forEach((sec) => {
            sec.hidden = sec.id !== cleanId;
        });
    }

    navLinks.forEach((link) => {
        link.addEventListener("click", function (event) {
            const href = link.getAttribute("href") || "";
            if (href.startsWith("#")) {
                event.preventDefault();
                activateAdminTab(href, false);
            }
        });
    });

    // Default: show Overview, or show all if hash is explicitly #all
    if (window.location.hash === "#all") {
        activateAdminTab("#overview", true);
    } else if (window.location.hash && document.querySelector(window.location.hash)) {
        activateAdminTab(window.location.hash, false);
    } else {
        activateAdminTab("#overview", false);
    }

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

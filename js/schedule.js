document.addEventListener("DOMContentLoaded", function () {

    const ST = window.StudyMate;

    const scheduleForm = document.getElementById("scheduleForm");
    const dayDropdownButton = document.getElementById("dayDropdownButton");
    const dayDropdownOptions = document.getElementById("dayDropdownOptions");
    const selectedDaysText = document.getElementById("selectedDaysText");
    const dayMultiSelect = document.getElementById("dayMultiSelect");
    const weeklyTimetable = document.getElementById("weeklyTimetable");

    const scheduleDays = [
        "Monday",
        "Tuesday",
        "Wednesday",
        "Thursday",
        "Friday",
        "Saturday",
        "Sunday"
    ];

    if (!ST || !scheduleForm || !weeklyTimetable) {
        console.error("StudyMate schedule elements or shared functions are missing.");
        return;
    }

    function getSchedules() {
        return ST.getUserData("studyMateSchedule", []);
    }

    function saveSchedules(schedules) {
        ST.saveUserData("studyMateSchedule", schedules);
    }

    function getSelectedDays() {
        return Array.from(
            dayDropdownOptions.querySelectorAll('input[name="day"]:checked')
        ).map(function (checkbox) {
            return checkbox.value;
        });
    }

    function updateSelectedDaysText() {
        const selectedDays = getSelectedDays();

        if (selectedDays.length === 0) {
            selectedDaysText.textContent = "Select class days";
        } else if (selectedDays.length === 1) {
            selectedDaysText.textContent = selectedDays[0];
        } else {
            selectedDaysText.textContent =
                selectedDays.length + " days selected";
        }
    }

    function escapeHTML(value) {
        return String(value ?? "").replace(/[&<>"']/g, function (character) {
            return {
                "&": "&amp;",
                "<": "&lt;",
                ">": "&gt;",
                '"': "&quot;",
                "'": "&#039;"
            }[character];
        });
    }

    function formatTime(time) {
        if (!time) return "";

        const parts = time.split(":");
        let hour = Number(parts[0]);
        const minute = parts[1];

        const period = hour >= 12 ? "PM" : "AM";

        hour = hour % 12 || 12;

        return hour + ":" + minute + " " + period;
    }

    function renderTimetable() {
        const schedules = getSchedules();

        if (!Array.isArray(schedules) || schedules.length === 0) {
            weeklyTimetable.innerHTML = `
                <div class="empty-state">
                    <h3>No timetable available</h3>
                    <p>Add your subjects and schedules to get started.</p>
                </div>
            `;
            return;
        }

        let timetableHTML = `
            <div class="schedule-table-wrapper">
                <table class="schedule-table">
                    <thead>
                        <tr>
                            <th>Day</th>
                            <th>Subject / Activity</th>
                            <th>Time</th>
                            <th>Room / Location</th>
                            <th>Action</th>
                        </tr>
                    </thead>
                    <tbody>
        `;

        let hasSchedule = false;

        scheduleDays.forEach(function (day) {

            schedules.forEach(function (schedule) {

                const days = Array.isArray(schedule.days)
                    ? schedule.days
                    : schedule.day
                        ? [schedule.day]
                        : [];

                if (!days.includes(day)) return;

                hasSchedule = true;

                timetableHTML += `
                    <tr>
                        <td>${day}</td>
                        <td>${escapeHTML(schedule.subject)}</td>
                        <td>
                            ${formatTime(schedule.startTime)}
                            -
                            ${formatTime(schedule.endTime)}
                        </td>
                        <td>${escapeHTML(schedule.location || "—")}</td>
                        <td>
                            <button
                                type="button"
                                class="schedule-delete-btn"
                                data-delete-schedule="${escapeHTML(schedule.id)}"
                            >
                                Delete
                            </button>
                        </td>
                    </tr>
                `;
            });

        });

        timetableHTML += `
                    </tbody>
                </table>
            </div>
        `;

        if (!hasSchedule) {
            weeklyTimetable.innerHTML = `
                <div class="empty-state">
                    <h3>No timetable available</h3>
                    <p>Add your subjects and schedules to get started.</p>
                </div>
            `;
            return;
        }

        weeklyTimetable.innerHTML = timetableHTML;
    }

    // Open and close the day dropdown

    dayDropdownButton.addEventListener("click", function () {
        const isOpen = dayDropdownButton.getAttribute("aria-expanded") === "true";

        dayDropdownOptions.hidden = isOpen;
        dayDropdownButton.setAttribute("aria-expanded", String(!isOpen));
    });

    // Update selected days

    dayDropdownOptions.addEventListener("change", function (event) {
        if (event.target.matches('input[name="day"]')) {
            updateSelectedDaysText();
        }
    });

    // Close dropdown when clicking outside

    document.addEventListener("click", function (event) {
        if (!dayMultiSelect.contains(event.target)) {
            dayDropdownOptions.hidden = true;
            dayDropdownButton.setAttribute("aria-expanded", "false");
        }
    });

    // Add schedule

    scheduleForm.addEventListener("submit", function (event) {
        event.preventDefault();

        const subject = document.getElementById("scheduleSubject").value.trim();
        const startTime = document.getElementById("scheduleStartTime").value;
        const endTime = document.getElementById("scheduleEndTime").value;
        const location = document.getElementById("scheduleLocation").value.trim();

        const selectedDays = getSelectedDays();

        if (selectedDays.length === 0) {
            alert("Please select at least one class day.");
            return;
        }

        if (!subject) {
            alert("Please enter a subject or activity.");
            return;
        }

        if (startTime >= endTime) {
            alert("End time must be later than start time.");
            return;
        }

        const schedules = getSchedules();

        const newSchedule = {
            id: "schedule_" + Date.now(),
            subject: subject,
            days: selectedDays,
            startTime: startTime,
            endTime: endTime,
            location: location,
            createdAt: new Date().toISOString()
        };

        schedules.push(newSchedule);

        saveSchedules(schedules);

        scheduleForm.reset();

        dayDropdownOptions
            .querySelectorAll('input[name="day"]')
            .forEach(function (checkbox) {
                checkbox.checked = false;
            });

        updateSelectedDaysText();

        dayDropdownOptions.hidden = true;
        dayDropdownButton.setAttribute("aria-expanded", "false");

        renderTimetable();

        alert("Schedule successfully added!");
    });

    // Delete schedule

    weeklyTimetable.addEventListener("click", function (event) {
        const deleteButton = event.target.closest("[data-delete-schedule]");

        if (!deleteButton) return;

        const scheduleId = deleteButton.dataset.deleteSchedule;

        if (!confirm("Are you sure you want to delete this schedule?")) {
            return;
        }

        const updatedSchedules = getSchedules().filter(function (schedule) {
            return String(schedule.id) !== scheduleId;
        });

        saveSchedules(updatedSchedules);
        renderTimetable();
    });

    updateSelectedDaysText();
    renderTimetable();

});
document.addEventListener("DOMContentLoaded", function () {

    const ST = window.StudyMate;

    const scheduleForm = document.getElementById("scheduleForm");
    const scheduleTypeSelect = document.getElementById("scheduleType");
    const dayDropdownButton = document.getElementById("dayDropdownButton");
    const dayDropdownOptions = document.getElementById("dayDropdownOptions");
    const selectedDaysText = document.getElementById("selectedDaysText");
    const dayMultiSelect = document.getElementById("dayMultiSelect");
    const classTimetable = document.getElementById("classTimetable");
    const studyTimetable = document.getElementById("studyTimetable");

    const scheduleDays = [
        "Monday",
        "Tuesday",
        "Wednesday",
        "Thursday",
        "Friday",
        "Saturday",
        "Sunday"
    ];

    if (!ST || !scheduleForm || !classTimetable || !studyTimetable) {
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
            selectedDaysText.textContent = "Select days";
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

    function getScheduleType(schedule) {
        return schedule && schedule.type === "Study" ? "Study" : "Class";
    }

    function buildTableHTML(schedules, options) {
        let rowsHTML = "";
        let hasEntry = false;

        scheduleDays.forEach(function (day) {
            schedules.forEach(function (schedule) {
                const days = Array.isArray(schedule.days)
                    ? schedule.days
                    : schedule.day
                        ? [schedule.day]
                        : [];

                if (!days.includes(day)) return;

                hasEntry = true;

                const placeValue = schedule.location
                    ? escapeHTML(schedule.location)
                    : escapeHTML(options.defaultLocation);

                rowsHTML += `
                    <tr>
                        <td>${day}</td>
                        <td>${escapeHTML(schedule.subject)}</td>
                        <td>
                            ${formatTime(schedule.startTime)}
                            -
                            ${formatTime(schedule.endTime)}
                        </td>
                        <td>${placeValue}</td>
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

        if (!hasEntry) {
            return `
                <div class="empty-state">
                    <h3>${escapeHTML(options.emptyTitle)}</h3>
                    <p>${escapeHTML(options.emptyMessage)}</p>
                </div>
            `;
        }

        return `
            <div class="schedule-table-wrapper">
                <table class="schedule-table">
                    <thead>
                        <tr>
                            <th>Day</th>
                            <th>${escapeHTML(options.activityHeader)}</th>
                            <th>Time</th>
                            <th>${escapeHTML(options.locationHeader)}</th>
                            <th>Action</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${rowsHTML}
                    </tbody>
                </table>
            </div>
        `;
    }

    function renderTimetables() {
        const schedules = getSchedules();
        const safeList = Array.isArray(schedules) ? schedules : [];

        const classSchedules = safeList.filter(function (item) {
            return getScheduleType(item) === "Class";
        });

        const studySchedules = safeList.filter(function (item) {
            return getScheduleType(item) === "Study";
        });

        classTimetable.innerHTML = buildTableHTML(classSchedules, {
            activityHeader: "Subject",
            locationHeader: "Room",
            defaultLocation: "—",
            emptyTitle: "No class schedule yet",
            emptyMessage: "Add a Class Schedule entry above to see your subjects and rooms."
        });

        studyTimetable.innerHTML = buildTableHTML(studySchedules, {
            activityHeader: "Study Activity",
            locationHeader: "Study Place / Note",
            defaultLocation: "Self-Study",
            emptyTitle: "No study schedule yet",
            emptyMessage: "Select \"Study Schedule\" above to plan your personal study hours."
        });
    }

    function handleScheduleDelete(event) {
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
        renderTimetables();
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

        const type = scheduleTypeSelect && scheduleTypeSelect.value === "Study"
            ? "Study"
            : "Class";
        const subject = document.getElementById("scheduleSubject").value.trim();
        const startTime = document.getElementById("scheduleStartTime").value;
        const endTime = document.getElementById("scheduleEndTime").value;
        const location = document.getElementById("scheduleLocation").value.trim();

        const selectedDays = getSelectedDays();

        if (selectedDays.length === 0) {
            alert("Please select at least one day.");
            return;
        }

        if (!subject) {
            alert("Please enter a subject or study activity.");
            return;
        }

        if (startTime >= endTime) {
            alert("End time must be later than start time.");
            return;
        }

        const schedules = getSchedules();

        const newSchedule = {
            id: "schedule_" + Date.now(),
            type: type,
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
        if (scheduleTypeSelect) {
            scheduleTypeSelect.value = type;
            scheduleTypeSelect.dispatchEvent(new Event("change"));
        }

        dayDropdownOptions
            .querySelectorAll('input[name="day"]')
            .forEach(function (checkbox) {
                checkbox.checked = false;
            });

        updateSelectedDaysText();

        dayDropdownOptions.hidden = true;
        dayDropdownButton.setAttribute("aria-expanded", "false");

        renderTimetables();

        alert(
            type === "Study"
                ? "Study schedule successfully added!"
                : "Class schedule successfully added!"
        );
    });

    classTimetable.addEventListener("click", handleScheduleDelete);
    studyTimetable.addEventListener("click", handleScheduleDelete);

    updateSelectedDaysText();
    renderTimetables();

});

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

    function getUserData(key, fallback = []) {
        const user = getData("studyMateCurrentUser", null);

        if (!user || !user.email) return fallback;

        const storageKey = key + "_" +
            encodeURIComponent(user.email.toLowerCase());

        const data = getData(storageKey, fallback);

        return Array.isArray(data) ? data : fallback;
    }

    function saveUserData(key, data) {
        const user = getData("studyMateCurrentUser", null);

        if (!user || !user.email) return false;

        const storageKey = key + "_" +
            encodeURIComponent(user.email.toLowerCase());

        try {
            localStorage.setItem(storageKey, JSON.stringify(data));
            return true;
        } catch (error) {
            console.error("Storage error:", error);
            return false;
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

    const subjectsLogin = document.querySelector("#subjectsLogin");
    const subjectsEmpty = document.querySelector("#subjectsEmpty");
    const subjectsContent = document.querySelector("#subjectsContent");

    const subjectGrid = document.querySelector("#subjectGrid");
    const subjectListSection = document.querySelector("#subjectListSection");

    const subjectDetails = document.querySelector("#subjectDetails");
    const selectedSubjectName = document.querySelector("#selectedSubjectName");
    const selectedSubjectCount = document.querySelector("#selectedSubjectCount");
    const subjectFiles = document.querySelector("#subjectFiles");

    const backToSubjects = document.querySelector("#backToSubjects");
    const subjectReviewerLink = document.querySelector("#subjectReviewerLink");

    const user = getData("studyMateCurrentUser", null);

    if (!user || !user.email) {
        subjectsLogin.hidden = false;
        return;
    }

    const DB_NAME = "StudyMateMaterialsDB";
    const STORE_NAME = "materials";

    let files = [];
    let savedSubjects = [];
    let subjects = [];
    let currentSubject = "";

    function loadSubjectsData() {
        files = getUserData("studyMateFiles", []);
        savedSubjects = getUserData("studyMateSubjects", []);

        subjects = [...savedSubjects];

        files.forEach(function (file) {
            const subjectName = file.subject || "Uncategorized";

            const exists = subjects.some(function (subject) {
                return subject.toLowerCase() === subjectName.toLowerCase();
            });

            if (!exists) {
                subjects.push(subjectName);
            }
        });
    }

    function openDatabase() {
        return new Promise(function (resolve, reject) {
            const request = indexedDB.open(DB_NAME, 1);

            request.onsuccess = function () {
                resolve(request.result);
            };

            request.onerror = function () {
                reject(request.error);
            };
        });
    }

    function getFileBlob(fileId) {
        return openDatabase().then(function (database) {
            return new Promise(function (resolve, reject) {

                const transaction = database.transaction(
                    STORE_NAME,
                    "readonly"
                );

                const store = transaction.objectStore(STORE_NAME);
                const request = store.get(fileId);

                request.onsuccess = function () {
                    const result = request.result;
                    database.close();

                    resolve(result ? result.blob : null);
                };

                request.onerror = function () {
                    database.close();
                    reject(request.error);
                };

            });
        });
    }

    function deleteFileBlob(fileId) {
        if (!fileId) return Promise.resolve();

        return openDatabase().then(function (database) {
            return new Promise(function (resolve, reject) {

                const transaction = database.transaction(
                    STORE_NAME,
                    "readwrite"
                );

                transaction.objectStore(STORE_NAME).delete(fileId);

                transaction.oncomplete = function () {
                    database.close();
                    resolve();
                };

                transaction.onerror = function () {
                    database.close();
                    reject(transaction.error);
                };

                transaction.onabort = function () {
                    database.close();
                    reject(transaction.error);
                };

            });
        });
    }

    function updatePage() {
        loadSubjectsData();

        if (!subjects.length) {
            subjectsContent.hidden = true;
            subjectsEmpty.hidden = false;
            subjectDetails.hidden = true;
            subjectListSection.hidden = false;
            return;
        }

        subjectsEmpty.hidden = true;
        subjectsContent.hidden = false;

        renderSubjects();
    }

    function renderSubjects() {
        subjectGrid.innerHTML = "";

        subjects.forEach(function (subject) {

            const subjectMaterials = files.filter(function (file) {
                return (file.subject || "Uncategorized").toLowerCase() ===
                    subject.toLowerCase();
            });

            const card = document.createElement("article");
            card.className = "subject-card";

            const icon = document.createElement("div");
            icon.className = "subject-icon";
            icon.textContent = "📘";

            const details = document.createElement("div");
            details.className = "subject-details";

            const heading = document.createElement("h3");
            heading.textContent = subject;

            const count = document.createElement("p");
            count.textContent = subjectMaterials.length +
                (subjectMaterials.length === 1 ? " material" : " materials");

            const openButton = document.createElement("button");
            openButton.type = "button";
            openButton.className = "btn btn-primary btn-sm";
            openButton.textContent = "View Subject";
            openButton.dataset.subject = subject;

            details.appendChild(heading);
            details.appendChild(count);

            card.appendChild(icon);
            card.appendChild(details);
            card.appendChild(openButton);

            subjectGrid.appendChild(card);

        });
    }

    function openSubject(subject) {
        currentSubject = subject;

        const subjectMaterials = files.filter(function (file) {
            return (file.subject || "Uncategorized").toLowerCase() ===
                subject.toLowerCase();
        });

        subjectListSection.hidden = true;
        subjectDetails.hidden = false;

        selectedSubjectName.textContent = subject;

        selectedSubjectCount.textContent =
            subjectMaterials.length +
            (subjectMaterials.length === 1 ? " material" : " materials");

        subjectReviewerLink.href =
            "reviewer.html?subject=" + encodeURIComponent(subject);

        subjectFiles.innerHTML = "";

        if (!subjectMaterials.length) {
            const emptyItem = document.createElement("li");
            emptyItem.className = "empty-state";
            emptyItem.textContent =
                "No materials uploaded for this subject yet.";

            subjectFiles.appendChild(emptyItem);
            return;
        }

        subjectMaterials.forEach(function (file) {

            const item = document.createElement("li");
            item.className = "file-item";

            const details = document.createElement("div");
            details.className = "file-details";

            const name = document.createElement("strong");
            name.textContent = file.name || "Untitled Material";

            const information = document.createElement("small");

            const uploadedDate = file.uploadedAt
                ? new Date(file.uploadedAt).toLocaleDateString()
                : "Date unavailable";

            information.textContent =
                (file.type || "Study Material") +
                " • Uploaded: " +
                uploadedDate;

            const actions = document.createElement("div");
            actions.className = "file-actions";

            const openButton = document.createElement("button");
            openButton.type = "button";
            openButton.textContent = "Open";
            openButton.dataset.openFile = file.id || "";

            const removeButton = document.createElement("button");
            removeButton.type = "button";
            removeButton.textContent = "Remove";
            removeButton.dataset.removeFile = file.id || "";

            details.appendChild(name);
            details.appendChild(information);

            actions.appendChild(openButton);
            actions.appendChild(removeButton);

            item.appendChild(details);
            item.appendChild(actions);

            subjectFiles.appendChild(item);

        });
    }

    function openMaterial(fileId) {
        if (!fileId) {
            alert("Unable to open this material.");
            return;
        }

        const newTab = window.open("about:blank", "_blank");

        if (!newTab) {
            alert("Please allow pop-ups to open your study material.");
            return;
        }

        getFileBlob(fileId)
            .then(function (blob) {

                if (!blob) {
                    newTab.close();
                    alert("File not found. Please upload the material again.");
                    return;
                }

                const fileURL = URL.createObjectURL(blob);

                newTab.location.href = fileURL;

                setTimeout(function () {
                    URL.revokeObjectURL(fileURL);
                }, 60000);

            })
            .catch(function (error) {
                console.error("Open file error:", error);
                newTab.close();
                alert("Unable to open this material.");
            });
    }

    function removeMaterial(fileId) {
        const file = files.find(function (item) {
            return item.id === fileId;
        });

        if (!file) return;

        const confirmed = confirm(
            "Are you sure you want to remove " +
            file.name +
            "?"
        );

        if (!confirmed) return;

        deleteFileBlob(fileId)
            .then(function () {

                const updatedFiles = files.filter(function (item) {
                    return item.id !== fileId;
                });

                const saved = saveUserData("studyMateFiles", updatedFiles);

                if (!saved) {
                    alert("Unable to update your materials list.");
                    return;
                }

                files = updatedFiles;

                openSubject(currentSubject);
                renderSubjects();

                alert("Material removed successfully.");

            })
            .catch(function (error) {
                console.error("Remove file error:", error);
                alert("Unable to remove this material.");
            });
    }

    subjectGrid.addEventListener("click", function (event) {

        const button = event.target.closest("[data-subject]");

        if (!button) return;

        openSubject(button.dataset.subject);

    });

    subjectFiles.addEventListener("click", function (event) {

        const openButton = event.target.closest("[data-open-file]");
        const removeButton = event.target.closest("[data-remove-file]");

        if (openButton) {
            openMaterial(openButton.dataset.openFile);
        }

        if (removeButton) {
            removeMaterial(removeButton.dataset.removeFile);
        }

    });

    backToSubjects.addEventListener("click", function () {
        subjectDetails.hidden = true;
        subjectListSection.hidden = false;
        currentSubject = "";
        updatePage();
    });

    updatePage();

});
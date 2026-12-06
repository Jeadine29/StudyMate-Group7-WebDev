document.addEventListener("DOMContentLoaded", function () {

    const STUDYMATE = window.StudyMate;

    const uploadForm = document.querySelector("#uploadForm");
    const fileInput = document.querySelector("#material");
    const uploadedFilesContainer = document.querySelector("#uploadedFiles");
    const subjectSelect = document.querySelector("#subjectSelect");
    const newSubjectContainer = document.querySelector("#newSubjectContainer");
    const newSubjectInput = document.querySelector("#newSubject");
    const uploadStatus = document.querySelector("#uploadStatus");

    const MAX_FILE_SIZE = 20 * 1024 * 1024;
    const DB_NAME = "StudyMateMaterialsDB";
    const STORE_NAME = "materials";

    const SUPPORTED_EXTENSIONS = [
        "txt", "md", "pdf", "docx", "doc",
        "pptx", "ppt", "xls", "xlsx", "csv",
        "jpg", "jpeg", "png", "webp", "rtf",
        "mp4", "mov", "webm"
    ];

    if (!STUDYMATE) {
        console.error("StudyMate is not available.");
        return;
    }

    let activeFileURLs = [];

    function getSubjects() {
        const subjects = STUDYMATE.getUserData("studyMateSubjects", []);
        return Array.isArray(subjects) ? subjects : [];
    }

    function saveSubjects(subjects) {
        return STUDYMATE.saveUserData("studyMateSubjects", subjects);
    }

    function getUploadedFiles() {
        const files = STUDYMATE.getUserData("studyMateFiles", []);
        return Array.isArray(files) ? files : [];
    }

    function saveUploadedFiles(files) {
        return STUDYMATE.saveUserData("studyMateFiles", files);
    }

    function showStatus(message, isError = false) {
        if (!uploadStatus) return;

        uploadStatus.textContent = message;
        uploadStatus.style.color = isError ? "red" : "green";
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

            request.onupgradeneeded = function () {
                const database = request.result;

                if (!database.objectStoreNames.contains(STORE_NAME)) {
                    database.createObjectStore(STORE_NAME, {
                        keyPath: "id"
                    });
                }
            };
        });
    }

    async function saveActualFile(file, id) {
        const database = await openDatabase();

        return new Promise(function (resolve, reject) {
            const transaction = database.transaction(STORE_NAME, "readwrite");

            transaction.objectStore(STORE_NAME).put({
                id: id,
                name: file.name,
                type: file.type,
                blob: file,
                uploadedAt: new Date().toISOString()
            });

            transaction.oncomplete = function () {
                database.close();
                resolve(true);
            };

            transaction.onerror = function () {
                database.close();
                reject(transaction.error);
            };
        });
    }

    async function getActualFile(id) {
        const database = await openDatabase();

        return new Promise(function (resolve, reject) {
            const transaction = database.transaction(STORE_NAME, "readonly");
            const request = transaction.objectStore(STORE_NAME).get(id);

            request.onsuccess = function () {
                database.close();
                resolve(request.result || null);
            };

            request.onerror = function () {
                database.close();
                reject(request.error);
            };
        });
    }

    async function deleteActualFile(id) {
        const database = await openDatabase();

        return new Promise(function (resolve, reject) {
            const transaction = database.transaction(STORE_NAME, "readwrite");

            transaction.objectStore(STORE_NAME).delete(id);

            transaction.oncomplete = function () {
                database.close();
                resolve(true);
            };

            transaction.onerror = function () {
                database.close();
                reject(transaction.error);
            };
        });
    }

    function createFileId(file) {
        const user = STUDYMATE.getCurrentUser();

        return [
            user.email.toLowerCase(),
            file.name,
            file.size,
            file.lastModified
        ].join("_");
    }

    function renderSubjectOptions() {
        const subjects = getSubjects();

        subjectSelect.innerHTML = `
            <option value="">Choose a subject</option>
        `;

        subjects.forEach(function (subject) {
            const option = document.createElement("option");
            option.value = subject;
            option.textContent = subject;
            subjectSelect.appendChild(option);
        });

        const addOption = document.createElement("option");
        addOption.value = "__add_new__";
        addOption.textContent = "+ Add New Subject";

        subjectSelect.appendChild(addOption);
    }

    function getSelectedSubject() {
        if (subjectSelect.value === "__add_new__") {
            return newSubjectInput.value.trim();
        }

        return subjectSelect.value;
    }

    function addSubject(subject) {
        const subjects = getSubjects();

        const existing = subjects.some(function (item) {
            return item.toLowerCase() === subject.toLowerCase();
        });

        if (!existing) {
            subjects.push(subject);
            saveSubjects(subjects);
        }
    }

    subjectSelect.addEventListener("change", function () {
        const addingNew = subjectSelect.value === "__add_new__";

        newSubjectContainer.hidden = !addingNew;
        newSubjectInput.required = addingNew;

        if (addingNew) {
            newSubjectInput.focus();
        }
    });

    async function uploadFiles() {
        const selectedFiles = Array.from(fileInput.files);

        if (!selectedFiles.length) {
            showStatus("Please select at least one file.", true);
            return;
        }

        const subject = getSelectedSubject();

        if (!subject) {
            showStatus("Please select or enter a subject.", true);
            return;
        }

        if (subject === "__add_new__") {
            showStatus("Please enter a valid subject name.", true);
            return;
        }

        addSubject(subject);

        let uploadedCount = 0;

        for (const file of selectedFiles) {

            const extension = file.name.split(".").pop().toLowerCase();

            if (!SUPPORTED_EXTENSIONS.includes(extension)) {
                showStatus("Unsupported file: " + file.name, true);
                continue;
            }

            if (file.size > MAX_FILE_SIZE) {
                showStatus(file.name + " exceeds the 5MB limit.", true);
                continue;
            }

            const id = createFileId(file);
            const existingFiles = getUploadedFiles();

            if (existingFiles.some(function (item) {
                return item.id === id;
            })) {
                showStatus(file.name + " is already uploaded.", true);
                continue;
            }

            try {
                await saveActualFile(file, id);

                const metadata = {
                    id: id,
                    name: file.name,
                    type: file.type || extension,
                    size: file.size,
                    subject: subject,
                    uploadedAt: new Date().toISOString(),
                    status: "Uploaded"
                };

                existingFiles.push(metadata);

                if (!saveUploadedFiles(existingFiles)) {
                    throw new Error("Unable to save file information.");
                }

                uploadedCount++;

            } catch (error) {
                console.error(error);
                showStatus("Unable to upload " + file.name, true);
            }
        }

        fileInput.value = "";
        renderUploadedFiles();
        renderSubjectOptions();

        if (uploadedCount > 0) {
            showStatus(uploadedCount + " material(s) uploaded successfully.");
        }
    }

    function formatSize(size) {
        if (size < 1024) return size + " B";
        if (size < 1024 * 1024) return (size / 1024).toFixed(1) + " KB";

        return (size / (1024 * 1024)).toFixed(2) + " MB";
    }

    function renderUploadedFiles() {
        const files = getUploadedFiles();

        uploadedFilesContainer.innerHTML = "";

        if (!files.length) {
            uploadedFilesContainer.innerHTML = `
                <p>No uploaded materials yet.</p>
            `;
            return;
        }

        files.slice().reverse().forEach(function (file) {
            const item = document.createElement("div");
            item.className = "file-item";

            const details = document.createElement("div");

            const name = document.createElement("strong");
            name.textContent = file.name;

            const info = document.createElement("small");
            info.textContent =
                (file.subject || "Uncategorized") +
                " | " + formatSize(file.size);

            details.appendChild(name);
            details.appendChild(document.createElement("br"));
            details.appendChild(info);

            const openButton = document.createElement("button");
            openButton.type = "button";
            openButton.textContent = "Open";
            openButton.dataset.openId = file.id;

            const removeButton = document.createElement("button");
            removeButton.type = "button";
            removeButton.textContent = "Remove";
            removeButton.dataset.removeId = file.id;

            const actions = document.createElement("div");
            actions.className = "subject-actions";

            actions.appendChild(openButton);
            actions.appendChild(removeButton);

            item.appendChild(details);
            item.appendChild(actions);

            uploadedFilesContainer.appendChild(item);
        });
    }

    async function openFile(id) {
        try {
            const file = await getActualFile(id);

            if (!file) {
                showStatus("File not found.", true);
                return;
            }

            const blobURL = URL.createObjectURL(file.blob);
            activeFileURLs.push(blobURL);

            window.open(blobURL, "_blank");

        } catch (error) {
            console.error(error);
            showStatus("Unable to open this material.", true);
        }
    }

    uploadedFilesContainer.addEventListener("click", async function (event) {

        const removeButton = event.target.closest("[data-remove-id]");

        if (removeButton) {
            const fileId = removeButton.dataset.removeId;

            if (!confirm("Are you sure you want to remove this material?")) {
                return;
            }

            removeButton.disabled = true;
            removeButton.textContent = "Removing...";

            try {
                await deleteActualFile(fileId);

                const updatedFiles = getUploadedFiles().filter(function (file) {
                    return file.id !== fileId;
                });

                saveUploadedFiles(updatedFiles);

                renderUploadedFiles();
                showStatus("Material removed successfully.");

            } catch (error) {
                console.error(error);
                showStatus("Unable to remove this material.", true);
            }

            return;
        }

        const openButton = event.target.closest("[data-open-id]");

        if (openButton) {
            openFile(openButton.dataset.openId);
        }
    });

    uploadForm.addEventListener("submit", function (event) {
        event.preventDefault();
        uploadFiles();
    });

    window.addEventListener("beforeunload", function () {
        activeFileURLs.forEach(function (url) {
            URL.revokeObjectURL(url);
        });
    });

    const currentUser = STUDYMATE.getCurrentUser();

    if (!currentUser) {
        window.location.href = "../index.html";
        return;
    }

    renderSubjectOptions();
    renderUploadedFiles();

});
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

    const quizEmpty = document.querySelector("#quizEmpty");
    const quizAvailable = document.querySelector("#quizAvailable");
    const quizMaterials = document.querySelector("#quizMaterials");
    const quizPreview = document.querySelector("#quizPreview");
    const previewName = document.querySelector("#selectedMaterialName");
    const previewStatus = document.querySelector("#selectedMaterialStatus");
    const previewContent = document.querySelector("#quizPreviewContent");
    const closePreview = document.querySelector("#closeQuizPreview");

    function renderMaterials() {
        if (!quizMaterials) return;

        const files = getUserData("studyMateFiles", []);

        if (!files.length) {
            quizEmpty.hidden = false;
            quizAvailable.hidden = true;
            quizPreview.hidden = true;
            return;
        }

        quizEmpty.hidden = true;
        quizAvailable.hidden = false;

        quizMaterials.innerHTML = files.map(function (file, index) {
            return `
                <article class="material-card">
                    <div class="material-icon">📄</div>

                    <div class="material-info">
                        <h3>${escapeHTML(file.name || "Untitled Material")}</h3>
                        <p>${escapeHTML(file.type || "Study Material")}</p>
                        <small>${escapeHTML(file.status || "Uploaded")}</small>
                    </div>

                    <button
                        type="button"
                        class="button"
                        data-preview-material="${index}"
                    >
                        View Material
                    </button>
                </article>
            `;
        }).join("");
    }

    function showMaterial(index) {
        const files = getUserData("studyMateFiles", []);
        const file = files[index];

        if (!file) return;

        previewName.textContent = file.name || "Untitled Material";
        previewStatus.textContent = file.status || "Uploaded material";

        if (file.content) {
            previewContent.innerHTML = `
                <pre class="material-text">${escapeHTML(file.content)}</pre>
            `;
        } else {
            previewContent.innerHTML = `
                <div class="empty-state">
                    <h3>No extracted text available</h3>
                    <p>
                        ${escapeHTML(file.status || "This file does not contain readable text.")}
                    </p>
                </div>
            `;
        }

        quizPreview.hidden = false;
        quizAvailable.hidden = true;

        quizPreview.scrollIntoView({
            behavior: "smooth",
            block: "start"
        });
    }

    if (quizMaterials) {
        quizMaterials.addEventListener("click", function (event) {
            const button = event.target.closest("[data-preview-material]");

            if (!button) return;

            showMaterial(Number(button.dataset.previewMaterial));
        });
    }

    if (closePreview) {
        closePreview.addEventListener("click", function () {
            quizPreview.hidden = true;
            quizAvailable.hidden = false;
        });
    }

    renderMaterials();

});
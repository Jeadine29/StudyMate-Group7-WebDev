document.addEventListener("DOMContentLoaded", function () {

    const STUDYMATE = window.StudyMate;

    const subjectSelect = document.querySelector("#reviewerSubject");
    const materialSelect = document.querySelector("#reviewerMaterial");
    const generateButton = document.querySelector("#generateReviewer");
    const reviewerResult = document.querySelector("#reviewerResult");

    const DB_NAME = "StudyMateMaterialsDB";
    const STORE_NAME = "materials";

    const API_BASE_URL = "https://studymate-group7-webdev.onrender.com";

    if (
        !STUDYMATE ||
        !subjectSelect ||
        !materialSelect ||
        !generateButton ||
        !reviewerResult
    ) {
        console.error("Reviewer page elements or StudyMate are missing.");
        return;
    }

    const currentUser = STUDYMATE.getCurrentUser();

    if (!currentUser || !currentUser.email) {
        window.location.href = "../index.html";
        return;
    }

    const reviewerStorageKey =
        "studyMateReviewer_" + currentUser.email.toLowerCase();
    const activeFlashcardMaterialKey =
        "studyMateActiveFlashcardMaterial_" + currentUser.email.toLowerCase();

    let generatedReviewer = null;

    const statusMessage = document.createElement("p");
    statusMessage.className = "reviewer-status";
    statusMessage.setAttribute("role", "status");
    reviewerResult.parentNode.insertBefore(statusMessage, reviewerResult);

    function showStatus(message, isError = false) {
        statusMessage.textContent = message;
        statusMessage.style.color = isError ? "#dc3545" : "#6c5ce7";
    }

    function notify(options) {
        if (typeof STUDYMATE.showCenterModal === "function") {
            STUDYMATE.showCenterModal(options);
        } else {
            alert(options.message || "");
        }
    }

    function getUploadedFiles() {
        const files = STUDYMATE.getUserData("studyMateFiles", []);
        return Array.isArray(files) ? files : [];
    }

    function getSavedReviewers() {
        try {
            const saved = JSON.parse(
                localStorage.getItem(reviewerStorageKey) || "[]"
            );

            return Array.isArray(saved) ? saved : [];

        } catch (error) {
            console.error(error);
            return [];
        }
    }

    function saveReviewer(reviewer, fileId) {
        const savedReviewers = getSavedReviewers();

        const reviewerToSave = {
            ...reviewer,
            fileId: fileId,
            generatedAt: new Date().toISOString()
        };

        const existingIndex = savedReviewers.findIndex(function (item) {
            return item.fileId === fileId;
        });

        if (existingIndex !== -1) {
            savedReviewers[existingIndex] = reviewerToSave;
        } else {
            savedReviewers.push(reviewerToSave);
        }

        try {
            localStorage.setItem(
                reviewerStorageKey,
                JSON.stringify(savedReviewers)
            );

        } catch (error) {
            console.error(error);
            throw new Error("Unable to save reviewer in browser storage.");
        }

        return reviewerToSave;
    }

    function openReviewerFlashcards(reviewer) {
        try {
            localStorage.setItem(
                activeFlashcardMaterialKey,
                JSON.stringify({
                    fileId: reviewer.fileId || "",
                    title: reviewer.title || "Untitled Reviewer",
                    subject: reviewer.subject || "General",
                    fileName: reviewer.fileName || "Uploaded lesson"
                })
            );
        } catch (error) {
            console.error("Unable to set active flashcard material:", error);
        }

        window.location.href = "flashcards.html";
    }

    function addTextElement(parent, tag, text, className) {
        const element = document.createElement(tag);

        element.textContent = text || "";

        if (className) {
            element.className = className;
        }

        parent.appendChild(element);

        return element;
    }

    function getSubjects() {
        const savedSubjects = STUDYMATE.getUserData(
            "studyMateSubjects",
            []
        );

        const subjects = Array.isArray(savedSubjects)
            ? [...savedSubjects]
            : [];

        getUploadedFiles().forEach(function (file) {
            const subject = file.subject || "Uncategorized";

            const exists = subjects.some(function (item) {
                return item.toLowerCase() === subject.toLowerCase();
            });

            if (!exists) {
                subjects.push(subject);
            }
        });

        return subjects;
    }

    function renderSubjects() {
        const subjects = getSubjects();

        subjectSelect.innerHTML =
            '<option value="">Select a subject</option>';

        subjects.forEach(function (subject) {
            const option = document.createElement("option");

            option.value = subject;
            option.textContent = subject;

            subjectSelect.appendChild(option);
        });

        const params = new URLSearchParams(window.location.search);
        const selectedSubject = params.get("subject");

        if (selectedSubject) {
            const matchingSubject = subjects.find(function (subject) {
                return subject.toLowerCase() ===
                    selectedSubject.toLowerCase();
            });

            if (matchingSubject) {
                subjectSelect.value = matchingSubject;
                renderMaterials(matchingSubject);
            }
        }
    }

    function renderMaterials(subject) {
        const subjectFiles = getUploadedFiles().filter(function (file) {
            return (file.subject || "Uncategorized").toLowerCase() ===
                subject.toLowerCase();
        });

        materialSelect.innerHTML =
            '<option value="">Select a learning material</option>';

        subjectFiles.forEach(function (file) {
            const option = document.createElement("option");

            option.value = file.id;
            option.textContent = file.name || "Untitled Material";

            materialSelect.appendChild(option);
        });

        if (!subjectFiles.length) {
            materialSelect.innerHTML =
                '<option value="">No materials available</option>';
        }

        materialSelect.disabled = !subjectFiles.length;
        generateButton.disabled = true;

        generatedReviewer = null;
        reviewerResult.innerHTML = "";
        showStatus("");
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

    async function getActualFile(fileId) {
        const database = await openDatabase();

        return new Promise(function (resolve, reject) {
            const transaction = database.transaction(
                STORE_NAME,
                "readonly"
            );

            const request = transaction.objectStore(STORE_NAME).get(fileId);

            request.onsuccess = function () {
                const result = request.result;

                database.close();
                resolve(result || null);
            };

            request.onerror = function () {
                database.close();
                reject(request.error);
            };
        });
    }

    function cleanText(text) {
        return String(text)
            .replace(/\r/g, "\n")
            .replace(/\u00a0/g, " ")
            .replace(/[ \t]+/g, " ")
            .replace(/\n{3,}/g, "\n\n")
            .trim();
    }

    async function extractPDF(blob) {
        if (!window.pdfjsLib) {
            throw new Error("PDF reader library is not loaded.");
        }

        const buffer = await blob.arrayBuffer();

        const pdf = await window.pdfjsLib.getDocument({
            data: new Uint8Array(buffer)
        }).promise;

        let fullText = "";

        for (
            let pageNumber = 1;
            pageNumber <= pdf.numPages;
            pageNumber++
        ) {
            const page = await pdf.getPage(pageNumber);
            const content = await page.getTextContent();

            const items = content.items
                .filter(item => item.str && item.str.trim())
                .map(item => ({
                    text: item.str.trim(),
                    x: item.transform[4],
                    y: item.transform[5]
                }))
                .sort(function (a, b) {
                    if (Math.abs(a.y - b.y) > 3) {
                        return b.y - a.y;
                    }

                    return a.x - b.x;
                });

            const lines = [];

            items.forEach(function (item) {
                let line = lines.find(function (existing) {
                    return Math.abs(existing.y - item.y) <= 3;
                });

                if (!line) {
                    line = {
                        y: item.y,
                        items: []
                    };

                    lines.push(line);
                }

                line.items.push(item);
            });

            lines.sort((a, b) => b.y - a.y);

            lines.forEach(function (line) {
                line.items.sort((a, b) => a.x - b.x);

                fullText += line.items
                    .map(item => item.text)
                    .join(" ") + "\n";
            });

            fullText += "\n";
        }

        return cleanText(fullText);
    }

    async function extractDOCX(blob) {
        if (!window.mammoth) {
            throw new Error("Word reader library is not loaded.");
        }

        const buffer = await blob.arrayBuffer();

        const result = await window.mammoth.extractRawText({
            arrayBuffer: buffer
        });

        return cleanText(result.value);
    }

    async function extractText(blob, fileName) {
        const extension = fileName.split(".").pop().toLowerCase();

        if (extension === "pdf") {
            return extractPDF(blob);
        }

        if (extension === "docx") {
            return extractDOCX(blob);
        }

        if (["txt", "md", "csv"].includes(extension)) {
            return cleanText(await blob.text());
        }

        if (extension === "rtf") {
            const text = await blob.text();

            return cleanText(
                text
                    .replace(/\\par[d]?/g, "\n")
                    .replace(/\\'[0-9a-f]{2}/gi, " ")
                    .replace(/\\[a-z]+-?\d*\*? ?/gi, " ")
                    .replace(/[{}]/g, "")
            );
        }

        throw new Error(
            "Unsupported format. Use PDF, DOCX, TXT, MD, CSV, or RTF."
        );
    }

    function normalizeReviewer(data, file, subject, lesson) {

        const sections = [];

        sections.push({
            heading: "Learning Objectives",
            content: data.learningObjectives || []
        });

        (data.mainTopics || []).forEach(function (topic) {

            const content = [];

            content.push("Explanation: " + topic.explanation);

            (topic.keyIdeas || []).forEach(function (idea) {
                content.push("- " + idea);
            });

            if (topic.example) {
                content.push("Example: " + topic.example);
            }

            if (topic.exampleExplanation) {
                content.push(
                    "Example Explanation: " + topic.exampleExplanation
                );
            }

            sections.push({
                heading: topic.heading,
                content: content
            });
        });

        if (data.commonMistakes && data.commonMistakes.length) {
            sections.push({
                heading: "Common Mistakes to Avoid",
                content: data.commonMistakes
            });
        }

        if (data.practiceQuestions && data.practiceQuestions.length) {
            sections.push({
                heading: "Practice Questions",
                content: data.practiceQuestions.map(function (item, index) {
                    return (index + 1) + ". " + item.question;
                })
            });

            sections.push({
                heading: "Answer Key with Explanations",
                content: data.practiceQuestions.map(function (item, index) {
                    return (
                        (index + 1) + ". Answer: " + item.answer +
                        "\nExplanation: " + item.explanation
                    );
                })
            });
        }

        if (data.quickRecap && data.quickRecap.length) {
            sections.push({
                heading: "Quick Recap",
                content: data.quickRecap
            });
        }

        return {
            title: file.name.replace(/\.[^/.]+$/, ""),
            subject: subject,
            fileName: file.name,
            summary: data.lessonOverview,
            learningObjectives: data.learningObjectives || [],
            keyPoints: (data.mainTopics || []).flatMap(function (topic) {
                return topic.keyIdeas || [];
            }),
            definitions: (data.keyTerms || []).map(function (item) {
                return {
                    term: item.term,
                    meaning: item.definition
                };
            }),
            sections: sections,
            practiceQuestions: data.practiceQuestions || [],
            lesson: lesson,
            generatedBy: "Gemini AI"
        };
    }

    function renderList(parent, items) {
        if (!items || !items.length) return;

        const list = document.createElement("ul");
        list.className = "reviewer-list";

        items.forEach(function (item) {
            addTextElement(list, "li", item);
        });

        parent.appendChild(list);
    }

    function renderSectionContent(section) {
        const container = document.createElement("div");

        container.className = "reviewer-section-content";

        (section.content || []).forEach(function (line) {
            const text = String(line).trim();

            if (!text) return;

            if (/^-\s+/.test(text)) {
                const existingList = container.querySelector("ul");

                const list = existingList || document.createElement("ul");

                list.className = "reviewer-list";

                if (!existingList) {
                    container.appendChild(list);
                }

                addTextElement(
                    list,
                    "li",
                    text.replace(/^-\s+/, "")
                );

                return;
            }

            if (/^(Example:|Example Explanation:)/i.test(text)) {
                addTextElement(
                    container,
                    "p",
                    text,
                    "reviewer-example"
                );

                return;
            }

            if (
                /^(#include|int main|int |double |float |char |bool |if\s*\(|else|switch\s*\(|case |default:|return |printf|break;)/.test(text)
            ) {
                addTextElement(
                    container,
                    "pre",
                    text,
                    "reviewer-code"
                );

                return;
            }

            addTextElement(
                container,
                "p",
                text,
                "reviewer-paragraph"
            );
        });

        return container;
    }

    function addReviewerBlock(parent, heading, content) {
        if (!content || !content.length) return;

        const section = document.createElement("section");

        section.className = "reviewer-block";

        addTextElement(section, "h3", heading);

        renderList(section, content);

        parent.appendChild(section);
    }

    function displayReviewer(reviewer) {
        reviewerResult.innerHTML = "";

        const card = document.createElement("div");

        card.className = "content-card reviewer-document";

        const header = document.createElement("div");

        header.className = "reviewer-header";

        addTextElement(
            header,
            "p",
            "STUDYMATE • AI STUDY GUIDE",
            "reviewer-eyebrow"
        );

        addTextElement(header, "h2", reviewer.title, "reviewer-title");

        addTextElement(
            header,
            "p",
            reviewer.subject || "Uncategorized",
            "reviewer-subject"
        );

        addTextElement(
            header,
            "p",
            "Based on: " + reviewer.fileName,
            "reviewer-source"
        );

        card.appendChild(header);

        const overview = document.createElement("section");

        overview.className = "reviewer-block";

        addTextElement(overview, "h3", "1. Lesson Overview");

        addTextElement(
            overview,
            "p",
            reviewer.summary,
            "reviewer-summary"
        );

        card.appendChild(overview);

        addReviewerBlock(
            card,
            "2. Learning Objectives",
            reviewer.learningObjectives
        );

        const topics = document.createElement("section");

        topics.className = "reviewer-block";

        addTextElement(topics, "h3", "3. Main Topics and Explanations");

        const topicSections = (reviewer.sections || []).filter(function (section) {
            return ![
                "learning objectives",
                "common mistakes to avoid",
                "practice questions",
                "answer key with explanations",
                "quick recap"
            ].includes(section.heading.toLowerCase());
        });

        topicSections.forEach(function (section) {
            const topicCard = document.createElement("div");

            topicCard.className = "reviewer-topic";

            addTextElement(topicCard, "h4", section.heading);

            topicCard.appendChild(renderSectionContent(section));

            topics.appendChild(topicCard);
        });

        card.appendChild(topics);

        if (reviewer.definitions && reviewer.definitions.length) {
            const terms = document.createElement("section");

            terms.className = "reviewer-block";

            addTextElement(terms, "h3", "4. Key Terms and Definitions");

            const table = document.createElement("table");

            table.className = "reviewer-terms-table";

            const headerRow = document.createElement("tr");

            addTextElement(headerRow, "th", "Term");
            addTextElement(headerRow, "th", "Simple Definition");

            table.appendChild(headerRow);

            reviewer.definitions.forEach(function (item) {
                const row = document.createElement("tr");

                addTextElement(row, "td", item.term);
                addTextElement(row, "td", item.meaning);

                table.appendChild(row);
            });

            terms.appendChild(table);

            card.appendChild(terms);
        }

        const mistakes = reviewer.sections.find(function (section) {
            return /common mistakes/i.test(section.heading);
        });

        if (mistakes) {
            const block = document.createElement("section");

            block.className = "reviewer-block";

            addTextElement(block, "h3", "5. Common Mistakes to Avoid");

            block.appendChild(renderSectionContent(mistakes));

            card.appendChild(block);
        }

        const practice = reviewer.sections.find(function (section) {
            return /practice questions/i.test(section.heading);
        });

        if (practice) {
            const block = document.createElement("section");

            block.className = "reviewer-block";

            addTextElement(block, "h3", "6. Test Your Understanding");

            block.appendChild(renderSectionContent(practice));

            card.appendChild(block);
        }

        const answers = reviewer.sections.find(function (section) {
            return /answer key/i.test(section.heading);
        });

        if (answers) {
            const block = document.createElement("section");

            block.className = "reviewer-block";

            addTextElement(block, "h3", "Practice Answers and Explanations");

            block.appendChild(renderSectionContent(answers));

            card.appendChild(block);
        }

        const recap = reviewer.sections.find(function (section) {
            return /quick recap/i.test(section.heading);
        });

        if (recap) {
            const block = document.createElement("section");

            block.className = "reviewer-block";

            addTextElement(block, "h3", "7. Quick Recap");

            block.appendChild(renderSectionContent(recap));

            card.appendChild(block);
        }

        const downloadButton = document.createElement("button");

        downloadButton.type = "button";
        downloadButton.className = "btn btn-primary reviewer-download";
        downloadButton.textContent = "Download Reviewer PDF";

        downloadButton.addEventListener("click", function () {
            downloadReviewer(reviewer);
        });

        card.appendChild(downloadButton);

        reviewerResult.appendChild(card);

        renderSavedReviewers();
    }

    function renderSavedReviewers() {
        const oldLibrary = document.querySelector("#savedReviewersLibrary");

        if (oldLibrary) {
            oldLibrary.remove();
        }

        const savedReviewers = getSavedReviewers();

        const library = document.createElement("section");

        library.id = "savedReviewersLibrary";
        library.className = "saved-reviewers-library";

        addTextElement(library, "h2", "My Saved Reviewers");

        addTextElement(
            library,
            "p",
            "Your generated reviewers are saved here. Open them anytime or delete them when no longer needed.",
            "saved-reviewers-description"
        );

        if (!savedReviewers.length) {
            const empty = document.createElement("div");

            empty.className = "content-card empty-state";

            addTextElement(empty, "h3", "No saved reviewers yet.");

            addTextElement(
                empty,
                "p",
                "Generate your first reviewer from an uploaded lesson."
            );

            library.appendChild(empty);

        } else {
            const list = document.createElement("div");

            list.className = "saved-reviewers-list";

            savedReviewers.slice().reverse().forEach(function (reviewer) {
                const item = document.createElement("div");

                item.className = "content-card saved-reviewer-card";

                const details = document.createElement("div");

                details.className = "saved-reviewer-details";

                addTextElement(
                    details,
                    "h3",
                    reviewer.title || "Untitled Reviewer"
                );

                addTextElement(
                    details,
                    "p",
                    "Subject: " + (reviewer.subject || "Uncategorized")
                );

                addTextElement(
                    details,
                    "small",
                    "Source: " + (reviewer.fileName || "Unknown file")
                );

                addTextElement(
                    details,
                    "small",
                    "Saved: " + (
                        reviewer.generatedAt
                            ? new Date(reviewer.generatedAt).toLocaleString()
                            : "Previously saved"
                    )
                );

                const actions = document.createElement("div");

                actions.className = "saved-reviewer-actions";
                actions.style.display = "flex";
                actions.style.flexWrap = "wrap";
                actions.style.gap = "10px";
                actions.style.marginTop = "14px";

                const viewButton = document.createElement("button");

                viewButton.type = "button";
                viewButton.className = "btn btn-primary";
                viewButton.textContent = "View Reviewer";

                viewButton.addEventListener("click", function () {
                    displayReviewer(reviewer);

                    reviewerResult.scrollIntoView({
                        behavior: "smooth",
                        block: "start"
                    });
                });

                const flashcardsButton = document.createElement("button");

                flashcardsButton.type = "button";
                flashcardsButton.className = "btn btn-outline";
                flashcardsButton.textContent = "My Flashcards";

                flashcardsButton.addEventListener("click", function () {
                    openReviewerFlashcards(reviewer);
                });

                const deleteButton = document.createElement("button");

                deleteButton.type = "button";
                deleteButton.className = "btn btn-outline";
                deleteButton.textContent = "Delete";

                deleteButton.addEventListener("click", function () {
                    const updated = getSavedReviewers().filter(function (item) {
                        return !(
                            item.fileId === reviewer.fileId &&
                            item.generatedAt === reviewer.generatedAt
                        );
                    });

                    try {
                        localStorage.setItem(
                            reviewerStorageKey,
                            JSON.stringify(updated)
                        );

                        renderSavedReviewers();

                        notify({
                            title: "Reviewer Deleted",
                            message: "Reviewer deleted successfully.",
                            type: "success",
                            buttonText: "OK"
                        });

                    } catch (error) {
                        console.error(error);
                        notify({
                            title: "Delete Failed",
                            message: "Unable to delete this reviewer.",
                            type: "warning",
                            buttonText: "OK"
                        });
                    }
                });

                actions.appendChild(viewButton);
                actions.appendChild(flashcardsButton);
                actions.appendChild(deleteButton);

                item.appendChild(details);
                item.appendChild(actions);

                list.appendChild(item);
            });

            library.appendChild(list);
        }

        reviewerResult.appendChild(library);
    }

    function downloadReviewer(reviewer) {
        if (!window.jspdf || !window.jspdf.jsPDF) {
            notify({
                title: "PDF Unavailable",
                message: "PDF download library is not loaded.",
                type: "warning",
                buttonText: "OK"
            });
            return;
        }

        const { jsPDF } = window.jspdf;

        const pdf = new jsPDF();

        const pageWidth = pdf.internal.pageSize.getWidth();
        const pageHeight = pdf.internal.pageSize.getHeight();

        const margin = 16;
        const maxWidth = pageWidth - margin * 2;

        let y = 20;

        function checkPage(height) {
            if (y + height > pageHeight - margin) {
                pdf.addPage();
                y = 20;
            }
        }

        function addHeading(text, size = 13) {
            checkPage(14);

            pdf.setFont("helvetica", "bold");
            pdf.setFontSize(size);

            const lines = pdf.splitTextToSize(String(text), maxWidth);

            lines.forEach(function (line) {
                checkPage(9);
                pdf.text(line, margin, y);
                y += 7;
            });

            y += 3;
        }

        function addParagraph(text) {
            pdf.setFont("helvetica", "normal");
            pdf.setFontSize(10);

            const lines = pdf.splitTextToSize(
                String(text),
                maxWidth
            );

            lines.forEach(function (line) {
                checkPage(6);
                pdf.text(line, margin, y);
                y += 5;
            });

            y += 2;
        }

        pdf.setTextColor(45, 45, 55);

        addHeading("STUDYMATE • AI STUDY GUIDE", 11);
        addHeading(reviewer.title, 19);

        addParagraph("Subject: " + reviewer.subject);
        addParagraph("Source: " + reviewer.fileName);

        addHeading("1. LESSON OVERVIEW");
        addParagraph(reviewer.summary);

        (reviewer.sections || []).forEach(function (section) {
            addHeading(section.heading);

            (section.content || []).forEach(function (line) {
                addParagraph(line);
            });
        });

        if (reviewer.definitions && reviewer.definitions.length) {
            addHeading("KEY TERMS AND DEFINITIONS");

            reviewer.definitions.forEach(function (item) {
                addParagraph(item.term + ": " + item.meaning);
            });
        }

        const totalPages = pdf.internal.getNumberOfPages();

        for (let page = 1; page <= totalPages; page++) {
            pdf.setPage(page);

            pdf.setFontSize(8);
            pdf.setTextColor(120, 120, 120);

            pdf.text(
                "StudyMate Reviewer | Page " + page + " of " + totalPages,
                pageWidth / 2,
                pageHeight - 8,
                { align: "center" }
            );
        }

        const safeName = reviewer.title.replace(
            /[^a-z0-9-_]/gi,
            "_"
        );

        pdf.save(safeName + "_StudyMate_Reviewer.pdf");
    }

    async function generateAIReviewer(text, file, subject) {
        if (
            API_BASE_URL.includes("YOUR-SERVICE") ||
            !API_BASE_URL.startsWith("https://")
        ) {
            throw new Error(
                "The AI backend URL has not been configured yet."
            );
        }

        const response = await fetch(
            API_BASE_URL + "/api/reviewer",
            {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    lessonText: text,
                    subject: subject,
                    fileName: file.name
                })
            }
        );

        let result;

        try {
            result = await response.json();
        } catch (error) {
            throw new Error("The AI server returned an invalid response.");
        }

        if (!response.ok || !result.success) {
            throw new Error(
                result.error || "AI reviewer generation failed."
            );
        }

        return normalizeReviewer(
            result.reviewer,
            file,
            subject,
            text
        );
    }

    subjectSelect.addEventListener("change", function () {
        if (!subjectSelect.value) {
            materialSelect.innerHTML =
                '<option value="">Select a subject first</option>';

            materialSelect.disabled = true;
            generateButton.disabled = true;

            reviewerResult.innerHTML = "";
            showStatus("");

            return;
        }

        renderMaterials(subjectSelect.value);
    });

    materialSelect.addEventListener("change", function () {
        generateButton.disabled = !materialSelect.value;

        generatedReviewer = null;

        reviewerResult.innerHTML = "";
        showStatus("");
    });

    generateButton.addEventListener("click", async function () {

        const selectedFile = getUploadedFiles().find(function (file) {
            return file.id === materialSelect.value;
        });

        if (!selectedFile) {
            showStatus("Please select a learning material.", true);
            return;
        }

        generateButton.disabled = true;
        generateButton.textContent = "Analyzing Lesson...";

        reviewerResult.innerHTML = "";

        try {
            showStatus("Reading your uploaded lesson...");

            const actualFile = await getActualFile(selectedFile.id);

            if (!actualFile || !actualFile.blob) {
                throw new Error("Uploaded file could not be found.");
            }

            const extractedText = await extractText(
                actualFile.blob,
                selectedFile.name
            );

            if (!extractedText || extractedText.length < 80) {
                throw new Error(
                    "Not enough readable text was found in this file. If it is a scanned PDF, OCR support is needed."
                );
            }

            if (extractedText.length > 30000) {
                throw new Error(
                    "This material is too long for one request. Please divide it into smaller lessons."
                );
            }

            showStatus(
                "AI is analyzing the lesson and simplifying the explanations. Please wait..."
            );

            generatedReviewer = await generateAIReviewer(
                extractedText,
                selectedFile,
                subjectSelect.value
            );

            saveReviewer(generatedReviewer, selectedFile.id);

            displayReviewer(generatedReviewer);
            showStatus("Reviewer generated and saved.");

        } catch (error) {
            console.error(error);
            showStatus(
                error.message || "Unable to generate reviewer.",
                true
            );
        } finally {
            generateButton.disabled = !materialSelect.value;
            generateButton.textContent = "Generate Reviewer";
        }
    });

    renderSubjects();
    renderSavedReviewers();
});

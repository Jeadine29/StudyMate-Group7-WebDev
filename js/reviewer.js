document.addEventListener("DOMContentLoaded", function () {
    const STUDYMATE = window.StudyMate;

    const subjectSelect = document.querySelector("#reviewerSubject");
    const materialSelect = document.querySelector("#reviewerMaterial");
    const generateButton = document.querySelector("#generateReviewer");
    const reviewerResult = document.querySelector("#reviewerResult");

    const DB_NAME = "StudyMateMaterialsDB";
    const STORE_NAME = "materials";

    if (!STUDYMATE || !subjectSelect || !materialSelect || !generateButton || !reviewerResult) {
        console.error("Reviewer page elements or StudyMate are missing.");
        return;
    }

    const currentUser = STUDYMATE.getCurrentUser();

    if (!currentUser) {
        window.location.href = "../index.html";
        return;
    }

    const reviewerStorageKey =
        "studyMateReviewer_" + currentUser.email.toLowerCase();

    let generatedReviewer = null;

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
            console.error("Unable to read saved reviewers:", error);
            return [];
        }
    }

    function saveReviewer(reviewer, fileId) {
        const savedReviewers = getSavedReviewers();

        const reviewerToSave = {
            fileId: fileId,
            title: reviewer.title,
            subject: reviewer.subject,
            fileName: reviewer.fileName,
            summary: reviewer.summary,
            keyPoints: reviewer.keyPoints,
            definitions: reviewer.definitions,
            sections: reviewer.sections,
            lesson: reviewer.lesson,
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
            console.error("Unable to save reviewer:", error);
            throw new Error("Reviewer could not be saved in browser storage.");
        }

        return reviewerToSave;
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
            "Your generated reviewers are saved here. You can open them anytime or delete the ones you no longer need.",
            "saved-reviewers-description"
        );

        if (!savedReviewers.length) {
            const emptyMessage = document.createElement("div");
            emptyMessage.className = "content-card empty-state";

            addTextElement(emptyMessage, "h3", "No saved reviewers yet.");
            addTextElement(
                emptyMessage,
                "p",
                "Generate a reviewer from your uploaded learning materials to get started."
            );

            library.appendChild(emptyMessage);
        } else {
            const list = document.createElement("div");
            list.className = "saved-reviewers-list";

            savedReviewers.slice().reverse().forEach(function (reviewer) {
                const card = document.createElement("div");
                card.className = "content-card saved-reviewer-card";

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

                const date = reviewer.generatedAt
                    ? new Date(reviewer.generatedAt).toLocaleString()
                    : "Previously saved";

                addTextElement(
                    details,
                    "small",
                    "Saved: " + date,
                    "saved-reviewer-date"
                );

                const actions = document.createElement("div");
                actions.className = "saved-reviewer-actions";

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

                const deleteButton = document.createElement("button");
                deleteButton.type = "button";
                deleteButton.className = "btn btn-outline";
                deleteButton.textContent = "Delete";

                deleteButton.addEventListener("click", function () {
                    const confirmed = confirm(
                        "Are you sure you want to delete this saved reviewer? This action cannot be undone."
                    );

                    if (!confirmed) {
                        return;
                    }

                    const updatedReviewers = getSavedReviewers().filter(
                        function (item) {
                            return !(
                                item.fileId === reviewer.fileId &&
                                item.generatedAt === reviewer.generatedAt
                            );
                        }
                    );

                    try {
                        localStorage.setItem(
                            reviewerStorageKey,
                            JSON.stringify(updatedReviewers)
                        );

                        renderSavedReviewers();

                        alert("Reviewer deleted successfully.");
                    } catch (error) {
                        console.error("Unable to delete reviewer:", error);
                        alert("Unable to delete this reviewer.");
                    }
                });

                actions.appendChild(viewButton);
                actions.appendChild(deleteButton);

                card.appendChild(details);
                card.appendChild(actions);

                list.appendChild(card);
            });

            library.appendChild(list);
        }

        reviewerResult.appendChild(library);
    }

    function getSubjects() {
        const savedSubjects = STUDYMATE.getUserData("studyMateSubjects", []);
        const subjects = Array.isArray(savedSubjects) ? [...savedSubjects] : [];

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
            const transaction = database.transaction(STORE_NAME, "readonly");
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

    function renderSubjects() {
        const subjects = getSubjects();

        subjectSelect.innerHTML = '<option value="">Select a subject</option>';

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
                return subject.toLowerCase() === selectedSubject.toLowerCase();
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

        materialSelect.disabled = subjectFiles.length === 0;

        if (!subjectFiles.length) {
            materialSelect.innerHTML =
                '<option value="">No materials available</option>';
        }

        generateButton.disabled = true;
        generatedReviewer = null;
    }

    function cleanText(text) {
        return String(text)
            .replace(/\r/g, "\n")
            .replace(/\u00a0/g, " ")
            .replace(/[ \t]+/g, " ")
            .replace(/\n[ \t]+/g, "\n")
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

        for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber++) {
            const page = await pdf.getPage(pageNumber);
            const content = await page.getTextContent();

            const items = content.items
                .filter(function (item) {
                    return item.str && item.str.trim();
                })
                .map(function (item) {
                    return {
                        text: item.str.trim(),
                        x: item.transform[4],
                        y: item.transform[5]
                    };
                })
                .sort(function (a, b) {
                    if (Math.abs(a.y - b.y) > 3) {
                        return b.y - a.y;
                    }

                    return a.x - b.x;
                });

            const lines = [];

            items.forEach(function (item) {
                let line = lines.find(function (existingLine) {
                    return Math.abs(existingLine.y - item.y) <= 3;
                });

                if (!line) {
                    line = { y: item.y, items: [] };
                    lines.push(line);
                }

                line.items.push(item);
            });

            lines.sort(function (a, b) {
                return b.y - a.y;
            });

            lines.forEach(function (line) {
                line.items.sort(function (a, b) {
                    return a.x - b.x;
                });

                fullText += line.items.map(function (item) {
                    return item.text;
                }).join(" ") + "\n";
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
                    .replace(/\\[a-z]+\d*\*? ?/gi, " ")
                    .replace(/[{}]/g, "")
            );
        }

        throw new Error(
            "Unsupported file format. Please use PDF, DOCX, TXT, MD, CSV, or RTF."
        );
    }

    function isInstructionLine(line) {
        const text = line.trim().toLowerCase();

        return (
            /^how to use this reviewer/.test(text) ||
            /^how to study this reviewer/.test(text) ||
            /^instructions?:/.test(text) ||
            /^study tips?:/.test(text) ||
            /^end of reviewer/.test(text) ||
            /^topics covered/.test(text) ||
            /^reviewer\s+page\s+\d+/i.test(text) ||
            /^page\s+\d+(\s+of\s+\d+)?$/i.test(text) ||
            /^last-minute study checklist/.test(text)
        );
    }

    function isExcludedHeading(line) {
        const text = line.trim().toLowerCase();

        return (
            text.startsWith("how to use") ||
            text.startsWith("how to study") ||
            text.startsWith("study checklist") ||
            text.startsWith("last-minute study checklist") ||
            text.startsWith("reviewer instructions")
        );
    }

    function isHeading(line) {
        const text = line.trim();

        if (!text || text.length > 110) {
            return false;
        }

        if (/^\d{1,2}\.\s+[A-Z]/.test(text)) {
            return true;
        }

        if (/^(chapter|unit|lesson|module|part)\s+[\w\d]+/i.test(text)) {
            return true;
        }

        if (
            text === text.toUpperCase() &&
            /[A-Z]/.test(text) &&
            text.length >= 4 &&
            text.split(" ").length <= 12
        ) {
            return true;
        }

        return /^(introduction|overview|conclusion|summary|common mistakes|practice questions|answer key|examples|key terms|definitions)$/i.test(text);
    }

    function isBullet(line) {
        return /^([-•●▪◦*]|\d+[.)])\s+/.test(line.trim());
    }

    function cleanHeading(line) {
        return line.replace(/^\d{1,2}\.\s*/, "").trim();
    }

    function cleanLine(line) {
        return line
            .replace(/^([-•●▪◦*]|\d+[.)])\s+/, "")
            .replace(/\s+/g, " ")
            .trim();
    }

    function shouldKeepLine(line) {
        const text = line.trim();

        if (!text || isInstructionLine(text)) {
            return false;
        }

        if (/^C Programming Reviewer Page \d+$/i.test(text)) {
            return false;
        }

        if (/^End of reviewer\.?$/i.test(text)) {
            return false;
        }

        return true;
    }

    function createReviewerSections(text) {
        const lines = cleanText(text)
            .split("\n")
            .map(function (line) {
                return line.trim();
            })
            .filter(shouldKeepLine);

        const sections = [];
        let currentSection = null;
        let skipChecklist = false;

        function saveSection() {
            if (currentSection && currentSection.content.length) {
                sections.push(currentSection);
            }
        }

        lines.forEach(function (line) {
            if (/^last-minute study checklist/i.test(line)) {
                saveSection();
                currentSection = null;
                skipChecklist = true;
                return;
            }

            if (skipChecklist) {
                return;
            }

            if (isExcludedHeading(line)) {
                return;
            }

            if (isHeading(line)) {
                saveSection();

                currentSection = {
                    heading: cleanHeading(line),
                    content: []
                };

                return;
            }

            if (!currentSection) {
                currentSection = {
                    heading: "Lesson Overview",
                    content: []
                };
            }

            currentSection.content.push(line);
        });

        saveSection();

        return sections.filter(function (section) {
            return section.content.length > 0;
        });
    }

    function getTopicSections(sections) {
        const excluded = [
            "lesson overview",
            "common mistakes to avoid",
            "common mistakes",
            "practice questions",
            "answer key with explanations",
            "answer key"
        ];

        return sections.filter(function (section) {
            return !excluded.includes(section.heading.toLowerCase());
        });
    }

    function createSummary(sections) {
        const topics = getTopicSections(sections)
            .map(function (section) {
                return section.heading;
            })
            .filter(Boolean);

        if (!topics.length) {
            return "This reviewer organizes the important information from the uploaded lesson.";
        }

        return "This lesson explains " + topics.join(", ") +
            ". Review the main ideas, syntax, examples, and important rules for each topic.";
    }

    function createKeyPoints(sections) {
        const points = [];

        sections.forEach(function (section) {
            section.content.forEach(function (line) {
                const cleaned = cleanLine(line);

                if (
                    isBullet(line) &&
                    cleaned.length > 15 &&
                    cleaned.length < 250 &&
                    !isInstructionLine(cleaned)
                ) {
                    points.push(cleaned);
                }
            });
        });

        return [...new Set(points)].slice(0, 15);
    }

    function createDefinitions(sections) {
        const definitions = [];

        sections.forEach(function (section) {
            section.content.forEach(function (line) {
                const match = line.match(/^([^:]{2,55}):\s*(.{10,})$/);

                if (match) {
                    definitions.push({
                        term: match[1].trim(),
                        meaning: match[2].trim()
                    });
                }
            });
        });

        return definitions;
    }

    function createReviewer(text, file, subject) {
        const sections = createReviewerSections(text);

        if (!sections.length) {
            throw new Error("No usable lesson sections were found in this file.");
        }

        return {
            title: file.name.replace(/\.[^/.]+$/, ""),
            subject: subject,
            fileName: file.name,
            summary: createSummary(sections),
            keyPoints: createKeyPoints(sections),
            definitions: createDefinitions(sections),
            sections: sections,
            lesson: text
        };
    }

    function addTextElement(parent, tag, text, className) {
        const element = document.createElement(tag);
        element.textContent = text;

        if (className) {
            element.className = className;
        }

        parent.appendChild(element);
        return element;
    }

    function renderSectionContent(section) {
        const container = document.createElement("div");
        container.className = "reviewer-section-content";

        let currentList = null;

        section.content.forEach(function (line) {
            const text = line.trim();

            if (!text || isInstructionLine(text)) {
                return;
            }

            if (isBullet(text)) {
                if (!currentList) {
                    currentList = document.createElement("ul");
                    currentList.className = "reviewer-list";
                    container.appendChild(currentList);
                }

                addTextElement(currentList, "li", cleanLine(text));
                return;
            }

            currentList = null;

            if (
                /^(Easy|Medium|Hard)\s*[—-]/i.test(text) ||
                /^Explanation:/i.test(text)
            ) {
                addTextElement(container, "p", text, "reviewer-paragraph");
                return;
            }

            if (
                /^(#include|int main|int |double |float |char |bool |if\s*\(|else|switch\s*\(|case |default:|return |printf|break;|})/.test(text) ||
                /^[{};]+$/.test(text)
            ) {
                addTextElement(container, "pre", text, "reviewer-code");
                return;
            }

            addTextElement(container, "p", text, "reviewer-paragraph");
        });

        return container;
    }

    function displayReviewer(reviewer) {
        reviewerResult.innerHTML = "";

        const card = document.createElement("div");
        card.className = "content-card reviewer-document";

        const header = document.createElement("div");
        header.className = "reviewer-header";

        addTextElement(header, "p", "STUDYMATE • STUDY GUIDE", "reviewer-eyebrow");
        addTextElement(header, "h2", reviewer.title, "reviewer-title");
        addTextElement(header, "p", reviewer.subject || "Uncategorized", "reviewer-subject");
        addTextElement(header, "p", "Based on: " + reviewer.fileName, "reviewer-source");

        card.appendChild(header);

        const overview = document.createElement("section");
        overview.className = "reviewer-block";

        addTextElement(overview, "h3", "Lesson Overview");
        addTextElement(overview, "p", reviewer.summary, "reviewer-summary");

        card.appendChild(overview);

        const topicSections = getTopicSections(reviewer.sections || []);

        if (topicSections.length) {
            const topicsContainer = document.createElement("section");
            topicsContainer.className = "reviewer-block";

            addTextElement(topicsContainer, "h3", "Main Topics");

            topicSections.forEach(function (section) {
                const sectionCard = document.createElement("div");
                sectionCard.className = "reviewer-topic";

                addTextElement(sectionCard, "h4", section.heading);
                sectionCard.appendChild(renderSectionContent(section));

                topicsContainer.appendChild(sectionCard);
            });

            card.appendChild(topicsContainer);
        }

        const mistakesSection = (reviewer.sections || []).find(function (section) {
            return /common mistakes/i.test(section.heading);
        });

        if (mistakesSection) {
            const mistakes = document.createElement("section");
            mistakes.className = "reviewer-block";

            addTextElement(mistakes, "h3", "Common Mistakes to Avoid");
            mistakes.appendChild(renderSectionContent(mistakesSection));

            card.appendChild(mistakes);
        }

        const practiceSection = (reviewer.sections || []).find(function (section) {
            return /practice questions/i.test(section.heading);
        });

        if (practiceSection) {
            const practice = document.createElement("section");
            practice.className = "reviewer-block";

            addTextElement(practice, "h3", "Practice Questions");
            practice.appendChild(renderSectionContent(practiceSection));

            card.appendChild(practice);
        }

        const answerSection = (reviewer.sections || []).find(function (section) {
            return /answer key/i.test(section.heading);
        });

        if (answerSection) {
            const answers = document.createElement("section");
            answers.className = "reviewer-block";

            addTextElement(answers, "h3", "Answer Key with Explanations");
            answers.appendChild(renderSectionContent(answerSection));

            card.appendChild(answers);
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

    function downloadReviewer(reviewer) {
        if (!window.jspdf || !window.jspdf.jsPDF) {
            alert("PDF download library is not loaded.");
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

        function addHeading(text, size) {
            checkPage(14);

            pdf.setFont("helvetica", "bold");
            pdf.setFontSize(size);

            const lines = pdf.splitTextToSize(text, maxWidth);

            lines.forEach(function (line) {
                checkPage(10);
                pdf.text(line, margin, y);
                y += 7;
            });

            y += 3;
        }

        function addParagraph(text, size) {
            pdf.setFont("helvetica", "normal");
            pdf.setFontSize(size || 10);

            const lines = pdf.splitTextToSize(String(text), maxWidth);

            lines.forEach(function (line) {
                checkPage(6);
                pdf.text(line, margin, y);
                y += 5;
            });

            y += 2;
        }

        function addSection(section) {
            addHeading(section.heading, 12);

            section.content.forEach(function (line) {
                if (!isInstructionLine(line)) {
                    addParagraph(line, 9);
                }
            });
        }

        pdf.setTextColor(45, 45, 55);

        addHeading("STUDYMATE • STUDY GUIDE", 11);
        addHeading(reviewer.title, 19);

        addParagraph("Subject: " + reviewer.subject);
        addParagraph("Source: " + reviewer.fileName);
        addParagraph(reviewer.summary);

        addHeading("MAIN TOPICS", 14);

        getTopicSections(reviewer.sections || []).forEach(addSection);

        const mistakes = (reviewer.sections || []).find(function (section) {
            return /common mistakes/i.test(section.heading);
        });

        if (mistakes) {
            addSection(mistakes);
        }

        const practice = (reviewer.sections || []).find(function (section) {
            return /practice questions/i.test(section.heading);
        });

        if (practice) {
            addSection(practice);
        }

        const answers = (reviewer.sections || []).find(function (section) {
            return /answer key/i.test(section.heading);
        });

        if (answers) {
            addSection(answers);
        }

        const pageCount = pdf.internal.getNumberOfPages();

        for (let page = 1; page <= pageCount; page++) {
            pdf.setPage(page);
            pdf.setFont("helvetica", "normal");
            pdf.setFontSize(8);
            pdf.setTextColor(120, 120, 120);

            pdf.text(
                "StudyMate Reviewer | Page " + page + " of " + pageCount,
                pageWidth / 2,
                pageHeight - 8,
                { align: "center" }
            );
        }

        const safeName = reviewer.title.replace(/[^a-z0-9-_]/gi, "_");
        pdf.save(safeName + "_StudyMate_Reviewer.pdf");
    }

    subjectSelect.addEventListener("change", function () {
        generatedReviewer = null;

        if (!subjectSelect.value) {
            materialSelect.innerHTML =
                '<option value="">Select a subject first</option>';

            materialSelect.disabled = true;
            generateButton.disabled = true;
            return;
        }

        renderMaterials(subjectSelect.value);
    });

    materialSelect.addEventListener("change", function () {
        generateButton.disabled = !materialSelect.value;
        generatedReviewer = null;
    });

    generateButton.addEventListener("click", async function () {
        const selectedFile = getUploadedFiles().find(function (file) {
            return file.id === materialSelect.value;
        });

        if (!selectedFile) {
            return;
        }

        generateButton.disabled = true;
        generateButton.textContent = "Generating...";

        try {
            const actualFile = await getActualFile(selectedFile.id);

            if (!actualFile || !actualFile.blob) {
                throw new Error("Uploaded file could not be found.");
            }

            const extractedText = await extractText(
                actualFile.blob,
                selectedFile.name
            );

            if (!extractedText) {
                throw new Error("No readable text was found in this file.");
            }

            generatedReviewer = createReviewer(
                extractedText,
                selectedFile,
                subjectSelect.value
            );

            const savedReviewer = saveReviewer(
                generatedReviewer,
                selectedFile.id
            );

            displayReviewer(savedReviewer);

        } catch (error) {
            console.error("Reviewer generation error:", error);

            const errorCard = document.createElement("div");
            errorCard.className = "content-card";

            addTextElement(errorCard, "h3", "Unable to Generate Reviewer");
            addTextElement(errorCard, "p", error.message);

            reviewerResult.prepend(errorCard);

        } finally {
            generateButton.disabled = !materialSelect.value;
            generateButton.textContent = "Generate Reviewer";
        }
    });

    renderSubjects();
    renderSavedReviewers();
});

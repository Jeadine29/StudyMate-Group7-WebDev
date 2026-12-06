
document.addEventListener("DOMContentLoaded", function () {

    const STUDYMATE = window.StudyMate;

    const subjectSelect = document.querySelector("#reviewerSubject");
    const materialSelect = document.querySelector("#reviewerMaterial");
    const generateButton = document.querySelector("#generateReviewer");
    const reviewerResult = document.querySelector("#reviewerResult");

    const DB_NAME = "StudyMateMaterialsDB";
    const STORE_NAME = "materials";

    if (!STUDYMATE) {
        console.error("StudyMate is not available.");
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

            return true;
        } catch (error) {
            console.error("Unable to save reviewer:", error);
            throw new Error("Reviewer could not be saved in browser storage.");
        }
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
        return text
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
                    line = {
                        y: item.y,
                        items: []
                    };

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

                const row = line.items.map(function (item) {
                    return item.text;
                }).join(" ");

                fullText += row + "\n";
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
                    .replace(/\\[a-z]+\d*\* ?/gi, " ")
                    .replace(/[{}]/g, "")
            );
        }

        throw new Error(
            "This file format is not supported for text extraction yet. " +
            "Please use PDF, DOCX, TXT, MD, CSV, or RTF."
        );
    }

    function isHeading(line) {
        const text = line.trim();

        if (!text || text.length > 100) {
            return false;
        }

        if (/^(chapter|unit|lesson|module|part)\s+[\w\d]+/i.test(text)) {
            return true;
        }

        if (/^\d+(\.\d+)*\.?\s+[A-Z]/.test(text)) {
            return true;
        }

        if (/^(introduction|overview|objectives|learning objectives|conclusion|summary|references|key terms|definition|definitions|examples|types|characteristics|advantages|disadvantages|importance|functions|components|process|procedure|review questions)$/i.test(text)) {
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

        return false;
    }

    function isBullet(line) {
        return /^([-•●▪◦*]|\d+[.)])\s+/.test(line.trim());
    }

    function isDefinition(line) {
        return /^.{2,65}:\s+\S/.test(line.trim());
    }

    function splitDefinition(line) {
        const position = line.indexOf(":");

        if (position === -1) {
            return null;
        }

        const term = line.substring(0, position).trim();
        const meaning = line.substring(position + 1).trim();

        if (!term || !meaning) {
            return null;
        }

        return {
            term: term,
            meaning: meaning
        };
    }

    function getParagraphs(text) {
        return text
            .split(/\n\s*\n/)
            .map(function (paragraph) {
                return paragraph.replace(/\s+/g, " ").trim();
            })
            .filter(function (paragraph) {
                return paragraph.length > 0;
            });
    }

    function createSummary(text) {
        const paragraphs = getParagraphs(text)
            .filter(function (paragraph) {
                return paragraph.length > 45;
            });

        if (!paragraphs.length) {
            return "Review the organized lesson sections below to understand the main topics.";
        }

        return paragraphs.slice(0, 2).join("\n\n");
    }

    function createReviewerSections(text) {
        const lines = text
            .split("\n")
            .map(function (line) {
                return line.trim();
            })
            .filter(Boolean);

        const sections = [];

        let currentSection = {
            heading: "Lesson Overview",
            content: []
        };

        function saveSection() {
            if (currentSection.content.length) {
                sections.push(currentSection);
            }
        }

        lines.forEach(function (line) {
            if (isHeading(line)) {
                saveSection();

                currentSection = {
                    heading: line.replace(/^[\d.]+\s*/, ""),
                    content: []
                };
            } else {
                currentSection.content.push(line);
            }
        });

        saveSection();

        if (!sections.length) {
            return [{
                heading: "Lesson Content",
                content: lines
            }];
        }

        return sections;
    }

    function createKeyPoints(text) {
        const sentences = text
            .replace(/\n/g, " ")
            .split(/(?<=[.!?])\s+/)
            .map(function (sentence) {
                return sentence.trim();
            })
            .filter(function (sentence) {
                return sentence.length > 35 && sentence.length < 300;
            });

        const keywords = [
            "important",
            "definition",
            "means",
            "refers to",
            "example",
            "types",
            "function",
            "process",
            "purpose",
            "consists of",
            "is called",
            "is known as"
        ];

        return sentences
            .map(function (sentence, index) {
                const lower = sentence.toLowerCase();
                let score = 0;

                keywords.forEach(function (keyword) {
                    if (lower.includes(keyword)) {
                        score++;
                    }
                });

                return {
                    sentence: sentence,
                    score: score,
                    index: index
                };
            })
            .filter(function (item) {
                return item.score > 0;
            })
            .sort(function (a, b) {
                return b.score - a.score || a.index - b.index;
            })
            .slice(0, 6)
            .sort(function (a, b) {
                return a.index - b.index;
            })
            .map(function (item) {
                return item.sentence;
            });
    }

    function createDefinitions(sections) {
        const definitions = [];

        sections.forEach(function (section) {
            section.content.forEach(function (line) {
                const definition = splitDefinition(line);

                if (definition && definition.term.length <= 65) {
                    definitions.push(definition);
                }
            });
        });

        return definitions;
    }

    function createReviewer(text, file, subject) {
        const sections = createReviewerSections(text);

        return {
            title: file.name.replace(/\.[^/.]+$/, ""),
            subject: subject,
            fileName: file.name,
            summary: createSummary(text),
            keyPoints: createKeyPoints(text),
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

    function createTable(headers, rows) {
        const wrapper = document.createElement("div");
        wrapper.className = "reviewer-table-wrapper";

        const table = document.createElement("table");
        table.className = "reviewer-table";

        if (headers && headers.length) {
            const thead = document.createElement("thead");
            const headerRow = document.createElement("tr");

            headers.forEach(function (header) {
                addTextElement(headerRow, "th", header);
            });

            thead.appendChild(headerRow);
            table.appendChild(thead);
        }

        const tbody = document.createElement("tbody");

        rows.forEach(function (row) {
            const tr = document.createElement("tr");

            row.forEach(function (cell) {
                addTextElement(tr, "td", cell);
            });

            tbody.appendChild(tr);
        });

        table.appendChild(tbody);
        wrapper.appendChild(table);

        return wrapper;
    }

    function renderSectionContent(section) {
        const container = document.createElement("div");
        container.className = "reviewer-section-content";

        const definitions = [];
        const bullets = [];
        const paragraphs = [];
        const tableRows = [];

        section.content.forEach(function (line) {
            if (isDefinition(line)) {
                const definition = splitDefinition(line);

                if (definition) {
                    definitions.push(definition);
                    return;
                }
            }

            if (isBullet(line)) {
                bullets.push(line.replace(/^([-•●▪◦*]|\d+[.)])\s+/, ""));
                return;
            }

            if (line.includes("|")) {
                const cells = line.split("|").map(function (cell) {
                    return cell.trim();
                }).filter(Boolean);

                if (cells.length >= 2) {
                    tableRows.push(cells);
                    return;
                }
            }

            paragraphs.push(line);
        });

        paragraphs.forEach(function (paragraph) {
            addTextElement(container, "p", paragraph, "reviewer-paragraph");
        });

        if (definitions.length) {
            addTextElement(
                container,
                "h4",
                "Key Terms and Definitions",
                "reviewer-subheading"
            );

            container.appendChild(createTable(
                ["Term", "Definition"],
                definitions.map(function (item) {
                    return [item.term, item.meaning];
                })
            ));
        }

        if (bullets.length) {
            const list = document.createElement("ul");
            list.className = "reviewer-list";

            bullets.forEach(function (bullet) {
                addTextElement(list, "li", bullet);
            });

            container.appendChild(list);
        }

        if (tableRows.length) {
            addTextElement(
                container,
                "h4",
                "Organized Information",
                "reviewer-subheading"
            );

            const firstRow = tableRows[0];
            const remainingRows = tableRows.slice(1);

            if (remainingRows.length) {
                container.appendChild(createTable(firstRow, remainingRows));
            } else {
                container.appendChild(createTable(null, tableRows));
            }
        }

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
        addTextElement(header, "p", reviewer.subject, "reviewer-subject");

        const source = document.createElement("p");
        source.className = "reviewer-source";
        source.textContent = "Based on: " + reviewer.fileName;
        header.appendChild(source);

        card.appendChild(header);

        const summarySection = document.createElement("section");
        summarySection.className = "reviewer-block";

        addTextElement(summarySection, "h3", "Lesson Overview");
        addTextElement(
            summarySection,
            "p",
            reviewer.summary,
            "reviewer-summary"
        );

        card.appendChild(summarySection);

        if (reviewer.keyPoints.length) {
            const keySection = document.createElement("section");
            keySection.className = "reviewer-block";

            addTextElement(keySection, "h3", "Important Points");

            const keyList = document.createElement("ul");
            keyList.className = "reviewer-list";

            reviewer.keyPoints.forEach(function (point) {
                addTextElement(keyList, "li", point);
            });

            keySection.appendChild(keyList);
            card.appendChild(keySection);
        }

        if (reviewer.definitions.length) {
            const termSection = document.createElement("section");
            termSection.className = "reviewer-block";

            addTextElement(termSection, "h3", "Key Terms and Definitions");

            termSection.appendChild(createTable(
                ["Term", "Definition"],
                reviewer.definitions.map(function (item) {
                    return [item.term, item.meaning];
                })
            ));

            card.appendChild(termSection);
        }

        const lessonSection = document.createElement("section");
        lessonSection.className = "reviewer-block";

        addTextElement(lessonSection, "h3", "Lesson Discussion");

        reviewer.sections.forEach(function (section) {
            const sectionCard = document.createElement("div");
            sectionCard.className = "reviewer-topic";

            addTextElement(sectionCard, "h4", section.heading);
            sectionCard.appendChild(renderSectionContent(section));

            lessonSection.appendChild(sectionCard);
        });

        card.appendChild(lessonSection);

        const downloadButton = document.createElement("button");
        downloadButton.type = "button";
        downloadButton.className = "btn btn-primary reviewer-download";
        downloadButton.textContent = "Download Reviewer PDF";

        downloadButton.addEventListener("click", function () {
            downloadReviewer(reviewer);
        });

        card.appendChild(downloadButton);
        reviewerResult.appendChild(card);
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
            pdf.text(text, margin, y);

            y += size * 0.65 + 5;
        }

        function addParagraph(text, size = 10) {
            pdf.setFont("helvetica", "normal");
            pdf.setFontSize(size);

            const paragraphs = String(text).split("\n");

            paragraphs.forEach(function (paragraph) {
                const lines = pdf.splitTextToSize(paragraph, maxWidth);

                lines.forEach(function (line) {
                    checkPage(6);
                    pdf.text(line, margin, y);
                    y += 5;
                });

                y += 2;
            });

            y += 3;
        }

        function addTable(headers, rows) {
            const columns = headers.length;
            const columnWidth = maxWidth / columns;
            const padding = 3;

            function drawRow(row, isHeader) {
                const wrappedCells = row.map(function (cell) {
                    return pdf.splitTextToSize(
                        String(cell),
                        columnWidth - padding * 2
                    );
                });

                const maxLines = Math.max.apply(
                    null,
                    wrappedCells.map(function (lines) {
                        return lines.length;
                    })
                );

                const rowHeight = Math.max(
                    9,
                    maxLines * 4.5 + padding * 2
                );

                checkPage(rowHeight);

                let x = margin;

                for (let i = 0; i < columns; i++) {
                    if (isHeader) {
                        pdf.setFillColor(108, 92, 231);
                        pdf.setTextColor(255, 255, 255);
                    } else {
                        pdf.setFillColor(246, 245, 255);
                        pdf.setTextColor(45, 45, 55);
                    }

                    pdf.rect(x, y, columnWidth, rowHeight, "FD");

                    pdf.setFont("helvetica", isHeader ? "bold" : "normal");
                    pdf.setFontSize(9);

                    wrappedCells[i].forEach(function (line, lineIndex) {
                        pdf.text(
                            line,
                            x + padding,
                            y + padding + 3 + lineIndex * 4.5
                        );
                    });

                    x += columnWidth;
                }

                y += rowHeight;
            }

            drawRow(headers, true);

            rows.forEach(function (row) {
                drawRow(row, false);
            });

            y += 7;
        }

        pdf.setTextColor(45, 45, 55);
        pdf.setFont("helvetica", "bold");
        pdf.setFontSize(10);
        pdf.text("STUDYMATE • STUDY GUIDE", margin, y);
        y += 12;

        pdf.setFontSize(20);

        const titleLines = pdf.splitTextToSize(reviewer.title, maxWidth);

        titleLines.forEach(function (line) {
            checkPage(10);
            pdf.text(line, margin, y);
            y += 9;
        });

        y += 2;

        pdf.setFont("helvetica", "normal");
        pdf.setFontSize(10);

        addParagraph("Subject: " + reviewer.subject);
        addParagraph("Source: " + reviewer.fileName);

        pdf.setDrawColor(220, 218, 240);
        pdf.line(margin, y, pageWidth - margin, y);
        y += 10;

        addHeading("LESSON OVERVIEW", 14);
        addParagraph(reviewer.summary);

        if (reviewer.keyPoints.length) {
            addHeading("IMPORTANT POINTS", 14);

            reviewer.keyPoints.forEach(function (point, index) {
                addParagraph((index + 1) + ". " + point);
            });
        }

        if (reviewer.definitions.length) {
            addHeading("KEY TERMS AND DEFINITIONS", 14);

            addTable(
                ["Term", "Definition"],
                reviewer.definitions.map(function (item) {
                    return [item.term, item.meaning];
                })
            );
        }

        addHeading("LESSON DISCUSSION", 14);

        reviewer.sections.forEach(function (section) {
            addHeading(section.heading, 12);

            const definitions = [];
            const bullets = [];
            const paragraphs = [];
            const tableRows = [];

            section.content.forEach(function (line) {
                if (isDefinition(line)) {
                    const definition = splitDefinition(line);

                    if (definition) {
                        definitions.push(definition);
                        return;
                    }
                }

                if (isBullet(line)) {
                    bullets.push(line.replace(/^([-•●▪◦*]|\d+[.)])\s+/, ""));
                    return;
                }

                if (line.includes("|")) {
                    const cells = line.split("|").map(function (cell) {
                        return cell.trim();
                    }).filter(Boolean);

                    if (cells.length >= 2) {
                        tableRows.push(cells);
                        return;
                    }
                }

                paragraphs.push(line);
            });

            paragraphs.forEach(function (paragraph) {
                addParagraph(paragraph);
            });

            if (definitions.length) {
                addHeading("Key Terms and Definitions", 10);

                addTable(
                    ["Term", "Definition"],
                    definitions.map(function (item) {
                        return [item.term, item.meaning];
                    })
                );
            }

            bullets.forEach(function (bullet, index) {
                addParagraph((index + 1) + ". " + bullet);
            });

            if (tableRows.length > 1) {
                addTable(tableRows[0], tableRows.slice(1));
            }
        });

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
        reviewerResult.innerHTML = "";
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
        reviewerResult.innerHTML = "";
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
        reviewerResult.innerHTML = "";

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

            // Save reviewer for Flashcards and Quiz
            saveReviewer(generatedReviewer, selectedFile.id);

            displayReviewer(generatedReviewer);

        } catch (error) {
            console.error("Reviewer generation error:", error);

            const errorCard = document.createElement("div");
            errorCard.className = "content-card";

            addTextElement(errorCard, "h3", "Unable to Generate Reviewer");
            addTextElement(errorCard, "p", error.message);

            reviewerResult.appendChild(errorCard);

        } finally {
            generateButton.disabled = !materialSelect.value;
            generateButton.textContent = "Generate Reviewer";
        }
    });

    renderSubjects();

});

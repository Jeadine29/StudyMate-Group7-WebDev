document.addEventListener("DOMContentLoaded", function () {
    const STUDYMATE = window.StudyMate;
    const flashcardContent = document.querySelector("#flashcardContent");

    if (!flashcardContent) return;

    if (!STUDYMATE) {
        flashcardContent.textContent = "StudyMate could not be loaded.";
        return;
    }

    const currentUser = STUDYMATE.getCurrentUser();

    if (!currentUser) {
        window.location.href = "../index.html";
        return;
    }

    const storageKey =
        "studyMateReviewer_" + currentUser.email.toLowerCase();

    let savedReviewers = [];

    try {
        savedReviewers = JSON.parse(
            localStorage.getItem(storageKey) || "[]"
        );

        if (!Array.isArray(savedReviewers)) {
            savedReviewers = [];
        }
    } catch (error) {
        savedReviewers = [];
    }

    let cards = [];
    let currentIndex = 0;
    let isFlipped = false;
    let knownCards = [];
    let learningCards = [];

    const excludedHeadingPattern =
        /^(how to use|how to study|how to review|instructions?|directions?|study tips?|reviewer guide|guide|learning objectives?|objectives?|references?|table of contents|contents|about this reviewer|reviewer overview|tips for students)/i;

    const excludedSentencePattern =
        /\b(read the notes|click the card|flip the card|use this reviewer|this reviewer|review this lesson|study the following|answer the questions|follow these steps|in this section|in this lesson|the purpose of this reviewer)\b/i;

    function normalizeText(text) {
        return String(text || "")
            .replace(/\s+/g, " ")
            .replace(/[•●▪◦]/g, "")
            .trim();
    }

    function cleanStatement(text) {
        return normalizeText(text)
            .replace(/^([-*]|\d+[.)])\s*/, "")
            .replace(/^[•●▪◦]\s*/, "")
            .trim();
    }

    function isExcludedHeading(heading) {
        const value = normalizeText(heading);

        if (!value) return true;

        return excludedHeadingPattern.test(value);
    }

    function isExcludedContent(text) {
        const value = normalizeText(text);

        if (!value) return true;

        return (
            excludedSentencePattern.test(value) ||
            /^(how to use|how to review|instructions?|study tips?|reviewer guide)/i.test(value)
        );
    }

    function isUsefulStatement(text) {
        const value = cleanStatement(text);

        if (value.length < 35 || value.length > 280) return false;
        if (!/[a-zA-Z]/.test(value)) return false;
        if (isExcludedContent(value)) return false;

        if (/^(chapter|unit|lesson|module|page)\s+\d+/i.test(value)) {
            return false;
        }

        if (/^(read|review|study|click|select|choose|answer|complete|follow)\b/i.test(value)) {
            return false;
        }

        return true;
    }

    function addCard(question, answer) {
        question = normalizeText(question);
        answer = normalizeText(answer);

        if (!question || !answer) return;

        if (question.length > 180 || answer.length > 500) return;
        if (question.length < 8 || answer.length < 5) return;

        if (isExcludedContent(question) || isExcludedContent(answer)) {
            return;
        }

        const duplicate = cards.some(function (card) {
            return (
                card.question.toLowerCase() === question.toLowerCase() ||
                card.answer.toLowerCase() === answer.toLowerCase()
            );
        });

        if (!duplicate) {
            cards.push({
                question: question,
                answer: answer
            });
        }
    }

    function createDefinitionCards(reviewer) {
        if (!Array.isArray(reviewer.definitions)) return;

        reviewer.definitions.forEach(function (item) {
            if (!item || !item.term || !item.meaning) return;

            const term = normalizeText(item.term);
            const meaning = normalizeText(item.meaning);

            if (term.length > 65 || meaning.length < 5) return;
            if (isExcludedContent(term) || isExcludedContent(meaning)) return;

            addCard(
                "What is " + term + "?",
                meaning
            );
        });
    }

    function createConceptCard(sentence) {
        sentence = cleanStatement(sentence);

        if (!isUsefulStatement(sentence)) return;

        const match = sentence.match(
            /^(.{2,85}?)\s+(is|are|means|refers to|is defined as|is called|is known as|are called|are known as)\s+(.{3,220})$/i
        );

        if (!match) return;

        const subject = normalizeText(match[1]);
        const connector = match[2].toLowerCase();
        const explanation = normalizeText(match[3]);

        if (
            /^(it|this|that|these|those|they|there|which|who|he|she|we|you|the following|the above)$/i.test(subject)
        ) {
            return;
        }

        if (subject.split(" ").length > 10) return;

        let question;

        if (
            connector === "means" ||
            connector === "refers to" ||
            connector === "is defined as"
        ) {
            question = "What does " + subject + " mean?";
        } else if (
            connector.includes("called") ||
            connector.includes("known as")
        ) {
            question = "What is " + subject + " called?";
        } else {
            question = "What is " + subject + "?";
        }

        addCard(question, explanation);
    }

    function createSectionCards(reviewer) {
        if (!Array.isArray(reviewer.sections)) return;

        reviewer.sections.forEach(function (section) {
            if (!section || !Array.isArray(section.content)) return;

            const heading = normalizeText(section.heading);

            // Do not create cards from reviewer instructions.
            if (isExcludedHeading(heading)) return;

            section.content.forEach(function (line) {
                const text = cleanStatement(line);

                if (!isUsefulStatement(text)) return;

                // Skip term-and-meaning lines already handled by definitions.
                if (/^.{2,65}:\s+\S/.test(text)) return;

                const sentences = text
                    .split(/(?<=[.!?])\s+/)
                    .map(function (sentence) {
                        return cleanStatement(sentence);
                    });

                sentences.forEach(function (sentence) {
                    createConceptCard(sentence);
                });
            });
        });
    }

    function createCards(reviewer) {
        cards = [];

        // Definitions are the most reliable source of flashcards.
        createDefinitionCards(reviewer);

        // Only create additional cards from clear concept statements.
        createSectionCards(reviewer);

        return cards.slice(0, 20);
    }

    function createElement(tag, className, text) {
        const element = document.createElement(tag);

        if (className) {
            element.className = className;
        }

        if (text !== undefined) {
            element.textContent = text;
        }

        return element;
    }

    function showEmptyState(message) {
        flashcardContent.innerHTML = "";

        const card = createElement("div", "content-card empty-state");
        const heading = createElement("h2", "", message);

        const paragraph = createElement(
            "p",
            "",
            "Generate a reviewer with clear lesson definitions and concepts to create flashcards."
        );

        const link = createElement(
            "a",
            "btn btn-primary",
            "Go to My Reviewer"
        );

        link.href = "reviewer.html";

        card.appendChild(heading);
        card.appendChild(paragraph);
        card.appendChild(link);

        flashcardContent.appendChild(card);
    }

    function renderFlashcards() {
        flashcardContent.innerHTML = "";

        const wrapper = createElement("div", "flashcard-study");

        const info = createElement("div", "flashcard-info");

        const subject = createElement(
            "span",
            "flashcard-counter",
            cards[currentIndex].subject || "Lesson Review"
        );

        const counter = createElement(
            "span",
            "flashcard-counter",
            "Card " + (currentIndex + 1) + " of " + cards.length
        );

        info.appendChild(subject);
        info.appendChild(counter);

        const progress = createElement("div", "flashcard-progress");

        const progressBar = createElement(
            "div",
            "flashcard-progress-bar"
        );

        progressBar.style.width =
            ((currentIndex + 1) / cards.length) * 100 + "%";

        progress.appendChild(progressBar);

        const flashcard = createElement("div", "flashcard-card");

        if (isFlipped) flashcard.classList.add("flipped");

        flashcard.setAttribute("role", "button");
        flashcard.setAttribute("tabindex", "0");
        flashcard.setAttribute("aria-label", "Flip flashcard");

        const inner = createElement("div", "flashcard-inner");

        const front = createElement("div", "flashcard-front");
        const frontLabel = createElement("p", "eyebrow", "QUESTION");

        const question = createElement(
            "h2",
            "",
            cards[currentIndex].question
        );

        const frontHint = createElement(
            "p",
            "flashcard-hint",
            "Click the card to reveal the answer"
        );

        front.appendChild(frontLabel);
        front.appendChild(question);
        front.appendChild(frontHint);

        const back = createElement("div", "flashcard-back");
        const backLabel = createElement("p", "eyebrow", "ANSWER");

        const answer = createElement(
            "p",
            "",
            cards[currentIndex].answer
        );

        const backHint = createElement(
            "p",
            "flashcard-hint",
            "Click the card to return to the question"
        );

        back.appendChild(backLabel);
        back.appendChild(answer);
        back.appendChild(backHint);

        inner.appendChild(front);
        inner.appendChild(back);
        flashcard.appendChild(inner);

        function flipCard() {
            isFlipped = !isFlipped;
            flashcard.classList.toggle("flipped", isFlipped);
        }

        flashcard.addEventListener("click", flipCard);

        flashcard.addEventListener("keydown", function (event) {
            if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                flipCard();
            }
        });

        const controls = createElement("div", "flashcard-controls");

        const previousButton = createElement(
            "button",
            "btn btn-outline",
            "Previous"
        );

        previousButton.type = "button";
        previousButton.disabled = currentIndex === 0;

        previousButton.addEventListener("click", function () {
            if (currentIndex > 0) {
                currentIndex--;
                isFlipped = false;
                renderFlashcards();
            }
        });

        const nextButton = createElement(
            "button",
            "btn btn-primary",
            currentIndex === cards.length - 1 ? "Finish" : "Next"
        );

        nextButton.type = "button";

        nextButton.addEventListener("click", function () {
            if (currentIndex < cards.length - 1) {
                currentIndex++;
                isFlipped = false;
                renderFlashcards();
            } else {
                showCompletion();
            }
        });

        controls.appendChild(previousButton);
        controls.appendChild(nextButton);

        const status = createElement("div", "flashcard-status");

        function updateStatus() {
            status.textContent =
                "Known: " + knownCards.length +
                " | Still Learning: " + learningCards.length;
        }

        updateStatus();

        const statusControls = createElement(
            "div",
            "flashcard-controls"
        );

        const knownButton = createElement(
            "button",
            "btn btn-outline",
            "✓ I Know This"
        );

        knownButton.type = "button";

        knownButton.addEventListener("click", function () {
            const question = cards[currentIndex].question;

            if (!knownCards.includes(question)) {
                knownCards.push(question);
            }

            learningCards = learningCards.filter(function (item) {
                return item !== question;
            });

            updateStatus();
        });

        const learningButton = createElement(
            "button",
            "btn btn-outline",
            "Still Learning"
        );

        learningButton.type = "button";

        learningButton.addEventListener("click", function () {
            const question = cards[currentIndex].question;

            if (!learningCards.includes(question)) {
                learningCards.push(question);
            }

            knownCards = knownCards.filter(function (item) {
                return item !== question;
            });

            updateStatus();
        });

        statusControls.appendChild(knownButton);
        statusControls.appendChild(learningButton);

        const shuffleButton = createElement(
            "button",
            "btn btn-outline",
            "Shuffle Cards"
        );

        shuffleButton.type = "button";

        shuffleButton.addEventListener("click", function () {
            for (let i = cards.length - 1; i > 0; i--) {
                const j = Math.floor(Math.random() * (i + 1));
                [cards[i], cards[j]] = [cards[j], cards[i]];
            }

            currentIndex = 0;
            isFlipped = false;
            renderFlashcards();
        });

        const source = createElement(
            "p",
            "flashcard-status",
            "Source: " + (cards[currentIndex].fileName || "Uploaded lesson")
        );

        wrapper.appendChild(info);
        wrapper.appendChild(progress);
        wrapper.appendChild(flashcard);
        wrapper.appendChild(controls);
        wrapper.appendChild(status);
        wrapper.appendChild(statusControls);
        wrapper.appendChild(shuffleButton);
        wrapper.appendChild(source);

        flashcardContent.appendChild(wrapper);
    }

    function showCompletion() {
        flashcardContent.innerHTML = "";

        const card = createElement("div", "content-card empty-state");

        const heading = createElement(
            "h2",
            "",
            "Flashcard Set Completed!"
        );

        const paragraph = createElement(
            "p",
            "",
            "You reviewed " + cards.length + " flashcards."
        );

        const known = createElement(
            "p",
            "",
            "Known: " + knownCards.length
        );

        const learning = createElement(
            "p",
            "",
            "Still Learning: " + learningCards.length
        );

        const restartButton = createElement(
            "button",
            "btn btn-primary",
            "Review Again"
        );

        restartButton.type = "button";

        restartButton.addEventListener("click", function () {
            currentIndex = 0;
            isFlipped = false;
            renderFlashcards();
        });

        const reviewerLink = createElement(
            "a",
            "btn btn-outline",
            "My Reviewer"
        );

        reviewerLink.href = "reviewer.html";

        card.appendChild(heading);
        card.appendChild(paragraph);
        card.appendChild(known);
        card.appendChild(learning);
        card.appendChild(restartButton);
        card.appendChild(reviewerLink);

        flashcardContent.appendChild(card);
    }

    if (!savedReviewers.length) {
        showEmptyState("No flashcards available yet.");
        return;
    }

    const latestReviewer = savedReviewers[savedReviewers.length - 1];

    cards = createCards(latestReviewer);

    cards = cards.map(function (card) {
        card.subject = latestReviewer.subject;
        card.fileName = latestReviewer.fileName;
        return card;
    });

    if (!cards.length) {
        showEmptyState("No clear lesson concepts found for flashcards.");
        return;
    }

    renderFlashcards();
});

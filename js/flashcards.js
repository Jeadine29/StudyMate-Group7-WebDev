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

    function normalizeText(text) {
        return String(text || "")
            .replace(/\s+/g, " ")
            .replace(/[•●▪◦]/g, "")
            .trim();
    }

    function addCard(question, answer) {
        question = normalizeText(question);
        answer = normalizeText(answer);

        if (!question || !answer) return;

        if (question.length > 180 || answer.length > 350) return;

        if (question.length < 8 || answer.length < 5) return;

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

    function cleanStatement(text) {
        return normalizeText(text)
            .replace(/^([-*]|\d+[.)])\s*/, "")
            .replace(/^[•●▪◦]\s*/, "")
            .trim();
    }

    function isUsefulStatement(text) {
        return (
            text.length >= 35 &&
            text.length <= 280 &&
            /[a-zA-Z]/.test(text) &&
            !/^(chapter|unit|lesson|module|page)\s+\d+/i.test(text)
        );
    }

    function createDefinitionCards(reviewer) {
        if (!Array.isArray(reviewer.definitions)) return;

        reviewer.definitions.forEach(function (item) {
            if (!item || !item.term || !item.meaning) return;

            const term = normalizeText(item.term);
            const meaning = normalizeText(item.meaning);

            if (term.length > 65 || meaning.length < 5) return;

            addCard(
                "What is " + term + "?",
                meaning
            );
        });
    }

    function createStatementCard(sentence, heading) {
        sentence = cleanStatement(sentence);
        heading = normalizeText(heading);

        if (!isUsefulStatement(sentence)) return;

        // Detect statements that clearly define a concept.
        const match = sentence.match(
            /^(.{2,85}?)\s+(is|are|means|refers to|is called|is known as|are called|are known as)\s+(.{3,220})$/i
        );

        if (match) {
            const subject = normalizeText(match[1]);
            const connector = match[2].toLowerCase();
            const explanation = normalizeText(match[3]);

            // Avoid unclear subjects such as "It", "This", or "They".
            if (
                /^(it|this|that|these|those|they|there|which|who|he|she|we|you)$/i.test(subject)
            ) {
                return;
            }

            if (connector === "means" || connector === "refers to") {
                addCard(
                    "What does " + subject + " mean?",
                    explanation
                );
            } else if (
                connector.includes("called") ||
                connector.includes("known as")
            ) {
                addCard(
                    "What is " + subject + " called?",
                    explanation
                );
            } else {
                addCard(
                    "What is " + subject + "?",
                    explanation
                );
            }

            return;
        }

        // Use the actual lesson section as context.
        if (
            heading &&
            heading !== "Lesson Overview" &&
            heading !== "Lesson Content"
        ) {
            addCard(
                "According to the lesson, what is explained about " +
                    heading + "?",
                sentence
            );
        }
    }

    function createKeyPointCards(reviewer) {
        if (!Array.isArray(reviewer.keyPoints)) return;

        reviewer.keyPoints.forEach(function (point) {
            createStatementCard(point, "");
        });
    }

    function createSectionCards(reviewer) {
        if (!Array.isArray(reviewer.sections)) return;

        reviewer.sections.forEach(function (section) {
            if (!section || !Array.isArray(section.content)) return;

            const heading = section.heading || "Lesson Topic";

            section.content.forEach(function (line) {
                const text = cleanStatement(line);

                // Skip definitions because they are already handled separately.
                if (/^.{2,65}:\s+\S/.test(text)) return;

                // Skip very short or incomplete lines.
                if (!isUsefulStatement(text)) return;

                // Split longer lines into individual sentences.
                const sentences = text
                    .split(/(?<=[.!?])\s+/)
                    .map(function (sentence) {
                        return sentence.trim();
                    });

                sentences.forEach(function (sentence) {
                    createStatementCard(sentence, heading);
                });
            });
        });
    }

    function createCards(reviewer) {
        cards = [];

        // Definitions have priority because they produce clearer questions.
        createDefinitionCards(reviewer);

        // Use important statements from the reviewer.
        createKeyPointCards(reviewer);

        // Use additional useful information from lesson sections.
        createSectionCards(reviewer);

        return cards.slice(0, 20);
    }

    function showEmptyState(message) {
        flashcardContent.innerHTML = "";

        const card = createElement("div", "content-card empty-state");

        const heading = createElement("h2", "", message);

        const paragraph = createElement(
            "p",
            "",
            "Generate a reviewer with readable lesson content first."
        );

        const link = createElement("a", "btn btn-primary", "Go to My Reviewer");
        link.href = "reviewer.html";

        card.appendChild(heading);
        card.appendChild(paragraph);
        card.appendChild(link);

        flashcardContent.appendChild(card);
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

    function renderFlashcards() {
        flashcardContent.innerHTML = "";

        const wrapper = createElement("div", "flashcard-study");

        const info = createElement("div", "flashcard-info");

        const subject = createElement(
            "span",
            "flashcard-counter",
            cards[currentIndex].subject || ""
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

        if (isFlipped) {
            flashcard.classList.add("flipped");
        }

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

        const status = createElement(
            "div",
            "flashcard-status"
        );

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
            "Source: " + (cards[0].fileName || "Uploaded lesson")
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

    // Load the most recently generated reviewer.
    const latestReviewer = savedReviewers[savedReviewers.length - 1];

    cards = createCards(latestReviewer);

    cards = cards.map(function (card) {
        card.subject = latestReviewer.subject;
        card.fileName = latestReviewer.fileName;
        return card;
    });

    if (!cards.length) {
        showEmptyState("Not enough lesson content for flashcards.");
        return;
    }

    renderFlashcards();

});

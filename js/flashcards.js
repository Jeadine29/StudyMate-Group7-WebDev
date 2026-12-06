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

    function addCard(question, answer) {
        question = String(question || "").trim();
        answer = String(answer || "").trim();

        if (!question || !answer) return;

        if (question.length > 250 || answer.length > 500) return;

        const duplicate = cards.some(function (card) {
            return card.question.toLowerCase() === question.toLowerCase();
        });

        if (!duplicate) {
            cards.push({
                question: question,
                answer: answer
            });
        }
    }

    function createCards(reviewer) {
        cards = [];

        // Create cards from lesson definitions
        if (Array.isArray(reviewer.definitions)) {
            reviewer.definitions.forEach(function (item) {
                addCard(
                    "What is " + item.term + "?",
                    item.meaning
                );
            });
        }

        // Create cards from important lesson statements
        if (Array.isArray(reviewer.keyPoints)) {
            reviewer.keyPoints.forEach(function (point) {
                const match = point.match(
                    /^(.{2,90}?)\s+(?:is|are|means|refers to|is called|is known as)\s+(.+)$/i
                );

                if (match) {
                    addCard(
                        "Complete the definition: " + match[1] + " is...",
                        match[2]
                    );
                } else {
                    addCard(
                        "What important information does the lesson explain?",
                        point
                    );
                }
            });
        }

        // Create cards from lesson sections
        if (Array.isArray(reviewer.sections)) {
            reviewer.sections.forEach(function (section) {
                const usefulLines = (section.content || [])
                    .map(function (line) {
                        return String(line).trim();
                    })
                    .filter(function (line) {
                        return line.length >= 35 && line.length <= 300;
                    });

                if (usefulLines.length) {
                    addCard(
                        "What does the lesson discuss about " +
                            section.heading + "?",
                        usefulLines[0]
                    );
                }
            });
        }

        return cards.slice(0, 20);
    }

    function showEmptyState(message) {
        flashcardContent.innerHTML = "";

        const card = document.createElement("div");
        card.className = "content-card empty-state";

        const heading = document.createElement("h2");
        heading.textContent = message;

        const paragraph = document.createElement("p");
        paragraph.textContent =
            "Generate a reviewer from one of your uploaded lessons first.";

        const link = document.createElement("a");
        link.href = "reviewer.html";
        link.className = "btn btn-primary";
        link.textContent = "Go to My Reviewer";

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
            "flashcard-status",
            "Known: " + knownCards.length +
            " | Still Learning: " + learningCards.length
        );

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

        function updateStatus() {
            status.textContent =
                "Known: " + knownCards.length +
                " | Still Learning: " + learningCards.length;
        }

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

        const heading = createElement("h2", "", "Flashcard Set Completed!");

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

        const reviewerLink = createElement("a", "btn btn-outline", "My Reviewer");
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

    // Use the most recently generated reviewer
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

document.addEventListener("DOMContentLoaded", function () {
    const STUDYMATE = window.StudyMate;
    const flashcardContent = document.querySelector("#flashcardContent");

    if (!flashcardContent) return;

    if (!STUDYMATE) {
        flashcardContent.textContent = "StudyMate could not be loaded.";
        return;
    }

    const currentUser = STUDYMATE.getCurrentUser();

    if (!currentUser || !currentUser.email) {
        window.location.href = "../index.html";
        return;
    }

    const API_BASE_URL = "https://studymate-group7-webdev.onrender.com";
    const reviewerStorageKey =
        "studyMateReviewer_" + currentUser.email.toLowerCase();

    let allCards = [];
    let cards = [];
    let currentIndex = 0;
    let isFlipped = false;
    let knownCards = [];
    let learningCards = [];
    let isStillLearningOnly = false;
    let isShuffled = false;
    let shuffleCount = 0;
    let feedbackMessage = "";
    let currentLessonContext = {
        lessonText: "",
        subject: "General",
        fileName: "Uploaded lesson"
    };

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
            return [];
        }
    }

    function buildLessonText(reviewer, file) {
        if (file && typeof file.text === "string" && file.text.trim().length >= 80) {
            return file.text.trim();
        }
        if (file && typeof file.content === "string" && file.content.trim().length >= 80) {
            return file.content.trim();
        }
        if (reviewer && typeof reviewer.lessonText === "string" && reviewer.lessonText.trim().length >= 80) {
            return reviewer.lessonText.trim();
        }

        const parts = [];
        if (reviewer?.lessonOverview) parts.push(reviewer.lessonOverview);
        if (reviewer?.summary) parts.push(reviewer.summary);

        if (Array.isArray(reviewer?.mainTopics)) {
            reviewer.mainTopics.forEach(function (topic) {
                if (topic?.heading) parts.push(topic.heading);
                if (topic?.explanation) parts.push(topic.explanation);
                if (Array.isArray(topic?.keyIdeas)) parts.push(topic.keyIdeas.join(". "));
                if (topic?.example) parts.push(topic.example);
            });
        }

        if (Array.isArray(reviewer?.keyTerms)) {
            reviewer.keyTerms.forEach(function (item) {
                if (item?.term && item?.definition) {
                    parts.push(item.term + ": " + item.definition);
                }
            });
        }

        if (Array.isArray(reviewer?.definitions)) {
            reviewer.definitions.forEach(function (item) {
                if (item?.term && item?.meaning) {
                    parts.push(item.term + ": " + item.meaning);
                }
            });
        }

        return parts.join("\n\n").trim();
    }

    async function fetchAIFlashcards(lessonText, subject, fileName) {
        const response = await fetch(API_BASE_URL + "/api/flashcards", {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                lessonText: lessonText,
                subject: subject || "General",
                fileName: fileName || "Uploaded Lesson",
                count: 18
            })
        });

        const data = await response.json().catch(function () {
            return {};
        });

        if (!response.ok || !data.success || !Array.isArray(data.flashcards)) {
            throw new Error(data.error || "Unable to generate flashcards.");
        }

        const seenQuestions = new Set();

        return data.flashcards
            .map(function (item) {
                return {
                    question: String(item.front || "").trim(),
                    answer: String(item.back || "").trim(),
                    sourceExcerpt: String(item.sourceExcerpt || "").trim(),
                    subject: subject || "Lesson Review",
                    fileName: fileName || "Uploaded lesson"
                };
            })
            .filter(function (card) {
                if (!card.question || !card.answer) return false;
                const key = card.question.toLowerCase();
                if (seenQuestions.has(key)) return false;
                seenQuestions.add(key);
                return true;
            })
            .slice(0, 20);
    }

    function createElement(tag, className, text) {
        const element = document.createElement(tag);
        if (className) element.className = className;
        if (text !== undefined) element.textContent = text;
        return element;
    }

    function showEmptyState(title, message) {
        flashcardContent.innerHTML = "";

        const card = createElement("div", "content-card empty-state");
        const heading = createElement("h2", "", title);
        const paragraph = createElement("p", "", message);
        const link = createElement("a", "btn btn-primary", "Go to My Reviewer");
        link.href = "reviewer.html";

        card.appendChild(heading);
        card.appendChild(paragraph);
        card.appendChild(link);
        flashcardContent.appendChild(card);
    }

    function showLoadingState(title, message) {
        flashcardContent.innerHTML = "";
        const card = createElement("div", "content-card empty-state");
        card.appendChild(createElement("h2", "", title || "Generating Flashcards..."));
        card.appendChild(createElement("p", "", message));
        flashcardContent.appendChild(card);
    }

    function shuffleCurrentDeck() {
        if (cards.length <= 1) {
            feedbackMessage = "Only 1 card in this deck—nothing to shuffle.";
            renderFlashcards();
            return;
        }

        const previousOrderKey = cards
            .map(function (c) { return c.question; })
            .join("||");

        const copy = cards.slice();

        for (let i = copy.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [copy[i], copy[j]] = [copy[j], copy[i]];
        }

        const newOrderKey = copy
            .map(function (c) { return c.question; })
            .join("||");

        if (newOrderKey === previousOrderKey) {
            [copy[0], copy[copy.length - 1]] = [copy[copy.length - 1], copy[0]];
        }

        cards = copy;
        currentIndex = 0;
        isFlipped = false;
        isShuffled = true;
        shuffleCount += 1;
        feedbackMessage =
            "Shuffle #" + shuffleCount + " applied! Card #1 is now: \"" + cards[0].question + "\"";
        renderFlashcards();
    }

    async function generateNewSet() {
        if (!currentLessonContext.lessonText || currentLessonContext.lessonText.trim().length < 80) {
            showEmptyState(
                "Not enough lesson text found.",
                "Make sure your uploaded lesson has readable text before generating flashcards."
            );
            return;
        }

        showLoadingState(
            "Generating New Flashcards...",
            "Creating a fresh set of lesson-grounded flashcards from " + currentLessonContext.fileName + "..."
        );

        try {
            const fetchedCards = await fetchAIFlashcards(
                currentLessonContext.lessonText,
                currentLessonContext.subject,
                currentLessonContext.fileName
            );

            if (!fetchedCards.length) {
                showEmptyState(
                    "No flashcards could be created.",
                    "Try generating flashcards from a lesson with clearer concepts and definitions."
                );
                return;
            }

            allCards = fetchedCards;
            cards = allCards.slice();
            currentIndex = 0;
            isFlipped = false;
            knownCards = [];
            learningCards = [];
            isStillLearningOnly = false;
            isShuffled = false;
            shuffleCount = 0;
            feedbackMessage = "New flashcard set generated (" + cards.length + " cards).";
            renderFlashcards();
        } catch (error) {
            showEmptyState(
                "Unable to generate new flashcards.",
                error.message || "Please try again later."
            );
        }
    }

    function applyStillLearningFilter() {
        const filtered = allCards.filter(function (card) {
            return learningCards.includes(card.question);
        });

        if (!filtered.length) {
            feedbackMessage = "No cards marked as Still Learning yet.";
            renderFlashcards();
            return false;
        }

        cards = filtered;
        currentIndex = 0;
        isFlipped = false;
        isStillLearningOnly = true;
        isShuffled = false;
        feedbackMessage = "Showing " + cards.length + " card(s) marked as Still Learning.";
        renderFlashcards();
        return true;
    }

    function showAllCardsMode() {
        cards = allCards.slice();
        currentIndex = 0;
        isFlipped = false;
        isStillLearningOnly = false;
        isShuffled = false;
        feedbackMessage = "Showing all " + cards.length + " cards in the set.";
        renderFlashcards();
    }

    function renderFlashcards() {
        flashcardContent.innerHTML = "";

        if (!cards.length) {
            showEmptyState(
                "No flashcards to display.",
                "Switch back to all cards or generate flashcards from a lesson first."
            );
            return;
        }

        const wrapper = createElement("div", "flashcard-study");
        const info = createElement("div", "flashcard-info");

        const modeTags = [];
        if (isStillLearningOnly) modeTags.push("Weak Cards Filter");
        if (isShuffled) modeTags.push("Shuffled (#" + shuffleCount + ")");
        const tagText = modeTags.length ? " · " + modeTags.join(" · ") : "";

        const subject = createElement(
            "span",
            "flashcard-counter",
            (cards[currentIndex].subject || "Lesson Review") + tagText
        );

        const counter = createElement(
            "span",
            "flashcard-counter",
            "Card " + (currentIndex + 1) + " of " + cards.length
        );

        info.appendChild(subject);
        info.appendChild(counter);

        const progress = createElement("div", "flashcard-progress");
        const progressBar = createElement("div", "flashcard-progress-bar");
        progressBar.style.width = ((currentIndex + 1) / cards.length) * 100 + "%";
        progress.appendChild(progressBar);

        const flashcard = createElement("div", "flashcard-card");
        if (isFlipped) flashcard.classList.add("flipped");

        flashcard.setAttribute("role", "button");
        flashcard.setAttribute("tabindex", "0");
        flashcard.setAttribute("aria-label", "Flip flashcard");

        const inner = createElement("div", "flashcard-inner");

        const front = createElement("div", "flashcard-front");
        front.appendChild(createElement("p", "eyebrow", "QUESTION"));
        front.appendChild(createElement("h2", "", cards[currentIndex].question));
        front.appendChild(createElement("p", "flashcard-hint", "Click the card to reveal the answer"));

        const back = createElement("div", "flashcard-back");
        back.appendChild(createElement("p", "eyebrow", "ANSWER"));
        back.appendChild(createElement("p", "", cards[currentIndex].answer));
        back.appendChild(createElement("p", "flashcard-hint", "Click the card to return to the question"));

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

        const previousButton = createElement("button", "btn btn-outline", "Previous");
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
        status.textContent =
            "Known: " + knownCards.length +
            " | Still Learning: " + learningCards.length +
            " | Total Set: " + allCards.length;

        const statusControls = createElement("div", "flashcard-action-buttons");

        const knownButton = createElement("button", "btn btn-outline", "✓ I Know This");
        knownButton.type = "button";
        knownButton.addEventListener("click", function () {
            const question = cards[currentIndex].question;
            if (!knownCards.includes(question)) knownCards.push(question);
            learningCards = learningCards.filter(function (item) {
                return item !== question;
            });
            feedbackMessage = "Marked card as I Know This.";
            renderFlashcards();
        });

        // Single "Still Learning" button to mark current card
        const learningButton = createElement("button", "btn btn-outline", "Still Learning");
        learningButton.type = "button";
        learningButton.addEventListener("click", function () {
            const question = cards[currentIndex].question;
            if (!learningCards.includes(question)) learningCards.push(question);
            knownCards = knownCards.filter(function (item) {
                return item !== question;
            });
            feedbackMessage = "Marked card as Still Learning.";
            renderFlashcards();
        });

        const shuffleButton = createElement("button", "btn btn-outline", "Shuffle Cards");
        shuffleButton.type = "button";
        shuffleButton.addEventListener("click", shuffleCurrentDeck);

        // Distinct filter toggle button (not named "Still Learning" so it doesn't look duplicated)
        const filterWeakButton = createElement(
            "button",
            "btn btn-outline",
            isStillLearningOnly
                ? "Show All Cards (" + allCards.length + ")"
                : "Filter Weak Cards (" + learningCards.length + ")"
        );
        filterWeakButton.type = "button";
        filterWeakButton.addEventListener("click", function () {
            if (isStillLearningOnly) {
                showAllCardsMode();
            } else {
                applyStillLearningFilter();
            }
        });

        const generateNewButton = createElement(
            "button",
            "btn btn-outline",
            "Generate New Flashcards"
        );
        generateNewButton.type = "button";
        generateNewButton.addEventListener("click", generateNewSet);

        statusControls.appendChild(knownButton);
        statusControls.appendChild(learningButton);
        statusControls.appendChild(shuffleButton);
        statusControls.appendChild(filterWeakButton);
        statusControls.appendChild(generateNewButton);

        wrapper.appendChild(info);
        wrapper.appendChild(progress);
        wrapper.appendChild(flashcard);
        wrapper.appendChild(controls);
        wrapper.appendChild(status);

        if (feedbackMessage) {
            const notice = createElement("p", "flashcard-hint", feedbackMessage);
            wrapper.appendChild(notice);
        }

        wrapper.appendChild(statusControls);

        // Live Deck Order list so shuffle changes are immediately visible
        const orderBox = createElement("div", "flashcard-status");
        const orderItems = cards.map(function (c, idx) {
            const prefix = idx === currentIndex ? "[Active] " : "";
            return prefix + "#" + (idx + 1) + ": " + c.question;
        });
        orderBox.textContent = "Deck Order: " + orderItems.join("  •  ");
        wrapper.appendChild(orderBox);

        const source = createElement(
            "p",
            "flashcard-status",
            "Source: " + (cards[currentIndex].fileName || "Uploaded lesson")
        );
        wrapper.appendChild(source);

        flashcardContent.appendChild(wrapper);
    }

    function showCompletion() {
        flashcardContent.innerHTML = "";

        const card = createElement("div", "content-card empty-state");
        card.appendChild(createElement("h2", "", "Flashcard Set Completed!"));
        card.appendChild(createElement("p", "", "You reviewed " + cards.length + " flashcards in this round."));
        card.appendChild(createElement("p", "", "Known: " + knownCards.length));
        card.appendChild(createElement("p", "", "Still Learning: " + learningCards.length));

        const restartButton = createElement("button", "btn btn-primary", "Review Again");
        restartButton.type = "button";
        restartButton.addEventListener("click", function () {
            currentIndex = 0;
            isFlipped = false;
            feedbackMessage = "";
            renderFlashcards();
        });

        card.appendChild(restartButton);

        if (learningCards.length > 0 && !isStillLearningOnly) {
            const reviewWeakButton = createElement(
                "button",
                "btn btn-outline",
                "Filter Weak Cards (" + learningCards.length + ")"
            );
            reviewWeakButton.type = "button";
            reviewWeakButton.addEventListener("click", function () {
                applyStillLearningFilter();
            });
            card.appendChild(reviewWeakButton);
        }

        if (isStillLearningOnly) {
            const allCardsButton = createElement(
                "button",
                "btn btn-outline",
                "Show All Cards (" + allCards.length + ")"
            );
            allCardsButton.type = "button";
            allCardsButton.addEventListener("click", showAllCardsMode);
            card.appendChild(allCardsButton);
        }

        const newSetButton = createElement(
            "button",
            "btn btn-outline",
            "Generate New Flashcards"
        );
        newSetButton.type = "button";
        newSetButton.addEventListener("click", generateNewSet);
        card.appendChild(newSetButton);

        const reviewerLink = createElement("a", "btn btn-outline", "My Reviewer");
        reviewerLink.href = "reviewer.html";

        card.appendChild(reviewerLink);
        flashcardContent.appendChild(card);
    }

    async function init() {
        const savedReviewers = getSavedReviewers();
        const uploadedFiles = getUploadedFiles();

        if (!savedReviewers.length && !uploadedFiles.length) {
            showEmptyState(
                "No flashcards available yet.",
                "Upload your lesson materials and generate a reviewer first."
            );
            return;
        }

        const latestReviewer = savedReviewers[savedReviewers.length - 1] || null;
        const matchingFile = latestReviewer?.fileId
            ? uploadedFiles.find(function (f) {
                return String(f.id) === String(latestReviewer.fileId);
            })
            : uploadedFiles[uploadedFiles.length - 1] || null;

        const lessonText = buildLessonText(latestReviewer, matchingFile);
        const subject = latestReviewer?.subject || matchingFile?.subject || "General";
        const fileName = latestReviewer?.fileName || matchingFile?.name || "Uploaded lesson";

        currentLessonContext = {
            lessonText: lessonText,
            subject: subject,
            fileName: fileName
        };

        if (!lessonText || lessonText.trim().length < 80) {
            showEmptyState(
                "Not enough lesson text found.",
                "Make sure your uploaded lesson has readable text before generating flashcards."
            );
            return;
        }

        showLoadingState(
            "Generating Flashcards...",
            "Creating lesson-grounded flashcards from " + fileName + "..."
        );

        try {
            const fetchedCards = await fetchAIFlashcards(lessonText, subject, fileName);

            if (!fetchedCards.length) {
                showEmptyState(
                    "No flashcards could be created.",
                    "Try generating flashcards from a lesson with clearer concepts and definitions."
                );
                return;
            }

            allCards = fetchedCards;
            cards = allCards.slice();
            currentIndex = 0;
            isFlipped = false;
            knownCards = [];
            learningCards = [];
            isStillLearningOnly = false;
            isShuffled = false;
            shuffleCount = 0;
            feedbackMessage = "";
            renderFlashcards();
        } catch (error) {
            showEmptyState(
                "Unable to load flashcards.",
                error.message || "Please try again later."
            );
        }
    }

    init();
});

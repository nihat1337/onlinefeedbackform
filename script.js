// =========================================================
// 1. SETTINGS
// =========================================================

// The address of this page, taken from the browser's address bar.
// Online it is the real web address, so the QR code and the NFC sticker always open the right page.
const SITE_URL = location.origin + location.pathname;

// A free service that draws a QR code picture for any text we give it
const QR_SERVICE = "https://api.qrserver.com/v1/create-qr-code/?size=300x300&margin=0&data=";

// The online database (Supabase).
// This key is PUBLIC on purpose: the database itself decides what visitors may do
// (read reviews, add a review, vote, delete their OWN review). Nothing else.
const SUPABASE_URL = "https://hvivkznvpjlrzjgnxfpf.supabase.co";
const SUPABASE_KEY = "sb_publishable_iVcefbrttK5YMx3O5Q28_Q_Rv6W38Uv";

// How often we ask the database for new reviews (5000 ms = 5 seconds)
const REFRESH_EVERY = 5000;

// =========================================================
// 2. FIND THE ELEMENTS WE WILL USE
// =========================================================

// The form
const form = document.getElementById("feedback-form");
const steps = document.querySelectorAll(".step");
const stepperItems = document.querySelectorAll(".stepper-item");
const stepNumber = document.getElementById("step-number");
const backBtn = document.getElementById("back-btn");
const nextBtn = document.getElementById("next-btn");
const emojiFace = document.getElementById("emoji-face");
const moodText = document.getElementById("mood");
const ratingError = document.getElementById("rating-error");
const commentBox = document.getElementById("comment");
const charCount = document.getElementById("char-count");
const counter = document.getElementById("counter");
const recap = document.getElementById("recap");
const nameInput = document.getElementById("name");
const anonymousBox = document.getElementById("anonymous");
const toast = document.getElementById("toast");

// The results
const heroTotal = document.getElementById("hero-total");
const heroAverage = document.getElementById("hero-average");
const heroRecommend = document.getElementById("hero-recommend");
const liveStatus = document.getElementById("live-status");
const avgScore = document.getElementById("avg-score");
const avgStars = document.getElementById("avg-stars");
const totalCount = document.getElementById("total-count");
const topLikedList = document.getElementById("top-liked-list");
const topLikedEmpty = document.getElementById("top-liked-empty");
const searchInput = document.getElementById("search");
const filterSelect = document.getElementById("filter");
const sortSelect = document.getElementById("sort");
const showingText = document.getElementById("showing");
const emptyState = document.getElementById("empty-state");
const emptyText = document.getElementById("empty-text");
const reviewList = document.getElementById("review-list");

// "Open on your phone" (QR code) and "Write NFC sticker"
const qrBtn = document.getElementById("qr-btn");
const qrDialog = document.getElementById("qr-dialog");
const qrImage = document.getElementById("qr-image");
const siteLink = document.getElementById("site-link");
const copyBtn = document.getElementById("copy-btn");
const nfcOpenBtn = document.getElementById("nfc-open-btn");
const nfcDialog = document.getElementById("nfc-dialog");
const nfcBtn = document.getElementById("nfc-btn");
const nfcHint = document.getElementById("nfc-hint");

const themeBtn = document.getElementById("theme-btn");

// The face + text for each rating. moods[0] = nothing chosen yet, moods[5] = 5 stars.
const moods = [
    { face: "🤔", text: "Choose a rating" },
    { face: "😡", text: "Very bad" },
    { face: "😕", text: "Bad" },
    { face: "😐", text: "Okay" },
    { face: "🙂", text: "Good" },
    { face: "😍", text: "Excellent!" }
];

const likeOptions = ["Design", "Speed", "Content", "Support", "Price"];
const medals = ["🥇", "🥈", "🥉"];
const avatarColors = ["#1a73e8", "#188038", "#e8710a", "#d93025", "#00796b", "#5f6368", "#795548"];

// =========================================================
// 3. DATA
// =========================================================

// All the reviews, downloaded from the database (newest first)
let feedbackList = [];
let loadedOnce = false;   // false until the first download has finished
let isOnline = true;      // could we reach the database the last time we tried?
let refreshing = false;   // true while a download is running
let glowIds = [];         // reviews that just arrived: they glow for a moment

// Saved in THIS browser only (localStorage keeps it after a refresh):
// - votedIds:  the reviews you marked "helpful"
// - myReviews: the reviews YOU sent, each with its secret delete code
let votedIds = JSON.parse(localStorage.getItem("votedIds")) || [];
let myReviews = JSON.parse(localStorage.getItem("myReviews")) || [];

function saveToStorage() {
    localStorage.setItem("votedIds", JSON.stringify(votedIds));
    localStorage.setItem("myReviews", JSON.stringify(myReviews));
}

// =========================================================
// 4. TALKING TO THE DATABASE (fetch)
// fetch() sends a request over the internet and gets an answer back.
// That takes time, so these functions are "async", and "await" waits for
// the answer WITHOUT freezing the page.
// =========================================================

// Every request carries our public key
const HEADERS = {
    "apikey": SUPABASE_KEY,
    "Content-Type": "application/json"
};

// Download all the reviews, newest first
async function getAllFeedback() {
    // We ask only for these columns. (The email and the delete codes stay private.)
    const columns = "id,created_at,name,anonymous,category,rating,recommend,liked,comment,helpful";
    const address = `${SUPABASE_URL}/rest/v1/feedback?select=${columns}&order=created_at.desc`;

    const response = await fetch(address, { headers: HEADERS });
    if (!response.ok) {
        throw new Error("The database answered with error " + response.status);
    }
    const rows = await response.json();  // JSON text → an array of objects
    return rows.map(fromDatabase);
}

// Save one new review
async function addFeedback(row) {
    const response = await fetch(`${SUPABASE_URL}/rest/v1/feedback`, {
        method: "POST",                  // POST = "add something new"
        headers: HEADERS,
        body: JSON.stringify(row)        // our object → JSON text
    });
    if (!response.ok) {
        throw new Error("The database answered with error " + response.status);
    }
}

// Run a small program that lives inside the database:
// "vote_helpful" or "delete_my_feedback"
async function callDatabaseFunction(name, values) {
    const response = await fetch(`${SUPABASE_URL}/rest/v1/rpc/${name}`, {
        method: "POST",
        headers: HEADERS,
        body: JSON.stringify(values)
    });
    if (!response.ok) {
        throw new Error("The database answered with error " + response.status);
    }
}

// The database writes the time as text ("2026-12-06T16:30:00Z").
// We turn it into milliseconds, like Date.now(), so sorting and "2h ago" work.
function fromDatabase(row) {
    return {
        id: row.id,
        time: new Date(row.created_at).getTime(),
        name: row.name,
        anonymous: row.anonymous,
        category: row.category,
        rating: row.rating,
        recommend: row.recommend,
        liked: row.liked,
        comment: row.comment,
        helpful: row.helpful
    };
}

// Download the reviews again, and redraw the page if something changed
async function refreshFeedback() {
    if (refreshing) {
        return;  // a download is already running
    }
    refreshing = true;

    let newList;
    try {
        newList = await getAllFeedback();
    } catch (error) {
        setOnline(false);
        if (!loadedOnce) {
            showResults();  // shows "Can't reach the database"
        }
        refreshing = false;
        return;
    }
    setOnline(true);

    // Which reviews are new since the last download?
    if (loadedOnce) {
        const oldIds = feedbackList.map(item => item.id);
        const arrived = newList.filter(item => !oldIds.includes(item.id));
        glowIds = arrived.map(item => item.id);

        // Someone ELSE sent a review → tell everyone who is watching
        const fromOthers = arrived.filter(item => findMine(item.id) === undefined);
        if (fromOthers.length > 0) {
            showToast(`💬 New feedback from ${displayName(fromOthers[0])}!`);
        }
    }

    // Redraw only when something really changed (comparing the JSON text is an easy way)
    if (!loadedOnce || JSON.stringify(newList) !== JSON.stringify(feedbackList)) {
        feedbackList = newList;
        loadedOnce = true;
        showResults();
    }
    refreshing = false;
}

// The small "● Live" / "● Offline" label above the reviews
function setOnline(online) {
    isOnline = online;
    liveStatus.textContent = online ? "● Live" : "● Offline";
    liveStatus.classList.toggle("offline", !online);
}

// =========================================================
// 5. SMALL HELPER FUNCTIONS
// =========================================================

// makeStars(3) → "★★★☆☆"
function makeStars(count) {
    return "★".repeat(count) + "☆".repeat(5 - count);
}

// The name shown in the public list
function displayName(item) {
    if (item.anonymous) {
        return "Anonymous";
    }
    return item.name;
}

// Turns "yes" / "maybe" / "no" into a short label
function recommendLabel(answer) {
    if (answer === "yes") {
        return "👍 Recommends";
    } else if (answer === "maybe") {
        return "🤔 Maybe";
    } else {
        return "👎 Doesn't recommend";
    }
}

// timeAgo(a time) → "just now", "5 min ago", "3h ago", "2d ago"
function timeAgo(time) {
    const seconds = Math.floor((Date.now() - time) / 1000);
    const minutes = Math.floor(seconds / 60);
    const hours = Math.floor(minutes / 60);
    const days = Math.floor(hours / 24);

    if (seconds < 60) {
        return "just now";
    } else if (minutes < 60) {
        return minutes + " min ago";
    } else if (hours < 24) {
        return hours + "h ago";
    } else {
        return days + "d ago";
    }
}

// The same name always gets the same avatar color
function avatarColor(name) {
    const number = name.charCodeAt(0) + name.length;
    return avatarColors[number % avatarColors.length];  // % keeps the index inside the array
}

function getCheckedStar() {
    return document.querySelector('input[name="rating"]:checked');  // null if no star is chosen
}

// Did I send this review? Gives { id, token } or undefined
function findMine(id) {
    return myReviews.find(review => review.id === id);
}

// =========================================================
// 6. THE 3-STEP FORM
// =========================================================
let currentStep = 0;  // 0 = step 1, 1 = step 2, 2 = step 3

function showStep(number) {
    currentStep = number;

    // Show only the current step, hide the others
    steps.forEach(function (step, index) {
        step.hidden = index !== number;
    });

    // Update the circles at the top.
    // classList.toggle("name", true) adds the class, toggle("name", false) removes it.
    stepperItems.forEach(function (item, index) {
        item.classList.toggle("active", index === number);
        item.classList.toggle("done", index < number);
    });

    stepNumber.textContent = number + 1;
    backBtn.hidden = number === 0;  // no "Back" on the first step

    const isLastStep = number === steps.length - 1;
    if (isLastStep) {
        nextBtn.textContent = "Send feedback 🚀";
        updateRecap();
    } else {
        nextBtn.textContent = "Next →";
    }
}

// Checks only the fields of ONE step. Returns true if everything is OK.
function stepIsValid(number) {
    // Step 2 starts with the stars, so check them first
    if (number === 1 && getCheckedStar() === null) {
        ratingError.textContent = "Please choose a rating (1 to 5 stars).";
        return false;
    }

    const fields = steps[number].querySelectorAll("input, select, textarea");
    for (let i = 0; i < fields.length; i++) {
        // checkValidity() uses the HTML rules: required, minlength, type="email"...
        if (!fields[i].checkValidity()) {
            fields[i].reportValidity();  // shows the browser's message next to the field
            return false;
        }
    }
    return true;
}

// A short reminder on step 3: "You are rating: Course · ★★★★☆"
function updateRecap() {
    const category = document.getElementById("category").value;
    const stars = makeStars(Number(getCheckedStar().value));
    recap.textContent = `You are rating: ${category} · ${stars}`;
}

backBtn.addEventListener("click", function () {
    showStep(currentStep - 1);
});

// =========================================================
// 7. LIVE REACTIONS WHILE FILLING THE FORM
// =========================================================

// Choosing a star changes the emoji face and the text
const starInputs = document.querySelectorAll('input[name="rating"]');
starInputs.forEach(function (star) {
    star.addEventListener("change", function () {
        const mood = moods[star.value];
        emojiFace.textContent = mood.face;
        moodText.textContent = mood.text;
        ratingError.textContent = "";

        // Restart the bounce animation: remove the class, then add it again a moment later
        emojiFace.classList.remove("bounce");
        setTimeout(function () {
            emojiFace.classList.add("bounce");
        }, 10);
    });
});

// "Continue as anonymous": switch the name box off, so no name is needed.
// (A disabled field is skipped when the form is checked.)
anonymousBox.addEventListener("change", function () {
    nameInput.disabled = anonymousBox.checked;
    if (anonymousBox.checked) {
        nameInput.value = "";
        nameInput.placeholder = "Anonymous";
    } else {
        nameInput.placeholder = "Your full name";
        nameInput.focus();
    }
});

// Live character counter (turns red when almost full)
commentBox.addEventListener("input", function () {
    const length = commentBox.value.length;
    charCount.textContent = length;
    counter.classList.toggle("warn", length >= 270);
});

// form.reset() clears the inputs by itself, but not our own texts
form.addEventListener("reset", function () {
    emojiFace.textContent = moods[0].face;
    moodText.textContent = moods[0].text;
    ratingError.textContent = "";
    charCount.textContent = "0";
    counter.classList.remove("warn");
    nameInput.disabled = false;
    nameInput.placeholder = "Your full name";
});

// =========================================================
// 8. THE "NEXT" / "SEND" BUTTON
// It is a submit button, so clicking it (or pressing Enter) fires "submit".
// =========================================================
form.addEventListener("submit", async function (event) {
    // Normally a form reloads the page when sent. We stop that.
    event.preventDefault();

    if (!stepIsValid(currentStep)) {
        return;  // something is missing: stay on this step
    }

    // Not on the last step yet? Then go to the next step.
    if (currentStep < steps.length - 1) {
        showStep(currentStep + 1);
        return;
    }

    // ---- Last step: collect all the answers ----
    const liked = [];
    const checkedBoxes = document.querySelectorAll('input[name="liked"]:checked');
    for (let i = 0; i < checkedBoxes.length; i++) {
        liked.push(checkedBoxes[i].value);
    }

    const isAnonymous = anonymousBox.checked;
    const realName = nameInput.value.trim() || "Anonymous";

    // One object = one row in the database
    const row = {
        id: crypto.randomUUID(),            // a random id like "3f2a…", no other review has it
        name: isAnonymous ? "Anonymous" : realName,  // anonymous? no name is saved
        email: document.getElementById("email").value.trim(),
        anonymous: isAnonymous,
        category: document.getElementById("category").value,
        rating: Number(getCheckedStar().value),   // "4" (text) → 4 (number)
        recommend: document.querySelector('input[name="recommend"]:checked').value,
        liked: liked,
        comment: commentBox.value.trim(),
        delete_token: crypto.randomUUID()   // a secret code: only its owner can delete this review
    };

    // ---- Send it to the database ----
    nextBtn.disabled = true;                // no double clicks while sending
    nextBtn.textContent = "Sending...";
    try {
        await addFeedback(row);
    } catch (error) {
        showToast("Couldn't send your feedback. Check the internet and try again.");
        nextBtn.disabled = false;
        nextBtn.textContent = "Send feedback 🚀";
        return;  // keep the form as it is, so nothing is lost
    }

    // Remember in THIS browser that the review is mine (and its secret code)
    myReviews.push({ id: row.id, token: row.delete_token });
    saveToStorage();

    // Show the newest first, with no filters, so the person sees their own review
    searchInput.value = "";
    filterSelect.value = "all";
    sortSelect.value = "newest";

    if (isAnonymous) {
        showToast("Thank you! Your feedback was saved 🎉");
    } else {
        showToast(`Thank you, ${realName}! Your feedback was saved 🎉`);
    }
    launchConfetti();

    form.reset();
    showStep(0);
    nextBtn.disabled = false;

    await refreshFeedback();  // download again: the new review appears and glows
});

// =========================================================
// 9. TOAST MESSAGE + CONFETTI
// =========================================================
let toastTimer;

function showToast(message) {
    toast.textContent = message;
    toast.classList.add("show");

    clearTimeout(toastTimer);  // if a toast is already showing, start its timer again
    toastTimer = setTimeout(function () {
        toast.classList.remove("show");
    }, 3500);
}

function launchConfetti() {
    const pieces = ["🎉", "⭐", "✨", "🎊", "👏"];

    for (let i = 0; i < 40; i++) {
        const piece = document.createElement("span");
        piece.className = "confetti";
        piece.textContent = pieces[Math.floor(Math.random() * pieces.length)];  // a random one

        // Math.random() gives a random number between 0 and 1
        piece.style.left = Math.random() * 100 + "vw";
        piece.style.fontSize = 16 + Math.random() * 18 + "px";
        piece.style.animationDelay = Math.random() * 0.6 + "s";

        document.body.appendChild(piece);

        // Remove it after it has fallen, so the page doesn't fill up
        setTimeout(function () {
            piece.remove();
        }, 3500);
    }
}

// =========================================================
// 10. SHOWING THE RESULTS
// =========================================================
function showResults() {
    const total = feedbackList.length;

    // ---- Average rating (reduce adds all the ratings together) ----
    const sum = feedbackList.reduce((runningSum, item) => runningSum + item.rating, 0);
    const average = total === 0 ? 0 : sum / total;

    // ---- How many people would recommend us? ----
    const yesCount = feedbackList.filter(item => item.recommend === "yes").length;
    const recommendPercent = total === 0 ? 0 : Math.round((yesCount / total) * 100);

    // The numbers at the top of the page
    heroTotal.textContent = total;
    heroAverage.textContent = average.toFixed(1);  // 4.333 → "4.3"
    heroRecommend.textContent = recommendPercent + "%";

    // The big score
    avgScore.textContent = average.toFixed(1);
    avgStars.textContent = makeStars(Math.round(average));
    totalCount.textContent = total === 1 ? "1 review" : total + " reviews";

    // ---- The 5 bars: count how many reviews have each rating ----
    for (let star = 5; star >= 1; star--) {
        const count = feedbackList.filter(item => item.rating === star).length;
        const percent = total === 0 ? 0 : (count / total) * 100;

        document.getElementById("bar-" + star).style.width = percent + "%";
        document.getElementById("count-" + star).textContent = count;
    }

    showTopLiked();
    showList();
}

// 🥇🥈🥉 The 3 things people liked the most
function showTopLiked() {
    // For each option, count how many reviews liked it → [{ name: "Design", count: 4 }, ...]
    const counts = likeOptions.map(function (option) {
        const count = feedbackList.filter(item => item.liked.includes(option)).length;
        return { name: option, count: count };
    });

    counts.sort((a, b) => b.count - a.count);  // biggest count first
    const top = counts.filter(item => item.count > 0).slice(0, 3);  // keep the first 3

    topLikedList.innerHTML = "";
    top.forEach(function (item, index) {
        const li = document.createElement("li");
        // Safe to use innerHTML here: these words come from OUR likeOptions array, not from the user
        li.innerHTML = `<span>${medals[index]} ${item.name}</span><strong>${item.count}</strong>`;
        topLikedList.appendChild(li);
    });

    topLikedEmpty.hidden = top.length > 0;
}

// The list of cards (after search, filter and sort)
function showList() {
    const total = feedbackList.length;
    const searchText = searchInput.value.trim().toLowerCase();
    const chosenRating = filterSelect.value;  // "all" or "1" ... "5"

    // ---- 1. Keep only the reviews that match the search AND the rating filter ----
    // (filter makes a NEW array, so sorting it later doesn't change feedbackList)
    const visible = feedbackList.filter(function (item) {
        const text = (displayName(item) + " " + item.category + " " + item.comment).toLowerCase();
        const matchesSearch = text.includes(searchText);
        const matchesRating = chosenRating === "all" || item.rating === Number(chosenRating);
        return matchesSearch && matchesRating;
    });

    // ---- 2. Sort. sort() compares two reviews (a, b): a negative result puts a first ----
    switch (sortSelect.value) {
        case "newest":
            visible.sort((a, b) => b.time - a.time);
            break;
        case "oldest":
            visible.sort((a, b) => a.time - b.time);
            break;
        case "highest":
            visible.sort((a, b) => b.rating - a.rating);
            break;
        case "lowest":
            visible.sort((a, b) => a.rating - b.rating);
            break;
        case "helpful":
            visible.sort((a, b) => b.helpful - a.helpful);
            break;
    }

    // ---- 3. Draw the cards ----
    reviewList.innerHTML = "";  // remove the old cards first
    visible.forEach(function (item) {
        reviewList.appendChild(createReviewCard(item));
    });
    glowIds = [];  // the glow only happens once

    // ---- 4. Messages ----
    if (!loadedOnce) {
        emptyText.textContent = isOnline ? "Loading feedback..." : "Can't reach the database. Check your internet connection.";
        showingText.textContent = "";
    } else if (total === 0) {
        emptyText.textContent = "No feedback yet. Be the first!";
        showingText.textContent = "";
    } else {
        emptyText.textContent = "Nothing matches your search.";
        showingText.textContent = `Showing ${visible.length} of ${total}`;
    }
    emptyState.hidden = visible.length > 0;
}

// Builds one feedback card: <li class="review"> ... </li>
function createReviewCard(item) {
    const li = document.createElement("li");
    li.className = "review";
    if (glowIds.includes(item.id)) {
        li.classList.add("is-new");
    }

    // Our own HTML structure (safe, we wrote it)
    li.innerHTML = `
        <div class="review-head">
            <span class="avatar"></span>
            <div class="review-who">
                <strong class="review-name"></strong>
                <span class="review-meta"></span>
            </div>
            <span class="review-stars">${makeStars(item.rating)}</span>
        </div>
        <p class="review-comment"></p>
        <div class="tags"></div>
        <div class="review-actions">
            <button type="button" class="helpful-btn"></button>
            <button type="button" class="delete-btn" title="Delete your feedback" aria-label="Delete your feedback">🗑️</button>
        </div>
    `;

    // The user's own words go in with textContent, NOT innerHTML.
    // textContent shows the text exactly as typed, so nobody can sneak HTML/code into the page.
    const name = displayName(item);
    const mine = findMine(item.id);

    const avatar = li.querySelector(".avatar");
    avatar.textContent = item.anonymous ? "🕶️" : name[0].toUpperCase();
    avatar.style.backgroundColor = avatarColor(name);

    li.querySelector(".review-name").textContent = name;

    const meta = li.querySelector(".review-meta");
    meta.textContent = item.category + " · " + timeAgo(item.time) + (mine ? " · your review" : "");
    meta.title = new Date(item.time).toLocaleString();  // hover to see the exact date

    const commentP = li.querySelector(".review-comment");
    if (item.comment === "") {
        commentP.textContent = "(no comment)";
        commentP.classList.add("no-comment");
    } else {
        commentP.textContent = item.comment;
    }

    // Tags: first the "recommend" answer, then every "liked" item
    const tags = li.querySelector(".tags");

    const recommendTag = document.createElement("span");
    recommendTag.className = "tag";
    if (item.recommend === "yes") {
        recommendTag.classList.add("tag-recommend");
    }
    recommendTag.textContent = recommendLabel(item.recommend);
    tags.appendChild(recommendTag);

    item.liked.forEach(function (thing) {
        const tag = document.createElement("span");
        tag.className = "tag";
        tag.textContent = "♥ " + thing;
        tags.appendChild(tag);
    });

    // ---- "Helpful" button: click once to vote, click again to take the vote back ----
    const helpfulBtn = li.querySelector(".helpful-btn");
    updateHelpfulButton(helpfulBtn, item);

    helpfulBtn.addEventListener("click", async function () {
        let change;
        if (votedIds.includes(item.id)) {
            votedIds = votedIds.filter(id => id !== item.id);  // remove my vote
            change = -1;
        } else {
            votedIds.push(item.id);                            // add my vote
            change = 1;
        }
        item.helpful = item.helpful + change;  // show it right away...
        saveToStorage();
        updateHelpfulButton(helpfulBtn, item);

        try {
            // ...then tell the database
            await callDatabaseFunction("vote_helpful", { p_id: item.id, p_change: change });
        } catch (error) {
            showToast("Couldn't save your vote. Check the internet.");
        }
    });

    // ---- Delete: ONLY on your own reviews ----
    const deleteBtn = li.querySelector(".delete-btn");
    if (mine === undefined) {
        deleteBtn.remove();  // not your review → no delete button
    } else {
        deleteBtn.addEventListener("click", async function () {
            if (!confirm("Delete your feedback?")) {
                return;
            }
            try {
                // The database deletes it only if the secret code matches
                await callDatabaseFunction("delete_my_feedback", { p_id: item.id, p_token: mine.token });
            } catch (error) {
                showToast("Couldn't delete it. Check the internet.");
                return;
            }
            myReviews = myReviews.filter(review => review.id !== item.id);
            votedIds = votedIds.filter(id => id !== item.id);
            saveToStorage();
            showToast("Your feedback was deleted 🗑️");
            await refreshFeedback();
        });
    }

    return li;
}

function updateHelpfulButton(button, item) {
    button.textContent = `👍 Helpful (${item.helpful})`;
    button.classList.toggle("voted", votedIds.includes(item.id));
}

// Search, filter and sort: draw the list again whenever they change
searchInput.addEventListener("input", showList);
filterSelect.addEventListener("change", showList);
sortSelect.addEventListener("change", showList);

// =========================================================
// 11. QR CODE (on computers) + NFC STICKER (on Android phones)
// =========================================================

// navigator.userAgent is a text in which the browser says what device it runs on
const onPhone = navigator.userAgent.includes("iPhone") || navigator.userAgent.includes("Android");

// Writing NFC stickers from a website only works in Chrome on Android phones
const canWriteNfc = "NDEFReader" in window;

// Show only the buttons that make sense on this device:
// on a phone you are already "on your phone", so no QR code button there
qrBtn.hidden = onPhone;
nfcOpenBtn.hidden = !canWriteNfc;

// ---- QR code: open this site on another device ----
if (location.protocol === "file:") {
    // Opened as a file on a laptop: a phone can't open that, so no QR code
    qrImage.hidden = true;
    siteLink.textContent = "Put the site online first: a phone can't open a file that is on your laptop.";
} else {
    // encodeURIComponent makes the address safe to put inside another address
    qrImage.src = QR_SERVICE + encodeURIComponent(SITE_URL);
    siteLink.href = SITE_URL;
    siteLink.textContent = SITE_URL.replace("https://", "");
}

qrBtn.addEventListener("click", function () {
    qrDialog.showModal();
});

// Copy the link
copyBtn.addEventListener("click", async function () {
    try {
        await navigator.clipboard.writeText(SITE_URL);
        copyBtn.textContent = "✅ Copied!";
    } catch (error) {
        copyBtn.textContent = "❌ Couldn't copy";
    }
    setTimeout(function () {
        copyBtn.textContent = "📋 Copy link";
    }, 2000);
});

// ---- NFC sticker: save this site's address onto a blank sticker ----
nfcOpenBtn.addEventListener("click", function () {
    nfcDialog.showModal();
});

nfcBtn.addEventListener("click", async function () {
    try {
        const writer = new NDEFReader();
        nfcHint.textContent = "Now hold the sticker to the back of your phone...";
        // Write ONE record of type "url" with our website address
        await writer.write({ records: [{ recordType: "url", data: SITE_URL }] });
        nfcHint.textContent = "✅ Done! Now any phone that taps the sticker opens the site.";
    } catch (error) {
        nfcHint.textContent = "❌ Couldn't write the sticker: " + error.message;
    }
});

// Both pop-ups: a click on the dark area around the window closes it
[qrDialog, nfcDialog].forEach(function (dialog) {
    dialog.addEventListener("click", function (event) {
        if (event.target === dialog) {
            dialog.close();
        }
    });
});

// =========================================================
// 12. DARK MODE (remembered in localStorage)
// =========================================================
function updateThemeButton() {
    if (document.body.classList.contains("dark")) {
        themeBtn.textContent = "☀️";
    } else {
        themeBtn.textContent = "🌙";
    }
}

if (localStorage.getItem("theme") === "dark") {
    document.body.classList.add("dark");
}
updateThemeButton();

themeBtn.addEventListener("click", function () {
    document.body.classList.toggle("dark");  // add the class if missing, remove it if there
    const isDark = document.body.classList.contains("dark");
    localStorage.setItem("theme", isDark ? "dark" : "light");
    updateThemeButton();
});

// =========================================================
// 13. START
// =========================================================
showStep(0);
showResults();                                // shows "Loading feedback..." first
refreshFeedback();                            // the first download
setInterval(refreshFeedback, REFRESH_EVERY);  // then again every 5 seconds

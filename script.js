const SITE_URL = location.origin + location.pathname;

const QR_SERVICE = "https://api.qrserver.com/v1/create-qr-code/?size=300x300&margin=0&data=";

const SUPABASE_URL = "https://hvivkznvpjlrzjgnxfpf.supabase.co";
const SUPABASE_KEY = "sb_publishable_iVcefbrttK5YMx3O5Q28_Q_Rv6W38Uv";

const REFRESH_EVERY = 5000;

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

let feedbackList = [];
let loadedOnce = false;
let isOnline = true;
let refreshing = false;
let glowIds = [];

let votedIds = JSON.parse(localStorage.getItem("votedIds")) || [];
let myReviews = JSON.parse(localStorage.getItem("myReviews")) || [];

function saveToStorage() {
    localStorage.setItem("votedIds", JSON.stringify(votedIds));
    localStorage.setItem("myReviews", JSON.stringify(myReviews));
}

const HEADERS = {
    "apikey": SUPABASE_KEY,
    "Content-Type": "application/json"
};

async function getAllFeedback() {
    const columns = "id,created_at,name,anonymous,category,rating,recommend,liked,comment,helpful";
    const address = `${SUPABASE_URL}/rest/v1/feedback?select=${columns}&order=created_at.desc`;

    const response = await fetch(address, { headers: HEADERS });
    if (!response.ok) {
        throw new Error("The database answered with error " + response.status);
    }
    const rows = await response.json();
    return rows.map(fromDatabase);
}

async function addFeedback(row) {
    const response = await fetch(`${SUPABASE_URL}/rest/v1/feedback`, {
        method: "POST",
        headers: HEADERS,
        body: JSON.stringify(row)
    });
    if (!response.ok) {
        throw new Error("The database answered with error " + response.status);
    }
}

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

async function refreshFeedback() {
    if (refreshing) {
        return;
    }
    refreshing = true;

    let newList;
    try {
        newList = await getAllFeedback();
    } catch (error) {
        setOnline(false);
        if (!loadedOnce) {
            showResults();
        }
        refreshing = false;
        return;
    }
    setOnline(true);

    if (loadedOnce) {
        const oldIds = feedbackList.map(item => item.id);
        const arrived = newList.filter(item => !oldIds.includes(item.id));
        glowIds = arrived.map(item => item.id);

        const fromOthers = arrived.filter(item => findMine(item.id) === undefined);
        if (fromOthers.length > 0) {
            showToast(`💬 New feedback from ${displayName(fromOthers[0])}!`);
        }
    }

    if (!loadedOnce || JSON.stringify(newList) !== JSON.stringify(feedbackList)) {
        feedbackList = newList;
        loadedOnce = true;
        showResults();
    }
    refreshing = false;
}

function setOnline(online) {
    isOnline = online;
    liveStatus.textContent = online ? "● Live" : "● Offline";
    liveStatus.classList.toggle("offline", !online);
}

function makeStars(count) {
    return "★".repeat(count) + "☆".repeat(5 - count);
}

function displayName(item) {
    if (item.anonymous) {
        return "Anonymous";
    }
    return item.name;
}

function recommendLabel(answer) {
    if (answer === "yes") {
        return "👍 Recommends";
    } else if (answer === "maybe") {
        return "🤔 Maybe";
    } else {
        return "👎 Doesn't recommend";
    }
}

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

function avatarColor(name) {
    const number = name.charCodeAt(0) + name.length;
    return avatarColors[number % avatarColors.length];
}

function getCheckedStar() {
    return document.querySelector('input[name="rating"]:checked');
}

function findMine(id) {
    return myReviews.find(review => review.id === id);
}

let currentStep = 0;

function showStep(number) {
    currentStep = number;

    steps.forEach(function (step, index) {
        step.hidden = index !== number;
    });

    stepperItems.forEach(function (item, index) {
        item.classList.toggle("active", index === number);
        item.classList.toggle("done", index < number);
    });

    stepNumber.textContent = number + 1;
    backBtn.hidden = number === 0;

    const isLastStep = number === steps.length - 1;
    if (isLastStep) {
        nextBtn.textContent = "Send feedback 🚀";
        updateRecap();
    } else {
        nextBtn.textContent = "Next →";
    }
}

function stepIsValid(number) {
    if (number === 1 && getCheckedStar() === null) {
        ratingError.textContent = "Please choose a rating (1 to 5 stars).";
        return false;
    }

    const fields = steps[number].querySelectorAll("input, select, textarea");
    for (let i = 0; i < fields.length; i++) {
        if (!fields[i].checkValidity()) {
            fields[i].reportValidity();
            return false;
        }
    }
    return true;
}

function updateRecap() {
    const category = document.getElementById("category").value;
    const stars = makeStars(Number(getCheckedStar().value));
    recap.textContent = `You are rating: ${category} · ${stars}`;
}

backBtn.addEventListener("click", function () {
    showStep(currentStep - 1);
});

const starInputs = document.querySelectorAll('input[name="rating"]');
starInputs.forEach(function (star) {
    star.addEventListener("change", function () {
        const mood = moods[star.value];
        emojiFace.textContent = mood.face;
        moodText.textContent = mood.text;
        ratingError.textContent = "";

        emojiFace.classList.remove("bounce");
        setTimeout(function () {
            emojiFace.classList.add("bounce");
        }, 10);
    });
});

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

commentBox.addEventListener("input", function () {
    const length = commentBox.value.length;
    charCount.textContent = length;
    counter.classList.toggle("warn", length >= 270);
});

form.addEventListener("reset", function () {
    emojiFace.textContent = moods[0].face;
    moodText.textContent = moods[0].text;
    ratingError.textContent = "";
    charCount.textContent = "0";
    counter.classList.remove("warn");
    nameInput.disabled = false;
    nameInput.placeholder = "Your full name";
});

form.addEventListener("submit", async function (event) {
    event.preventDefault();

    if (!stepIsValid(currentStep)) {
        return;
    }

    if (currentStep < steps.length - 1) {
        showStep(currentStep + 1);
        return;
    }

    const liked = [];
    const checkedBoxes = document.querySelectorAll('input[name="liked"]:checked');
    for (let i = 0; i < checkedBoxes.length; i++) {
        liked.push(checkedBoxes[i].value);
    }

    const isAnonymous = anonymousBox.checked;
    const realName = nameInput.value.trim() || "Anonymous";

    const row = {
        id: crypto.randomUUID(),
        name: isAnonymous ? "Anonymous" : realName,
        email: document.getElementById("email").value.trim(),
        anonymous: isAnonymous,
        category: document.getElementById("category").value,
        rating: Number(getCheckedStar().value),
        recommend: document.querySelector('input[name="recommend"]:checked').value,
        liked: liked,
        comment: commentBox.value.trim(),
        delete_token: crypto.randomUUID()
    };

    nextBtn.disabled = true;
    nextBtn.textContent = "Sending...";
    try {
        await addFeedback(row);
    } catch (error) {
        showToast("Couldn't send your feedback. Check the internet and try again.");
        nextBtn.disabled = false;
        nextBtn.textContent = "Send feedback 🚀";
        return;
    }

    myReviews.push({ id: row.id, token: row.delete_token });
    saveToStorage();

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

    await refreshFeedback();
});

let toastTimer;

function showToast(message) {
    toast.textContent = message;
    toast.classList.add("show");

    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
        toast.classList.remove("show");
    }, 3500);
}

function launchConfetti() {
    const pieces = ["🎉", "⭐", "✨", "🎊", "👏"];

    for (let i = 0; i < 40; i++) {
        const piece = document.createElement("span");
        piece.className = "confetti";
        piece.textContent = pieces[Math.floor(Math.random() * pieces.length)];

        piece.style.left = Math.random() * 100 + "vw";
        piece.style.fontSize = 16 + Math.random() * 18 + "px";
        piece.style.animationDelay = Math.random() * 0.6 + "s";

        document.body.appendChild(piece);

        setTimeout(function () {
            piece.remove();
        }, 3500);
    }
}

function showResults() {
    const total = feedbackList.length;

    const sum = feedbackList.reduce((runningSum, item) => runningSum + item.rating, 0);
    const average = total === 0 ? 0 : sum / total;

    const yesCount = feedbackList.filter(item => item.recommend === "yes").length;
    const recommendPercent = total === 0 ? 0 : Math.round((yesCount / total) * 100);

    heroTotal.textContent = total;
    heroAverage.textContent = average.toFixed(1);
    heroRecommend.textContent = recommendPercent + "%";

    avgScore.textContent = average.toFixed(1);
    avgStars.textContent = makeStars(Math.round(average));
    totalCount.textContent = total === 1 ? "1 review" : total + " reviews";

    for (let star = 5; star >= 1; star--) {
        const count = feedbackList.filter(item => item.rating === star).length;
        const percent = total === 0 ? 0 : (count / total) * 100;

        document.getElementById("bar-" + star).style.width = percent + "%";
        document.getElementById("count-" + star).textContent = count;
    }

    showTopLiked();
    showList();
}

function showTopLiked() {
    const counts = likeOptions.map(function (option) {
        const count = feedbackList.filter(item => item.liked.includes(option)).length;
        return { name: option, count: count };
    });

    counts.sort((a, b) => b.count - a.count);
    const top = counts.filter(item => item.count > 0).slice(0, 3);

    topLikedList.innerHTML = "";
    top.forEach(function (item, index) {
        const li = document.createElement("li");
        li.innerHTML = `<span>${medals[index]} ${item.name}</span><strong>${item.count}</strong>`;
        topLikedList.appendChild(li);
    });

    topLikedEmpty.hidden = top.length > 0;
}

function showList() {
    const total = feedbackList.length;
    const searchText = searchInput.value.trim().toLowerCase();
    const chosenRating = filterSelect.value;

    const visible = feedbackList.filter(function (item) {
        const text = (displayName(item) + " " + item.category + " " + item.comment).toLowerCase();
        const matchesSearch = text.includes(searchText);
        const matchesRating = chosenRating === "all" || item.rating === Number(chosenRating);
        return matchesSearch && matchesRating;
    });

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

    reviewList.innerHTML = "";
    visible.forEach(function (item) {
        reviewList.appendChild(createReviewCard(item));
    });
    glowIds = [];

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

function createReviewCard(item) {
    const li = document.createElement("li");
    li.className = "review";
    if (glowIds.includes(item.id)) {
        li.classList.add("is-new");
    }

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

    const name = displayName(item);
    const mine = findMine(item.id);

    const avatar = li.querySelector(".avatar");
    avatar.textContent = item.anonymous ? "🕶️" : name[0].toUpperCase();
    avatar.style.backgroundColor = avatarColor(name);

    li.querySelector(".review-name").textContent = name;

    const meta = li.querySelector(".review-meta");
    meta.textContent = item.category + " · " + timeAgo(item.time) + (mine ? " · your review" : "");
    meta.title = new Date(item.time).toLocaleString();

    const commentP = li.querySelector(".review-comment");
    if (item.comment === "") {
        commentP.textContent = "(no comment)";
        commentP.classList.add("no-comment");
    } else {
        commentP.textContent = item.comment;
    }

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

    const helpfulBtn = li.querySelector(".helpful-btn");
    updateHelpfulButton(helpfulBtn, item);

    helpfulBtn.addEventListener("click", async function () {
        let change;
        if (votedIds.includes(item.id)) {
            votedIds = votedIds.filter(id => id !== item.id);
            change = -1;
        } else {
            votedIds.push(item.id);
            change = 1;
        }
        item.helpful = item.helpful + change;
        saveToStorage();
        updateHelpfulButton(helpfulBtn, item);

        try {
            await callDatabaseFunction("vote_helpful", { p_id: item.id, p_change: change });
        } catch (error) {
            showToast("Couldn't save your vote. Check the internet.");
        }
    });

    const deleteBtn = li.querySelector(".delete-btn");
    if (mine === undefined) {
        deleteBtn.remove();
    } else {
        deleteBtn.addEventListener("click", async function () {
            if (!confirm("Delete your feedback?")) {
                return;
            }
            try {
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

searchInput.addEventListener("input", showList);
filterSelect.addEventListener("change", showList);
sortSelect.addEventListener("change", showList);

const onPhone = navigator.userAgent.includes("iPhone") || navigator.userAgent.includes("Android");

const canWriteNfc = "NDEFReader" in window;

qrBtn.hidden = onPhone;
nfcOpenBtn.hidden = !canWriteNfc;

if (location.protocol === "file:") {
    qrImage.hidden = true;
    siteLink.textContent = "Put the site online first: a phone can't open a file that is on your laptop.";
} else {
    qrImage.src = QR_SERVICE + encodeURIComponent(SITE_URL);
    siteLink.href = SITE_URL;
    siteLink.textContent = SITE_URL.replace("https://", "");
}

qrBtn.addEventListener("click", function () {
    qrDialog.showModal();
});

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

nfcOpenBtn.addEventListener("click", function () {
    nfcDialog.showModal();
});

nfcBtn.addEventListener("click", async function () {
    try {
        const writer = new NDEFReader();
        nfcHint.textContent = "Now hold the sticker to the back of your phone...";
        await writer.write({ records: [{ recordType: "url", data: SITE_URL }] });
        nfcHint.textContent = "✅ Done! Now any phone that taps the sticker opens the site.";
    } catch (error) {
        nfcHint.textContent = "❌ Couldn't write the sticker: " + error.message;
    }
});

[qrDialog, nfcDialog].forEach(function (dialog) {
    dialog.addEventListener("click", function (event) {
        if (event.target === dialog) {
            dialog.close();
        }
    });
});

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
    document.body.classList.toggle("dark");
    const isDark = document.body.classList.contains("dark");
    localStorage.setItem("theme", isDark ? "dark" : "light");
    updateThemeButton();
});

showStep(0);
showResults();
refreshFeedback();
setInterval(refreshFeedback, REFRESH_EVERY);

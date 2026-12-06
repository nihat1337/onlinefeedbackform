# Online Feedback Form

Course project: a form for collecting feedback and ratings from users
(İstifadəçilərdən rəy və qiymətləndirmə toplamaq üçün forma).

Plain HTML, CSS and JavaScript, with no frameworks. The reviews are stored in an online
database (Supabase), so everyone who opens the site sees the same reviews, live.

## Files
| File | What it does |
|---|---|
| `index.html` | The structure: header, form, results, and the "open on your phone" pop-up |
| `style.css` | The look: colors, layout, animations, dark mode, phone layout |
| `script.js` | The behavior: the steps, checking, talking to the database, results, QR and NFC |
| `database.sql` | The database: the table, who may do what, and example reviews |

## Setting it up
1. **Database:** create a free project on [supabase.com](https://supabase.com), open
   **SQL Editor**, paste all of `database.sql` and press **Run**.
2. **Keys:** in Supabase, go to **Project Settings → API**. Copy the **Project URL** and the
   **publishable key** into `SUPABASE_URL` and `SUPABASE_KEY` at the top of `script.js`.
   (This key is meant to be public: the database rules decide what visitors may do.)
3. **Put it online:** import this GitHub repository on [vercel.com](https://vercel.com)
   (Add New → Project). There is no build step, so the default settings work.
4. Open the Vercel address. The **📱 Open on your phone** button shows a QR code for it.

Opening `index.html` straight from the laptop also works, but the QR code only works online.

## Features

### The form (3 steps)
1. **About you:** name (or **🕶️ continue as anonymous**, no name needed), email (optional), "what are you rating?"
2. **Rating:** 1–5 stars, "would you recommend us?" (radio), "what did you like?" (checkboxes)
3. **Comment:** a text box with a live character counter, plus a recap of what you're rating

- A **progress tracker** (① — ② — ③) shows where you are. Finished steps get a ✓.
- Each step is **checked before you can go on** (`required`, `minlength`, `type="email"`).
- **Enter** works like the Next button. **Back** keeps your answers.
- A big **emoji face** bounces and changes with the stars: 😡 😕 😐 🙂 😍

### Shared, live reviews
- Every review is saved in the **online database**, so everyone sees the same list.
- The page **asks for new reviews every 5 seconds**. When someone else sends one, it pops in
  with a glow and a "💬 New feedback from …" message.
- A **● Live** label shows that the database can be reached (● Offline when it can't).
- **Privacy:** emails are saved but can't be read back by visitors. Anonymous reviews don't
  ask for a name at all.
- **Delete:** you can delete only **your own** reviews. The database checks a secret code that
  only your browser knows.

### Open on another device: QR code + NFC sticker
- **On a computer**, the **📱 Open on your phone** button shows a **QR code** of the site's address
  and a **📋 Copy link** button. Point a phone camera at the QR code to open the site.
- **On a phone** that button is hidden, because you're already on your phone.
- **NFC sticker:** on Android phones (Chrome), a **📲 Write NFC sticker** button saves the site's
  address onto a blank NFC sticker (NTAG213/215/216). After that, any phone that taps the sticker
  opens the site, like the stickers on restaurant tables. On iPhone, write the sticker with the
  free "NFC Tools" app instead, because Apple doesn't let websites use NFC.

### Results
- **Live numbers in the header:** number of reviews, average rating, % who would recommend
- **Average score** with a bar for each star rating
- **🥇🥈🥉 Most liked:** the 3 things people liked the most
- **Search**, **filter by stars** and **sort** (newest, oldest, highest, lowest, most helpful)
- Review cards with an avatar, the time ("2h ago"), tags and a **👍 Helpful** button

### Other
- 🎉 Confetti and a thank-you message after sending
- **Dark mode** 🌙 / ☀️, remembered after a refresh
- **Works on phones**, and turns off animations for people who disabled them

## Where the course topics are used
| Lesson topic | Where it is in the project |
|---|---|
| HTML structure, semantic HTML | `header`, `nav`, `main`, `section`, `footer`, `dialog` |
| Links | "Write a review ↓" jumps to `#form-card` on the same page |
| Lists | the step tracker is an `<ol>`, the reviews are `<li>` items in a `<ul>` |
| Forms and inputs | text, email, search, select, radio, checkbox, textarea, `fieldset` + `legend`, `label for` |
| CSS selectors | `:focus`, `:hover`, `:checked`, `:not()`, `~`, `+` |
| Pseudo-elements | the lines between the steps (`::after`), the ✓ on finished steps (`::before`), `::backdrop` |
| Box model | `box-sizing: border-box`, padding, margin (including a negative margin), border-radius |
| Flexbox | the whole layout, the step tracker, the star row (`row-reverse`), the pills, the rating bars |
| JS as a synchronous language | `async` / `await`: waiting for the database without freezing the page |
| Variables, conditions, loops | `const`/`let`, `if / else`, `switch` (sorting), `for` loops |
| Strings, arrays, functions | `trim()`, `repeat()`, `includes()`, template literals, `map`, `filter`, `reduce`, `sort`, `find`, `forEach` |
| DOM and events | `getElementById`, `querySelector(All)`, `createElement`, `classList`, events |

## New things (not in the lessons), so be ready to explain them
**JavaScript**
- `fetch()`: sends a request over the internet (GET = read, POST = add) and gets the answer.
- `async` / `await`: JavaScript runs one line at a time (synchronous), but a request takes time.
  `await` waits for the answer without freezing the page.
- `JSON.stringify` / `JSON.parse`: turn objects into text (to send them) and back.
- `setInterval(refreshFeedback, 5000)`: runs a function again every 5 seconds.
- `crypto.randomUUID()`: makes a random id that no other review has.
- `event.preventDefault()`, `novalidate` + `checkValidity()` / `reportValidity()`
- `<dialog>` + `showModal()`: a pop-up window built into HTML.
- `navigator.clipboard.writeText()`: copies text. `NDEFReader`: writes an NFC sticker.
- `navigator.userAgent`: the text where the browser says which device it runs on (used to hide
  the QR button on phones).
- `<form method="dialog">`: a button inside it closes the pop-up without any JavaScript.
- `textContent` vs `innerHTML`: the user's words are added with `textContent`, so typed HTML or
  `<script>` shows as plain text and can't run.

**Database (Supabase)**
- A **table** with **columns**, and **CHECK** rules (for example: `rating between 1 and 5`).
- **Row Level Security** and **grants**: visitors may read reviews and add one, nothing more.
- **Functions** (`vote_helpful`, `delete_my_feedback`) that visitors may call, but that only do
  one safe thing.

**CSS**
- CSS variables, `:user-invalid`, `:has()`, `@keyframes`, `transition`, `@media`, `position: sticky`

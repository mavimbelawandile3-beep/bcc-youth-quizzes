# Bethel Christian Centre Youth Quizzes

An installable Bible quiz app (a Progressive Web App) for iPhone and Android. Members open a link
(for example, one shared on WhatsApp) and add the app to their Home Screen. No app store is needed.

## Features
- Every book from Genesis to Revelation, and every chapter (1,189 chapters)
- 10 multiple-choice questions per quiz, with fresh questions on every attempt
- Three levels: **Easy**, **Intermediate**, **Difficult**
- Bible version: **KJV** or **NKJV**
- The score and the correct answers are shown after you submit
- Private scores: everything is saved only on the user's own phone
- Monthly usage: this month's quizzes, days active, usage rate (%), streak, monthly goal, and a
  monthly report (with an optional notification) at the start of each new month
- Share the app on WhatsApp, use a random chapter, continue where you left off, read the chapter, and use books offline once opened

## Put it online (free) so it can be shared
The app has to be served over HTTPS. Choose one:

**Netlify Drop (easiest, no coding):** go to https://app.netlify.com/drop and drag this whole folder
onto the page. You get a link like `https://bcc-youth-quizzes.netlify.app` (you can rename it in Site settings).

**GitHub Pages:** put these files in a GitHub repository, then turn on Settings → Pages → Deploy from
branch `main`, folder `/ (root)`.

Then send the link on WhatsApp, or use the app's own "Share app on WhatsApp" button.

## Install on a phone
- **iPhone (Safari):** open the link, tap Share ⬆︎, then **Add to Home Screen**.
- **Android (Chrome):** open the link, tap **Install app** (or the ⋮ menu, then **Install app**).

## About the Bible text
- KJV text is public domain and is included in `data/`.
- The NKJV text is copyrighted (Thomas Nelson) and is not included. In NKJV mode the quiz uses the same
  verses in modern wording (you/your, -s verb endings). To use the exact NKJV wording, the church needs
  permission from the publisher. "Read this chapter" opens the real NKJV text on BibleGateway.

## Files
- `index.html`, `css/`, `js/app.js`: the app
- `js/engine.js`: question generator
- `data/`: Bible text (one file per book) and word lists
- `sw.js`, `manifest.webmanifest`, `icons/`: installing and offline support
- `tools/`: scripts to rebuild the data and icons and to test the generator

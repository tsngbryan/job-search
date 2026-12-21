# Job Quest 🌟

A fun, accountable job-search tracker that runs in your browser. It has daily and weekly goals, streaks, XP, badges, a wins jar, stats on what's working, and optional Gmail auto-tracking.

**Live:** https://tsngbryan.github.io/job-search/

## Install on your phone
1. Open the link above in Safari (iPhone) or Chrome (Android).
2. iPhone: tap **Share → Add to Home Screen**. Android: tap **⋮ → Install app**.
3. It opens full-screen and works offline.

## Revise tab (Holiday line)
A daily 5-minute revision game for interview prep. Each round starts with one bite-sized refresher, then mixes quick picks, fact or myth, put in order, match the pairs and one scenario, with a combo streak, stars and XP. Missed questions come back sooner (spaced repetition), and must-know topics for the target role come first. The Drills tab has an Answer studio: interview questions where you answer out loud, tick the key points you covered, then compare with a model answer and the numbers to quote. "Bridge the gap" questions cover scope you haven't owned yet: they bridge from real adjacent work and never claim experience you don't have. It also has a prioritised cheat sheet (top 5 lines, then must know, good to know and bonus), a 60-second lightning round, a pitch timer and a progress view. Each round lights a stop on the holiday line. Works offline like the rest of the app. Edit questions and notes in `js/revise-content.js`; keep the ids, since progress is saved against them.

**Story mode** (the 📖 Story pane, shown first until it's finished) turns the playbook into 21 four-minute episodes on a path, in two seasons: chapters 4 to 7 as new ground before the holiday, then chapters 1 to 3 as a one-a-day holiday review whose screens flag past quiz weak spots: short screens with a visual and a "NETS lens" note, an "Explain it to a friend" prompt with a 60-second timer, a one-tap check, and an insight card to collect. It remembers the screen you stopped on, so "Today's 10 min" picks up where you left off. Each chapter ends with a 5-question boss (4 to win), and three choose-your-path cases play out different outcomes with a debrief. Read aloud uses the phone's built-in voice. Edit it in `js/story-content.js`.

## Your data
- Everything is saved **only in this browser on this device** (localStorage). Nothing goes into this repo or onto a server.
- **Back up regularly:** Settings → *Export backup (JSON)*. The Today tab reminds you after 7 days.
- To move to another device, export there and use *Import backup* on the new one.
- *Export applications (CSV)* opens in Excel or Google Sheets.

## Gmail auto-tracking (optional)
Job Quest can read job emails (read-only) and suggest status updates: "Acme rejected → mark Rejected?". You accept, change or dismiss each one. Everything runs in your browser: emails go straight from Google to your device. Only message IDs are stored.

One-time setup (about 10 minutes):
1. In [Google Cloud Console](https://console.cloud.google.com/), create a project.
2. **APIs & Services → Library → Gmail API → Enable.**
3. **OAuth consent screen:** choose *External*, leave it in *Testing*, and add your own Gmail under *Test users*.
4. **Credentials → Create credentials → OAuth client ID → Web application.** Under *Authorized JavaScript origins*, add
   `https://tsngbryan.github.io` and `http://localhost:8000`.
5. Paste the Client ID into **Settings → Gmail** and tap **Sync now**.

Things to know:
- Google shows an "unverified app" warning because this is a personal app. Click *Continue*.
- Sign-in lasts about an hour, so a sync may show a quick Google popup.
- Sync runs when you tap it, not in the background.
- *Disconnect Gmail* revokes access and clears Gmail data on the device.

## Customise it
No build step. Edit a file, commit, push, and the site updates in a minute or two.

| Want to change… | Edit |
|---|---|
| Affirmations, badges, levels, XP values, statuses, effort types, wording | `js/content.js` |
| How emails are classified and matched | `js/email-rules.js` |
| Revision cards, refreshers, scenarios, pitch beats | `js/revise-content.js` |
| Story mode episodes, insight cards, choose-your-path cases | `js/story-content.js` |
| Colours and look | the variables at the top of `styles.css` |

After changing files, bump `CACHE_VERSION` in `sw.js` so installed phones pick up the new version.

## Run locally
```
python -m http.server 8000
```
Then open http://localhost:8000.

Dev flags:
- `?seed=demo` loads about 40 sample applications. **This replaces your data.**
- `?today=2026-12-31` pretends it's another date, for testing streaks.
- `?test=rules` runs the email-rule tests.
- `?sw` turns on the offline service worker on localhost.

## Roadmap
- **v2:** Kanban board, `.ics` export for interviews, saving postings from the phone's share sheet, a "job search hour" timer, offer comparison, tags.
- **v3:** cross-device sync, a read-only link for an accountability buddy, AI help with cover letters and interview prep.

// =============================================================
//  EDITABLE CONTENT — change any text, XP value, badge or level
//  here. No other file needs to change.
// =============================================================

export const APP_VERSION = "1.7.0";
export const WHATS_NEW = "Revise is now a game: quick picks, fact or myth, put in order, match the pairs, combos, a lightning round and a prioritised cheat sheet.";

export const DEFAULT_NAME = "Tse Siong";
// Gmail sync ignores emails before this date (editable in Settings).
export const DEFAULT_SCAN_FROM = "2026-12-07";

export const AFFIRMATIONS = [
  "Every application is a lottery ticket you actually bought.",
  "Most offers come after many no's. You're working through yours.",
  "Referrals are several times more likely to lead to a hire. One coffee chat can change the month.",
  "You only need one yes.",
  "Rejection is about fit and timing. It isn't a verdict on you.",
  "Done is better than perfect. Send it.",
  "Small steps every day beat big bursts once a month.",
  "The search is a numbers game, and you're putting numbers on the board.",
  "Rest is part of the process, not a break from it.",
  "Your next job is looking for you too.",
  "Hiring managers are people hoping you're the answer to their problem.",
  "A tailored application beats ten generic ones.",
  "Silence usually means a busy inbox, not a 'no'.",
  "Most roles get filled through people. Saying hello counts as work.",
  "Every interview is practice for the one that lands.",
  "Your skills didn't disappear when the last job ended.",
  "Showing up today is the win. Results lag behind effort.",
  "Many roles are filled without ever being posted. Talking to people finds them.",
  "A follow-up email is often what puts you on someone's radar.",
  "Recruiters skim. A clear first line on your résumé goes a long way.",
  "You're allowed to be picky and hopeful at the same time.",
  "Compare your progress to last week, not to someone's LinkedIn.",
  "Every 'no' narrows the path to the right 'yes'.",
  "Writing down what you learned from an interview makes the next one easier.",
  "Job searching is a skill, and you're getting better at it.",
  "Momentum is built in minutes, not hours. Start with one.",
  "A walk, a meal, a good sleep: all of it helps you interview better.",
  "Someone out there needs exactly what you've done before.",
  "Applying early in a posting's life helps. Fresh posts get more attention.",
  "Ask for what you're worth. The first number sets the anchor.",
  "You've handled hard things before. This is one more.",
  "Curiosity in an interview is as convincing as confidence.",
  "Your network is bigger than you think. Former colleagues count.",
  "It's normal for a search to take months. Slow isn't failing.",
  "Keep a list of wins. Future you will need it for interviews.",
  "Be kind to the person doing the searching. That's you.",
  "One thoughtful message to a real person can beat fifty clicks.",
  "Today's effort is tomorrow's callback.",
  "Your story is worth telling. Practise it out loud.",
  "Progress, not perfection. Log it and keep going.",
];

// Order matters: this is the pipeline order used for filters and the funnel.
export const STATUSES = [
  { id: "Wishlist",  emoji: "⭐", color: "#a78bfa" },
  { id: "Applied",   emoji: "📨", color: "#60a5fa" },
  { id: "Screening", emoji: "📞", color: "#22d3ee" },
  { id: "Interview", emoji: "🎤", color: "#f59e0b" },
  { id: "Offer",     emoji: "🎉", color: "#22c55e" },
  { id: "Rejected",  emoji: "🌱", color: "#f87171" },
  { id: "Ghosted",   emoji: "👻", color: "#94a3b8" },
  { id: "Withdrawn", emoji: "↩️", color: "#cbd5e1" },
];
// Statuses that count as "got past Applied" for response rate.
export const RESPONDED = ["Screening", "Interview", "Offer", "Rejected"];

// Visual styles (each lives in themes/<id>.css; Classic is the base styles.css on its own). Swatches are for the picker.
export const STYLES = [
  { id: "classic", name: "Classic",         desc: "The original warm gradients",  swatch: ["#fff1e6", "#fb7185", "#f59e0b"] },
  { id: "doodle", name: "Doodle",           desc: "Pencil on paper",              swatch: ["#fdfbf4", "#ffe066", "#2d2a32"] },
  { id: "ink",    name: "Ink & Mountains",  desc: "Open, airy, brush strokes",        swatch: ["#f3ede0", "#1f1f1f", "#b7312c"] },
  { id: "quest",  name: "Quest Scroll",     desc: "A quest log of shields & seals",  swatch: ["#efdcb1", "#8b1e1e", "#b8860b"] },
  { id: "meadow", name: "Countryside",      desc: "Sun, clouds and green hills",     swatch: ["#a8d8f0", "#5aa25a", "#f2a541"] },
];

export const SOURCES = ["LinkedIn", "MyCareersFuture", "JobStreet", "Referral", "Company site", "Indeed", "Recruiter", "Other"];

// "What else did you work on?" — the non-application work that keeps a search moving.
export const EFFORT_TYPES = [
  { id: "networking",     label: "Networking",     emoji: "🤝", hint: "e.g. Coffee chat with a former colleague" },
  { id: "follow-up",      label: "Follow-up",      emoji: "📬", hint: "e.g. Emailed the recruiter at Acme" },
  { id: "learning",       label: "Learning",       emoji: "📚", hint: "e.g. SQL course, module 3" },
  { id: "portfolio",      label: "Portfolio",      emoji: "🛠️", hint: "e.g. Wrote up a case study" },
  { id: "interview-prep", label: "Interview prep", emoji: "🎯", hint: "e.g. Practised STAR answers" },
  { id: "resume",         label: "Résumé & profile", emoji: "📝", hint: "e.g. Updated LinkedIn headline" },
  { id: "research",       label: "Research",       emoji: "🔎", hint: "e.g. Shortlisted 10 companies to target" },
];
export const DURATIONS = [15, 30, 60, 120]; // minutes

export const MOODS = ["😩", "😕", "😐", "🙂", "😄"];
export const MOOD_LABELS = ["Rough", "Meh", "Okay", "Good", "Great"];
// Standard "why" options under each face (index 0 = 😩). Edit freely.
export const MOOD_REASONS = [
  ["Rejection", "Ghosted again", "No responses", "Burnt out", "Money worries", "Poor sleep"],
  ["Slow progress", "Self-doubt", "Tired", "Interview nerves", "Feeling isolated", "Comparing myself"],
  ["Waiting to hear back", "Steady day", "Low motivation", "Busy with other things", "Just okay"],
  ["Made progress", "Good conversation", "Learned something", "Exercised", "Rested well", "Productive day"],
  ["Interview invite", "Positive reply", "Great networking", "Finished something big", "Feeling confident", "Offer!"],
];

export const WIN_EMOJIS = ["🎉", "💪", "🌟", "🙌", "☀️", "🧠", "💌", "🏆", "🌱", "🔥"];
export const WIN_EXAMPLES = [
  "Nice reply from a recruiter",
  "Finished a portfolio piece",
  "Did a mock interview",
  "Sent a message I was nervous about",
  "Tailored my résumé for a dream role",
];

export const XP = {
  application: 10,
  effort: 5,
  screening: 15,
  interview: 25,
  offer: 100,
  rejection: 5,
  win: 5,
  review: 20,
  dailyGoal: 10,
  weeklyGoal: 30,
  revise: 10,      // first revision round of the day (extra rounds get half)
};

// XP needed to reach each level (index = level - 1).
export const LEVELS = [
  { xp: 0,    title: "Résumé Rookie" },
  { xp: 50,   title: "Application Apprentice" },
  { xp: 150,  title: "Cover Letter Crafter" },
  { xp: 300,  title: "Networking Ninja" },
  { xp: 500,  title: "Follow-up Phenom" },
  { xp: 800,  title: "Pipeline Pro" },
  { xp: 1200, title: "Interview Ace" },
  { xp: 1700, title: "Hiring Magnet" },
  { xp: 2300, title: "Offer Magnet" },
  { xp: 3000, title: "Career Legend" },
  { xp: 4000, title: "Job Quest Hero" },
];

// `check(s)` receives the stats object built in gamify.js.
export const BADGES = [
  { id: "first-step",  emoji: "👣", name: "First Step",           hint: "Log your first application",          check: s => s.totalApps >= 1 },
  { id: "five-a-day",  emoji: "🖐️", name: "Five-a-day",           hint: "Apply to 5 jobs in one day",          check: s => s.maxDayApps >= 5 },
  { id: "streak-3",    emoji: "🔥", name: "Warming Up",           hint: "Reach a 3-day streak",                check: s => s.bestStreak >= 3 },
  { id: "streak-7",    emoji: "🔥", name: "On Fire",              hint: "Reach a 7-day streak",                check: s => s.bestStreak >= 7 },
  { id: "streak-14",   emoji: "☄️", name: "Unstoppable",          hint: "Reach a 14-day streak",               check: s => s.bestStreak >= 14 },
  { id: "apps-25",     emoji: "📬", name: "Quarter Century",      hint: "Send 25 applications",                check: s => s.totalApps >= 25 },
  { id: "apps-50",     emoji: "📮", name: "Half Ton",             hint: "Send 50 applications",                check: s => s.totalApps >= 50 },
  { id: "apps-100",    emoji: "💯", name: "Centurion",            hint: "Send 100 applications",               check: s => s.totalApps >= 100 },
  { id: "first-int",   emoji: "🎤", name: "First Interview",      hint: "Land your first interview",           check: s => s.interviews >= 1 },
  { id: "first-offer", emoji: "🏆", name: "Offer in Hand",        hint: "Get an offer",                        check: s => s.offers >= 1 },
  { id: "week-goal",   emoji: "🎯", name: "Weekly Goal Crushed",  hint: "Hit your weekly application goal",    check: s => s.weeklyGoalsMet >= 1 },
  { id: "connector",   emoji: "🤝", name: "Connector",            hint: "Log 10 networking actions",           check: s => s.networking >= 10 },
  { id: "resilience-10",  emoji: "🌱", name: "Resilient",         hint: "Collect 10 rejections",               check: s => s.rejections >= 10 },
  { id: "resilience-25",  emoji: "🌿", name: "Thick Skin",        hint: "Collect 25 rejections",               check: s => s.rejections >= 25 },
  { id: "resilience-50",  emoji: "🌳", name: "Unshakeable",       hint: "Collect 50 rejections",               check: s => s.rejections >= 50 },
  { id: "resilience-100", emoji: "🏔️", name: "Mountain",          hint: "Collect 100 rejections",              check: s => s.rejections >= 100 },
  { id: "reflective",  emoji: "🪞", name: "Reflective",           hint: "Complete a weekly review",            check: s => s.reviews >= 1 },
  { id: "well-rested", emoji: "😴", name: "Well-Rested",          hint: "Use a streak freeze and come back",   check: s => s.wellRested },
];

export const COPY = {
  restDay: "Rest is part of the process. One rest day a week won't break your streak.",
  heavyWeek: "Heavy week. A walk counts too 💛 Want to log a small win?",
  ghostPrompt: "No news for 2 weeks. Send a follow-up, or mark as ghosted?",
  jdHint: "Postings disappear. Paste the job description here so you can prep for the interview.",
  rejection: company => `${company} closed this one. On to the next 💪`,
  resilience: n => `${n} rejection${n === 1 ? "" : "s"} collected. Each one is data and practice.`,
};

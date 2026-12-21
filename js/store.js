// Load, save and migrate the app's data in localStorage; import and export.
import { DEFAULT_NAME, DEFAULT_SCAN_FROM } from "./content.js";
import { iso } from "./util.js";

const KEY = "jobquest.v1";
export const SCHEMA_VERSION = 1;

export function defaults() {
  return {
    schemaVersion: SCHEMA_VERSION,
    settings: {
      name: DEFAULT_NAME, dailyGoal: 2, weeklyGoal: 10, ghostDays: 14, theme: "system", style: "doodle",
      lastBackupAt: null, lastWeeklyReviewAt: null,
      gmail: { clientId: "", lastSyncAt: null, rulesVersion: 0, scanFrom: DEFAULT_SCAN_FROM },
    },
    applications: [],
    effort: [],
    wins: [],
    moods: [],
    reviews: [],
    progress: { xp: 0, badges: [], bestStreak: 0, bonusDays: [], bonusWeeks: [], level: 1 },
    gmailInbox: [],
    gmailSeenIds: [],
    gmailLog: [],   // what the last sync saw: { date, from, subject, result }
    revise: { c: {}, days: {}, sc: {}, tv: {}, said: 0, best: 0, as: {}, st: { done: {}, cur: null, boss: {}, cases: {}, listen: false } }, // Revise tab (st = story mode): cards, rounds by day, scenarios, refreshers seen
  };
}

// Fill in any missing keys so older or partial data keeps working.
export function migrate(data) {
  const d = defaults();
  if (!data || typeof data !== "object") return d;
  const out = { ...d, ...data };
  out.settings = { ...d.settings, ...(data.settings || {}) };
  out.settings.gmail = { ...d.settings.gmail, ...((data.settings || {}).gmail || {}) };
  out.progress = { ...d.progress, ...(data.progress || {}) };
  out.revise = { ...d.revise, ...(data.revise || {}) };
  for (const k of ["applications", "effort", "wins", "moods", "reviews", "gmailInbox", "gmailSeenIds", "gmailLog"]) {
    if (!Array.isArray(out[k])) out[k] = [];
  }
  out.applications = out.applications.map(a => ({
    contacts: [], interviews: [], history: [], emailDomains: [], gmailMsgIds: [], ...a,
  }));
  // Future schema changes go here: if (out.schemaVersion < 2) { ... }
  out.schemaVersion = SCHEMA_VERSION;
  return out;
}

export let state = load();
const listeners = new Set();

function load() {
  try { return migrate(JSON.parse(localStorage.getItem(KEY))); }
  catch { return defaults(); }
}

// quiet = true saves without re-rendering (used while editing form fields).
export function save(quiet = false) {
  localStorage.setItem(KEY, JSON.stringify(state));
  if (!quiet) listeners.forEach(fn => fn());
}
export const onChange = fn => listeners.add(fn);

export function replaceState(data) { state = migrate(data); save(); }
export function resetAll() { state = defaults(); save(); }

export function exportJSON() {
  state.settings.lastBackupAt = new Date().toISOString();
  save();
  return JSON.stringify(state, null, 2);
}

export function importJSON(text) {
  const data = JSON.parse(text);
  if (!data || !Array.isArray(data.applications)) throw new Error("This file doesn't look like a Job Quest backup.");
  replaceState(data);
}

export function exportCSV() {
  const cols = ["company", "role", "status", "dateApplied", "source", "location", "salaryRange",
    "excitement", "resumeVersion", "nextFollowUp", "link", "notes"];
  const cell = v => {
    const s = String(v ?? "");
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const rows = state.applications.map(a => cols.map(c => cell(a[c])).join(","));
  // BOM so Excel reads UTF-8 (accents, emoji) correctly.
  return "﻿" + [cols.join(","), ...rows].join("\r\n");
}

export const backupFilename = ext => `job-quest-${iso(new Date())}.${ext}`;

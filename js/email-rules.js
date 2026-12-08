// =============================================================
//  EDITABLE EMAIL RULES — how Gmail messages are found,
//  classified and matched to your applications.
//  Bump RULES_VERSION after editing: the next sync then
//  re-scans everything since the "Scan emails from" date.
// =============================================================

export const RULES_VERSION = 2;

// Job boards and applicant-tracking systems that email on a company's behalf.
export const ATS_DOMAINS = [
  "linkedin.com", "mycareersfuture.gov.sg", "jobstreet.com", "indeed.com", "glassdoor.com", "foundit.sg",
  "greenhouse.io", "lever.co", "myworkdayjobs.com", "workday.com", "ashbyhq.com", "smartrecruiters.com",
  "icims.com", "jobvite.com", "bamboohr.com", "successfactors.com", "taleo.net", "workable.com",
];

// Which "Source" to record for an application, by sender domain.
const SOURCE_BY_DOMAIN = {
  "linkedin.com": "LinkedIn", "mycareersfuture.gov.sg": "MyCareersFuture", "jobstreet.com": "JobStreet", "indeed.com": "Indeed",
};

// Personal mail domains: never treated as a company's domain.
const PERSONAL_DOMAINS = ["gmail.com", "googlemail.com", "outlook.com", "hotmail.com", "yahoo.com", "icloud.com"];

// scanFrom: "YYYY-MM-DD", the earliest date to look at (Settings → Gmail).
export function buildQuery(lastSyncAt, scanFrom = "") {
  const fromSecs = scanFrom ? Math.floor(new Date(scanFrom + "T00:00:00").getTime() / 1000) : 0;
  const syncSecs = lastSyncAt ? Math.floor(new Date(lastSyncAt).getTime() / 1000) - 3600 : 0;
  const after = Math.max(fromSecs, syncSecs);
  const when = after ? `after:${after}` : "newer_than:60d";
  const words = `(subject:(application OR applied OR applying OR interview OR offer OR candidacy OR position)`
    + ` OR "your application" OR "thank you for applying" OR "next steps" OR "unfortunately")`;
  return `${when} (${words} OR from:(${ATS_DOMAINS.join(" OR ")}))`;
}

// Checked top to bottom; the first match wins.
export const RULES = [
  { status: "Offer", phrases: ["pleased to offer", "offer letter", "extend an offer", "offer of employment"] },
  { status: "Rejected", phrases: ["unfortunately", "not moving forward", "decided to pursue other candidates", "will not be proceeding",
    "position has been filled", "not to move forward", "decided not to proceed", "other candidates whose", "not been successful",
    "not been shortlisted", "unsuccessful", "regret to inform", "no longer under consideration"] },
  { status: "Interview", phrases: ["schedule an interview", "your availability", "invite you to interview", "calendly.com", "next round",
    "interview invitation", "like to interview you", "invitation to interview", "arrange an interview"] },
  { status: "Screening", phrases: ["phone screen", "assessment", "coding challenge", "take-home", "hackerrank", "codility",
    "shortlisted"] },
  { status: "Applied", phrases: ["thank you for applying", "thanks for applying", "thank you for your application",
    "thanks for your application", "your application was sent", "application was sent", "application has been sent",
    "application received", "received your application", "application has been submitted", "application submitted",
    "submitted your application", "successfully applied", "successfully submitted", "you have applied", "you applied for",
    "applied for the", "your application for", "your application to", "thank you for your interest in"] },
];

// Emails that look like job mail but aren't about one of your applications.
const IGNORE = ["job alert", "jobs you may be interested", "recommended jobs", "new jobs for you", "is hiring", "people viewed your profile",
  "viewed your profile", "your application was viewed", "applications in the past", "unsubscribe from job alerts"];

export function classify(subject = "", snippet = "") {
  const text = `${subject} ${snippet}`.toLowerCase();
  if (IGNORE.some(p => subject.toLowerCase().includes(p))) return null;
  for (const r of RULES) {
    const hit = r.phrases.find(p => text.includes(p));
    if (hit) return { status: r.status, phrase: hit };
  }
  return null;
}

// "Acme, Inc." -> "acme"
export function normaliseCompany(name = "") {
  return name.toLowerCase()
    .replace(/[.,]/g, " ")
    .replace(/\b(inc|ltd|llc|limited|corp|corporation|co|plc|gmbh|pte|group|the)\b/g, " ")
    .replace(/\s+/g, " ").trim();
}

// Do two role titles plausibly describe the same job? Empty matches anything.
export function sameRole(a = "", b = "") {
  const n = s => s.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  const x = n(a), y = n(b);
  return !x || !y || x.includes(y) || y.includes(x);
}

// "Jane at Acme <jobs@mail.acme.com>" -> { name, email, domain }
export function parseFrom(from = "") {
  const m = from.match(/^\s*"?([^"<]*?)"?\s*<([^>]+)>/);
  const email = (m ? m[2] : from).trim().toLowerCase();
  const name = m ? m[1].trim() : "";
  const domain = email.split("@")[1] || "";
  return { name, email, domain };
}

// Reduce "mail.careers.acme.co.uk" to "acme.co.uk"-ish base for comparisons.
export function baseDomain(domain = "") {
  const parts = domain.split(".");
  const tld2 = parts.length > 2 && parts.at(-2).length <= 3 && parts.at(-1).length === 2;
  return parts.slice(tld2 ? -3 : -2).join(".");
}

export const isATS = domain => ATS_DOMAINS.some(d => domain === d || domain.endsWith("." + d));
export const isCompanyDomain = domain => !!domain && !isATS(domain) && !PERSONAL_DOMAINS.includes(baseDomain(domain));
export function sourceFor(domain = "") {
  const hit = Object.keys(SOURCE_BY_DOMAIN).find(d => domain === d || domain.endsWith("." + d));
  return hit ? SOURCE_BY_DOMAIN[hit] : isCompanyDomain(domain) || isATS(domain) ? "Company site" : "";
}

// Guess company and role from an email's subject and first sentence of the snippet.
const PATTERNS = [
  // "You have successfully applied for Data Analyst at Acme"
  [/(?:applied|applying) (?:for|to) (?:the )?(?:position of |role of )?(.+?) (?:position |role )?(?:at|with|@) (.+)$/i, "role", "company"],
  // "Thank you for your application for Data Analyst at Acme"
  [/application (?:for|to) (?:the )?(?:position of |role of )?(.+?) (?:position |role )?(?:at|with|@) (.+)$/i, "role", "company"],
  // "Your application was sent to Acme"
  [/(?:sent|submitted) to (.+)$/i, "company"],
  // "Thank you for applying to Acme" / "Your application to Acme"
  [/(?:applying|application|interest)\s+(?:to|at|with|in)\s+(?:joining\s+)?(.+)$/i, "company"],
  // "Application for Data Analyst" / "You applied for Data Analyst"
  [/(?:applied for|application for|applying for)\s+(?:the\s+)?(?:position of |role of )?(.+)$/i, "role"],
];
const tidy = s => s.replace(/^(re|fwd?):\s*/i, "").replace(/\s+/g, " ").trim();
const cleanPart = s => (s || "").replace(/\s+(position|role|job|team)$/i, "").replace(/^the\s+/i, "")
  .replace(/[!.,:;|\-–—\s]+$/, "").trim().slice(0, 80);

export function extractCompanyRole(subject = "", fromName = "", domain = "", snippet = "") {
  const out = { company: "", role: "" };
  const firstSentence = (snippet || "").split(/[!.\n]|\s{2,}/)[0];
  for (const text of [tidy(subject), tidy(firstSentence)]) {
    // Stop each text at a separator so "… to Acme - Careers" gives "Acme".
    const head = text.split(/\s[|–—-]\s|[!]/)[0];
    for (const [re, ...keys] of PATTERNS) {
      const m = head.match(re);
      if (!m) continue;
      keys.forEach((k, i) => { if (!out[k]) out[k] = cleanPart(m[i + 1]); });
      if (out.company && out.role) break;
    }
  }
  const via = fromName.match(/^(.+?)\s+(via|@|at|from)\s+/i);
  if (!out.company && via) out.company = via[1];
  if (!out.company && fromName && !isATS(domain) && !/no.?reply|careers|recruit|talent|team|jobs|hiring|linkedin|mycareersfuture/i.test(fromName)) out.company = fromName;
  if (!out.company && isCompanyDomain(domain)) out.company = baseDomain(domain).split(".")[0];
  const cap = x => x.replace(/^./, c => c.toUpperCase());
  return { company: cap(out.company), role: cap(out.role) };
}

// Find the application an email belongs to. Returns { app, how } or null.
export function matchApplication(apps, { from, subject, snippet }) {
  const { name, domain } = parseFrom(from);
  const base = baseDomain(domain);
  const byDomain = apps.find(a => a.emailDomains?.some(d => d === domain || d === base));
  if (byDomain) return { app: byDomain, how: "domain" };
  const hay = `${name} ${domain} ${subject} ${snippet}`.toLowerCase();
  // Longest names first so "Acme Robotics" beats "Acme"; newest application first among equals.
  const sorted = [...apps].sort((a, b) => normaliseCompany(b.company).length - normaliseCompany(a.company).length
    || (b.dateApplied || "").localeCompare(a.dateApplied || ""));
  for (const a of sorted) {
    const n = normaliseCompany(a.company);
    if (n.length < 2) continue;
    const re = new RegExp(`(^|[^a-z0-9])${n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/ /g, "[ -]?")}([^a-z0-9]|$)`);
    if (re.test(hay) || base.split(".")[0] === n.replace(/ /g, "")) return { app: a, how: "name" };
  }
  return null;
}

// Classify + match an email. Returns null when it isn't about an application.
export function suggest(apps, msg) {
  const c = classify(msg.subject, msg.snippet);
  if (!c) return null;
  const { name, domain } = parseFrom(msg.from);
  const guess = extractCompanyRole(msg.subject, name, domain, msg.snippet);
  let m = matchApplication(apps.filter(a => a.status !== "Withdrawn"), msg);
  // A confirmation for a different role at the same company is a new application.
  if (m && c.status === "Applied" && !sameRole(guess.role, m.app.role)) m = null;
  return {
    ...msg, suggestedStatus: c.status, phrase: c.phrase, applicationId: m?.app.id || null,
    confidence: m?.how === "domain" ? "high" : m ? "medium" : "low",
    guess, source: sourceFor(domain),
  };
}

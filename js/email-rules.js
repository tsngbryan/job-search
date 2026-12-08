// =============================================================
//  EDITABLE EMAIL RULES — how Gmail messages are found,
//  classified and matched to your applications.
// =============================================================

// Applicant-tracking systems that send mail on a company's behalf.
export const ATS_DOMAINS = [
  "greenhouse.io", "lever.co", "myworkdayjobs.com", "workday.com", "ashbyhq.com", "smartrecruiters.com",
  "icims.com", "jobvite.com", "bamboohr.com", "linkedin.com",
];

// Personal mail domains: never treated as a company's domain.
const PERSONAL_DOMAINS = ["gmail.com", "googlemail.com", "outlook.com", "hotmail.com", "yahoo.com", "icloud.com"];

export function buildQuery(lastSyncAt) {
  const when = lastSyncAt ? `after:${Math.floor(new Date(lastSyncAt).getTime() / 1000) - 3600}` : "newer_than:60d";
  const words = `(subject:(application OR applying OR interview OR offer OR candidacy OR position) OR "thank you for applying" OR "next steps" OR "unfortunately")`;
  return `${when} (${words} OR from:(${ATS_DOMAINS.join(" OR ")}))`;
}

// Checked top to bottom; the first match wins. "strong" phrases raise confidence.
export const RULES = [
  { status: "Offer", phrases: ["pleased to offer", "offer letter", "extend an offer", "offer of employment"] },
  { status: "Rejected", phrases: ["unfortunately", "not moving forward", "decided to pursue other candidates", "will not be proceeding",
    "position has been filled", "not to move forward", "decided not to proceed", "other candidates whose"] },
  { status: "Interview", phrases: ["schedule an interview", "your availability", "invite you to interview", "calendly.com", "next round",
    "interview invitation", "like to interview you"] },
  { status: "Screening", phrases: ["phone screen", "assessment", "coding challenge", "take-home", "hackerrank", "codility"] },
  { status: "Applied", phrases: ["thank you for applying", "application received", "we received your application",
    "thanks for applying", "received your application", "application has been submitted", "your application was sent"] },
];

export function classify(subject = "", snippet = "") {
  const text = `${subject} ${snippet}`.toLowerCase();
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

// Guess company and role from an email, e.g. "Acme via Greenhouse" or "Thank you for applying to Acme".
export function extractCompanyRole(subject = "", fromName = "", domain = "") {
  let company = "", role = "";
  const via = fromName.match(/^(.+?)\s+(via|@|at|from)\s+/i);
  const s = subject.replace(/^(re|fwd?):\s*/i, "");
  const patterns = [
    /(?:applying|application|applied)\s+(?:to|at|with|for)\s+(?:the\s+)?(.+?)\s+(?:at|@)\s+(.+?)(?:[!.|,-]|$)/i, // role at company
    /(?:applying|application(?:\s+(?:was|has been)\s+(?:sent|submitted))?)\s+(?:to|at|with)\s+(.+?)(?:[!.|,-]|$)/i, // company
    /^(.+?)\s+application\b/i,
  ];
  let m = s.match(patterns[0]);
  if (m) { role = m[1]; company = m[2]; }
  else if ((m = s.match(patterns[1]))) company = m[1];
  if (!company && via) company = via[1];
  if (!company && fromName && !/no.?reply|careers|recruit|talent|team|jobs|hiring/i.test(fromName)) company = fromName;
  if (!company && isCompanyDomain(domain)) company = baseDomain(domain).split(".")[0];
  if (!role) { const r = s.match(/(?:for|position:?|role:?)\s+(?:the\s+)?(.+?)(?:\s+(?:position|role)\b|\s+at\s|[!.|,-]|$)/i); if (r) role = r[1]; }
  const clean = x => x.replace(/\s+/g, " ").trim().replace(/^./, c => c.toUpperCase());
  return { company: clean(company), role: clean(role) };
}

// Find the application an email belongs to. Returns { app, how } or null.
export function matchApplication(apps, { from, subject, snippet }) {
  const { name, domain } = parseFrom(from);
  const base = baseDomain(domain);
  const byDomain = apps.find(a => a.emailDomains?.some(d => d === domain || d === base));
  if (byDomain) return { app: byDomain, how: "domain" };
  const hay = `${name} ${domain} ${subject} ${snippet}`.toLowerCase();
  // Longest names first so "Acme Robotics" beats "Acme".
  const sorted = [...apps].sort((a, b) => normaliseCompany(b.company).length - normaliseCompany(a.company).length);
  for (const a of sorted) {
    const n = normaliseCompany(a.company);
    if (n.length < 2) continue;
    const re = new RegExp(`(^|[^a-z0-9])${n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/ /g, "[ -]?")}([^a-z0-9]|$)`);
    if (re.test(hay) || base.split(".")[0] === n.replace(/ /g, "")) return { app: a, how: "name" };
  }
  return null;
}

// Combine classification and matching into a suggestion with a confidence level.
export function suggest(apps, msg) {
  const c = classify(msg.subject, msg.snippet);
  if (!c) return null;
  const m = matchApplication(apps.filter(a => !["Withdrawn"].includes(a.status)), msg);
  const strong = c.phrase.split(" ").length >= 2 && c.phrase !== "your availability";
  const confidence = m?.how === "domain" && strong ? "high" : m ? "medium" : "low";
  const { name, domain } = parseFrom(msg.from);
  return {
    ...msg, suggestedStatus: c.status, phrase: c.phrase, applicationId: m?.app.id || null, confidence,
    guess: m ? null : extractCompanyRole(msg.subject, name, domain),
  };
}

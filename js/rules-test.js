// Dev page: open ?test=rules to check the email classifier and matcher.
import { classify, matchApplication, extractCompanyRole, parseFrom, buildQuery } from "./email-rules.js";
import { esc } from "./util.js";

const APPS = [
  { id: "acme", company: "Acme Inc.", emailDomains: [] },
  { id: "globex", company: "Globex", emailDomains: ["globex.com"] },
  { id: "hooli", company: "Hooli", emailDomains: [] },
  { id: "pp", company: "Pied Piper", emailDomains: [] },
  { id: "acmerob", company: "Acme Robotics", emailDomains: [] },
];

// [from, subject, snippet, expectedStatus, expectedAppId, expectedCompanyGuess?]
const CASES = [
  ["Acme Recruiting <no-reply@greenhouse.io>", "Thank you for applying to Acme", "We received your application for Product Manager", "Applied", "acme"],
  ["jobs@globex.com", "Your application", "Unfortunately we have decided to pursue other candidates", "Rejected", "globex"],
  ["Hooli via Lever <no-reply@hire.lever.co>", "Next steps", "We'd love to schedule an interview. Please share your availability", "Interview", "hooli"],
  ["talent@piedpiper.com", "Pied Piper - coding challenge", "Please complete the take-home assessment", "Screening", "pp"],
  ["Gavin <gavin@hooli.xyz>", "Offer", "We are pleased to offer you the position", "Offer", "hooli"],
  ["careers@acmerobotics.com", "Acme Robotics application received", "Thanks for applying", "Applied", "acmerob"],
  ["no-reply@myworkdayjobs.com", "Application update", "We will not be proceeding with your application at Initech", "Rejected", null],
  ["Newsletter <news@medium.com>", "Top stories for you", "Here are this week's picks", null, null],
  ["Globex HR <hr@mail.globex.com>", "Invitation", "We'd like to invite you to interview next week", "Interview", "globex"],
  ["recruiter@gmail.com", "Opportunity", "Book a time: calendly.com/recruiter", "Interview", null],
  ["jobs-noreply@linkedin.com", "Your application was sent to Initech", "Your application was sent", "Applied", null, "Initech"],
  ["no-reply@ashbyhq.com", "Thanks for applying to Data Analyst at Vandelay Industries", "We received your application", "Applied", null, "Vandelay Industries"],
  ["Acme <jobs@acme.com>", "Re: Phone screen", "Looking forward to our phone screen", "Screening", "acme"],
  ["hr@stark.com", "Position has been filled", "the position has been filled", "Rejected", null],
  ["Hooli <hr@hooli.com>", "Offer letter attached", "Please find your offer letter", "Offer", "hooli"],
];

export function runRuleTests(root) {
  let pass = 0;
  const rows = CASES.map(([from, subject, snippet, expStatus, expApp, expCompany]) => {
    const c = classify(subject, snippet);
    const m = matchApplication(APPS, { from, subject, snippet });
    const guess = extractCompanyRole(subject, parseFrom(from).name, parseFrom(from).domain);
    const ok = (c?.status ?? null) === expStatus && (m?.app.id ?? null) === expApp
      && (!expCompany || guess.company === expCompany);
    if (ok) pass++;
    return `<div class="test-row"><span>${ok ? "✅" : "❌"}</span><div><b>${esc(subject)}</b> <span class="muted">from ${esc(from)}</span><br>
      status: ${esc(c?.status ?? "—")} (want ${esc(expStatus ?? "—")}) · match: ${esc(m?.app.id ?? "—")} (want ${esc(expApp ?? "—")})
      ${expCompany ? ` · guess: ${esc(guess.company)} (want ${esc(expCompany)})` : ""}</div></div>`;
  });
  root.innerHTML = `<h1>Email rules test</h1>
    <p><b>${pass} / ${CASES.length}</b> passed.</p>
    <p class="small muted">Query: <code>${esc(buildQuery(null))}</code></p>
    <section class="card">${rows.join("")}</section>
    <a href="./" class="link">← Back to app</a>`;
  console.log(`Email rules: ${pass}/${CASES.length} passed`);
  window.__rulesResult = { pass, total: CASES.length };
}

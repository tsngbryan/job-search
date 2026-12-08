// Dev page: open ?test=rules to check the email classifier and matcher.
import { classify, suggest, extractCompanyRole, parseFrom, buildQuery } from "./email-rules.js";
import { esc } from "./util.js";

const APPS = [
  { id: "acme", company: "Acme Inc.", emailDomains: [] },
  { id: "globex", company: "Globex", role: "Product Manager", emailDomains: ["globex.com"] },
  { id: "hooli", company: "Hooli", emailDomains: [] },
  { id: "pp", company: "Pied Piper", emailDomains: [] },
  { id: "acmerob", company: "Acme Robotics", emailDomains: [] },
];

// [from, subject, snippet, expectedStatus, expectedAppId, expectedCompanyGuess?, expectedRoleGuess?]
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
  ["LinkedIn <jobs-noreply@linkedin.com>", "Tse Siong, your application was sent to Acme Robotics", "Your application was sent to Acme Robotics", "Applied", "acmerob", "Acme Robotics"],
  ["MyCareersFuture <no-reply@mycareersfuture.gov.sg>", "Application Submitted", "You have successfully applied for Data Analyst at Vandelay Industries. The employer will contact you", "Applied", null, "Vandelay Industries", "Data Analyst"],
  ["careers@initech.com", "Thank you for your application - Initech", "Dear Tse Siong, thank you for your application for the Business Analyst position", "Applied", null, "Initech", "Business Analyst"],
  ["LinkedIn <jobs-noreply@linkedin.com>", "Your job alert for data analyst", "30+ new jobs in Singapore. Your application could be next", null, null],
  ["LinkedIn <jobs-noreply@linkedin.com>", "Your application to Product Manager at Hooli", "Thank you for your interest. Unfortunately, we will not be moving forward", "Rejected", "hooli"],
  ["Globex Talent <talent@globex.com>", "Thank you for applying for UX Designer at Globex", "We received your application", "Applied", null, "Globex", "UX Designer"],
];

export function runRuleTests(root) {
  let pass = 0;
  const rows = CASES.map(([from, subject, snippet, expStatus, expApp, expCompany, expRole]) => {
    const c = classify(subject, snippet);
    const s = suggest(APPS, { from, subject, snippet });
    const m = s?.applicationId ? { app: { id: s.applicationId } } : null;
    const guess = extractCompanyRole(subject, parseFrom(from).name, parseFrom(from).domain, snippet);
    const ok = (c?.status ?? null) === expStatus && (m?.app.id ?? null) === expApp
      && (!expCompany || guess.company === expCompany) && (!expRole || guess.role === expRole);
    if (ok) pass++;
    return `<div class="test-row"><span>${ok ? "✅" : "❌"}</span><div><b>${esc(subject)}</b> <span class="muted">from ${esc(from)}</span><br>
      status: ${esc(c?.status ?? "—")} (want ${esc(expStatus ?? "—")}) · match: ${esc(m?.app.id ?? "—")} (want ${esc(expApp ?? "—")})
      ${expCompany ? ` · company: ${esc(guess.company)} (want ${esc(expCompany)})` : ""}
      ${expRole ? ` · role: ${esc(guess.role)} (want ${esc(expRole)})` : ""}</div></div>`;
  });
  root.innerHTML = `<h1>Email rules test</h1>
    <p><b>${pass} / ${CASES.length}</b> passed.</p>
    <p class="small muted">Query: <code>${esc(buildQuery(null))}</code></p>
    <section class="card">${rows.join("")}</section>
    <a href="./" class="link">← Back to app</a>`;
  console.log(`Email rules: ${pass}/${CASES.length} passed`);
  window.__rulesResult = { pass, total: CASES.length };
}

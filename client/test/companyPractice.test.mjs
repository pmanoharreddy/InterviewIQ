import { test } from "node:test";
import assert from "node:assert/strict";
import { companyProfiles, practiceTarget } from "../src/companies.js";
import { formats, settingsFor, titleFor } from "../src/interviews.js";

test("company previews have a prompt for each format and a public employer link", () => {
  assert.deepEqual(Object.keys(companyProfiles), ["TCS", "Infosys", "Accenture", "Cognizant", "Amazon", "Microsoft", "Google"]);
  for (const profile of Object.values(companyProfiles)) {
    const previews = Object.keys(formats).map(format => profile[format]);
    assert.equal(new Set(previews).size, 4);
    assert.ok(previews.every(text => text.length > 20));
    assert.equal(new URL(profile.url).protocol, "https:");
  }
});

test("repeat setup and follow-ups carry the target without leaking feedback or the previous adaptive focus", () => {
  const settings = { interviewType: "DSA", role: "Software Development Engineer", company: "Amazon",
    difficulty: "Medium", experience: "Fresher", totalQuestions: 3, adaptive: true };
  const saved = { ...settings, focus: "Hash maps", companyNote: "Try measuring latency.", currentDifficulty: "Hard" };
  assert.deepEqual(settingsFor(saved), settings);
  assert.equal(titleFor(saved), "Algorithms");
  assert.equal(practiceTarget(saved), "Amazon · Software Development Engineer");
  const technical = { ...saved, interviewType: "Technical" };
  assert.equal(titleFor(technical), settings.role);
  assert.equal(practiceTarget(technical), "Amazon");
});

test("older reports and general practice keep their existing titles and omit the company", () => {
  assert.equal(titleFor({ interviewType: "HR" }), "Behavioral");
  assert.equal(practiceTarget({ interviewType: "HR" }), undefined);
  assert.equal(Object.hasOwn(settingsFor({ interviewType: "Resume", company: "" }), "company"), false);
});

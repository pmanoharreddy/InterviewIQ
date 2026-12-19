// InterviewIQ's own practice themes. They are not company question banks or
// hiring criteria. Only these fixed strings can enter prompts as company context.
const profiles = {
    TCS: {
        Technical: "Apply a core concept to maintaining an enterprise application, such as preventing duplicate writes or diagnosing a failed batch.",
        DSA: "Use records, invoices or batches. Test accurate validation, reconciliation or reporting under precise business rules.",
        HR: "Ask about working with a team to deliver a reliable result for a client under a deadline.",
        Resume: "Explore how the candidate verified a project requirement or made it easier for another person to maintain.",
        coaching: "a repeatable way to check correctness and communicate a reliable result",
    },
    Infosys: {
        Technical: "Explore modernizing an existing application while keeping its behavior correct, such as migrating data or refactoring a module.",
        DSA: "Use a migration of records, text fields or configuration data. Test transformations with clearly defined output ordering.",
        HR: "Explore learning an unfamiliar tool or challenging an assumption to improve a client outcome.",
        Resume: "Probe a skill learned for a real project and how the candidate checked that the change actually helped.",
        coaching: "how to demonstrate improvement against a clear baseline",
    },
    Accenture: {
        Technical: "Use a client integration scenario. Explore a changing requirement, a boundary between systems or a rollout decision.",
        DSA: "Use client workflows, resource schedules or incoming events from two systems. Specify conflict rules and deterministic tie breaking.",
        HR: "Ask about reconciling competing stakeholder needs and explaining a decision to a nontechnical person.",
        Resume: "Connect a real implementation choice on the resume to the needs of a user or stakeholder.",
        coaching: "how to connect a decision and its trade-offs to a stakeholder outcome",
    },
    Cognizant: {
        Technical: "Investigate a service defect, a regression after a release or a difficult handoff between teams.",
        DSA: "Use service tickets, health checks or diagnostic logs. Define how to recognize anomalies, group incidents or order work.",
        HR: "Ask how the candidate helped another team resolve a problem and prevented it from recurring.",
        Resume: "Probe how a real project was debugged, tested or handed over to collaborators.",
        coaching: "a concrete test or verification step that would prevent repeat failures",
    },
    Amazon: {
        Technical: "Use a customer-facing service such as orders, inventory or deliveries. Ask about reliability under load, failure recovery or a customer trade-off.",
        DSA: "Use orders, inventory, deliveries or event streams. Make the task test efficient processing while preserving a precise customer-facing result.",
        HR: "Seek a specific example of taking ownership of a customer problem, investigating its cause or acting with incomplete information.",
        Resume: "Dig into a decision the candidate personally owned in a real project and its measurable effect on users.",
        coaching: "how to show personal ownership or quantify the effect of a choice on customers or resources",
    },
    Microsoft: {
        Technical: "Use a collaborative tool, developer tool or cross-platform feature. Explore design clarity, compatibility, testing or accessibility.",
        DSA: "Use documents, edit histories or shared resources. Make boundary cases and predictable behavior important to the result.",
        HR: "Ask about incorporating feedback, including another perspective or helping a teammate learn.",
        Resume: "Probe how feedback or testing changed a real project design and how it served different users.",
        coaching: "a specific test, alternative perspective or boundary case that could improve the answer",
    },
    Google: {
        Technical: "Ask how to improve a user-facing search, mapping or information service under latency, scale or resource constraints.",
        DSA: "Use search queries, routes or indexed information. Choose a task with a meaningful efficiency trade-off and unambiguous output.",
        HR: "Explore making progress on an ambiguous problem with others and using evidence to improve the user experience.",
        Resume: "Explore how a real project handled growth or how the candidate measured and improved user experience.",
        coaching: "how to validate an assumption and measure the effect on performance or users",
    },
};

const companies = Object.keys(profiles);

function companyInstruction(company, format, evaluation = false) {
    if (!company) return "";
    const profile = profiles[company];
    const context = `Independent ${company} practice. Theme: ${profile[format]}
Never claim access to official questions, hiring standards or selection decisions. Do not impersonate the employer.`;
    if (evaluation) return `${context}
Use the existing scoring rubric. In companyNote, give one specific suggestion in at most 45 words on ${profile.coaching}. Refer to evidence in a particular answer. Do not predict hiring outcomes or invent missing details.`;

    return `${context}
Create original questions. Apply the theme through the scenario, without naming the employer in the question or asking for company trivia.
Keep the chosen role, level, format and any adaptive skill as priorities. Vary scenarios on new questions. Keep follow-ups tied to the last answer.
${format === "Resume" ? "Only use experiences actually mentioned in the resume. Never assume the candidate worked at this company." : ""}
${format === "DSA" ? "For new coding tasks name every JSON key exactly, including keys on nested records and returned objects. Use an array for ordered results. Never require sorting the keys of a JSON object. Verify both samples match the specified input and output types." : ""}`;
}

module.exports = { companies, companyInstruction };

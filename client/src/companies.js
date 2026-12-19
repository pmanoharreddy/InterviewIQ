// Short previews of InterviewIQ exercises. Each link goes to the employer's
// public material for further reading, never to a list of interview questions.
export const companyProfiles = {
  TCS: {
    Technical: "Diagnose a failure in a business application and explain how you’d verify the fix.",
    DSA: "Work through batches of records, check for errors and reconcile totals.",
    HR: "Describe how you kept a team on track when a client deadline was approaching.",
    Resume: "Explain how you checked requirements and made a project easier to maintain.",
    url: "https://www.tcs.com/who-we-are",
  },
  Infosys: {
    Technical: "Improve an existing application while keeping its behavior predictable.",
    DSA: "Transform records and text fields while preserving the required order.",
    HR: "Explain how learning a new skill helped you deliver a better result.",
    Resume: "Show what you learned on a project and how you measured the improvement.",
    url: "https://www.infosys.com/about.html",
  },
  Accenture: {
    Technical: "Connect systems and explain your choices when a client’s requirements change.",
    DSA: "Resolve scheduling conflicts or combine events from different systems.",
    HR: "Talk through a decision that balanced competing stakeholder needs.",
    Resume: "Connect one technical choice on your resume to a real user need.",
    url: "https://www.accenture.com/us-en/about/company-index",
  },
  Cognizant: {
    Technical: "Trace a production defect and explain how you’d prevent it from returning.",
    DSA: "Find anomalies in service logs or prioritize incoming support tickets.",
    HR: "Describe a problem you resolved with another team and what changed afterward.",
    Resume: "Discuss how you debugged, tested or handed over a project.",
    url: "https://www.cognizant.com/us/en/about-cognizant/culture-and-values",
  },
  Amazon: {
    Technical: "Keep customer-facing services reliable when demand spikes or a dependency fails.",
    DSA: "Process orders, inventory or deliveries efficiently as the input grows.",
    HR: "Describe a customer problem you took ownership of and how you measured the result.",
    Resume: "Explain a decision you owned and its effect on people using your project.",
    url: "https://amazon.jobs/content/en/how-we-hire/interview-prep/software-development-topics",
    valuesUrl: "https://www.amazon.jobs/content/en/our-workplace/leadership-principles",
  },
  Microsoft: {
    Technical: "Design a collaborative feature and explain how you’d test it across devices.",
    DSA: "Handle edge cases in shared documents, edit histories or resource allocation.",
    HR: "Explain how feedback or another perspective changed your approach.",
    Resume: "Show how testing or feedback shaped a feature you built.",
    url: "https://careers.microsoft.com/v2/global/en/hiring-tips/technical-interviewing",
    valuesUrl: "https://careers.microsoft.com/v2/global/en/hiring-tips",
  },
  Google: {
    Technical: "Improve a search or information service under real performance constraints.",
    DSA: "Work with queries, routes or indexes and explain the time and space trade-offs.",
    HR: "Describe how you handled ambiguity and used evidence to improve a user experience.",
    Resume: "Explain how you measured performance or adapted a project as usage grew.",
    url: "https://about.google/company-info/philosophy/",
  },
};

export function practiceTarget({ company, interviewType, role }) {
  return company && interviewType !== "Technical" && role ? company + " · " + role : company;
}

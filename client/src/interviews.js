export const formats = {
  Technical: "Technical",
  DSA: "Algorithms",
  HR: "Behavioral",
  Resume: "Resume",
};

export function titleFor(interview) {
  if (interview.company && interview.interviewType !== "Technical") return formats[interview.interviewType];
  return interview.role || formats[interview.interviewType] || "Interview";
}

export function dateFor(value) {
  if (!value) return "";
  return new Date(value).toLocaleDateString(undefined, {
    day: "numeric", month: "short", year: "numeric",
  });
}

export function settingsFor(interview) {
  const { interviewType, role = "", difficulty, experience, totalQuestions = 10 } = interview;
  return { interviewType, role, experience, difficulty, totalQuestions,
    ...(interview.company && { company: interview.company }),
    ...(interview.adaptive === true && { adaptive: true }) };
}

// Match the history the interviewer actually uses for the next question.
// Keep the complete transcript in the draft for the final scorecard.
export function questionHistory(turns) {
  return turns.map(({ question, answer }, index) => ({
    question,
    answer: index < turns.length - 2 ? answer.trimStart().slice(0, 300) : answer,
  }));
}

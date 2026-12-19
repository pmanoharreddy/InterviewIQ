export const formats = {
  Technical: "Technical",
  DSA: "Algorithms",
  HR: "Behavioral",
  Resume: "Resume",
};

export function titleFor(interview) {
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
    ...(interview.adaptive === true && { adaptive: true }) };
}

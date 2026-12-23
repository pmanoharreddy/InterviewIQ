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

export async function requestFeedback(api, session, signal) {
  const settings = settingsFor(session);
  const interviewId = session.separateReportId || session.interviewId;
  const { conversation } = session;
  const focus = settings.adaptive ? session.focus : undefined;
  try {
    const { data } = await api.post("/interview/evaluate", {
      ...settings, interviewId, conversation, focus,
    }, { signal });
    signal.throwIfAborted();
    if (!data.result) throw new Error("Missing feedback");
    return { report: { ...data.result, ...settings, conversation, _id: data.interviewId || interviewId } };
  } catch (error) {
    signal.throwIfAborted();
    const conflict = error.response?.data;
    if (error.response?.status === 409 && conflict?.code === "INTERVIEW_ANSWERS_CONFLICT" &&
        typeof conflict.separateReportId === "string" && /^[a-f\d]{24}$/i.test(conflict.separateReportId)) {
      // Persist a stable ID before offering a separate evaluation, even across reloads.
      return { pending: { ...session, separateReportId: conflict.separateReportId } };
    }
    throw error;
  }
}

// Match the history the interviewer actually uses for the next question.
// Keep the complete transcript in the draft for the final scorecard.
export function questionHistory(turns) {
  return turns.map(({ question, answer }, index) => ({
    question,
    answer: index < turns.length - 2 ? answer.trimStart().slice(0, 300) : answer,
  }));
}

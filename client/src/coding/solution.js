export const languages = { javascript: "JavaScript", python: "Python" };

export function starter(language, problem) {
  const param = problem?.parameter || "data";
  const note = problem?.instruction || "Write your solution here.";
  return language === "python"
    ? "def solve(" + param + "):\n    # " + note + "\n    return None\n"
    : "function solve(" + param + ") {\n  // " + note + "\n  return null;\n}\n";
}

export function activeCode(draft, problem) {
  const language = draft.language || "javascript";
  return draft[language] ?? starter(language, problem);
}

// The API already saves and evaluates each answer as plain text. Never include local test inputs or logs.
export function interviewAnswer(session) {
  const { answer = "", coding = {}, previousCode } = session;
  if (session.interviewType !== "DSA") return answer;
  const language = coding.language || "javascript";
  const code = activeCode(coding);
  if (!code.trim() || code === starter(language) || code === previousCode) return answer;
  const solution = languages[language] + " solution\n" + code.trimEnd();
  return answer.trim() ? solution + "\n\nExplanation\n" + answer : solution;
}

export function customCase(draft) {
  const parse = (value, label) => {
    try {
      return JSON.parse(value);
    } catch {
      throw new Error(label + ' must be valid JSON. Try [1, 2, 3] or "hello".');
    }
  };
  const input = draft.input?.trim() ? parse(draft.input, "Input") : null;
  if (!draft.expected?.trim()) return { input };
  return { input, expected: parse(draft.expected, "Expected output") };
}

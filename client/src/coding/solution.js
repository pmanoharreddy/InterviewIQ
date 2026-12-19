import { javaStarter } from "./javaInput.js";
import { exampleForQuestion } from "./interviewQuestions.js";

export const languages = { javascript: "JavaScript", python: "Python", java: "Java" };

export function interviewProblem(session) {
  if (session.builtInQuestions) {
    return { builtInExample: exampleForQuestion(session.currentQuestion || session.firstQuestion) };
  }
  if (session.samples?.length) return { cases: session.samples, generated: true, followUp: session.followUp };
}

export function problemInputs(problem) {
  if (problem?.builtInExample) return [problem.builtInExample.input];
  return problem?.cases?.map(test => test.input) ?? [];
}

export function starter(language, problem) {
  const param = problem?.parameter || "data";
  const note = problem?.instruction || "Write your solution here.";
  if (language === "java") return javaStarter(param, note, problemInputs(problem));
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
  const problem = interviewProblem(session);
  const code = activeCode(coding, problem);
  if (!code.trim() || code === starter(language, problem) || code === previousCode) return answer;
  const solution = languages[language] + " solution\n" + code.trimEnd();
  return answer.trim() ? solution + "\n\nExplanation\n" + answer : solution;
}

export function customCase(draft) {
  const invalid = (field, message) => {
    const error = new Error(message);
    error.field = field;
    throw error;
  };
  if (!draft.input?.trim()) {
    invalid("input", "Enter a JSON value for solve. To test null, type null.");
  }
  const parse = (value, field) => {
    try {
      return JSON.parse(value);
    } catch {
      const label = field === "input" ? "Input" : "Expected output";
      invalid(field, label + " must be valid JSON. Use double quotes for text and object keys.");
    }
  };
  const input = parse(draft.input, "input");
  if (!draft.expected?.trim()) return { input };
  return { input, expected: parse(draft.expected, "expected") };
}

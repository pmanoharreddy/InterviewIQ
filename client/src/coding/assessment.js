import { languages, problemInputs, starter } from "./solution.js";
import { runCases } from "./run.js";
import { sameAnswers } from "./assessmentBackup.js";

const solutionLimit = 12000;

export function clockText(seconds) {
  const minutes = Math.floor(seconds / 60);
  return [minutes, seconds % 60].map(n => String(n).padStart(2, "0")).join(":");
}

// Keep custom inputs and local logs out of the account. A restored starter
// counts as an unanswered question, even when a different language has code.
export function answersFor(drafts, problems) {
  return drafts.map((draft, i) => {
    const answer = { language: draft.language, flagged: draft.flagged };
    for (const lang of Object.keys(languages)) {
      if (draft[lang] !== undefined && draft[lang] !== starter(lang, problems[i])) {
        answer[lang] = draft[lang];
      }
    }
    return answer;
  });
}

export function attempted(answer) {
  return Boolean(answer[answer.language]?.trim());
}

export function lengthError(answers) {
  for (const [index, answer] of answers.entries()) {
    const language = Object.keys(languages).find(lang => answer[lang]?.length > solutionLimit);
    if (language) return "Shorten the " + languages[language] + " solution for problem " + (index + 1) + " to 12,000 characters.";
  }
  return "";
}

// Only one save may be in flight. Coalesce keystrokes during that request.
// Retry an unacknowledged snapshot before sending later edits so that a lost
// response can't silently overwrite another tab's work.
export function draftQueue(initial, persist, backup) {
  let revision = initial.revision;
  let saved = initial.answers;
  let latest = backup?.restored || saved;
  let pending = backup?.pending;
  let backedUp = Boolean(backup?.restored);
  let writing;
  let locked;

  function checkpoint() {
    if (!backup || locked) return;
    if (latest === saved && !pending) {
      backup.clear();
      backedUp = false;
    } else {
      backedUp = backup.write({ answers: latest, revision, pending: pending || undefined });
    }
  }

  async function drain() {
    while (!locked && (pending || latest !== saved)) {
      if (!pending) {
        pending = latest;
        checkpoint();
      }
      const data = await persist({ answers: pending, revision });
      if (data.state) locked = data;
      revision = data.revision;
      saved = pending;
      pending = null;
      checkpoint();
    }
    return locked;
  }

  return {
    edit(answers) {
      // Keep the last valid source for just the oversized language, even
      // if that version is still waiting for its first save.
      if (lengthError(answers)) {
        answers = answers.map((answer, i) => {
          const next = { ...answer };
          for (const language of Object.keys(languages)) {
            if (answer[language]?.length > solutionLimit) {
              if (latest[i][language] === undefined) delete next[language];
              else next[language] = latest[i][language];
            }
          }
          return next;
        });
        if (sameAnswers(latest, answers)) return false;
      }
      latest = answers;
      checkpoint();
      return true;
    },
    backedUp() { return backedUp; },
    dirty() { return !locked && Boolean(pending || latest !== saved); },
    flush() {
      writing ??= drain().finally(() => { writing = null; });
      return writing;
    },
    async submission() {
      if (writing || pending) await this.flush();
      return locked ? { locked } : { body: { revision, answers: latest } };
    },
  };
}

// All three languages use the same isolated browser runners as sample tests.
// Never let an unavailable runtime turn into a permanent zero.
export async function runAssessment(attempt, signal, onProblem, execute = runCases) {
  const outputs = [];
  for (const [index, problem] of attempt.problems.entries()) {
    signal.throwIfAborted();
    const answer = attempt.answers[index];
    if (!attempted(answer)) {
      outputs.push(null);
      continue;
    }
    onProblem(index);
    const inputs = [...problemInputs(problem), ...problem.inputs];
    let results;
    try {
      results = await execute(answer.language, answer[answer.language],
        inputs.map(input => ({ input })), signal, undefined, problemInputs(problem));
    } catch (error) {
      signal.throwIfAborted();
      // Java compilation and solution timeouts fail the whole batch. Infrastructure
      // failures must be retried without unlocking the answers.
      if (!error.solutionFailure) throw error;
      outputs.push(null);
      continue;
    }
    outputs.push(results.map(result =>
      !result.error && result.output?.length <= 4096 ? JSON.parse(result.output) : null));
  }
  return outputs;
}

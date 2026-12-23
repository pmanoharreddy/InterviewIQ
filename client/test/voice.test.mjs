import { test } from "node:test";
import assert from "node:assert/strict";
import { createInterviewVoice, voiceSupport } from "../src/voice.js";
import { settingsFor } from "../src/interviews.js";
import { interviewAnswer } from "../src/coding/solution.js";

function setup() {
  const states = [];
  const answers = [];
  const audio = { spoken: [], microphones: [] };
  const browser = {
    navigator: { language: "en-IN" },
    document: { hidden: false },
    speechSynthesis: {
      speak(utterance) { audio.spoken.push(utterance); utterance.onstart(); },
      cancel() { audio.cancelled = true; },
    },
    SpeechSynthesisUtterance: class {
      constructor(text) { this.text = text; }
    },
    webkitSpeechRecognition: class {
      start() { audio.microphones.push(this); this.onstart(); }
      stop() { this.stopped = true; }
      abort() { this.aborted = true; }
      emit(...parts) { this.onresult({ results: parts.map(transcript => [{ transcript }]) }); }
    },
  };
  const voice = createInterviewVoice(browser, state => states.push(state));
  const listen = (prefix = "") => {
    voice.listen(prefix, answer => answers.push(answer));
    return audio.microphones.at(-1);
  };
  return { voice, browser, states, answers, audio, listen };
}

test("voice input and playback are detected independently, including prefixed recognition", () => {
  const { browser } = setup();
  assert.deepEqual(voiceSupport({}), { dictation: false, playback: false });
  assert.deepEqual(voiceSupport(browser), { dictation: true, playback: true });
  assert.equal(voiceSupport({ ...browser, isSecureContext: false }).dictation, false);
  assert.equal(voiceSupport({ SpeechRecognition: class {} }).dictation, true);
});

test("playback never opens the microphone and stops before the user dictates", () => {
  const { voice, audio, listen, states } = setup();
  voice.read("What is a queue?");
  assert.equal(audio.spoken[0].text, "What is a queue?");
  assert.equal(audio.microphones.length, 0);
  const mic = listen();
  assert.equal(audio.cancelled, true);
  assert.equal(mic.lang, "en-IN");
  assert.equal(mic.interimResults, true);
  assert.equal(mic.continuous, true);
  audio.spoken[0].onend();
  voice.read("Do not play");
  listen();
  assert.equal(audio.microphones.length, 1);
  assert.equal(audio.spoken.length, 1);
  assert.equal(states.at(-1).phase, "listening");
  mic.onend();
  assert.equal(states.at(-1).phase, "idle");
});

test("interim text is replaced, final corrections after stop are kept, and a second start appends", () => {
  const { voice, listen, answers, states } = setup();
  const mic = listen("My example.");
  mic.emit("I work");
  mic.emit("I worked", " with");
  mic.emit("I worked", " with");
  voice.stop();
  assert.equal(mic.stopped, true);
  assert.equal(states.at(-1).phase, "stopping");
  mic.emit("I worked", " with our team.");
  mic.onend();
  assert.deepEqual(answers, ["My example. I work", "My example. I worked with", "My example. I worked with our team."]);
  const next = listen(answers.at(-1));
  next.emit("Then we shipped.");
  next.onend();
  assert.equal(answers.at(-1), "My example. I worked with our team. Then we shipped.");
});

test("retracted interim speech restores exactly the typed answer, including an empty answer", () => {
  for (const prefix of ["", "Keep this. "]) {
    const { listen, answers, states } = setup();
    const mic = listen(prefix);
    mic.emit("wrong guess");
    mic.emit();
    mic.emit(" ");
    mic.onend();
    assert.deepEqual(answers, [prefix + "wrong guess", prefix]);
    assert.equal(states.at(-1).phase, "idle");
    assert.match(states.at(-1).notice, /No speech/);
  }
});

test("changing mode or leaving discards late speech events without touching typed text", () => {
  const { voice, answers, states, listen } = setup();
  const previous = listen("Notes");
  previous.emit("more");
  voice.cancel();
  assert.equal(previous.aborted, true);
  const current = listen("Edited");
  previous.emit("stale result");
  previous.onerror({ error: "aborted" });
  previous.onend();
  assert.equal(states.at(-1).phase, "listening");
  current.emit("next");
  current.onend();
  assert.deepEqual(answers, ["Notes more", "Edited next"]);
});

test("permission denial, missing microphone and failed playback restore controls", () => {
  const { voice, listen, states, browser, audio, answers } = setup();
  for (const error of ["not-allowed", "network", "audio-capture", "no-speech"]) {
    const mic = listen("Already typed");
    mic.onerror({ error });
    mic.onend();
    assert.equal(states.at(-1).phase, "idle");
    assert.ok(states.at(-1).notice);
  }
  assert.deepEqual(answers, []);
  voice.read("Question");
  audio.spoken[0].onerror({ error: "not-allowed" });
  assert.match(states.at(-1).notice, /Read aloud/);
  browser.document.hidden = true;
  voice.read("Background question");
  listen();
  assert.equal(audio.spoken.length, 1);
  assert.equal(audio.microphones.length, 4);
});

test("only the reviewed answer and ordinary interview settings go to the API", () => {
  const session = { interviewType: "HR", answerMode: "voice", adaptive: true, answer: "Edited text" };
  assert.equal(interviewAnswer(session), "Edited text");
  assert.equal(settingsFor(session).answerMode, undefined);
  assert.equal(settingsFor(session).adaptive, true);
});

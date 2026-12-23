// A single owner for playback and dictation. Never listen to a spoken question.
export function voiceSupport(browser) {
  const Recognition = browser.SpeechRecognition || browser.webkitSpeechRecognition;
  return {
    dictation: browser.isSecureContext !== false && typeof Recognition === "function",
    playback: typeof browser.speechSynthesis?.speak === "function" &&
      typeof browser.SpeechSynthesisUtterance === "function",
  };
}

const errors = {
  "not-allowed": "Microphone access is blocked. Allow it in site settings or type your answer.",
  "service-not-allowed": "Speech recognition is blocked in this browser. You can still type.",
  "audio-capture": "No microphone was available. Check the microphone and try again, or type.",
  "no-speech": "No speech detected. Try speaking again or type your answer.",
  "network": "The speech service couldn’t connect. Try again or type your answer.",
  "language-not-supported": "English dictation is unavailable here. You can still type.",
};

// Each event contains the complete recognition session. Interim words can be
// replaced, so always rebuild from the text present before this mic start.
function transcript(prefix, results) {
  const spoken = Array.from(results, result => result[0]?.transcript.trim()).filter(Boolean).join(" ");
  if (!spoken) return prefix;
  return prefix + (prefix && !/\s$/.test(prefix) ? " " : "") + spoken;
}

export function createInterviewVoice(browser, onState) {
  const { dictation, playback } = voiceSupport(browser);
  const language = browser.navigator?.language;
  const lang = /^en(-|$)/i.test(language) ? language : "en-US";
  let mic, utterance, timer;
  let stopping = false;

  function update(phase, notice = "") {
    onState({ phase, notice });
  }

  // Invalidate callbacks before cancelling. Some browsers deliver an error
  // or a last recognition result after abort, including on the next question.
  function cancel(notice = "") {
    clearTimeout(timer);
    const previous = mic;
    const wasReading = Boolean(utterance);
    mic = utterance = null;
    stopping = false;
    try {
      previous?.abort();
      if (wasReading) browser.speechSynthesis.cancel();
    } catch { /* The browser may already have closed the audio session. */ }
    update("idle", notice);
  }

  function read(question) {
    if (!playback || mic || !question || browser.document?.hidden) return;
    cancel();
    const failed = "Couldn’t play the question. Select Read aloud to try again.";
    try {
      const speech = new browser.SpeechSynthesisUtterance(question.replaceAll("`", ""));
      utterance = speech;
      speech.lang = lang;
      speech.onstart = () => {
        if (utterance === speech) clearTimeout(timer);
      };
      speech.onend = speech.onerror = event => {
        if (utterance !== speech) return;
        clearTimeout(timer);
        utterance = null;
        update("idle", event?.error ? failed : "");
      };
      update("reading");
      // Autoplay may be blocked without a user gesture.
      timer = setTimeout(() => cancel(failed), 8000);
      browser.speechSynthesis.speak(speech);
    } catch {
      cancel(failed);
    }
  }

  function stop() {
    if (!mic || stopping) return;
    stopping = true;
    clearTimeout(timer);
    update("stopping");
    // Keep accepting final corrections until onend, but never lock the form.
    timer = setTimeout(() => cancel("Check your transcript before submitting."), 3500);
    try {
      mic.stop();
    } catch {
      cancel("Check your transcript before submitting.");
    }
  }

  function listen(prefix, onAnswer) {
    if (!dictation || mic || browser.document?.hidden) return;
    cancel();
    try {
      const Recognition = browser.SpeechRecognition || browser.webkitSpeechRecognition;
      const recognition = new Recognition();
      mic = recognition;
      recognition.lang = lang;
      recognition.continuous = true;
      recognition.interimResults = true;
      let last = prefix;
      recognition.onstart = () => {
        if (mic !== recognition || stopping) return;
        clearTimeout(timer);
        update("listening");
      };
      recognition.onresult = event => {
        if (mic !== recognition) return;
        const text = transcript(prefix, event.results);
        // Recognition can withdraw every interim word in a later event.
        if (text === last) return;
        last = text;
        onAnswer(text);
        if (text.length >= 12000) stop();
      };
      recognition.onerror = event => {
        if (mic === recognition) cancel(errors[event.error] || "Dictation stopped. Try again or type your answer.");
      };
      recognition.onend = () => {
        if (mic !== recognition) return;
        clearTimeout(timer);
        mic = null;
        stopping = false;
        update("idle", last === prefix ? errors["no-speech"] : "Review and edit your words before submitting.");
      };
      update("starting");
      timer = setTimeout(() => cancel("The microphone didn’t start. Check access or type your answer."), 30000);
      recognition.start();
    } catch (error) {
      cancel(error.name === "NotAllowedError" ? errors["not-allowed"] : "Couldn’t start dictation. Try again or type your answer.");
    }
  }

  return { read, listen, stop, cancel };
}

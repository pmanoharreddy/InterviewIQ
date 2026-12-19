import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useNavigationType } from "react-router-dom";
import { createInterviewVoice, voiceSupport } from "./voice";

export function useInterviewVoice(session, saveDraft, externalRevision) {
  const navigation = useNavigationType();
  const [state, setState] = useState({ phase: "idle" });
  const writeAnswer = useRef(null);
  const [player] = useState(() => createInterviewVoice(window, setState));
  // Starting a new interview replaces setup. Opening a saved draft stays quiet.
  const [opening] = useState(() => navigation === "REPLACE" && session?.answerMode === "voice"
    && !session.evaluationPending && !session.conversation?.length && session.firstQuestion);

  // A recognition session can span many renders, including code edits and
  // storage changes. Always merge the transcript into the latest draft.
  useLayoutEffect(() => {
    writeAnswer.current = answer => saveDraft({ ...session, answer });
  });

  useLayoutEffect(() => () => player.cancel(), [player, externalRevision, session?.interviewId]);

  useEffect(() => {
    const timer = opening && setTimeout(() => player.read(opening), 0);
    const stop = () => player.cancel();
    const visibility = () => { if (document.hidden) stop(); };
    document.addEventListener("visibilitychange", visibility);
    window.addEventListener("pagehide", stop);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", visibility);
      window.removeEventListener("pagehide", stop);
    };
  }, [player, opening]);

  return {
    ...player, ...state, ...voiceSupport(window),
    listen: prefix => player.listen(prefix, text => writeAnswer.current(text)),
    active: session?.answerMode === "voice" && !session.evaluationPending,
    recording: ["starting", "listening", "stopping"].includes(state.phase),
  };
}

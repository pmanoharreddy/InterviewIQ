const channelName = "interviewiq:account";

export function afterSignIn(from) {
  return typeof from === "string" && /^\/(dashboard|history|interview|assessments)(\/|\?|$)/.test(from)
    ? from : "/dashboard";
}

// Cookies are shared across tabs, while an interview draft belongs to one account in one tab.
function accountChannel() {
  try {
    return new BroadcastChannel(channelName);
  } catch {
    return null;
  }
}

export function notifyAccountChanged(userId) {
  const channel = accountChannel();
  channel?.postMessage(userId);
  channel?.close();
}

export function watchAccount(userId, onChange) {
  const channel = accountChannel();
  if (!channel) return;
  channel.onmessage = event => {
    if (event.data !== userId) onChange();
  };
  return () => channel.close();
}

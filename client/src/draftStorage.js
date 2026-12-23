const tabKey = "interviewiq:practice";
export const browserKey = userId => `interviewiq:draft:${userId}`;

export function canKeepDraft(session) {
  return Boolean(session?.interviewId && ["Technical", "HR", "DSA"].includes(session.interviewType) && !session.resumeText);
}

function read(userId, browser, device) {
  try {
    const raw = device ? browser.localStorage.getItem(browserKey(userId)) : browser.sessionStorage.getItem(tabKey);
    const saved = JSON.parse(raw);
    const session = saved?.session;
    if (saved?.owner !== userId || typeof session?.firstQuestion !== "string" || !session.firstQuestion.trim()) return null;
    if (typeof (session.answer ?? "") !== "string" || !Array.isArray(session.conversation ?? [])) return null;
    if (device && (!canKeepDraft(session) || !session.keepOnDevice)) return null;
    return !device && session.keepOnDevice ? { ...session, keepOnDevice: false } : session;
  } catch {
    return null;
  }
}

export function readDraft(userId, browser = window) {
  // A tab can already have a private draft when another tab opts into device storage.
  return read(userId, browser, false) || read(userId, browser, true);
}

export function writeDraft(userId, session, previous, browser = window) {
  const key = browserKey(userId);
  const keep = canKeepDraft(session) && session.keepOnDevice;
  try {
    const record = JSON.stringify({ owner: userId, session });
    if (keep) {
      const other = read(userId, browser, true);
      if (other && other.interviewId !== session.interviewId) return "conflict";
      browser.localStorage.setItem(key, record);
      browser.sessionStorage.removeItem(tabKey);
      return "browser";
    }
    // Write the replacement first. A full tab store must not erase the last saved copy.
    if (session) browser.sessionStorage.setItem(tabKey, record);
    else browser.sessionStorage.removeItem(tabKey);
    if (previous?.keepOnDevice && read(userId, browser, true)?.interviewId === previous.interviewId) {
      browser.localStorage.removeItem(key);
    }
    return "tab";
  } catch {
    // Storage may be blocked or full. Keep the live interview usable.
    return "memory";
  }
}

export function persistDraft(userId, session, previous, browser = window) {
  const storage = writeDraft(userId, session, previous, browser);
  // A private draft takes precedence over a browser draft kept by another
  // tab. Clearing it must give the same result as reopening the journal.
  if (!session && storage === "tab") {
    const kept = read(userId, browser, true);
    if (kept) return { draft: kept, storage: "browser" };
  }
  if (session?.keepOnDevice && storage !== "browser") {
    const draft = { ...session, keepOnDevice: false };
    const fallback = writeDraft(userId, draft, previous, browser);
    return { draft, storage: fallback === "memory" ? "memory" : storage === "conflict" ? "conflict" : "tabFallback" };
  }
  return { draft: session, storage };
}

export function clearDrafts(userId, browser = window) {
  try { browser.sessionStorage.removeItem(tabKey); } catch { /* Storage is blocked. */ }
  try { browser.localStorage.removeItem(browserKey(userId)); } catch { /* Storage is blocked. */ }
}

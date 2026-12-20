import { useCallback, useEffect, useState } from "react";
import { Link, NavLink, Navigate, Outlet, useLocation, useNavigate } from "react-router-dom";
import { api } from "../config";
import { notifyAccountChanged, watchAccount } from "../session";
import { browserKey, clearDrafts, persistDraft, readDraft } from "../draftStorage";
import { clearAssessmentBackups } from "../coding/assessmentBackup";

function SessionCheck({ pathname, error }) {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setSlow(true), 3500);
    return () => clearTimeout(timer);
  }, []);
  const title = {
    "/interview": "New interview",
    "/interview/session": "Interview session",
    "/history": "Interview history",
    "/dashboard": "Practice journal",
  }[pathname] || (pathname.startsWith("/assessments") ? "Online assessment" : "Interview notes");
  return (
    <main className="wrap session-check">
      <div className="spread-heading"><h1>{title}</h1></div>
      {error ? (
        <>
          <p role="alert">We couldn’t check your session. Try again or practice a sample question.</p>
          <button className="ink-link" onClick={() => window.location.reload()}>Try again</button>{" "}
        </>
      ) : (
        <p role="status">{slow ? "Connecting is taking longer than usual. You can practice while you wait." : "Checking your session…"}</p>
      )}
      {(error || slow) && <Link className="quiet" to="/practice">Quick practice →</Link>}
    </main>
  );
}

function Workspace({ user }) {
  const navigate = useNavigate();
  const [draft, setDraft] = useState(() => readDraft(user.id));
  const [latestReport, setLatestReport] = useState(null);
  const [storage, setStorage] = useState(() => draft?.keepOnDevice ? "browser" : "tab");
  const [externalRevision, setExternalRevision] = useState(0);

  function saveDraft(session) {
    const next = persistDraft(user.id, session, draft);
    setStorage(next.storage);
    setDraft(next.draft);
  }

  const privateDraft = Boolean(draft && !draft.keepOnDevice);
  useEffect(() => {
    if (privateDraft || storage === "memory") return;
    function sync(event) {
      if (event.key !== browserKey(user.id) && event.key !== null) return;
      const saved = readDraft(user.id);
      setDraft(saved);
      setStorage(saved?.keepOnDevice ? "browser" : "tab");
      setExternalRevision(value => value + 1);
    }
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, [user.id, privateDraft, storage]);

  const leaveAccount = useCallback(() => {
    clearDrafts(user.id);
    clearAssessmentBackups(user.id);
    setDraft(null);
    navigate("/login", { replace: true });
  }, [navigate, user.id]);

  async function signOut() {
    await api.post("/auth/logout");
    notifyAccountChanged(null);
    leaveAccount();
  }

  useEffect(() => watchAccount(user.id, leaveAccount), [user.id, leaveAccount]);

  return <Outlet context={{ user, draft, saveDraft, storage, externalRevision, signOut, latestReport, setLatestReport }} />;
}

export default function ProtectedRoute() {
  const [user, setUser] = useState(null);
  const [error, setError] = useState(false);
  const { pathname, search } = useLocation();

  useEffect(() => {
    const controller = new AbortController();
    const interceptor = api.interceptors.response.use(undefined, error => {
      if (error.response?.status === 401) setUser(false);
      return Promise.reject(error);
    });
    api.get("/auth/profile", { signal: controller.signal }).then(({ data }) => {
      if (data.user?.id) setUser(data.user);
      else setError(true);
    }).catch(error => {
      if (!controller.signal.aborted && error.response?.status !== 401) setError(true);
    });
    return () => {
      controller.abort();
      api.interceptors.response.eject(interceptor);
    };
  }, []);

  if (user === false) {
    return <Navigate to="/login" replace state={{ from: pathname + search }} />;
  }
  return (
    <>
      <header className="masthead">
        <nav className="workspace-nav wrap" aria-label="Practice navigation">
          <Link className="wordmark" to="/dashboard">InterviewIQ</Link>
          <NavLink to="/dashboard">Journal</NavLink>
          <NavLink to="/assessments">Assessments</NavLink>
          <NavLink to="/history">History</NavLink>
        </nav>
      </header>
      {user ? <Workspace key={user.id} user={user} /> : <SessionCheck pathname={pathname} error={error} />}
    </>
  );
}

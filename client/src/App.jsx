import { BrowserRouter, Link, Outlet, Routes, Route, useLocation } from "react-router-dom";
import { lazy, Suspense, useEffect, useState } from "react";
import Landing from "./pages/Landing";
import Login from "./pages/Login";
import Signup from "./pages/Signup";
import Dashboard from "./pages/Dashboard";
import Interview from "./pages/Interview";
import InterviewSession from "./pages/InterviewSession";
import InterviewResult from "./pages/InterviewResult";
import InterviewHistory from "./pages/InterviewHistory";
import InterviewDetails from "./pages/InterviewDetails";
import QuickPractice from "./pages/QuickPractice";
import ProtectedRoute from "./components/ProtectedRoute";
import PublicRoute from "./components/PublicRoute";

const Coding = lazy(() => import("./pages/Coding"));
const Assessments = lazy(() => import("./pages/Assessments"));

// Keep written answers in memory while switching between the two practice pages.
function PracticeLayout() {
  const [drafts, setDrafts] = useState({});
  return <Outlet context={{ drafts, setDrafts }} />;
}

function ScrollToPage() {
  const { pathname, hash } = useLocation();
  useEffect(() => {
    if (!hash) window.scrollTo(0, 0);
  }, [pathname, hash]);
  return null;
}

export default function App() {
  return (
    <BrowserRouter>
      <ScrollToPage />
      <Routes>
        <Route path="/" element={<PublicRoute><Landing /></PublicRoute>} />
        <Route path="/login" element={<PublicRoute><Login /></PublicRoute>} />
        <Route path="/signup" element={<PublicRoute><Signup /></PublicRoute>} />
        <Route element={<PracticeLayout />}>
          <Route path="/practice" element={<QuickPractice />} />
          <Route path="/coding" element={<Suspense fallback={<p className="page-message" role="status">Opening coding practice…</p>}><Coding /></Suspense>} />
        </Route>
        <Route element={<ProtectedRoute />}>
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/assessments/:id?" element={<Suspense fallback={<p className="page-message" role="status">Opening assessments…</p>}><Assessments /></Suspense>} />
          <Route path="/interview" element={<Interview />} />
          <Route path="/interview/session" element={<InterviewSession />} />
          <Route path="/interview-result" element={<InterviewResult />} />
          <Route path="/history" element={<InterviewHistory />} />
          <Route path="/history/:id" element={<InterviewDetails />} />
          <Route path="/interview-details" element={<InterviewDetails />} />
        </Route>
        <Route path="*" element={<main className="page-message">
          <h1>Page unavailable</h1>
          <Link to="/" className="quiet">Return to InterviewIQ</Link>
        </main>} />
      </Routes>
    </BrowserRouter>
  );
}

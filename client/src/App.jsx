import { BrowserRouter, Link, Routes, Route, useLocation } from "react-router-dom";
import { lazy, Suspense, useEffect } from "react";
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
        <Route path="/practice" element={<QuickPractice />} />
        <Route path="/coding" element={<Suspense fallback={<p className="page-message" role="status">Opening coding practice…</p>}><Coding /></Suspense>} />
        <Route element={<ProtectedRoute />}>
          <Route path="/dashboard" element={<Dashboard />} />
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

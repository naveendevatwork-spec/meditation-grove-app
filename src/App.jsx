import React from "react";
import { HashRouter, Routes, Route, Navigate } from "react-router-dom";
import { useAuth } from "./context/AuthContext";
import { ToastProvider } from "./context/ToastContext";
import { Navbar } from "./components/Navbar";

// Pages
import { LandingPage } from "./pages/LandingPage";
import { Auth } from "./pages/Auth";
import { ProfileSetup } from "./pages/ProfileSetup";
import { HealthAssessment } from "./pages/HealthAssessment";
import { StudentDashboard } from "./pages/StudentDashboard";
import { WorkoutDetail } from "./pages/WorkoutDetail";
import { ProgressDashboard } from "./pages/ProgressDashboard";
import { TrainerPortal } from "./pages/TrainerPortal";
import { AssignWorkout } from "./pages/AssignWorkout";
import { StudentReports } from "./pages/StudentReports";

import { useLocation } from "react-router-dom";

class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    console.error("ErrorBoundary caught an error:", error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div style={{ padding: "40px", textAlign: "center", minHeight: "60vh", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center" }}>
          <h2 style={{ color: "#143e23", marginBottom: "12px" }}>Portal Sync Notice</h2>
          <p style={{ color: "var(--muted-text)", maxWidth: "450px", fontSize: "0.95rem", lineHeight: "1.5" }}>
            The application experienced a temporary sync reset. Please reload to restore session.
          </p>
          <button 
            onClick={() => {
              this.setState({ hasError: false, error: null });
              window.location.hash = "#/auth?mode=login";
              window.location.reload();
            }} 
            className="btn-primary" 
            style={{ marginTop: "20px", padding: "10px 24px" }}
          >
            Refresh Platform
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

// LandingRoute skips landing page for authenticated users and redirects to appropriate dashboard
const LandingRoute = () => {
  const { currentUser, loading } = useAuth();

  if (loading) return null;

  if (currentUser) {
    if (currentUser.role === "trainer") {
      return <Navigate to="/trainer" replace />;
    }
    const isProfileComplete = Boolean(
      currentUser.registrationCompleted ||
      currentUser.profile?.chapter ||
      currentUser.chapter ||
      currentUser.assessment
    );
    if (currentUser.role === "student" && !isProfileComplete) {
      return <Navigate to="/onboarding" replace />;
    }
    return <Navigate to="/dashboard" replace />;
  }

  return <LandingPage />;
};

// Guard for Normal Authorized Student Views
const ProtectedRoute = ({ children }) => {
  const { currentUser, loading } = useAuth();
  
  if (loading) return null;
  if (!currentUser) return <Navigate to="/auth?mode=login" replace />;
  
  if (currentUser.role === "trainer") {
    return <Navigate to="/trainer" replace />;
  }

  const isProfileComplete = Boolean(
    currentUser.registrationCompleted ||
    currentUser.profile?.chapter ||
    currentUser.chapter ||
    currentUser.assessment
  );
  if (currentUser.role === "student" && !isProfileComplete) {
    return <Navigate to="/onboarding" replace />;
  }
  
  return children;
};

// Guard for Trainer Admin Views
const TrainerRoute = ({ children }) => {
  const { currentUser, loading } = useAuth();

  if (loading) return null;
  if (!currentUser) return <Navigate to="/auth?mode=login" replace />;

  if (currentUser.role !== "trainer") return <Navigate to="/dashboard" replace />;

  return children;
};

// Guard for Onboarding Steps
const OnboardingRoute = ({ children }) => {
  const { currentUser, loading } = useAuth();

  if (loading) return null;
  if (!currentUser) return <Navigate to="/auth?mode=login" replace />;

  // NEVER show student profile setup for a trainer account
  if (currentUser.role === "trainer") {
    return <Navigate to="/trainer" replace />;
  }

  // If student profile is already complete, navigate directly to normal destination
  const isProfileComplete = Boolean(
    currentUser.registrationCompleted ||
    currentUser.profile?.chapter ||
    currentUser.chapter ||
    currentUser.assessment
  );
  if (isProfileComplete) {
    return <Navigate to="/dashboard" replace />;
  }

  return children;
};

export const scrollToTop = () => {
  try {
    window.scrollTo({ top: 0, left: 0, behavior: "instant" });
  } catch (e) {
    window.scrollTo(0, 0);
  }
  if (document.documentElement) document.documentElement.scrollTop = 0;
  if (document.body) document.body.scrollTop = 0;

  const containers = document.querySelectorAll(
    ".app-main-content, .dashboard-main-container, .dashboard-root-layout, .standard-root-layout, main, section, body, html"
  );
  containers.forEach(el => {
    if (el && el.scrollTop > 0) {
      el.scrollTop = 0;
    }
  });
};

const AppContent = () => {
  const location = useLocation();
  const isDashboard = location.pathname.startsWith("/dashboard");

  React.useLayoutEffect(() => {
    scrollToTop();
  }, [location.pathname, location.search]);

  React.useEffect(() => {
    document.title = "Smile";
  }, []);

  return (
    <div className={isDashboard ? "dashboard-root-layout" : "standard-root-layout"}>
      <Navbar />
      <main className={isDashboard ? "dashboard-main-container" : "app-main-content"}>
        <Routes>
          {/* Guest page */}
          <Route path="/" element={<LandingRoute />} />
          <Route path="/auth" element={<Auth />} />

          {/* Onboarding steps */}
          <Route 
            path="/onboarding" 
            element={
              <OnboardingRoute>
                <ProfileSetup />
              </OnboardingRoute>
            } 
          />
          <Route 
            path="/assessment" 
            element={
              <OnboardingRoute>
                <HealthAssessment />
              </OnboardingRoute>
            } 
          />

          {/* Student pages */}
          <Route 
            path="/dashboard" 
            element={
              <ProtectedRoute>
                <StudentDashboard />
              </ProtectedRoute>
            } 
          />
          <Route 
            path="/workouts" 
            element={
              <ProtectedRoute>
                <Navigate to="/dashboard?tab=workouts" replace />
              </ProtectedRoute>
            } 
          />
          <Route 
            path="/progress" 
            element={
              <ProtectedRoute>
                <Navigate to="/dashboard?tab=progress" replace />
              </ProtectedRoute>
            } 
          />

          {/* Trainer views */}
          <Route 
            path="/trainer" 
            element={
              <TrainerRoute>
                <TrainerPortal />
              </TrainerRoute>
            } 
          />
          <Route 
            path="/trainer/students/:studentId" 
            element={
              <TrainerRoute>
                <TrainerPortal />
              </TrainerRoute>
            } 
          />
          <Route
            path="/trainer/assign-workout"
            element={
              <TrainerRoute>
                <AssignWorkout />
              </TrainerRoute>
            }
          />
          <Route
            path="/trainer/reports"
            element={
              <TrainerRoute>
                <StudentReports />
              </TrainerRoute>
            }
          />

          {/* Fallback route */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
    </div>
  );
};

function App() {
  return (
    <HashRouter>
      <ToastProvider>
        <ErrorBoundary>
          <AppContent />
        </ErrorBoundary>
      </ToastProvider>
    </HashRouter>
  );
}

export default App;

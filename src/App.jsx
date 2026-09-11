import React from "react";
import { HashRouter, Routes, Route, Navigate } from "react-router-dom";
import { useAuth } from "./context/AuthContext";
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

import { useLocation } from "react-router-dom";

// Guard for Normal Authorized Student Views
const ProtectedRoute = ({ children }) => {
  const { currentUser } = useAuth();
  
  if (!currentUser) return <Navigate to="/auth?mode=login" replace />;
  
  if (currentUser.role === "student" && !currentUser.registrationCompleted) {
    return <Navigate to="/onboarding" replace />;
  }
  
  return children;
};

// Guard for Trainer Admin Views
const TrainerRoute = ({ children }) => {
  const { currentUser } = useAuth();

  if (!currentUser || currentUser.role !== "trainer") return <Navigate to="/" replace />;

  return children;
};

// Guard for Onboarding Steps
const OnboardingRoute = ({ children }) => {
  const { currentUser } = useAuth();

  if (!currentUser) return <Navigate to="/auth?mode=login" replace />;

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

  if (isDashboard) {
    return (
      <div className="dashboard-root-layout">
        <Navbar />
        <div className="dashboard-main-container">
          <Routes>
            <Route 
              path="/dashboard" 
              element={
                <ProtectedRoute>
                  <StudentDashboard />
                </ProtectedRoute>
              } 
            />
            <Route path="*" element={<Navigate to="/dashboard" replace />} />
          </Routes>
        </div>
      </div>
    );
  }

  return (
    <div className="standard-root-layout">
      <Navbar />
      <main className="app-main-content">
        <Routes>
          {/* Guest page */}
          <Route path="/" element={<LandingPage />} />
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
      <AppContent />
    </HashRouter>
  );
}

export default App;

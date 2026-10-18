import React, { useState, useEffect } from "react";
import { Link, useNavigate, useLocation, useSearchParams } from "react-router-dom";
import { App as CapApp } from "@capacitor/app";
import { useAuth } from "../context/AuthContext";
import { SvgLogo } from "./SvgLogo";
import { 
  Menu, 
  X, 
  LogOut, 
  User, 
  Activity, 
  Home,
  Dumbbell,
  TrendingUp,
  Heart,
  Calendar,
  Trophy,
  Settings,
  Users,
  UserCircle2,
  Library,
  CalendarRange,
  CalendarCheck,
  CreditCard,
  FileText
} from "lucide-react";

export const Navbar = () => {
  const { currentUser, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [studentDrawerOpen, setStudentDrawerOpen] = useState(false);
  const [trainerDrawerOpen, setTrainerDrawerOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  // Toggle drawer event listener
  useEffect(() => {
    const handleToggleTrainer = () => setTrainerDrawerOpen(prev => !prev);
    const handleToggleStudent = () => setStudentDrawerOpen(prev => !prev);
    const handleCloseAll = () => {
      setTrainerDrawerOpen(false);
      setStudentDrawerOpen(false);
      setMobileMenuOpen(false);
    };

    window.addEventListener("toggle-trainer-drawer", handleToggleTrainer);
    window.addEventListener("toggle-student-drawer", handleToggleStudent);
    window.addEventListener("close-all-drawers", handleCloseAll);

    return () => {
      window.removeEventListener("toggle-trainer-drawer", handleToggleTrainer);
      window.removeEventListener("toggle-student-drawer", handleToggleStudent);
      window.removeEventListener("close-all-drawers", handleCloseAll);
    };
  }, []);

  // Hardware Back Button (Android Capacitor) & Escape Key handler
  useEffect(() => {
    const handleHwBack = (e) => {
      if (studentDrawerOpen || trainerDrawerOpen || mobileMenuOpen) {
        e.preventDefault();
        setStudentDrawerOpen(false);
        setTrainerDrawerOpen(false);
        setMobileMenuOpen(false);
      }
    };

    window.addEventListener("hardware-back", handleHwBack);

    let backListener;
    const setupBackListener = async () => {
      try {
        backListener = await CapApp.addListener("backButton", () => {
          // 1. Dispatch custom hardware-back event so open modals/drawers close first
          const hwBackEvent = new CustomEvent("hardware-back", { cancelable: true });
          const handled = !window.dispatchEvent(hwBackEvent);

          if (handled) {
            return;
          }

          // 2. Determine current path and tab parameter
          const pathname = location.pathname;
          const searchParams = new URLSearchParams(location.search);
          const tab = searchParams.get("tab");

          // Identify Root Dashboards
          const isStudentRoot = (pathname === "/dashboard" || pathname === "/dashboard/") && (!tab || tab === "dashboard");
          const isTrainerRoot = (pathname === "/trainer" || pathname === "/trainer/") && (!tab || tab === "students") && !pathname.includes("/students/");

          if (isStudentRoot || isTrainerRoot || pathname === "/" || pathname === "/auth") {
            CapApp.exitApp();
          } else {
            // Inner screen or child section -> return to root dashboard or parent directory
            if (pathname.includes("/trainer/students/")) {
              navigate("/trainer?tab=students", { replace: true });
            } else if (pathname === "/dashboard" && tab && tab !== "dashboard") {
              navigate("/dashboard", { replace: true });
            } else if (pathname === "/trainer" && tab && tab !== "students") {
              navigate("/trainer?tab=students", { replace: true });
            } else if (pathname.startsWith("/trainer/assign-workout")) {
              navigate("/trainer?tab=students", { replace: true });
            } else if (pathname.startsWith("/trainer/reports")) {
              navigate("/trainer?tab=students", { replace: true });
            } else {
              navigate(-1);
            }
          }
        });
      } catch (e) {
        // Web environment fallback
      }
    };

    setupBackListener();

    const handleKeyDown = (e) => {
      if (e.key === "Escape") {
        const hwBackEvent = new CustomEvent("hardware-back", { cancelable: true });
        const handled = !window.dispatchEvent(hwBackEvent);
        if (!handled) {
          setStudentDrawerOpen(false);
          setTrainerDrawerOpen(false);
          setMobileMenuOpen(false);
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);

    return () => {
      window.removeEventListener("hardware-back", handleHwBack);
      if (backListener && typeof backListener.remove === "function") {
        backListener.remove();
      }
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [studentDrawerOpen, trainerDrawerOpen, mobileMenuOpen, location.pathname, location.search, navigate]);

  useEffect(() => {
    let ticking = false;
    const handleScroll = () => {
      if (!ticking) {
        window.requestAnimationFrame(() => {
          if (window.scrollY > 60) {
            setScrolled(true);
          } else {
            setScrolled(false);
          }
          ticking = false;
        });
        ticking = true;
      }
    };
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const handleLogout = async () => {
    try {
      setStudentDrawerOpen(false);
      setTrainerDrawerOpen(false);
      setMobileMenuOpen(false);
      navigate("/auth?mode=login", { replace: true });
      await logout();
    } catch (error) {
      console.error("Logout failed:", error);
    }
  };

  const isStudentDashboard = location.pathname.startsWith("/dashboard");
  const isTrainerPortal = location.pathname.startsWith("/trainer") || currentUser?.role === "trainer";
  const activeTab = searchParams.get("tab") || (isTrainerPortal ? "students" : "dashboard");

  const handleStudentNav = (tabId) => {
    const isCurrentRoot = !searchParams.get("tab") || searchParams.get("tab") === "dashboard";
    const isNewRoot = tabId === "dashboard";

    if (isStudentDashboard) {
      if (isCurrentRoot) {
        setSearchParams(isNewRoot ? {} : { tab: tabId });
      } else if (isNewRoot) {
        setSearchParams({}, { replace: true });
      } else {
        setSearchParams({ tab: tabId }, { replace: true });
      }
    } else {
      navigate(isNewRoot ? "/dashboard" : `/dashboard?tab=${tabId}`);
    }
    setStudentDrawerOpen(false);
  };

  const handleTrainerNav = (tabId) => {
    const isCurrentRoot = !searchParams.get("tab") || searchParams.get("tab") === "students";
    const isNewRoot = tabId === "students";

    if (location.pathname === "/trainer") {
      if (isCurrentRoot) {
        setSearchParams(isNewRoot ? {} : { tab: tabId });
      } else if (isNewRoot) {
        setSearchParams({}, { replace: true });
      } else {
        setSearchParams({ tab: tabId }, { replace: true });
      }
    } else {
      navigate(isNewRoot ? "/trainer" : `/trainer?tab=${tabId}`, { replace: true });
    }
    setTrainerDrawerOpen(false);
  };

  const studentDrawerItems = [
    { id: "dashboard", label: "Dashboard", icon: <Home size={20} /> },
    { id: "workouts", label: "Workouts", icon: <Dumbbell size={20} /> },
    { id: "progress", label: "Progress", icon: <TrendingUp size={20} /> },
    { id: "happiness", label: "Happiness Score", icon: <Heart size={20} /> },
    { id: "calendar", label: "Calendar", icon: <Calendar size={20} /> },
    { id: "biometrics", label: "Biometrics", icon: <Activity size={20} /> },
    { id: "achievements", label: "Achievements", icon: <Trophy size={20} /> },
    { id: "settings", label: "Settings", icon: <Settings size={20} /> }
  ];

  if (isStudentDashboard && currentUser) {
    return (
      <>
        {/* Desktop Header for Student Dashboard */}
        <header 
          className="student-desktop-header"
          style={{ 
            height: "72px", 
            minHeight: "72px", 
            width: "100%", 
            flexShrink: 0, 
            zIndex: 50, 
            background: "#ffffff", 
            borderBottom: "1px solid #e2e8f0", 
            padding: "0px 32px",
            alignItems: "center",
            boxSizing: "border-box"
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", width: "100%" }}>
            <Link to="/dashboard" style={{ textDecoration: "none", display: "flex", alignItems: "center", gap: "12px" }}>
              <img
                src="/logo.jpg"
                alt="Smile"
                style={{
                  width: "clamp(44px, 8vw, 60px)",
                  height: "clamp(44px, 8vw, 60px)",
                  borderRadius: "50%",
                  objectFit: "cover"
                }}
              />
              <div style={{ display: "flex", flexDirection: "column", justifyContent: "center" }}>
                <h1 style={{ fontSize: "clamp(1.65rem, 5.5vw, 32px)", fontWeight: "700", color: "rgba(15, 122, 38, 1)", lineHeight: "1.1", margin: 0, fontFamily: "'Playfair Display', serif" }}>
                  Smile
                </h1>
                <span style={{ fontSize: "clamp(0.8rem, 2.75vw, 14.5px)", fontWeight: "600", color: "#c07a21", textTransform: "none", letterSpacing: "0.5px", margin: 0 }}>
                  By The Meditation Grove
                </span>
              </div>
            </Link>

            <div style={{ display: "flex", alignItems: "center" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "8px", color: "#334155", fontWeight: 600, marginRight: "16px" }}>
                <User size={18} style={{ color: "#2E6B2F" }} />
                <span style={{ fontSize: "14px", fontWeight: "600", color: "#334155" }}>
                  {(currentUser.fullName || "student").toLowerCase()}
                </span>
              </div>
              <button
                onClick={handleLogout}
                style={{
                  height: "36px",
                  padding: "0 18px",
                  borderRadius: "10px",
                  border: "1px solid #cbd5e1",
                  fontSize: "13px",
                  fontWeight: 600,
                  color: "#334155",
                  background: "white",
                  cursor: "pointer",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  transition: "var(--transition)"
                }}
              >
                Log Out
              </button>
            </div>
          </div>
        </header>

        {/* Mobile Header for Student Dashboard */}
        <header 
          className="student-mobile-header"
          style={{ 
            height: "calc(64px + max(env(safe-area-inset-top, 0px), 28px))", 
            paddingTop: "max(env(safe-area-inset-top, 0px), 28px)",
            width: "100%", 
            flexShrink: 0, 
            zIndex: 50, 
            background: "#ffffff", 
            borderBottom: "1px solid #e2e8f0", 
            paddingLeft: "16px",
            paddingRight: "16px",
            paddingBottom: "0px",
            alignItems: "center",
            justifyContent: "space-between",
            boxSizing: "border-box"
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
            <button
              onClick={() => setStudentDrawerOpen(true)}
              style={{
                background: "none",
                border: "none",
                color: "#143e23",
                cursor: "pointer",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                padding: "4px"
              }}
              aria-label="Open Navigation Menu"
            >
              <Menu size={26} strokeWidth={2.2} />
            </button>

            <Link to="/dashboard" style={{ textDecoration: "none", display: "flex", alignItems: "center", gap: "10px" }}>
              <div style={{ display: "flex", flexDirection: "column", justifyContent: "center" }}>
                <h1 style={{ fontSize: "clamp(1.32rem, 5vw, 24px)", fontWeight: "700", color: "#143e23", lineHeight: "1.1", margin: 0, fontFamily: "'Playfair Display', serif" }}>
                  Smile
                </h1>
                <span style={{ fontSize: "clamp(0.75rem, 2.75vw, 12px)", fontWeight: "600", color: "#c07a21", letterSpacing: "0.3px", margin: 0 }}>
                  By The Meditation Grove
                </span>
              </div>
            </Link>
          </div>
        </header>

        {/* Mobile Left Drawer for Student */}
        {studentDrawerOpen && (
          <div 
            style={{ 
              position: "fixed", 
              top: 0, 
              left: 0, 
              width: "100vw", 
              height: "100vh", 
              zIndex: 2000, 
              display: "flex" 
            }}
          >
            {/* Backdrop */}
            <div 
              onClick={() => setStudentDrawerOpen(false)}
              onTouchEnd={(e) => {
                e.preventDefault();
                setStudentDrawerOpen(false);
              }}
              style={{
                position: "absolute",
                top: 0,
                left: 0,
                width: "100%",
                height: "100%",
                background: "rgba(0, 0, 0, 0.45)",
                backdropFilter: "blur(3px)",
                WebkitBackdropFilter: "blur(3px)",
                cursor: "pointer"
              }}
              role="button"
              aria-label="Close navigation drawer backdrop"
              tabIndex={0}
            />

            <div 
              style={{
                position: "relative",
                zIndex: 2001,
                width: "285px",
                maxWidth: "82vw",
                height: "100%",
                background: "#ffffff",
                paddingTop: "calc(16px + max(env(safe-area-inset-top, 0px), 28px))",
                paddingLeft: "16px",
                paddingRight: "16px",
                paddingBottom: "20px",
                display: "flex",
                flexDirection: "column",
                justifyContent: "space-between",
                boxShadow: "4px 0 24px rgba(0, 0, 0, 0.15)",
                overflowY: "auto",
                boxSizing: "border-box"
              }}
            >
              <div>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "24px", paddingBottom: "12px", borderBottom: "1px solid #f1f5f9" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                    <img 
                      src="/drawer_logo.png" 
                      alt="Smile Logo"
                      style={{ width: "46px", height: "46px", borderRadius: "50%", objectFit: "cover", border: "1.5px solid #e2f1e7" }}
                    />
                    <div style={{ display: "flex", flexDirection: "column" }}>
                      <h2 style={{ fontSize: "22px", fontWeight: "700", color: "#143e23", margin: 0, lineHeight: 1.1, fontFamily: "'Playfair Display', serif" }}>
                        Smile
                      </h2>
                      <span style={{ fontSize: "11.5px", fontWeight: "600", color: "#c07a21", margin: 0 }}>
                        By The Meditation Grove
                      </span>
                    </div>
                  </div>

                  <button
                    onClick={() => setStudentDrawerOpen(false)}
                    onTouchEnd={(e) => {
                      e.preventDefault();
                      setStudentDrawerOpen(false);
                    }}
                    style={{ 
                      background: "#f1f5f9", 
                      border: "1px solid #cbd5e1", 
                      color: "#334155", 
                      cursor: "pointer", 
                      width: "42px",
                      height: "42px",
                      borderRadius: "50%",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      flexShrink: 0,
                      boxShadow: "0 2px 6px rgba(0,0,0,0.08)",
                      padding: 0
                    }}
                    aria-label="Close navigation menu"
                  >
                    <X size={22} strokeWidth={2.5} />
                  </button>
                </div>

                <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                  {studentDrawerItems.map((item) => {
                    const isActive = activeTab === item.id;
                    return (
                      <button
                        key={item.id}
                        onClick={() => handleStudentNav(item.id)}
                        onTouchEnd={() => handleStudentNav(item.id)}
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: "14px",
                          width: "100%",
                          padding: "12px 14px",
                          border: "none",
                          borderRadius: "12px",
                          background: isActive ? "#e2f1e7" : "transparent",
                          color: isActive ? "#143e23" : "#475569",
                          fontWeight: isActive ? 700 : 500,
                          fontSize: "0.92rem",
                          cursor: "pointer",
                          textAlign: "left",
                          transition: "all 0.2s ease"
                        }}
                      >
                        <span style={{ color: isActive ? "#143e23" : "#64748b", display: "flex", alignItems: "center" }}>
                          {item.icon}
                        </span>
                        <span>{item.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div style={{ marginTop: "24px", paddingTop: "16px", borderTop: "1px solid #f1f5f9" }}>
                <span style={{ fontSize: "11px", fontWeight: 700, color: "#64748b", textTransform: "uppercase", letterSpacing: "0.6px", display: "block", marginBottom: "10px" }}>
                  MY ACCOUNT
                </span>

                <div 
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "10px",
                    background: "#f8faf9",
                    border: "1px solid #e2e8f0",
                    borderRadius: "12px",
                    padding: "10px 14px",
                    marginBottom: "8px"
                  }}
                >
                  <User size={18} style={{ color: "#143e23" }} />
                  <span style={{ fontSize: "0.9rem", fontWeight: 600, color: "#0f172a" }}>
                    {(currentUser.fullName || "student").toLowerCase()}
                  </span>
                </div>

                <button
                  onClick={handleLogout}
                  onTouchEnd={handleLogout}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "10px",
                    width: "100%",
                    padding: "10px 14px",
                    border: "none",
                    background: "transparent",
                    color: "#ef4444",
                    fontWeight: 700,
                    fontSize: "0.9rem",
                    cursor: "pointer",
                    textAlign: "left",
                    borderRadius: "12px"
                  }}
                >
                  <LogOut size={18} style={{ color: "#ef4444" }} />
                  <span>Log Out</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </>
    );
  }

  // Trainer / Main Portal Header
  return (
    <>
      <header className={`site-header ${scrolled ? "scrolled" : ""}`}>
        <div className="container nav-flex" style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          
          {/* LEFT SIDE LOCKUP: Brand Logo Avatar + Brand Title */}
          <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
            <Link to={currentUser?.role === "trainer" ? "/trainer" : "/"} style={{ textDecoration: "none" }}>
              <SvgLogo size={105} />
            </Link>
          </div>

          {/* RIGHT SIDE: Navigation / Account Actions */}
          <nav className="nav-links">
            {currentUser ? (
              <>
                {currentUser.role === "trainer" && (
                  <>
                    <Link 
                      to="/trainer?tab=students" 
                      className={`nav-link ${location.pathname === "/trainer" && activeTab === "students" ? "active" : ""}`}
                    >
                      Students Directory
                    </Link>
                    <Link 
                      to="/trainer/reports" 
                      className={`nav-link ${location.pathname.startsWith("/trainer/reports") ? "active" : ""}`}
                    >
                      Reports
                    </Link>
                  </>
                )}

                <div style={{ display: "flex", alignItems: "center", gap: "10px", marginLeft: "10px", paddingLeft: "10px", borderLeft: "1.5px solid var(--border-color)" }}>
                  <span className="nav-link" style={{ display: "flex", alignItems: "center", gap: "6px", fontWeight: 600, color: "var(--primary-color)" }}>
                    <User size={16} /> {currentUser.fullName?.split(" ")[0]} ({currentUser.role})
                  </span>
                  <button
                    onClick={handleLogout}
                    className="btn-secondary"
                    style={{ display: "inline-flex", padding: "6px 14px", fontSize: "0.85rem", gap: "4px" }}
                  >
                    Log Out
                  </button>
                </div>
              </>
            ) : (
              <>
                <a href="#about" className="nav-link">About</a>
                <a href="#programs" className="nav-link">Programs</a>
                <Link to="/auth?mode=login" className="btn-secondary" style={{ display: "inline-flex", padding: "8px 20px", fontSize: "0.9rem" }}>
                  Login
                </Link>
                <Link to="/auth?mode=signup" className="btn-primary" style={{ display: "inline-flex", padding: "8px 20px", fontSize: "0.9rem" }}>
                  Start Free
                </Link>
              </>
            )}
          </nav>

          {/* Mobile Menu Button for Guests */}
          {!currentUser && (
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              style={{ display: "none", background: "none", border: "none", color: "var(--primary-color)", cursor: "pointer" }}
              className="mobile-toggle-btn"
            >
              {mobileMenuOpen ? <X size={24} /> : <Menu size={24} />}
            </button>
          )}
        </div>
      </header>

      {/* Trainer Drawer Sidebar (Left Side Drawer) */}
      {trainerDrawerOpen && currentUser?.role === "trainer" && (
        <div 
          style={{ 
            position: "fixed", 
            top: 0, 
            left: 0, 
            width: "100vw", 
            height: "100vh", 
            zIndex: 2000, 
            display: "flex" 
          }}
        >
          {/* Backdrop */}
          <div 
            onClick={() => setTrainerDrawerOpen(false)}
            onTouchEnd={(e) => {
              e.preventDefault();
              setTrainerDrawerOpen(false);
            }}
            style={{
              position: "absolute",
              top: 0,
              left: 0,
              width: "100%",
              height: "100%",
              background: "rgba(0, 0, 0, 0.45)",
              backdropFilter: "blur(3px)",
              WebkitBackdropFilter: "blur(3px)",
              cursor: "pointer"
            }}
            role="button"
            aria-label="Close trainer drawer overlay"
            tabIndex={0}
          />

          {/* Left Slide-in Container */}
          <div 
            style={{
              position: "relative",
              zIndex: 2001,
              width: "300px",
              maxWidth: "85vw",
              height: "100%",
              background: "#ffffff",
              paddingTop: "calc(16px + max(env(safe-area-inset-top, 0px), 28px))",
              paddingLeft: "20px",
              paddingRight: "20px",
              paddingBottom: "24px",
              display: "flex",
              flexDirection: "column",
              justifyContent: "space-between",
              boxShadow: "6px 0 30px rgba(0, 0, 0, 0.18)",
              overflowY: "auto",
              boxSizing: "border-box"
            }}
          >
            <div>
              {/* Drawer Lockup Header */}
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "28px", paddingBottom: "16px", borderBottom: "1px solid #e2e8f0" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                  <img 
                    src="/logo.jpg" 
                    alt="Smile Logo"
                    style={{ width: "48px", height: "48px", borderRadius: "50%", objectFit: "cover", border: "1.5px solid #e2f1e7" }}
                  />
                  <div style={{ display: "flex", flexDirection: "column" }}>
                    <h2 style={{ fontSize: "21px", fontWeight: "700", color: "#143e23", margin: 0, lineHeight: 1.1, fontFamily: "'Playfair Display', serif" }}>
                      Smile
                    </h2>
                    <span style={{ fontSize: "11px", fontWeight: "600", color: "#c07a21", margin: 0 }}>
                      By The Meditation Grove
                    </span>
                  </div>
                </div>

                <button
                  onClick={() => setTrainerDrawerOpen(false)}
                  onTouchEnd={(e) => {
                    e.preventDefault();
                    setTrainerDrawerOpen(false);
                  }}
                  style={{ 
                    background: "#f1f5f9", 
                    border: "1px solid #cbd5e1", 
                    color: "#334155", 
                    cursor: "pointer", 
                    width: "42px",
                    height: "42px",
                    borderRadius: "50%",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    flexShrink: 0,
                    boxShadow: "0 2px 6px rgba(0,0,0,0.08)",
                    padding: 0
                  }}
                  aria-label="Close trainer drawer"
                >
                  <X size={22} strokeWidth={2.5} />
                </button>
              </div>

              {/* SECTION 1: Trainer Administration */}
              <div style={{ marginBottom: "24px" }}>
                <span style={{ fontSize: "11px", fontWeight: 700, color: "#64748b", textTransform: "uppercase", letterSpacing: "0.8px", display: "block", marginBottom: "10px" }}>
                  Trainer Administration
                </span>
                
                <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                  <button
                    onClick={() => handleTrainerNav("students")}
                    onTouchEnd={() => handleTrainerNav("students")}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "12px",
                      width: "100%",
                      padding: "12px 14px",
                      border: "none",
                      borderRadius: "12px",
                      background: location.pathname === "/trainer" && activeTab === "students" ? "#e2f1e7" : "transparent",
                      color: location.pathname === "/trainer" && activeTab === "students" ? "#143e23" : "#475569",
                      fontWeight: location.pathname === "/trainer" && activeTab === "students" ? 700 : 500,
                      fontSize: "0.93rem",
                      cursor: "pointer",
                      textAlign: "left",
                      transition: "all 0.2s ease"
                    }}
                  >
                    <Users size={19} style={{ color: location.pathname === "/trainer" && activeTab === "students" ? "#143e23" : "#64748b" }} />
                    <span>Trainer Dashboard</span>
                  </button>

                  {/* Assign Workout — NEW */}
                  <button
                    onClick={() => {
                      navigate("/trainer/assign-workout");
                      setTrainerDrawerOpen(false);
                    }}
                    onTouchEnd={() => {
                      navigate("/trainer/assign-workout");
                      setTrainerDrawerOpen(false);
                    }}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "12px",
                      width: "100%",
                      padding: "12px 14px",
                      border: "none",
                      borderRadius: "12px",
                      background: location.pathname.startsWith("/trainer/assign-workout") ? "#e2f1e7" : "transparent",
                      color: location.pathname.startsWith("/trainer/assign-workout") ? "#143e23" : "#475569",
                      fontWeight: location.pathname.startsWith("/trainer/assign-workout") ? 700 : 500,
                      fontSize: "0.93rem",
                      cursor: "pointer",
                      textAlign: "left",
                      transition: "all 0.2s ease"
                    }}
                  >
                    <CalendarCheck size={19} style={{ color: location.pathname.startsWith("/trainer/assign-workout") ? "#143e23" : "#64748b" }} />
                    <span>Assign Workout</span>
                  </button>

                  <button
                    onClick={() => handleTrainerNav("attendance")}
                    onTouchEnd={() => handleTrainerNav("attendance")}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "12px",
                      width: "100%",
                      padding: "12px 14px",
                      border: "none",
                      borderRadius: "12px",
                      background: location.pathname === "/trainer" && activeTab === "attendance" ? "#e2f1e7" : "transparent",
                      color: location.pathname === "/trainer" && activeTab === "attendance" ? "#143e23" : "#475569",
                      fontWeight: location.pathname === "/trainer" && activeTab === "attendance" ? 700 : 500,
                      fontSize: "0.93rem",
                      cursor: "pointer",
                      textAlign: "left",
                      transition: "all 0.2s ease"
                    }}
                  >
                    <Calendar size={19} style={{ color: location.pathname === "/trainer" && activeTab === "attendance" ? "#143e23" : "#64748b" }} />
                    <span>Attendance</span>
                  </button>

                  <button
                    onClick={() => handleTrainerNav("class-attendance")}
                    onTouchEnd={() => handleTrainerNav("class-attendance")}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "12px",
                      width: "100%",
                      padding: "12px 14px",
                      border: "none",
                      borderRadius: "12px",
                      background: location.pathname === "/trainer" && activeTab === "class-attendance" ? "#e2f1e7" : "transparent",
                      color: location.pathname === "/trainer" && activeTab === "class-attendance" ? "#143e23" : "#475569",
                      fontWeight: location.pathname === "/trainer" && activeTab === "class-attendance" ? 700 : 500,
                      fontSize: "0.93rem",
                      cursor: "pointer",
                      textAlign: "left",
                      transition: "all 0.2s ease"
                    }}
                  >
                    <CalendarCheck size={19} style={{ color: location.pathname === "/trainer" && activeTab === "class-attendance" ? "#143e23" : "#64748b" }} />
                    <span>Class Attendance</span>
                  </button>

                  <button
                    onClick={() => handleTrainerNav("fees")}
                    onTouchEnd={() => handleTrainerNav("fees")}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "12px",
                      width: "100%",
                      padding: "12px 14px",
                      border: "none",
                      borderRadius: "12px",
                      background: location.pathname === "/trainer" && activeTab === "fees" ? "#e2f1e7" : "transparent",
                      color: location.pathname === "/trainer" && activeTab === "fees" ? "#143e23" : "#475569",
                      fontWeight: location.pathname === "/trainer" && activeTab === "fees" ? 700 : 500,
                      fontSize: "0.93rem",
                      cursor: "pointer",
                      textAlign: "left",
                      transition: "all 0.2s ease"
                    }}
                  >
                    <CreditCard size={19} style={{ color: location.pathname === "/trainer" && activeTab === "fees" ? "#143e23" : "#64748b" }} />
                    <span>Fees Tracking</span>
                  </button>

                  <button
                    onClick={() => {
                      navigate("/trainer/reports");
                      setTrainerDrawerOpen(false);
                    }}
                    onTouchEnd={() => {
                      navigate("/trainer/reports");
                      setTrainerDrawerOpen(false);
                    }}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "12px",
                      width: "100%",
                      padding: "12px 14px",
                      border: "none",
                      borderRadius: "12px",
                      background: location.pathname.startsWith("/trainer/reports") ? "#e2f1e7" : "transparent",
                      color: location.pathname.startsWith("/trainer/reports") ? "#143e23" : "#475569",
                      fontWeight: location.pathname.startsWith("/trainer/reports") ? 700 : 500,
                      fontSize: "0.93rem",
                      cursor: "pointer",
                      textAlign: "left",
                      transition: "all 0.2s ease"
                    }}
                  >
                    <FileText size={19} style={{ color: location.pathname.startsWith("/trainer/reports") ? "#143e23" : "#64748b" }} />
                    <span>Reports</span>
                  </button>
                </div>
              </div>



            </div>

            {/* SECTION 3: Account */}
            <div style={{ marginTop: "24px", paddingTop: "16px", borderTop: "1px solid #e2e8f0" }}>
              <span style={{ fontSize: "11px", fontWeight: 700, color: "#64748b", textTransform: "uppercase", letterSpacing: "0.8px", display: "block", marginBottom: "10px" }}>
                Account
              </span>

              <div 
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "10px",
                  background: "#f8faf9",
                  border: "1px solid #e2e8f0",
                  borderRadius: "12px",
                  padding: "10px 14px",
                  marginBottom: "10px"
                }}
              >
                <User size={18} style={{ color: "#143e23" }} />
                <div style={{ display: "flex", flexDirection: "column" }}>
                  <span style={{ fontSize: "0.88rem", fontWeight: 700, color: "#0f172a" }}>
                    {currentUser.fullName || "Trainer"}
                  </span>
                  <span style={{ fontSize: "0.72rem", color: "#64748b" }}>
                    Role: {currentUser.role}
                  </span>
                </div>
              </div>

              <button
                onClick={handleLogout}
                onTouchEnd={handleLogout}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "10px",
                  width: "100%",
                  padding: "12px 14px",
                  border: "none",
                  background: "#fef2f2",
                  color: "#ef4444",
                  fontWeight: 700,
                  fontSize: "0.91rem",
                  cursor: "pointer",
                  textAlign: "left",
                  borderRadius: "12px",
                  transition: "all 0.2s ease"
                }}
              >
                <LogOut size={19} style={{ color: "#ef4444" }} />
                <span>Logout</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

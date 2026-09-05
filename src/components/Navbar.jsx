import React, { useState, useEffect } from "react";
import { Link, useNavigate, useLocation, useSearchParams } from "react-router-dom";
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
  CalendarRange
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

  useEffect(() => {
    const handleToggle = () => setTrainerDrawerOpen(prev => !prev);
    window.addEventListener("toggle-trainer-drawer", handleToggle);
    return () => window.removeEventListener("toggle-trainer-drawer", handleToggle);
  }, []);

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
      await logout();
      navigate("/auth?mode=login");
    } catch (error) {
      console.error("Logout failed:", error);
    }
  };

  const isLinkActive = (path) => location.pathname === path;
  const isStudentDashboard = location.pathname.startsWith("/dashboard");
  const isTrainerPortal = location.pathname.startsWith("/trainer") || currentUser?.role === "trainer";
  const activeTab = searchParams.get("tab") || (isTrainerPortal ? "students" : "dashboard");

  const handleStudentNav = (tabId) => {
    if (isStudentDashboard) {
      setSearchParams({ tab: tabId });
    } else {
      navigate(`/dashboard?tab=${tabId}`);
    }
    setStudentDrawerOpen(false);
  };

  const handleTrainerNav = (tabId) => {
    if (location.pathname === "/trainer") {
      setSearchParams({ tab: tabId });
    } else {
      navigate(`/trainer?tab=${tabId}`);
    }
    setTrainerDrawerOpen(false);
  };

  const studentDrawerItems = [
    { id: "dashboard", label: "Dashboard", icon: <Home size={20} /> },
    { id: "workouts", label: "Workouts", icon: <Dumbbell size={20} /> },
    { id: "progress", label: "Progress", icon: <TrendingUp size={20} /> },
    { id: "happiness", label: "Happiness Index", icon: <Heart size={20} /> },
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
                  width: "60px",
                  height: "60px",
                  borderRadius: "50%",
                  objectFit: "cover"
                }}
              />
              <div style={{ display: "flex", flexDirection: "column", justifyContent: "center" }}>
                <h1 style={{ fontSize: "29px", fontWeight: "700", color: "rgba(15, 122, 38, 1)", lineHeight: "1.1", margin: 0, fontFamily: "'Playfair Display', serif" }}>
                  Smile
                </h1>
                <span style={{ fontSize: "13px", fontWeight: "600", color: "#c07a21", textTransform: "none", letterSpacing: "0.5px", margin: 0 }}>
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
            height: "64px", 
            width: "100%", 
            flexShrink: 0, 
            zIndex: 50, 
            background: "#ffffff", 
            borderBottom: "1px solid #e2e8f0", 
            padding: "0px 16px",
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
                <h1 style={{ fontSize: "22px", fontWeight: "700", color: "#143e23", lineHeight: "1.1", margin: 0, fontFamily: "'Playfair Display', serif" }}>
                  Smile
                </h1>
                <span style={{ fontSize: "11px", fontWeight: "600", color: "#c07a21", letterSpacing: "0.3px", margin: 0 }}>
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
            <div 
              onClick={() => setStudentDrawerOpen(false)}
              style={{
                position: "absolute",
                top: 0,
                left: 0,
                width: "100%",
                height: "100%",
                background: "rgba(0, 0, 0, 0.45)",
                backdropFilter: "blur(3px)",
                WebkitBackdropFilter: "blur(3px)"
              }}
            />

            <div 
              style={{
                position: "relative",
                zIndex: 2001,
                width: "285px",
                maxWidth: "82vw",
                height: "100%",
                background: "#ffffff",
                padding: "20px 16px",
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
                      <h2 style={{ fontSize: "20px", fontWeight: "700", color: "#143e23", margin: 0, lineHeight: 1.1, fontFamily: "'Playfair Display', serif" }}>
                        Smile
                      </h2>
                      <span style={{ fontSize: "10.5px", fontWeight: "600", color: "#c07a21", margin: 0 }}>
                        By The Meditation Grove
                      </span>
                    </div>
                  </div>

                  <button
                    onClick={() => setStudentDrawerOpen(false)}
                    style={{ background: "none", border: "none", color: "#64748b", cursor: "pointer", padding: "4px" }}
                  >
                    <X size={20} />
                  </button>
                </div>

                <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                  {studentDrawerItems.map((item) => {
                    const isActive = activeTab === item.id;
                    return (
                      <button
                        key={item.id}
                        onClick={() => handleStudentNav(item.id)}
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
                  onClick={() => {
                    setStudentDrawerOpen(false);
                    handleLogout();
                  }}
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
                  <Link 
                    to="/trainer?tab=students" 
                    className={`nav-link ${location.pathname === "/trainer" && activeTab === "students" ? "active" : ""}`}
                  >
                    Students Directory
                  </Link>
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
            style={{
              position: "absolute",
              top: 0,
              left: 0,
              width: "100%",
              height: "100%",
              background: "rgba(0, 0, 0, 0.45)",
              backdropFilter: "blur(3px)",
              WebkitBackdropFilter: "blur(3px)"
            }}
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
              padding: "24px 20px",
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
                  style={{ background: "none", border: "none", color: "#64748b", cursor: "pointer", padding: "4px" }}
                >
                  <X size={22} />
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
                    <span>Trainer Control Desk</span>
                  </button>
                </div>
              </div>

              {/* SECTION 2: Exercise Management */}
              <div style={{ marginBottom: "24px" }}>
                <span style={{ fontSize: "11px", fontWeight: 700, color: "#64748b", textTransform: "uppercase", letterSpacing: "0.8px", display: "block", marginBottom: "10px" }}>
                  Exercise Management
                </span>
                
                <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                  <button
                    onClick={() => handleTrainerNav("library")}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "12px",
                      width: "100%",
                      padding: "12px 14px",
                      border: "none",
                      borderRadius: "12px",
                      background: location.pathname === "/trainer" && activeTab === "library" ? "#e2f1e7" : "transparent",
                      color: location.pathname === "/trainer" && activeTab === "library" ? "#143e23" : "#475569",
                      fontWeight: location.pathname === "/trainer" && activeTab === "library" ? 700 : 500,
                      fontSize: "0.93rem",
                      cursor: "pointer",
                      textAlign: "left",
                      transition: "all 0.2s ease"
                    }}
                  >
                    <Library size={19} style={{ color: location.pathname === "/trainer" && activeTab === "library" ? "#143e23" : "#64748b" }} />
                    <span>Exercises</span>
                  </button>

                  <button
                    onClick={() => handleTrainerNav("assign")}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "12px",
                      width: "100%",
                      padding: "12px 14px",
                      border: "none",
                      borderRadius: "12px",
                      background: location.pathname === "/trainer" && activeTab === "assign" ? "#e2f1e7" : "transparent",
                      color: location.pathname === "/trainer" && activeTab === "assign" ? "#143e23" : "#475569",
                      fontWeight: location.pathname === "/trainer" && activeTab === "assign" ? 700 : 500,
                      fontSize: "0.93rem",
                      cursor: "pointer",
                      textAlign: "left",
                      transition: "all 0.2s ease"
                    }}
                  >
                    <CalendarRange size={19} style={{ color: location.pathname === "/trainer" && activeTab === "assign" ? "#143e23" : "#64748b" }} />
                    <span>Assign Exercises</span>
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
                onClick={() => {
                  setTrainerDrawerOpen(false);
                  handleLogout();
                }}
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

import React, { useState } from "react";
import { Settings, User, Bell, Lock, Globe, Shield, LogOut } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";

export const SettingsTab = ({ profile, onSaveProfile }) => {
  const { currentUser, logout } = useAuth();
  const { showToast } = useToast();
  
  // States
  const [fullName, setFullName] = useState(currentUser?.fullName || "");
  const [phone, setPhone] = useState(profile?.phone || currentUser?.phone || "");
  const [theme, setTheme] = useState("Light Theme");
  const [language, setLanguage] = useState("English");
  
  // Switches
  const [emailAlerts, setEmailAlerts] = useState(true);
  const [weeklyReports, setWeeklyReports] = useState(true);
  const [shareLogs, setShareLogs] = useState(true);

  // Modal Password
  const [oldPassword, setOldPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const handleProfileSave = (e) => {
    e.preventDefault();
    const updated = {
      ...profile,
      fullName,
      phone
    };
    onSaveProfile(updated);
    showToast("Profile updated");
  };

  const handlePasswordSubmit = (e) => {
    e.preventDefault();
    if (!newPassword || newPassword !== confirmPassword) {
      alert("New passwords do not match!");
      return;
    }
    showToast("Password updated");
    setOldPassword("");
    setNewPassword("");
    setConfirmPassword("");
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "24px" }}>
      
      {/* Edit Profile name details */}
      <div className="glass-card">
        <h3 style={sectionTitle}><User size={20} /> Edit Account Profile</h3>
        <form onSubmit={handleProfileSave} style={{ display: "flex", flexDirection: "column", gap: "15px", marginTop: "15px" }}>
          <div style={formGrid}>
            <div className="form-group" style={{ margin: 0 }}>
              <label className="form-label">Full Name</label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="form-input"
              />
            </div>

            <div className="form-group" style={{ margin: 0 }}>
              <label className="form-label">Phone Number</label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="form-input"
              />
            </div>

            <div className="form-group" style={{ margin: 0 }}>
              <label className="form-label">Email Address (Read Only)</label>
              <input
                type="email"
                disabled
                value={currentUser?.email || ""}
                className="form-input"
                style={{ background: "rgba(0,0,0,0.03)", cursor: "not-allowed" }}
              />
            </div>
          </div>

          <button type="submit" className="btn-primary" style={{ alignSelf: "flex-start" }}>
            Update Profile details
          </button>
        </form>
      </div>

      {/* Preferences Theme, Language */}
      <div className="glass-card">
        <h3 style={sectionTitle}><Globe size={20} /> App Settings & Theme</h3>
        <div style={{ ...formGrid, marginTop: "15px" }}>
          <div className="form-group" style={{ margin: 0 }}>
            <label className="form-label">Color Theme Select</label>
            <select
              value={theme}
              onChange={(e) => {
                setTheme(e.target.value);
                alert(`Select ${e.target.value} (Aesthetic fallback applied)`);
              }}
              className="form-input"
            >
              <option value="Light Theme">Light Sage (Calming Wellness)</option>
              <option value="Dark Theme">Forest Midnight (Dark Mode)</option>
              <option value="Sepia Theme">Vintage Lotus (Warm Sepia)</option>
            </select>
          </div>

          <div className="form-group" style={{ margin: 0 }}>
            <label className="form-label">Preferred Language</label>
            <select
              value={language}
              onChange={(e) => {
                setLanguage(e.target.value);
                alert(`Language switched to ${e.target.value}`);
              }}
              className="form-input"
            >
              <option value="English">English</option>
              <option value="Malayalam">Malayalam (മലയാളം)</option>
              <option value="Hindi">Hindi (हिन्दी)</option>
            </select>
          </div>
        </div>
      </div>

      {/* Notifications toggler */}
      <div className="glass-card">
        <h3 style={sectionTitle}><Bell size={20} /> Notifications & Broadcast Alerts</h3>
        <div style={{ display: "flex", flexDirection: "column", gap: "10px", marginTop: "15px" }}>
          <label style={checkboxLabel}>
            <input
              type="checkbox"
              checked={emailAlerts}
              onChange={() => setEmailAlerts(!emailAlerts)}
              style={checkboxInput}
            />
            <span>Email announcements on new trainer workouts assignments</span>
          </label>
          <label style={checkboxLabel}>
            <input
              type="checkbox"
              checked={weeklyReports}
              onChange={() => setWeeklyReports(!weeklyReports)}
              style={checkboxInput}
            />
            <span>Receive weekly summary progress reports and statistics</span>
          </label>
          <label style={checkboxLabel}>
            <input
              type="checkbox"
              checked={shareLogs}
              onChange={() => setShareLogs(!shareLogs)}
              style={checkboxInput}
            />
            <span>Share monthly consistency history with my head advisor trainer</span>
          </label>
        </div>
      </div>

      {/* Update password */}
      <div className="glass-card">
        <h3 style={sectionTitle}><Lock size={20} /> Update Security Password</h3>
        <form onSubmit={handlePasswordSubmit} style={{ display: "flex", flexDirection: "column", gap: "15px", marginTop: "15px" }}>
          <div style={formGrid}>
            <div className="form-group" style={{ margin: 0 }}>
              <label className="form-label">Current Password</label>
              <input
                type="password"
                required
                value={oldPassword}
                onChange={(e) => setOldPassword(e.target.value)}
                className="form-input"
                placeholder="********"
              />
            </div>
            
            <div className="form-group" style={{ margin: 0 }}>
              <label className="form-label">New Password</label>
              <input
                type="password"
                required
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="form-input"
                placeholder="New Password"
              />
            </div>

            <div className="form-group" style={{ margin: 0 }}>
              <label className="form-label">Confirm New Password</label>
              <input
                type="password"
                required
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="form-input"
                placeholder="Confirm password"
              />
            </div>
          </div>

          <button type="submit" className="btn-primary" style={{ alignSelf: "flex-start" }}>
            Save Password Updates
          </button>
        </form>
      </div>

      {/* General Sign Out Action */}
      <div className="glass-card" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", border: "1.5px solid #FFCDD2", background: "#FFEBEE" }}>
        <div>
          <h4 style={{ color: "#C62828", fontSize: "1rem", margin: 0, fontWeight: "bold" }}>Sign Out of meditation accounts</h4>
          <p style={{ fontSize: "0.8rem", color: "#E53935", margin: "2px 0 0" }}>Sign out of all logged connections.</p>
        </div>
        <button 
          onClick={logout}
          className="btn-primary" 
          style={{ background: "#D32F2F", border: "none", boxShadow: "none" }}
        >
          Sign Out <LogOut size={16} />
        </button>
      </div>

    </div>
  );
};

const sectionTitle = {
  fontSize: "1.1rem",
  color: "var(--primary-hover)",
  display: "flex",
  alignItems: "center",
  gap: "8px",
  margin: 0
};

const formGrid = {
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
  gap: "20px"
};

const checkboxLabel = {
  display: "flex",
  alignItems: "center",
  gap: "10px",
  fontSize: "0.88rem",
  color: "var(--dark-text)",
  cursor: "pointer"
};

const checkboxInput = {
  width: "16px",
  height: "16px",
  cursor: "pointer"
};

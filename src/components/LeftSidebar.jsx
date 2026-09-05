import React from "react";
import { 
  Home, 
  Dumbbell, 
  TrendingUp, 
  Heart, 
  Calendar, 
  Activity, 
  Trophy, 
  Settings 
} from "lucide-react";

export const LeftSidebar = ({ activeTab, onTabChange }) => {
  const menuItems = [
    { id: "dashboard", label: "Dashboard", icon: <Home size={20} /> },
    { id: "workouts", label: "Workouts", icon: <Dumbbell size={20} /> },
    { id: "progress", label: "Progress", icon: <TrendingUp size={20} /> },
    { id: "happiness", label: "Happiness Index", icon: <Heart size={20} /> },
    { id: "calendar", label: "Calendar", icon: <Calendar size={20} /> },
    { id: "biometrics", label: "Biometrics", icon: <Activity size={20} /> },
    { id: "achievements", label: "Achievements", icon: <Trophy size={20} /> },
    { id: "settings", label: "Settings", icon: <Settings size={20} /> }
  ];

  return (
    <aside className="dashboard-sidebar-container left-sidebar-nav">
      <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
        {menuItems.map((item) => {
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => onTabChange(item.id)}
              className={`sidebar-link-btn ${isActive ? "active" : ""}`}
            >
              {item.icon}
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      {/* Bottom Quote Card */}
      <div className="sidebar-quote-card">
        <span 
          style={{ 
            fontStyle: "normal", 
            fontSize: "3rem", 
            lineHeight: 1,
            color: "#A5D6A7", 
            opacity: 0.35, 
            position: "absolute", 
            top: "-10px", 
            left: "12px" 
          }}
        >
          “
        </span>
        <p className="sidebar-quote-text">
          Wellness is a journey, not a destination. Enjoy the process and trust yourself.
        </p>
        <div style={{ display: "flex", justifyContent: "center", width: "100%", marginTop: "12px" }}>
          <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#143e23" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M12 22C12 22 19 18 19 12C19 6 12 2 12 2C12 2 5 6 5 12C5 18 12 22 12 22Z" fill="#e2f1e7" />
            <path d="M12 2V22" />
            <path d="M12 7C14 9 16 9 17 10" />
            <path d="M12 12C14 14 16 14 17 15" />
            <path d="M12 9C10 11 8 11 7 12" />
            <path d="M12 14C10 16 8 16 7 17" />
          </svg>
        </div>
      </div>
    </aside>
  );
};

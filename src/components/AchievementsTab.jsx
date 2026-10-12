import React from "react";
import { Award, Trophy, Lock, Flame, Scale, Activity, Heart, Sparkles } from "lucide-react";

export const AchievementsTab = () => {
  const cards = [
    { title: "First Step Taken", desc: "Complete onboarding setup profile and medical intake", icon: <Award size={26} />, unlocked: true },
    { title: "Consistency Guru", desc: "Reach a continuous workout streak of 7 days", icon: <Trophy size={26} />, unlocked: false },
    { title: "Mindfulness Monk", desc: "Clock more than 60 cumulative meditation breathing minutes", icon: <Sparkles size={26} />, unlocked: false },
    { title: "Peak Flow Finder", desc: "Complete all assigned workouts for 5 days consecutively", icon: <Flame size={26} />, unlocked: false },
    { title: "Wellness Scholar", desc: "Log metabolic biometrics weight checks 10 times", icon: <Scale size={26} />, unlocked: false },
    { title: "Acupressure Master", desc: "Log active fitness practice logs for 500+ minutes", icon: <Activity size={26} />, unlocked: false }
  ];

  return (
    <div className="glass-card" style={{ padding: "24px 20px" }}>
      <h2 style={{ fontSize: "clamp(1.25rem, 4.8vw, 1.45rem)", whiteSpace: "nowrap", marginBottom: "8px", display: "flex", alignItems: "center", gap: "8px" }}>
        <Trophy size={22} style={{ color: "var(--primary-color)" }} /> My Achievements
      </h2>
      <p style={{ color: "var(--muted-text)", fontSize: "0.88rem", marginBottom: "25px" }}>
        Maintain your daily routines and check-in to unlock stars! These functions are placeholders for level-up awards.
      </p>

      <div style={gridStyle}>
        {cards.map((c, index) => (
          <div 
            key={index}
            style={{
              ...tileStyle,
              background: c.unlocked ? "var(--accent-light)" : "rgba(0,0,0,0.02)",
              borderColor: c.unlocked ? "var(--accent-color)" : "var(--border-color)",
              opacity: c.unlocked ? 1 : 0.6
            }}
          >
            <div style={{
              ...iconBg,
              background: c.unlocked ? "var(--primary-color)" : "#CFD8DC",
              color: c.unlocked ? "var(--white)" : "#90A4AE"
            }}>
              {c.icon}
            </div>

            <div style={{ flex: 1 }}>
              <h4 style={{ fontSize: "0.95rem", fontWeight: 700, margin: "0 0 4px 0", color: "var(--primary-hover)" }}>
                {c.title}
              </h4>
              <p style={{ fontSize: "0.8rem", color: "var(--muted-text)", margin: 0, lineHeight: "1.3" }}>
                {c.desc}
              </p>
            </div>

            {!c.unlocked && (
              <div style={lockBadge}>
                <Lock size={14} style={{ color: "var(--muted-text)" }} /> Locked
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
};

const gridStyle = {
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))",
  gap: "20px"
};

const tileStyle = {
  display: "flex",
  alignItems: "center",
  gap: "14px",
  padding: "16px",
  borderRadius: "12px",
  border: "1.5px solid",
  position: "relative"
};

const iconBg = {
  width: "48px",
  height: "48px",
  borderRadius: "50%",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  flexShrink: 0
};

const lockBadge = {
  position: "absolute",
  top: "10px",
  right: "12px",
  fontSize: "0.68rem",
  color: "var(--muted-text)",
  fontWeight: "bold",
  display: "flex",
  alignItems: "center",
  gap: "4px",
  background: "rgba(0,0,0,0.04)",
  padding: "2px 8px",
  borderRadius: "10px"
};

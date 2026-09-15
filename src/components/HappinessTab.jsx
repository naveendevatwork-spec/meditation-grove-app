import React from "react";
import { Sparkles, Brain, CheckCircle, Info, HeartPulse } from "lucide-react";
import { LineChart } from "./SVGCharts";

export const HappinessTab = ({ profile = {} }) => {
  const score = profile?.happinessIndex !== undefined ? profile.happinessIndex : 80;
  const historyLogs = profile?.happinessHistoryLogs || [];

  const getMoodDetails = (val) => {
    if (val <= 20) return { text: "Extreme Sad", emoji: "😭", img: "extreme_sad.png" };
    if (val <= 40) return { text: "Sad", emoji: "😢", img: "sad.png" };
    if (val <= 60) return { text: "Neutral", emoji: "😐", img: "neutral.png" };
    if (val <= 80) return { text: "Happy", emoji: "😊", img: "happy.png" };
    return { text: "Extremely Happy", emoji: "😍", img: "extreme_happy.png" };
  };

  const moodInfo = getMoodDetails(score);

  const happinessTimelineData = (profile?.happinessHistory || [])
    .map(h => ({ date: h.date, value: h.value }));

  // Dynamic Insights calculation
  const getInsights = () => {
    const weeklyText = score >= 75 
      ? "Your score has improved or stayed high this week due to steady workout completions. Keep it up!"
      : "Ensure you maintain a daily practice pattern. Poses from Sookshma Vyayama can naturally boost indices.";
      
    const monthlyText = score >= 80
      ? "You had an excellent completion rate this month. Outstanding emotional and physical balance!"
      : "Aim for consistency. Skipping workouts results in negative point adjustments; try to mark logs daily.";
      
    return { weeklyText, monthlyText };
  };

  const insights = getInsights();

  // Updated Point Calculation Rules Table
  const calcRules = [
    { action: "Completed Workout Session", change: "+1 pt", severity: "positive" },
    { action: "Perfect Routine (All assigned done)", change: "+1 pt", severity: "positive" },
    { action: "2 Consecutive Days Full Routine", change: "+3 pts", severity: "positive" },
    { action: "Active Meditation Completed", change: "+1 pt", severity: "positive" },
    { action: "Wellness Feedback Logged", change: "+1 pt", severity: "positive" },
    { action: "Consecutive Streak Bonus", change: "+1 pt", severity: "positive" },
    { action: "Skipped Workout Routine", change: "-5 pts", severity: "negative" },
    { action: "Skipping Meditation Session", change: "-2 pts", severity: "negative" },
    { action: "Full Day Inactive / Missed Logs", change: "-3 pts", severity: "negative" }
  ];

  return (
    <div className="dashboard-grid" style={{ margin: 0 }}>
      {/* LEFT COLUMN: Values and guide stats */}
      <div className="col-8" style={{ display: "flex", flexDirection: "column", gap: "24px" }}>
        
        {/* Core Detail card - Responsive Vertical Stack */}
        <div className="glass-card" style={headerCard}>
          <div style={{ display: "flex", flexDirection: "column", alignItems: "center", textAlign: "center", width: "100%" }}>
            
            {/* 1. Happiness Score header on ONE clean line without awkward wrapping */}
            <h2 
              style={{ 
                fontSize: "clamp(1.4rem, 4.5vw, 2.3rem)", 
                fontWeight: "800", 
                color: "#143e23", 
                margin: "0 0 16px 0",
                whiteSpace: "nowrap",
                letterSpacing: "-0.5px",
                lineHeight: "1.2",
                textAlign: "center"
              }}
            >
              Happiness Score: {score}%
            </h2>

            {/* 2. Happiness Image directly below, centered & responsive */}
            <div 
              style={{ 
                width: "100%", 
                maxWidth: "220px", 
                height: "auto", 
                margin: "0 auto 16px auto", 
                display: "flex", 
                alignItems: "center", 
                justifyContent: "center" 
              }}
            >
              <img 
                src={`/happiness_index/${moodInfo.img}`} 
                alt="Happiness state illustration" 
                style={{ 
                  width: "100%", 
                  maxHeight: "200px", 
                  objectFit: "contain", 
                  borderRadius: "16px",
                  filter: "drop-shadow(0 6px 14px rgba(0,0,0,0.08))"
                }}
              />
            </div>

            {/* 3. Below image: Status text */}
            <h3 
              style={{ 
                fontSize: "clamp(1.1rem, 3.5vw, 1.35rem)", 
                fontWeight: "700", 
                color: "#c07a21", 
                margin: "0 0 12px 0",
                textAlign: "center",
                lineHeight: "1.3"
              }}
            >
              Status: {moodInfo.text} {moodInfo.emoji}
            </h3>

            <p style={{ color: "var(--muted-text)", fontSize: "0.88rem", lineHeight: "1.5", maxWidth: "540px", margin: "0 auto 20px auto", textAlign: "center" }}>
              The Happiness Score maps metabolic logs, feedback tags, meditation and physical workouts to trace your emotional balance dynamically.
            </p>
          </div>
          
          <div style={sliderTrack}>
            <div style={{ ...sliderThumb, left: `${score}%` }}>
              <span style={thumbLabel}>{score}%</span>
            </div>
          </div>
        </div>

        {/* History Graph */}
        <div className="glass-card">
          <h3 style={titleStyle}><HeartPulse size={20} /> Happiness Trend Chart</h3>
          <div style={{ marginTop: "20px" }}>
            <LineChart data={happinessTimelineData} width={650} height={200} yLabel="%" />
          </div>
        </div>

        {/* Factors list values details */}
        <div className="glass-card">
          <h3 style={titleStyle}><Brain size={20} /> How It Is Calculated</h3>
          <p style={{ color: "var(--muted-text)", fontSize: "0.85rem", margin: "4px 0 15px 0" }}>
            Your points adapt daily based on workout routines, consistency streaks, meditation, and feedback logs.
          </p>

          <div style={tableContainer}>
            <table style={tableStyle}>
              <thead>
                <tr style={tableHeader}>
                  <th style={thStyle}>Activity / Behavior</th>
                  <th style={{ ...thStyle, textAlign: "right" }}>Impact</th>
                </tr>
              </thead>
              <tbody>
                {calcRules.map((rule, idx) => (
                  <tr key={idx} style={tableRow}>
                    <td style={tdStyle}>{rule.action}</td>
                    <td style={{ 
                      ...tdStyle, 
                      textAlign: "right", 
                      color: rule.severity === "positive" ? "#2E7D32" : "#D32F2F",
                      fontWeight: "bold"
                    }}>
                      {rule.change}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* RIGHT COLUMN: insights and logs history */}
      <div className="col-4" style={{ display: "flex", flexDirection: "column", gap: "24px" }}>
        
        {/* Insights */}
        <div className="glass-card">
          <h3 style={titleStyle}><Sparkles size={18} /> Wellness Insights</h3>
          
          <div style={{ display: "flex", flexDirection: "column", gap: "16px", marginTop: "15px" }}>
            <div style={insightBlock}>
              <small style={insightLabel}>Weekly Report</small>
              <p style={insightText}>{insights.weeklyText}</p>
            </div>

            <div style={insightBlock}>
              <small style={insightLabel}>Monthly Outlook</small>
              <p style={insightText}>{insights.monthlyText}</p>
            </div>
          </div>
        </div>

        {/* Tips list */}
        <div className="glass-card">
          <h3 style={titleStyle}><Info size={18} /> Tips to Improve Score</h3>
          <ul style={tipsList}>
            <li>🧘 Practice breathing (Pranayama) like Nadi Shodhana to settle nerves (+1 pt).</li>
            <li>⏱ Log workout feedback difficulty to register mindset status (+1 pt).</li>
            <li>🔥 Maintain a 2+ day streak to trigger consecutive consistency bonuses (+3 pts).</li>
            <li>❤️ Avoid skipping planned workouts (-5 pts); choose light Warmups if short on time.</li>
          </ul>
        </div>

        {/* Daily changes log */}
        <div className="glass-card">
          <h3 style={titleStyle}><CheckCircle size={18} /> Daily Event Logs</h3>
          
          <div style={logsScroll}>
            {historyLogs.slice().reverse().map((log, index) => (
              <div key={index} style={logItem}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
                  <span style={logDate}>{log.date}</span>
                  <span style={{ 
                    fontSize: "0.78rem", 
                    fontWeight: "bold", 
                    color: log.change >= 0 ? "#2E7D32" : "#D32F2F" 
                  }}>
                    {log.change >= 0 ? `+${log.change} pts` : `${log.change} pts`}
                  </span>
                </div>
                <p style={logEventText}>{log.event}</p>
                <div style={logFoot}>New Balance: {log.newScore}%</div>
              </div>
            ))}
            {historyLogs.length === 0 && (
              <p style={{ color: "var(--muted-text)", fontSize: "0.85rem", fontStyle: "italic", textAlign: "center", padding: "10px" }}>
                No events logged yet. Complete today's scheduled workouts!
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

// Styling Variables
const headerCard = {
  background: "linear-gradient(135deg, #E8F5E9 0%, #FFFFFF 100%)",
  padding: "28px",
  position: "relative",
  overflow: "hidden"
};

const titleStyle = {
  fontSize: "1.1rem",
  display: "flex",
  alignItems: "center",
  gap: "8px",
  color: "var(--primary-hover)",
  margin: 0
};

const sliderTrack = {
  height: "10px",
  background: "linear-gradient(to right, #EF5350 0%, #FFA726 50%, #66BB6A 100%)",
  borderRadius: "5px",
  position: "relative",
  marginTop: "24px"
};

const sliderThumb = {
  width: "18px",
  height: "18px",
  background: "var(--primary-color)",
  border: "2.5px solid var(--white)",
  borderRadius: "50%",
  position: "absolute",
  top: "-4px",
  transform: "translateX(-50%)",
  cursor: "pointer",
  display: "flex",
  justifyContent: "center",
  boxShadow: "0 2px 4px rgba(0,0,0,0.2)"
};

const thumbLabel = {
  position: "absolute",
  top: "-24px",
  fontSize: "0.72rem",
  fontWeight: "bold",
  background: "var(--primary-hover)",
  color: "var(--white)",
  padding: "2px 6px",
  borderRadius: "4px",
  whiteSpace: "nowrap"
};

const tableContainer = {
  marginTop: "12px",
  border: "1.5px solid var(--border-color)",
  borderRadius: "8px",
  overflow: "hidden"
};

const tableStyle = {
  width: "100%",
  borderCollapse: "collapse",
  fontSize: "0.86rem"
};

const tableHeader = {
  background: "rgba(0,0,0,0.02)",
  borderBottom: "1px solid var(--border-color)"
};

const thStyle = {
  padding: "10px 15px",
  color: "var(--muted-text)",
  fontWeight: 600,
  fontSize: "0.8rem",
  textTransform: "uppercase"
};

const tableRow = {
  borderBottom: "1px solid var(--border-color)"
};

const tdStyle = {
  padding: "10px 15px",
  color: "var(--dark-text)"
};

const insightBlock = {
  background: "rgba(76, 175, 80, 0.04)",
  borderLeft: "3.5px solid var(--accent-color)",
  padding: "12px 14px",
  borderRadius: "6px"
};

const insightLabel = {
  fontSize: "0.7rem",
  fontWeight: "bold",
  color: "var(--primary-color)",
  textTransform: "uppercase",
  display: "block"
};

const insightText = {
  fontSize: "0.82rem",
  color: "var(--muted-text)",
  marginTop: "4px",
  margin: 0,
  lineHeight: "1.4"
};

const tipsList = {
  paddingLeft: "15px",
  marginTop: "12px",
  display: "flex",
  flexDirection: "column",
  gap: "10px",
  fontSize: "0.82rem",
  color: "var(--muted-text)",
  lineHeight: "1.4"
};

const logsScroll = {
  display: "flex",
  flexDirection: "column",
  gap: "10px",
  maxHeight: "320px",
  overflowY: "auto",
  marginTop: "10px"
};

const logItem = {
  padding: "10px",
  background: "rgba(0,0,0,0.01)",
  border: "1px solid var(--border-color)",
  borderRadius: "8px"
};

const logDate = {
  fontSize: "0.72rem",
  color: "var(--muted-text)",
  fontWeight: 600
};

const logEventText = {
  fontSize: "0.82rem",
  color: "var(--dark-text)",
  margin: "4px 0",
  fontWeight: 500
};

const logFoot = {
  fontSize: "0.68rem",
  color: "var(--muted-text)",
  fontStyle: "italic"
};

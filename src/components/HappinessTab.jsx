import React from "react";
import { Smile, Sparkles, Brain, CheckCircle, Info, HeartPulse } from "lucide-react";
import { LineChart } from "./SVGCharts";

export const HappinessTab = ({ profile = {} }) => {
  const score = profile?.happinessIndex !== undefined ? profile.happinessIndex : 80;
  const historyLogs = profile?.happinessHistoryLogs || [];

  const getMoodDetails = (val) => {
    if (val <= 20) return { text: "Extreme Sad", emoji: "😭", img: "extreme_sad.png" };
    if (val <= 40) return { text: "Sad", emoji: "😢", img: "sad.png" };
    if (val <= 60) return { text: "Neutral", emoji: "😐", img: "neutral.png" };
    if (val <= 80) return { text: "Happy", emoji: "😊", img: "happy.png" };
    return { text: "Extreme Happy", emoji: "🤩", img: "extreme_happy.png" };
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

  // Factors List Table
  const calcRules = [
    { action: "Completed Workout Session", change: "+10%", severity: "positive" },
    { action: "Perfect Routine (All assigned done)", change: "+5%", severity: "positive" },
    { action: "Active Meditation Completed", change: "+8%", severity: "positive" },
    { action: "Wellness Feedback Logged", change: "+2%", severity: "positive" },
    { action: "Consecutive Streak Bonus", change: "+10%", severity: "positive" },
    { action: "Skipped Workout Routine", change: "-10%", severity: "negative" },
    { action: "Skipping Meditation Session", change: "-5%", severity: "negative" },
    { action: "Full Day Inactive / Missed Logs", change: "-8%", severity: "negative" }
  ];

  return (
    <div className="dashboard-grid" style={{ margin: 0 }}>
      {/* LEFT COLUMN: Values and guide stats */}
      <div className="col-8" style={{ display: "flex", flexDirection: "column", gap: "24px" }}>
        
        {/* Core Detail card */}
        <div className="glass-card" style={headerCard}>
          <div style={flexRow}>
            <div style={{ flex: 1 }}>
              <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                <span className="text-overline">Mental State</span>
              </div>
              <h2 style={{ fontSize: "2.2rem", margin: "4px 0 2px", color: "var(--primary-hover)" }}>
                Happiness Index: {score}%
              </h2>
              <h3 style={{ fontSize: "1.2rem", color: "var(--accent-color)", margin: "0 0 12px 0" }}>
                Status: {moodInfo.text} {moodInfo.emoji}
              </h3>
              <p style={{ color: "var(--muted-text)", fontSize: "0.9rem", lineHeight: "1.5" }}>
                The Happiness Index maps metabolic logs, feedback tags, meditation and physical workouts to trace your emotional balance dynamically.
              </p>
            </div>
            <div style={imgContainer}>
              <img 
                src={`/happiness_index/${moodInfo.img}`} 
                alt="Happiness state illustration" 
                style={moodImg}
              />
            </div>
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
            Your points adapt daily based on completion, meditation activities and feedback logs.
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
            <li>🧘 Practice breathing (Pranayama) like Nadi Shodhana to settle nerves (+8%).</li>
            <li>⏱ Log workout feedback difficulty to register mindset status (+2%).</li>
            <li>🔥 Maintain a 3+ day streak to triggers consecutive consistency bonuses.</li>
            <li>❤️ Avoid skipping planned workouts; choose light Warmups if short on time.</li>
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
                    {log.change >= 0 ? `+${log.change}%` : `${log.change}%`}
                  </span>
                </div>
                <p style={logEventText}>{log.event}</p>
                <div style={logFoot}>New Balance: {log.newScore}%</div>
              </div>
            ))}
            {historyLogs.length === 0 && (
              <p style={{ color: "var(--muted-text)", fontSize: "0.85rem", fontStyle: "italic", textAlign: "center", padding: "10px" }}>
                No events logged yet. Complete today's schedule workouts!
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

const flexRow = {
  display: "flex",
  gap: "20px",
  alignItems: "center"
};

const imgContainer = {
  width: "140px",
  height: "140px",
  flexShrink: 0
};

const moodImg = {
  width: "100%",
  height: "100%",
  objectFit: "contain"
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

import React from "react";
import { LineChart, BarChart, RadialProgress } from "./SVGCharts";
import { 
  Flame, 
  Award, 
  Trophy, 
  Activity, 
  Scale, 
  Calendar, 
  TrendingUp, 
  HeartPulse 
} from "lucide-react";

export const ProgressTab = ({ workouts = [], history = [], streak = {}, profile = {} }) => {
  
  // Format history lines for graphs
  const weightData = history
    .filter(h => h.weight > 0)
    .map(h => ({ date: h.date, value: h.weight }));

  const bmiData = history
    .filter(h => h.bmi > 0)
    .map(h => ({ date: h.date, value: h.bmi }));

  const activeMinutesData = history
    .map(h => ({ date: h.date, value: h.activeMinutes || 0 }));

  const happinessTimelineData = (profile?.happinessHistory || [])
    .map(h => ({ date: h.date, value: h.value }));

  // Computations
  const completedAllWorkouts = workouts.filter(w => w.completed).length;
  const meditationTotalMins = profile?.meditationMinutes || 0;

  // Weekly Stats calculation
  const totalWorkoutsThisWeek = workouts.filter(w => {
    const diff = Date.now() - new Date(w.dateAssigned).getTime();
    return diff < 7 * 86400000;
  }).length;

  const completedThisWeek = workouts.filter(w => {
    const diff = Date.now() - new Date(w.dateAssigned).getTime();
    return w.completed && diff < 7 * 86450000;
  }).length;

  const weeklyCompletionRate = totalWorkoutsThisWeek > 0 
    ? Math.round((completedThisWeek / totalWorkoutsThisWeek) * 100)
    : 0;

  // Achievement Badges Setup
  const achievements = [
    {
      id: "ac_onboarding",
      title: "First Step Taken",
      desc: "Complete your onboarding biometric profile and health assessment.",
      unlocked: profile && profile.age > 0,
      icon: <Calendar size={26} />
    },
    {
      id: "ac_first_workout",
      title: "Initiated Journey",
      desc: "Log your first completed exercise session.",
      unlocked: workouts.some(w => w.completed),
      icon: <Flame size={26} />
    },
    {
      id: "ac_streak_3",
      title: "Steady Flow (3-day)",
      desc: "Maintain a continuous workout streak for 3 days.",
      unlocked: streak && streak.currentStreak >= 3,
      icon: <Award size={26} fill="currentColor" />
    },
    {
      id: "ac_meditator",
      title: "Mindfulness Practitioner",
      desc: "Achieve at least 15 minutes of cumulative meditation breathing.",
      unlocked: meditationTotalMins >= 15,
      icon: <Trophy size={26} fill="currentColor" />
    },
    {
      id: "ac_weight_track",
      title: "Self Awareness",
      desc: "Log biometrics weight changes at least 3 times.",
      unlocked: weightData.length >= 3,
      icon: <Scale size={26} />
    },
    {
      id: "ac_active_100",
      title: "Century Minutes",
      desc: "Practice active yoga and pranayamas for 100+ minutes cumulative.",
      unlocked: history.reduce((s, c) => s + (c.activeMinutes || 0), 0) >= 100,
      icon: <Activity size={26} />
    }
  ];

  const unlockedCount = achievements.filter(a => a.unlocked).length;

  return (
    <div className="dashboard-grid" style={{ margin: 0 }}>
      {/* Chart analytics columns */}
      <div className="col-8" style={{ display: "flex", flexDirection: "column", gap: "24px" }}>
        
        {/* Happiness Timeline Chart */}
        <div className="glass-card">
          <h3 style={chartTitleStyle}><HeartPulse size={20} /> Happiness Index Timeline (%)</h3>
          <div style={{ marginTop: "20px" }}>
            <LineChart data={happinessTimelineData} width={650} height={200} yLabel="%" />
          </div>
        </div>

        {/* Weights Timeline */}
        <div className="glass-card">
          <h3 style={chartTitleStyle}><TrendingUp size={20} /> Weight Timeline (kg)</h3>
          <div style={{ marginTop: "20px" }}>
            <LineChart data={weightData} width={650} height={200} yLabel="kg" />
          </div>
        </div>

        {/* Daily Practice times */}
        <div className="glass-card">
          <h3 style={chartTitleStyle}><Activity size={20} /> Daily Practice Minutes</h3>
          <div style={{ marginTop: "20px" }}>
            <BarChart data={activeMinutesData} width={650} height={200} />
          </div>
        </div>
      </div>

      {/* Badges and Radial completion summaries */}
      <div className="col-4" style={{ display: "flex", flexDirection: "column", gap: "24px" }}>
        
        {/* Streak highlight card */}
        <div className="glass-card" style={{ textAlign: "center", padding: "20px" }}>
          <div style={circleIconBg}><Flame size={30} fill="currentColor" color="#FF3D00" /></div>
          <h3 style={{ fontSize: "1.3rem", margin: "8px 0 2px" }}>{streak?.currentStreak || 0} Days Streak</h3>
          <p style={{ color: "var(--muted-text)", fontSize: "0.82rem", marginBottom: "15px" }}>Keep practicing daily to grow your index!</p>
          <div style={streakRecordRow}>
            <div>
              <small style={recordLabel}>Longest Streak</small>
              <span style={recordVal}>{streak?.longestStreak || 0} Days</span>
            </div>
            <div style={{ borderLeft: "1.5px solid var(--border-color)" }}>
              <small style={recordLabel}>Meditation Done</small>
              <span style={recordVal}>{meditationTotalMins} Mins</span>
            </div>
          </div>
        </div>

        {/* Completion radial gauges */}
        <div className="glass-card" style={{ textAlign: "center", padding: "24px" }}>
          <h3 style={{ fontSize: "1.1rem", marginBottom: "15px" }}>Weekly Completion</h3>
          <RadialProgress percentage={weeklyCompletionRate} size={120} strokeWidth={8} title="Finished" />
          <p style={{ fontSize: "0.78rem", color: "var(--muted-text)", marginTop: "12px", fontStyle: "italic" }}>
            "Small steps every day lead to big transformations."
          </p>
        </div>

        {/* Achievements tiles */}
        <div className="glass-card">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "16px" }}>
            <h3 style={{ fontSize: "1.1rem" }}>My Achievements</h3>
            <span style={badgeCountStyle}>{unlockedCount} / {achievements.length}</span>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
            {achievements.map((ac) => (
              <div 
                key={ac.id} 
                style={{
                  ...badgeTile,
                  opacity: ac.unlocked ? 1 : 0.45,
                  background: ac.unlocked ? "var(--accent-light)" : "rgba(0,0,0,0.02)",
                  borderColor: ac.unlocked ? "var(--accent-color)" : "var(--border-color)"
                }}
              >
                <div style={{
                  ...badgeIcon,
                  background: ac.unlocked ? "var(--primary-color)" : "#CFD8DC",
                  color: ac.unlocked ? "var(--white)" : "#78909C"
                }}>
                  {ac.icon}
                </div>
                <div>
                  <h4 style={{ fontSize: "0.85rem", fontWeight: 700, color: ac.unlocked ? "var(--primary-hover)" : "var(--dark-text)", margin: 0 }}>
                    {ac.title}
                  </h4>
                  <p style={{ fontSize: "0.7rem", color: "var(--muted-text)", lineHeight: "1.25", marginTop: "2px", margin: 0 }}>
                    {ac.desc}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

const chartTitleStyle = {
  fontSize: "1.1rem",
  display: "flex",
  alignItems: "center",
  gap: "8px",
  color: "var(--primary-hover)",
  margin: 0
};

const circleIconBg = {
  width: "55px",
  height: "55px",
  borderRadius: "50%",
  background: "#FFEBEE",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  margin: "0 auto"
};

const streakRecordRow = {
  display: "grid",
  gridTemplateColumns: "1fr 1fr",
  borderTop: "1px solid var(--border-color)",
  paddingTop: "12px",
  marginTop: "8px",
  gap: "10px"
};

const recordLabel = {
  fontSize: "0.65rem",
  color: "var(--muted-text)",
  textTransform: "uppercase",
  display: "block",
  fontWeight: 600
};

const recordVal = {
  fontSize: "0.95rem",
  fontWeight: 800,
  color: "var(--primary-color)"
};

const badgeCountStyle = {
  background: "var(--primary-color)",
  color: "var(--white)",
  padding: "2px 8px",
  borderRadius: "20px",
  fontSize: "0.72rem",
  fontWeight: 700
};

const badgeTile = {
  display: "flex",
  alignItems: "center",
  gap: "10px",
  padding: "8px 12px",
  borderRadius: "8px",
  border: "1.5px solid",
  transition: "all 0.2s"
};

const badgeIcon = {
  width: "36px",
  height: "36px",
  borderRadius: "50%",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  flexShrink: 0
};

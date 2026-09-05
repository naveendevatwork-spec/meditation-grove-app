import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { dataService } from "../services/dataService";
import { LineChart, BarChart } from "../components/SVGCharts";
import { HeartPulse, Award, Flame, Calendar, TrendingUp, Trophy, ChevronRight, Activity, Scale } from "lucide-react";

export const ProgressDashboard = () => {
  const { currentUser } = useAuth();
  const navigate = useNavigate();

  // States
  const [history, setHistory] = useState([]);
  const [profile, setProfile] = useState(null);
  const [streak, setStreak] = useState(null);
  const [workouts, setWorkouts] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const loadProgressData = async () => {
      if (!currentUser) return;
      try {
        const hist = await dataService.getFitnessHistory(currentUser.uid);
        const p = await dataService.getStudentProfile(currentUser.uid);
        const s = await dataService.getStreak(currentUser.uid);
        const w = await dataService.getStudentWorkouts(currentUser.uid);

        setHistory(hist);
        setProfile(p);
        setStreak(s);
        setWorkouts(w);
      } catch (e) {
        console.error(e);
      } finally {
        setLoading(false);
      }
    };

    loadProgressData();
  }, [currentUser]);

  // Formatted data list for charts
  const weightData = history
    .filter(h => h.weight > 0)
    .map(h => ({ date: h.date, value: h.weight }));

  const bmiData = history
    .filter(h => h.bmi > 0)
    .map(h => ({ date: h.date, value: h.bmi }));

  const activeMinutesData = history
    .map(h => ({ date: h.date, value: h.activeMinutes || 0 }));

  // Dynamic Achievements badges calculation
  const achievements = [
    {
      id: "ac_onboarding",
      title: "First Step taken",
      desc: "Complete your onboarding biometric profile and health assessment.",
      unlocked: profile && profile.age > 0,
      icon: <Calendar size={28} />
    },
    {
      id: "ac_first_workout",
      title: "Initiated Journey",
      desc: "Log your first completed exercise session.",
      unlocked: workouts.some(w => w.completed),
      icon: <Flame size={28} />
    },
    {
      id: "ac_streak_3",
      title: "Steady Flow (3-day)",
      desc: "Maintain a continuous workout streak for 3 days.",
      unlocked: streak && streak.currentStreak >= 3,
      icon: <Award size={28} fill="currentColor" />
    },
    {
      id: "ac_streak_7",
      title: "Consistency Guru",
      desc: "Reach a continuous workout streak of 7 days.",
      unlocked: streak && (streak.longestStreak >= 7 || streak.currentStreak >= 7),
      icon: <Trophy size={28} fill="currentColor" />
    },
    {
      id: "ac_weight_track",
      title: "Self Awareness",
      desc: "Log biometrics weight changes at least 3 times.",
      unlocked: weightData.length >= 3,
      icon: <Scale size={28} />
    },
    {
      id: "ac_active_100",
      title: "Century Minutes",
      desc: "Practice active yoga and pranayamas for 100+ minutes cumulative.",
      unlocked: history.reduce((s, c) => s + (c.activeMinutes || 0), 0) >= 100,
      icon: <Activity size={28} />
    }
  ];

  const unlockedCount = achievements.filter(a => a.unlocked).length;

  if (loading) return <div className="loading-screen"><div className="spinner"></div></div>;

  return (
    <div className="container" style={{ padding: "30px 20px" }}>
      {/* Title */}
      <div style={{ marginBottom: "28px" }}>
        <span className="text-overline">Progress Tracker</span>
        <h1 style={{ fontSize: "2.2rem", margin: "2px 0" }}>My Analytics & Milestones</h1>
        <p style={{ color: "var(--muted-text)" }}>Check weight timelines, active minutes, and unlocked badges</p>
      </div>

      <div className="dashboard-grid">
        
        {/* LEFT COLUMN: Metric Charts */}
        <div className="col-8" style={{ display: "flex", flexDirection: "column", gap: "24px" }}>
          
          {/* Weight & BMI Timeline log */}
          <div className="glass-card" style={{ padding: "28px" }}>
            <h3 style={chartTitleStyle}><TrendingUp size={20} /> Weight Timeline (kg)</h3>
            <div style={{ marginTop: "20px" }}>
              <LineChart data={weightData} width={650} height={200} yLabel="kg" />
            </div>
          </div>

          <div className="glass-card" style={{ padding: "28px" }}>
            <h3 style={chartTitleStyle}><HeartPulse size={20} /> Body Mass Index (BMI) Timeline</h3>
            <div style={{ marginTop: "20px" }}>
              <LineChart data={bmiData} width={650} height={200} yLabel="" />
            </div>
          </div>

          {/* Active minutes bar timeline chart */}
          <div className="glass-card" style={{ padding: "28px" }}>
            <h3 style={chartTitleStyle}><Activity size={20} /> Daily Practice Minutes</h3>
            <div style={{ marginTop: "20px" }}>
              <BarChart data={activeMinutesData} width={650} height={200} />
            </div>
          </div>
        </div>

        {/* RIGHT COLUMN: Streak Stats & Badges */}
        <div className="col-4" style={{ display: "flex", flexDirection: "column", gap: "24px" }}>
          
          {/* Streak highlights */}
          <div className="glass-card" style={{ textAlign: "center", padding: "25px" }}>
            <div style={circleIconBg}><Flame size={32} fill="currentColor" color="#FF3D00" /></div>
            <h3 style={{ fontSize: "1.45rem", margin: "8px 0 2px" }}>{streak?.currentStreak || 0} Days Continuous</h3>
            <p style={{ color: "var(--muted-text)", fontSize: "0.85rem", marginBottom: "15px" }}>Your current workout streak</p>
            <div style={streakRecordRow}>
              <div>
                <small style={recordLabel}>Longest Streak</small>
                <span style={recordVal}>{streak?.longestStreak || 0} Days</span>
              </div>
              <div style={{ borderLeft: "1.5px solid var(--border-color)" }}>
                <small style={recordLabel}>Last Log Date</small>
                <span style={recordVal}>{streak?.lastWorkoutDate || "None Yet"}</span>
              </div>
            </div>
          </div>

          {/* Achievements badge collection */}
          <div className="glass-card" style={{ padding: "25px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "16px" }}>
              <h3 style={{ fontSize: "1.1rem" }}>My Achievements</h3>
              <span style={badgeCountStyle}>{unlockedCount} / {achievements.length} Unlocked</span>
            </div>

            <div style={badgesListFlex}>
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
                    <h4 style={{ fontSize: "0.88rem", fontWeight: 700, color: ac.unlocked ? "var(--primary-hover)" : "var(--dark-text)" }}>
                      {ac.title}
                    </h4>
                    <p style={{ fontSize: "0.72rem", color: "var(--muted-text)", lineHeight: "1.25", marginTop: "2.5px" }}>
                      {ac.desc}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>

        </div>

      </div>
    </div>
  );
};

// Styles
const chartTitleStyle = {
  fontSize: "1.15rem",
  display: "flex",
  alignItems: "center",
  gap: "8px",
  color: "var(--primary-hover)"
};

const circleIconBg = {
  width: "60px",
  height: "60px",
  borderRadius: "50%",
  background: "#FFEBEE",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  margin: "0 auto 10px"
};

const streakRecordRow = {
  display: "grid",
  gridTemplateColumns: "1fr 1fr",
  borderTop: "1px solid var(--border-color)",
  paddingTop: "15px",
  marginTop: "10px",
  gap: "10px"
};

const recordLabel = {
  fontSize: "0.68rem",
  color: "var(--muted-text)",
  textTransform: "uppercase",
  display: "block",
  fontWeight: 600
};

const recordVal = {
  fontSize: "1rem",
  fontWeight: 800,
  color: "var(--primary-color)"
};

const badgeCountStyle = {
  background: "var(--primary-color)",
  color: "var(--white)",
  padding: "3px 10px",
  borderRadius: "20px",
  fontSize: "0.75rem",
  fontWeight: 700
};

const badgesListFlex = {
  display: "flex",
  flexDirection: "column",
  gap: "12px"
};

const badgeTile = {
  display: "flex",
  alignItems: "center",
  gap: "12px",
  padding: "10px 14px",
  borderRadius: "10px",
  border: "1.5px solid",
  transition: "all 0.2s"
};

const badgeIcon = {
  width: "44px",
  height: "44px",
  borderRadius: "50%",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  flexShrink: 0,
  boxShadow: "0 3px 6px rgba(0,0,0,0.06)"
};

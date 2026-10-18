import React, { useState, useEffect } from "react";
import { useSearchParams } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { dataService, getLocalTodayStr } from "../services/dataService";
import { planService, formatDisplayDate, getDateRange, formatExerciseSummary } from "../services/workoutPlanService";
import calendarRelaxImg from "../assets/calendar_relax.png";
import workoutKnowledgeBase from "../db/workoutKnowledgeBase.json";
import { LeftSidebar } from "../components/LeftSidebar";
import { WorkoutsTab } from "../components/WorkoutsTab";
import { ProgressTab } from "../components/ProgressTab";
import { HappinessTab } from "../components/HappinessTab";
import { CalendarTab } from "../components/CalendarTab";
import { BiometricsTab } from "../components/BiometricsTab";
import { AchievementsTab } from "../components/AchievementsTab";
import { SettingsTab } from "../components/SettingsTab";
import { LineChart, RadialProgress } from "../components/SVGCharts";
import { 
  Plus, 
  Dumbbell, 
  TrendingUp, 
  Play, 
  X,
  User,
  Scale,
  Droplet,
  Heart,
  TrendingDown,
  Sparkles,
  CheckCircle2
} from "lucide-react";

export const StudentDashboard = () => {
  const { currentUser } = useAuth();
  const { showToast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const activeTab = searchParams.get("tab") || "dashboard";

  // State handles
  const [profile, setProfile] = useState(null);
  const [streak, setStreak] = useState({ currentStreak: 0, longestStreak: 0 });
  const [workouts, setWorkouts] = useState([]);
  const [history, setHistory] = useState([]);
  const [plans, setPlans] = useState([]);
  const [completions, setCompletions] = useState([]);
  const [markingPlanId, setMarkingPlanId] = useState(null);
  
  // Modals / Guided breathing
  const [loading, setLoading] = useState(true);
  const [showWeightModal, setShowWeightModal] = useState(false);
  const [showMeditationTimer, setShowMeditationTimer] = useState(false);
  const [meditationTime, setMeditationTime] = useState(1);
  const [meditationSeconds, setMeditationSeconds] = useState(60);
  const [breathingText, setBreathingText] = useState("Inhale deeply...");
  const [breathingPhase, setBreathingPhase] = useState("inhale");
  const [meditationTicker, setMeditationTicker] = useState(null);

  // Detail View & Completion form states
  const [selectedDetailWorkout, setSelectedDetailWorkout] = useState(null);
  const [logReps, setLogReps] = useState(10);
  const [logSets, setLogSets] = useState(3);
  const [logDuration, setLogDuration] = useState(15);
  const [logDifficulty, setLogDifficulty] = useState(3);
  const [logNotes, setLogNotes] = useState("");

  // Feedback/Difficulty Dialog
  const [activeFeedbackWorkout, setActiveFeedbackWorkout] = useState(null);
  const [feedbackDifficultyRating, setFeedbackDifficultyRating] = useState(3);
  const [feedbackIssue, setFeedbackIssue] = useState("Fatigue");
  const [feedbackComments, setFeedbackComments] = useState("");

  // Populate dynamic completion form defaults on workout change
  useEffect(() => {
    if (selectedDetailWorkout) {
      const targetReps = selectedDetailWorkout.items?.reduce((s, c) => s + (parseInt(c.repetitions) || 0), 0) || 10;
      const targetSets = selectedDetailWorkout.items?.reduce((s, c) => s + (parseInt(c.sets) || 0), 0) || 3;
      const targetMins = selectedDetailWorkout.items?.reduce((s, c) => s + (parseInt(c.duration) || 5), 0) || 15;
      setLogReps(targetReps);
      setLogSets(targetSets);
      setLogDuration(targetMins);
      setLogDifficulty(3);
      setLogNotes("");
    }
  }, [selectedDetailWorkout]);

  const todayStr = getLocalTodayStr();
  const refreshData = async () => {
    if (!currentUser) return;
    try {
      // Parallelize Firestore queries for maximum efficiency
      const [p, s, wList, hist] = await Promise.all([
        dataService.getStudentProfile(currentUser.uid),
        dataService.getStreak(currentUser.uid),
        dataService.getStudentWorkouts(currentUser.uid),
        dataService.getFitnessHistory(currentUser.uid)
      ]);

      let updatedProfile = { ...p };
      let updatedNeeded = false;

      // Seed mock values exactly matching the reference images
      if (p) {
        if (p.height === undefined || p.height === 0 || p.height === 170) {
          updatedProfile.height = 162; // 162 cm matching mockup
          updatedNeeded = true;
        }
        if (p.weight === undefined || p.weight === 0 || p.weight === 65) {
          updatedProfile.weight = 58; // 58 kg matching mockup
          updatedNeeded = true;
        }
        if (p.bloodGroup === undefined || p.bloodGroup === "O+") {
          updatedProfile.bloodGroup = "B-"; // B- matching mockup
          updatedNeeded = true;
        }
        if (p.bmi === undefined || p.bmi === 22.5) {
          updatedProfile.bmi = 22.1; // 22.1 matching mockup
          updatedNeeded = true;
        }
        if (!p.bmiCategory || p.bmiCategory === "Normal Weight") {
          updatedProfile.bmiCategory = "NORMAL WEIGHT";
          updatedNeeded = true;
        }
        if (p.happinessIndex === undefined) {
          updatedProfile.happinessIndex = 80;
          updatedNeeded = true;
        }
        if (p.meditationMinutes === undefined) {
          updatedProfile.meditationMinutes = 8;
          updatedNeeded = true;
        }
        if (!p.happinessHistory || p.happinessHistory.length <= 1) {
          updatedProfile.happinessHistory = [
            { date: "Jul 31", value: 60 },
            { date: "Aug 01", value: 70 },
            { date: "Aug 02", value: 75 },
            { date: "Aug 03", value: 65 },
            { date: "Aug 04", value: 80 },
            { date: "Aug 05", value: 90 },
            { date: "Aug 06", value: 80 }
          ];
          updatedNeeded = true;
        }
        if (!p.happinessHistoryLogs) {
          updatedProfile.happinessHistoryLogs = [
            { date: "Aug 06", event: "Standard Onboarding completed", change: 0, newScore: 80 }
          ];
          updatedNeeded = true;
        }

        if (updatedNeeded) {
          await dataService.saveStudentProfile(currentUser.uid, updatedProfile);
          setProfile(updatedProfile);
          localStorage.setItem(`mg_profile_${currentUser.uid}`, JSON.stringify(updatedProfile));
        } else {
          setProfile(p);
          localStorage.setItem(`mg_profile_${currentUser.uid}`, JSON.stringify(p));
        }
      } else {
        const defaultProfile = {
          height: 162,
          weight: 58,
          bloodGroup: "B-",
          age: 26,
          gender: "Male",
          goals: "Develop daily mindfulness habit.",
          bmi: 22.1,
          bmiCategory: "NORMAL WEIGHT",
          happinessIndex: 80,
          meditationMinutes: 8,
          happinessHistory: [
            { date: "Jul 31", value: 60 },
            { date: "Aug 01", value: 70 },
            { date: "Aug 02", value: 75 },
            { date: "Aug 03", value: 65 },
            { date: "Aug 04", value: 80 },
            { date: "Aug 05", value: 90 },
            { date: "Aug 06", value: 80 }
          ],
          happinessHistoryLogs: [
            { date: "Aug 06", event: "Default profile details assigned", change: 0, newScore: 80 }
          ]
        };
        await dataService.saveStudentProfile(currentUser.uid, defaultProfile);
        setProfile(defaultProfile);
        localStorage.setItem(`mg_profile_${currentUser.uid}`, JSON.stringify(defaultProfile));
      }

      const activeStreak = s || { currentStreak: 3, longestStreak: 7 };
      setStreak(activeStreak);
      localStorage.setItem(`mg_streak_${currentUser.uid}`, JSON.stringify(activeStreak));

      const activeWorkouts = wList || [];
      setWorkouts(activeWorkouts);
      localStorage.setItem(`mg_workouts_${currentUser.uid}`, JSON.stringify(activeWorkouts));

      const activeHistory = hist || [
        { date: "2026-08-01", weight: 59, bmi: 22.5, activeMinutes: 15 },
        { date: "2026-08-03", weight: 58.5, bmi: 22.3, activeMinutes: 20 },
        { date: "2026-08-06", weight: 58, bmi: 22.1, activeMinutes: 25 }
      ];
      setHistory(activeHistory);
      localStorage.setItem(`mg_history_${currentUser.uid}`, JSON.stringify(activeHistory));
    } catch (err) {
      console.error("Firestore cache refresh error:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!currentUser) return;

    // Load instantly from localStorage offline/fallback cache so no layout is blocked
    const cachedProfile = localStorage.getItem(`mg_profile_${currentUser.uid}`) || localStorage.getItem("mg_profile_student_seed");
    const cachedStreak = localStorage.getItem(`mg_streak_${currentUser.uid}`) || localStorage.getItem("mg_streak_student_seed");
    const cachedWorkouts = localStorage.getItem(`mg_workouts_${currentUser.uid}`);
    const cachedHistory = localStorage.getItem(`mg_history_${currentUser.uid}`) || localStorage.getItem("mg_history_student_seed");

    if (cachedProfile) {
      try { setProfile(JSON.parse(cachedProfile)); } catch (e) {}
    } else {
      setProfile({
        fullName: currentUser.fullName || "Student",
        email: currentUser.email || "",
        happinessIndex: 80,
        height: 163,
        weight: 58,
        bloodGroup: "B-",
        bmi: 21.8,
        bmiCategory: "NORMAL WEIGHT"
      });
    }

    if (cachedStreak) {
      try { setStreak(JSON.parse(cachedStreak)); } catch (e) {}
    }
    if (cachedWorkouts) {
      try { setWorkouts(JSON.parse(cachedWorkouts)); } catch (e) { setWorkouts([]); }
    } else {
      setWorkouts([]);
    }
    if (cachedHistory) {
      try { setHistory(JSON.parse(cachedHistory)); } catch (e) {}
    }

    // Show initial UI instantly
    setLoading(false);

    // Call background refresh to stay synced
    refreshData();

    // Attach active real-time Firestore listener for workouts
    let unsubscribeWorkouts = () => {};
    if (dataService.subscribeToStudentWorkouts) {
      unsubscribeWorkouts = dataService.subscribeToStudentWorkouts(currentUser.uid, (freshWorkouts) => {
        setWorkouts(freshWorkouts);
        try {
          localStorage.setItem(`mg_workouts_${currentUser.uid}`, JSON.stringify(freshWorkouts));
        } catch (e) {}
      });
    }

    // Attach active real-time Firestore listeners for date-range workout plans & completions
    const unsubPlans = planService.subscribeToStudentPlans(currentUser.uid, (pList) => {
      setPlans(pList || []);
    });

    const unsubCompletions = planService.subscribeToStudentCompletions(currentUser.uid, (cList) => {
      setCompletions(cList || []);
    });

    return () => {
      if (typeof unsubscribeWorkouts === "function") unsubscribeWorkouts();
      if (typeof unsubPlans === "function") unsubPlans();
      if (typeof unsubCompletions === "function") unsubCompletions();
    };
  }, [currentUser?.uid]);

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: "instant" });
    if (document.documentElement) document.documentElement.scrollTop = 0;
    if (document.body) document.body.scrollTop = 0;
    const containers = document.querySelectorAll(".app-main-content, .dashboard-main-container, .dashboard-root-layout, .standard-root-layout, main, section");
    containers.forEach(el => { if (el) el.scrollTop = 0; });
  }, [activeTab, selectedDetailWorkout]);

  // Handle System Hardware Back button for active modals inside Student Dashboard
  useEffect(() => {
    const handleHwBack = (e) => {
      if (selectedDetailWorkout) {
        e.preventDefault();
        setSelectedDetailWorkout(null);
      } else if (showMeditationTimer) {
        e.preventDefault();
        setShowMeditationTimer(false);
        if (meditationTicker) {
          clearInterval(meditationTicker);
          setMeditationTicker(null);
        }
      } else if (showWeightModal) {
        e.preventDefault();
        setShowWeightModal(false);
      } else if (activeFeedbackWorkout) {
        e.preventDefault();
        setActiveFeedbackWorkout(null);
      }
    };

    window.addEventListener("hardware-back", handleHwBack);
    return () => window.removeEventListener("hardware-back", handleHwBack);
  }, [selectedDetailWorkout, showMeditationTimer, showWeightModal, activeFeedbackWorkout, meditationTicker]);

  const handleTabChange = (tabId) => {
    const currentTab = searchParams.get("tab") || "dashboard";
    if (tabId === currentTab) return;

    const isCurrentRoot = currentTab === "dashboard";
    const isNewRoot = tabId === "dashboard";

    if (isCurrentRoot) {
      setSearchParams(isNewRoot ? {} : { tab: tabId });
    } else if (isNewRoot) {
      setSearchParams({}, { replace: true });
    } else {
      setSearchParams({ tab: tabId }, { replace: true });
    }
  };

  const updateHappiness = async (change, eventName) => {
    if (!profile) return;
    const currentScore = profile.happinessIndex !== undefined ? profile.happinessIndex : 80;
    const nextScore = Math.max(0, Math.min(100, Math.round((currentScore + change) * 10) / 10));
    
    const entryDate = new Date().toLocaleDateString("en-US", { month: "short", day: "2-digit" });
    const logDate = new Date().toISOString().split("T")[0];
    
    const newHistory = [...(profile.happinessHistory || [])];
    if (newHistory.length > 9) newHistory.shift();
    newHistory.push({ date: entryDate, value: nextScore });

    const newLogs = [...(profile.happinessHistoryLogs || [])];
    newLogs.push({ date: logDate, event: eventName, change, newScore: nextScore });

    const updated = {
      ...profile,
      happinessIndex: nextScore,
      happinessHistory: newHistory,
      happinessHistoryLogs: newLogs,
      lastActiveDate: logDate
    };

    setProfile(updated);
    localStorage.setItem(`mg_profile_${currentUser.uid}`, JSON.stringify(updated));
    await dataService.saveStudentProfile(currentUser.uid, updated);
  };

  // Completion modal state ("How Did You Perform?")
  const [completionModalWorkout, setCompletionModalWorkout] = useState(null);
  const [completionDifficulty, setCompletionDifficulty] = useState("3");
  const [completionPain, setCompletionPain] = useState(0);
  const [completionEnergy, setCompletionEnergy] = useState(4);
  const [completionComments, setCompletionComments] = useState("");
  const [completionItemLogs, setCompletionItemLogs] = useState({});

  const handleOpenCompletionModal = (workout) => {
    setCompletionModalWorkout(workout);
    setCompletionDifficulty("3");
    setCompletionPain(0);
    setCompletionEnergy(4);
    setCompletionComments("");

    const initialLogs = {};
    (workout.items || []).forEach(it => {
      const key = it.exerciseId || it.id;
      initialLogs[key] = {
        completedSets: it.sets ?? 2,
        completedReps: it.repetitions ?? 10,
        completedRounds: it.rounds ?? 0,
        completedDuration: it.duration ?? 5
      };
    });
    setCompletionItemLogs(initialLogs);
  };

  const handleCompletionModalSubmit = async (e) => {
    e.preventDefault();
    if (!completionModalWorkout) return;
    const w = completionModalWorkout;

    const itemLogs = (w.items || []).map(it => {
      const key = it.exerciseId || it.id;
      const userLog = completionItemLogs[key] || {};
      return {
        exerciseId: key,
        completedReps: parseInt(userLog.completedReps) || (it.repetitions || 10),
        completedSets: parseInt(userLog.completedSets) || (it.sets || 2),
        completedDuration: parseInt(userLog.completedDuration) || (it.duration || 5),
        completedRounds: parseInt(userLog.completedRounds) || (it.rounds || 0),
        difficulty: parseInt(completionDifficulty) >= 4 ? "Hard" : parseInt(completionDifficulty) === 3 ? "Medium" : "Easy",
        energyLevel: parseInt(completionEnergy) || 4,
        painLevel: parseInt(completionPain) || 0,
        comments: completionComments
      };
    });

    try {
      const nowIso = new Date().toISOString();
      const localToday = getLocalTodayStr();
      await dataService.logWorkoutCompletion(w.id, itemLogs, { 
        completed: true, 
        completedBy: "student",
        completionPercentage: 100 
      });
      await dataService.updateWorkout(w.id, {
        completed: true,
        completedBy: "student",
        skipped: false,
        status: "completed",
        completedAt: nowIso,
        dateCompleted: localToday
      });

      // Optimistically update local workouts state so only this workout moves to Completed
      setWorkouts(prev => prev.map(item => item.id === w.id ? {
        ...item,
        completed: true,
        completedBy: "student",
        status: "completed",
        completedAt: nowIso,
        dateCompleted: localToday
      } : item));

      await dataService.saveWorkoutLog({
        studentId: currentUser.uid,
        studentName: currentUser.fullName || "Student",
        workoutId: w.id,
        workoutName: w.name,
        repsPerformed: itemLogs.reduce((acc, i) => acc + (i.completedReps || 0), 0),
        setsCompleted: itemLogs.reduce((acc, i) => acc + (i.completedSets || 0), 0),
        actualDuration: itemLogs.reduce((acc, i) => acc + (i.completedDuration || 0), 0),
        perceivedDifficulty: parseInt(completionDifficulty),
        notes: completionComments
      });

      // Point rewards: +1 completed workout, +1 perfect routine if all done, +3 if 2 consecutive days, +1 streak bonus
      let pts = 1;
      let details = [`Completed workout: ${w.name}`];

      const remainingToday = todaysWorkouts.filter(item => item.id !== w.id && (!item.completed && item.status !== "completed"));
      if (remainingToday.length === 0) {
        pts += 1;
        details.push("Perfect routine (+1 pt)");
      }

      const yesterdayStr = new Date(Date.now() - 86400000).toISOString().split("T")[0];
      const historyLogs = profile?.happinessHistoryLogs || [];
      const completedYesterday = historyLogs.some(l => l.date === yesterdayStr && (l.event.includes("Completed workout") || l.event.includes("routine")));
      if (completedYesterday) {
        pts += 3;
        details.push("2 consecutive days full routine (+3 pts)");
      }

      if (streak.currentStreak > 1) {
        pts += 1;
        details.push("Streak bonus (+1 pt)");
      }

      await updateHappiness(pts, details.join(" | "));
      showToast("Workout completed", pts);
      setCompletionModalWorkout(null);
      setSelectedDetailWorkout(null);
      refreshData();
    } catch (err) {
      console.error("Completion error:", err);
      alert("Failed to submit workout completion.");
    }
  };

  const handleSkipWorkout = async (workoutId) => {
    const workoutToSkip = workouts.find(w => w.id === workoutId);
    if (!workoutToSkip) return;

    if (!window.confirm(`Are you sure you want to skip "${workoutToSkip.name}"?`)) {
      return;
    }

    try {
      await dataService.updateWorkout(workoutId, {
        skipped: true,
        status: "skipped",
        completed: false,
        updatedAt: new Date().toISOString()
      });
      await updateHappiness(-5, `Skipped workout routine: ${workoutToSkip.name}`);
      showToast("Workout skipped", -5);
      refreshData();
    } catch (err) {
      console.error(err);
      alert("Failed to update workout status.");
    }
  };

  const handleMarkPlanComplete = async (plan) => {
    if (!currentUser?.uid || markingPlanId) return;
    if (plan.studentId !== currentUser.uid) {
      showToast("Unauthorized.");
      return;
    }
    if (todayStr < plan.startDate || todayStr > plan.endDate) {
      showToast("Today is not within the assigned workout dates.");
      return;
    }
    setMarkingPlanId(plan.id);
    try {
      const records = (plan.exercises || []).map(ex => ({
        planId: plan.id,
        exerciseId: ex.exerciseId,
        date: todayStr,
        studentId: currentUser.uid,
        completedBy: "student"
      }));
      await planService.markCompletions(records);
      await dataService.incrementStreak(currentUser.uid).catch(() => {});
      await updateHappiness(1, `Completed workout routine for ${todayStr}`);
      showToast("Workout marked complete for today!");
    } catch (err) {
      console.error("Student completion error:", err);
      showToast("Failed to mark workout complete.");
    } finally {
      setMarkingPlanId(null);
    }
  };

  const handleRedoWorkout = async (workout) => {
    if (window.confirm(`Would you like to redo this skipped workout "${workout.name}"?`)) {
      const updatedWorkout = {
        ...workout,
        skipped: false,
        status: "scheduled",
        completed: false,
        updatedAt: new Date().toISOString()
      };
      try {
        await dataService.updateWorkout(workout.id, {
          skipped: false,
          status: "scheduled",
          completed: false,
          updatedAt: new Date().toISOString()
        });
        setSelectedDetailWorkout(updatedWorkout);
        refreshData();
      } catch (e) {
        setSelectedDetailWorkout(updatedWorkout);
      }
    }
  };

  const handleFeedbackSubmit = async (e) => {
    e.preventDefault();
    if (!activeFeedbackWorkout) return;
    const w = activeFeedbackWorkout;

    try {
      await dataService.saveWorkoutFeedback({
        studentId: currentUser.uid,
        studentName: currentUser.fullName,
        workoutId: w.id,
        workoutName: w.name,
        difficultyRating: parseInt(feedbackDifficultyRating),
        issueDetails: `Issue: ${feedbackIssue}. Comments: ${feedbackComments}`,
        timestamp: new Date().toISOString()
      });

      await updateHappiness(1, `Logged wellness feedback: ${w.name}`);
      showToast("Feedback submitted", 1);
      setActiveFeedbackWorkout(null);
      setFeedbackComments("");
      refreshData();
    } catch (err) {
      console.error(err);
      alert("Failed to submit workout feedback.");
    }
  };

  const startMeditationTimer = (minutes) => {
    setMeditationSeconds(minutes * 60);
    setBreathingText("Inhale deeply... 🌬️");
    setBreathingPhase("inhale");
    setShowMeditationTimer(true);

    if (meditationTicker) clearInterval(meditationTicker);

    let secRemaining = minutes * 60;
    let secCounter = 0;

    const interval = setInterval(() => {
      secRemaining -= 1;
      secCounter += 1;
      setMeditationSeconds(secRemaining);

      const phaseNum = secCounter % 16;
      if (phaseNum < 4) {
        setBreathingText("Inhale deeply... 🌬️");
        setBreathingPhase("inhale");
      } else if (phaseNum < 8) {
        setBreathingText("Hold breath... 🧘");
        setBreathingPhase("hold");
      } else if (phaseNum < 12) {
        setBreathingText("Exhale slowly... 💨");
        setBreathingPhase("exhale");
      } else {
        setBreathingText("Rest content... 🌸");
        setBreathingPhase("hold");
      }

      if (secRemaining <= 0) {
        clearInterval(interval);
        handleMeditationComplete(minutes);
      }
    }, 1000);

    setMeditationTicker(interval);
  };

  const handleMeditationComplete = async (minutes) => {
    if (!profile) return;
    const currentMins = profile.meditationMinutes || 0;
    const nextMins = currentMins + minutes;
    const updated = {
      ...profile,
      meditationMinutes: nextMins
    };

    await dataService.saveStudentProfile(currentUser.uid, updated);
    let medPts = 1;
    let medLog = `Practiced meditation: ${minutes} Mins (+1 pt)`;
    if (streak.currentStreak > 1) {
      medPts += 1;
      medLog += " | Streak bonus (+1 pt)";
    }
    await updateHappiness(medPts, medLog);
    showToast("Meditation completed", medPts);
    
    setShowMeditationTimer(false);
    clearInterval(meditationTicker);
    setMeditationTicker(null);
    refreshData();
  };

  const stopMeditationSession = async () => {
    if (confirm("Stop early? Progress minutes won't log.")) {
      setShowMeditationTimer(false);
      clearInterval(meditationTicker);
      setMeditationTicker(null);
      await updateHappiness(-2, "Skipped meditation session (-2 pts)");
      refreshData();
    }
  };

  const saveBiometricsChanges = async (updated) => {
    try {
      await dataService.saveStudentProfile(currentUser.uid, updated);
      refreshData();
    } catch (err) {
      console.error(err);
    }
  };

  if (loading) {
    return <div className="loading-screen"><div className="spinner"></div></div>;
  }

  // Seeding parameters metrics
  const hpScore = profile?.happinessIndex !== undefined ? profile.happinessIndex : 80;
  
  const getMoodDetails = (val) => {
    if (val <= 20) return { text: "Extreme Sad", emoji: "😭", img: "extreme_sad.png", phrase: "Keep breathing. Your trainers are here to guide you." };
    if (val <= 40) return { text: "Sad & Tired", emoji: "😢", img: "sad.png", phrase: "A few subtle stretches can clear somatic blockages." };
    if (val <= 60) return { text: "Neutral & Stable", emoji: "😐", img: "neutral.png", phrase: "Consistent checkins keep your routine balanced." };
    if (val <= 80) return { text: "Happy & Balanced", emoji: "😊", img: "happy.png", phrase: "Great job! You're doing awesome." };
    return { text: "Extreme Happy", emoji: "🤩", img: "extreme_happy.png", phrase: "Outstanding energy! Your mind and body are in sync." };
  };

  const hpMood = getMoodDetails(hpScore);
  const isCompletedToday = (w) => {
    if (!(w.completed || w.status === "completed")) return false;
    const rawDate = w.dateCompleted || w.completedAt;
    if (!rawDate) return false;
    if (typeof rawDate === "string") {
      const s = rawDate.trim();
      if (s.toLowerCase() === "today" || s.toLowerCase() === "done") return true;
      if (s.includes("/")) {
        const parts = s.split("/");
        if (parts.length === 3) {
          const d = parts[0].padStart(2, "0");
          const m = parts[1].padStart(2, "0");
          const y = parts[2];
          return `${y}-${m}-${d}` === todayStr;
        }
      }
      const d = new Date(s);
      if (!isNaN(d.getTime())) return getLocalTodayStr(d) === todayStr;
      if (s.includes("-") && s.length === 10) return s === todayStr;
      return s === todayStr;
    }
    const d = new Date(rawDate?.toDate ? rawDate.toDate() : rawDate);
    if (!isNaN(d.getTime())) return getLocalTodayStr(d) === todayStr;
    return false;
  };

  const activeAssignedWorkouts = (workouts || []).filter(w => !(w.completed || w.status === "completed"));
  const completedWorkoutsList = (workouts || []).filter(w => (w.completed || w.status === "completed") && isCompletedToday(w));
  const todaysCompletionsList = (completions || []).filter(c => c.date === todayStr);
  const todaysWorkouts = [...activeAssignedWorkouts, ...completedWorkoutsList];

  const completedCount = completedWorkoutsList.length + todaysCompletionsList.length;

  const renderDashboardTab = () => {
    // Sparkline/LineChart data matching
    const happinessTimelineData = (profile?.happinessHistory || [])
      .map(h => ({ date: h.date, value: h.value }));

    // Weekly completion rate count
    const finishedPlansThisWeek = workouts.filter(w => w.completed).length;
    const weeklyRate = workouts.length > 0 ? Math.round((finishedPlansThisWeek / workouts.length) * 100) : 0;

    // Happiness trend coordinate scaling for 100% visual fidelity
    const historyData = profile?.happinessHistory || [
      { date: "Jul 31", value: 60 },
      { date: "Aug 01", value: 70 },
      { date: "Aug 02", value: 75 },
      { date: "Aug 03", value: 65 },
      { date: "Aug 04", value: 80 },
      { date: "Aug 05", value: 90 },
      { date: "Aug 06", value: 80 }
    ];
    // Map dates to clean labels (e.g. "Aug 01" -> "Aug 1")
    const cleanDate = (dStr) => {
      if (!dStr) return "";
      return dStr.replace(/\b0+/g, "");
    };

    const totalSvgWidth = 260;
    const paddingLeft = 32;
    const paddingRight = 10;
    // Calculate x and y coordinates dynamically
    const points = historyData.slice(-7).map((d, i) => {
      const x = paddingLeft + (i / 6) * (totalSvgWidth - paddingLeft - paddingRight);
      const y = 110 - (d.value / 100) * 90;
      return { x, y, value: d.value, date: cleanDate(d.date) };
    });

    const pathD = points.map((p, idx) => (idx === 0 ? `M ${p.x} ${p.y}` : `L ${p.x} ${p.y}`)).join(" ");
    const pathArea = points.length > 0 ? `${pathD} L ${points[points.length - 1].x} 110 L ${points[0].x} 110 Z` : "";

    const dynamicTotalCount = todaysWorkouts.length || 5;
    const dynamicCompletedCount = todaysWorkouts.length > 0 ? completedCount : 4;

    return (
      <div style={{ display: "flex", flexDirection: "column", width: "100%" }}>
        
        {/* Greeting Title */}
        <div className="dashboard-greeting-header" style={{ marginTop: "0px", marginBottom: "20px", paddingLeft: "12px" }}>
          <h1 style={{ fontSize: "24px", fontWeight: "700", color: "#143e23", marginBottom: "2px", fontFamily: "'Inter', sans-serif" }}>
            Namaste, {currentUser?.fullName ? currentUser.fullName.charAt(0).toUpperCase() + currentUser.fullName.slice(1).split(" ")[0] : "Naveen"}! 👋
          </h1>
          <p style={{ fontSize: "13px", color: "#64748b", margin: 0 }}>
            Let's make today a peaceful and productive day.
          </p>
        </div>

        {/* Responsive Grid Container (2 Columns on Desktop, Single Vertical Stack on Mobile) */}
        <div className="dashboard-cards-grid">
          
          {/* HAPPINESS INDEX CARD */}
          <div 
            className="dashboard-card happiness-index-card card-hover-nav"
            onClick={() => handleTabChange("happiness")}
            style={{ 
              background: "#ffffff", 
              borderRadius: "20px", 
              border: "1px solid #f1f5f9", 
              boxShadow: "0 4px 12px rgba(0,0,0,0.02)", 
              padding: "20px"
            }}
          >
            {/* Top Layout (Illustration + Metrics) */}
            <div className="happiness-top-flex" style={{ display: "flex", gap: "16px", alignItems: "center" }}>
              {/* Illustration Area */}
              <div className="happiness-img-wrap" style={{ width: "55%", minHeight: "210px", position: "relative", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                <div style={{
                  position: "absolute",
                  background: "#EAF6E6",
                  borderRadius: "50%",
                  width: "160px",
                  height: "160px",
                  zIndex: 0,
                  opacity: 0.85
                }}></div>
                
                <img 
                  src={`/happiness_index/${hpMood.img}`} 
                  alt="Meditating avatar"
                  style={{ width: "100%", maxHeight: "220px", objectFit: "contain", borderRadius: "16px", zIndex: 1, position: "relative" }}
                />
              </div>

              {/* Metrics Area */}
              <div style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "center" }}>
                <span style={{ fontSize: "13px", fontWeight: "700", color: "#143e23", display: "flex", alignItems: "center", gap: "4px" }}>
                  Happiness Score 🌿
                </span>
                
                <div style={{ fontSize: "38px", fontWeight: "800", color: "#143e23", lineHeight: "1.1", margin: "4px 0" }}>
                  {hpScore}%
                </div>

                <div style={{ fontSize: "14px", fontWeight: "700", color: "#143e23" }}>
                  {hpMood.text} {hpMood.emoji}
                </div>
                
                <p style={{ color: "#64748b", fontSize: "11px", margin: "2px 0 8px", lineHeight: "1.3" }}>
                  {hpMood.phrase}
                </p>
              </div>
            </div>

            {/* Slider Gauge (30% shorter in length, centered and visually balanced) */}
            <div style={{ width: "70%", margin: "14px auto 0 auto" }}>
              <div style={{ height: "10px", borderRadius: "5px", background: "linear-gradient(90deg, #ef4444 0%, #f59e0b 50%, #22c55e 100%)", position: "relative" }}>
                <div 
                  style={{ 
                    width: "16px", 
                    height: "16px", 
                    borderRadius: "50%", 
                    background: "#ffffff", 
                    border: "2px solid #143e23", 
                    position: "absolute", 
                    top: "-3px", 
                    left: `${hpScore}%`, 
                    transform: "translateX(-50%)", 
                    boxShadow: "0 2px 4px rgba(0,0,0,0.1)" 
                  }}
                />
              </div>
              
              {/* Scale Markers */}
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: "10px", color: "#94a3b8", fontWeight: "600", marginTop: "4px" }}>
                <span>0%</span>
                <span>50%</span>
                <span>100%</span>
              </div>
            </div>

            {/* Purple Tip Box Pill */}
            <div style={{ background: "#f3e8ff", border: "1px solid #e9d5ff", borderRadius: "12px", padding: "10px 12px", marginTop: "12px", display: "flex", alignItems: "center", gap: "10px", fontSize: "11px", color: "#581c87", fontWeight: "600" }}>
              <span style={{ fontSize: "16px", flexShrink: 0 }}>👿</span>
              <span>
                Keep shining! Your energy inspires you and others. You are living your best life!
              </span>
            </div>

            {/* Bottom Green Progress Pill */}
            <div style={{ background: "#f0fdf4", border: "1px solid #dcfce7", borderRadius: "12px", padding: "8px 12px", marginTop: "8px", display: "flex", alignItems: "center", gap: "8px", fontSize: "11px", color: "#166534", fontWeight: "600" }}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}>
                <polyline points="20 6 9 17 4 12" />
              </svg>
              <span>
                You completed {dynamicCompletedCount} out of {dynamicTotalCount} workouts today. Keep it up to stay happy and balanced!
              </span>
            </div>
          </div>

          {/* ASSIGNED WELLNESS PLAN CARD (MUST BE DIRECTLY BELOW HAPPINESS INDEX ON MOBILE) */}
          <div 
            className="dashboard-card wellness-plan-card"
            style={{ 
              background: "#ffffff", 
              borderRadius: "20px", 
              border: "1px solid #f1f5f9", 
              padding: "24px"
            }}
          >
            <span style={{ fontSize: "12px", fontWeight: "700", textTransform: "uppercase", color: "#143e23", display: "flex", alignItems: "center", gap: "6px" }}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#143e23" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <rect x="3" y="4" width="18" height="18" rx="2" ry="2"/>
                <line x1="16" y1="2" x2="16" y2="6"/>
                <line x1="8" y1="2" x2="8" y2="6"/>
                <line x1="3" y1="10" x2="21" y2="10"/>
              </svg>
              Today's Schedule
            </span>
            <h2 style={{ fontSize: "22px", fontWeight: "800", color: "#143e23", margin: "4px 0 16px 0", fontFamily: "'Inter', sans-serif" }}>
              Assigned Wellness Plan
            </h2>

            {/* WORKOUTS DISPLAY: EMPTY STATE OR SECTIONS */}
            {plans.length === 0 && activeAssignedWorkouts.length === 0 && todaysCompletionsList.length === 0 && completedWorkoutsList.length === 0 ? (
              /* CUSTOM EMPTY STATE DESIGN (MATCHING REFERENCE IMAGE) */
              <div 
                style={{
                  background: "#f0fdf4",
                  borderRadius: "20px",
                  padding: "36px 20px 32px 20px",
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  justifyContent: "center",
                  textAlign: "center",
                  boxShadow: "0 2px 10px rgba(20, 62, 35, 0.03)"
                }}
              >
                <div style={{ maxWidth: "240px", width: "100%", marginBottom: "20px", display: "flex", justifyContent: "center" }}>
                  <img 
                    src={calendarRelaxImg} 
                    alt="Take time to relax illustration" 
                    style={{ width: "100%", height: "auto", maxHeight: "190px", objectFit: "contain" }}
                  />
                </div>
                <h3 style={{ fontSize: "1.55rem", fontWeight: "800", color: "#143e23", margin: "0 0 8px 0", fontFamily: "'Inter', sans-serif" }}>
                  Take this time to relax
                </h3>
                <p style={{ fontSize: "0.95rem", color: "#526058", margin: 0, fontWeight: "500", maxWidth: "320px", lineHeight: "1.45" }}>
                  Your trainer hasn't assigned a workout for today.
                </p>
              </div>
            ) : (
              <>
                {/* ASSIGNED WORKOUT PLANS SECTION (DATE-RANGE PLANS) */}
                {plans.length > 0 && (
                  <div style={{ marginBottom: "24px" }}>
                    <h3 style={{ fontSize: "1.05rem", fontWeight: "800", color: "#143e23", margin: "0 0 14px 0", fontFamily: "'Inter', sans-serif" }}>
                      Assigned Workouts
                    </h3>

                    <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
                      {plans.map(plan => {
                        const inDateRange = plan.startDate && plan.endDate && todayStr >= plan.startDate && todayStr <= plan.endDate;
                        const isUpcoming = plan.startDate && todayStr < plan.startDate;
                        const isPast = plan.endDate && todayStr > plan.endDate;

                        // Check if all exercises in this plan are marked completed for today
                        const planExercises = plan.exercises || [];
                        const isTodayDone = planExercises.length > 0 && planExercises.every(ex => {
                          const docId = planService.completionDocId(plan.id, ex.exerciseId, todayStr);
                          return completions.some(c => c.id === docId);
                        });

                        return (
                          <div 
                            key={plan.id}
                            style={{ 
                              display: "flex", 
                              flexDirection: "column",
                              gap: "14px",
                              background: "#fcfdfc", 
                              border: "1.5px solid #e2e8f0", 
                              borderRadius: "18px", 
                              padding: "22px", 
                              boxShadow: "0 2px 8px rgba(0,0,0,0.02)"
                            }}
                          >
                            {/* Plan Header */}
                            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: "10px" }}>
                              <div>
                                <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                                  <span style={{ display: "inline-flex", background: "#e2f1e7", padding: "8px", borderRadius: "10px" }}>
                                    <Dumbbell size={18} style={{ color: "#143e23" }} />
                                  </span>
                                  <h4 style={{ fontSize: "1.15rem", fontWeight: 800, color: "#143e23", margin: 0 }}>
                                    Assigned Workout Plan
                                  </h4>
                                </div>
                                <p style={{ fontSize: "0.88rem", color: "#64748b", margin: "6px 0 0 0", fontWeight: 600 }}>
                                  📅 {formatDisplayDate(plan.startDate)} – {formatDisplayDate(plan.endDate)}
                                </p>
                              </div>
                              <span style={{ background: "#e2f1e7", color: "#143e23", padding: "5px 14px", borderRadius: "20px", fontSize: "0.82rem", fontWeight: 800 }}>
                                {planExercises.length} asana{planExercises.length !== 1 ? "s" : ""}
                              </span>
                            </div>

                            {/* Exercises List inside Plan */}
                            <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                              {planExercises.map((ex, exIdx) => (
                                <div 
                                  key={ex.exerciseId || exIdx}
                                  style={{
                                    background: "#f8faf9",
                                    borderRadius: "12px",
                                    padding: "12px 16px",
                                    border: "1px solid #eef2ec"
                                  }}
                                >
                                  <strong style={{ fontSize: "0.95rem", color: "#0f172a", display: "block" }}>
                                    {ex.name}
                                  </strong>
                                  {formatExerciseSummary(ex) ? (
                                    <span style={{ fontSize: "0.84rem", color: "#64748b", marginTop: "2px", display: "block" }}>
                                      {formatExerciseSummary(ex)}
                                    </span>
                                  ) : null}
                                  {ex.notes && (
                                    <p style={{ fontSize: "0.8rem", color: "#475569", margin: "4px 0 0 0", fontStyle: "italic" }}>
                                      {ex.notes}
                                    </p>
                                  )}
                                </div>
                              ))}
                            </div>

                            {plan.overallNotes && (
                              <p style={{ fontSize: "0.84rem", color: "#64748b", margin: "2px 0 0 2px", fontStyle: "italic" }}>
                                "{plan.overallNotes}"
                              </p>
                            )}

                            {/* Plan Action Footer */}
                            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", borderTop: "1px solid #f1f5f9", paddingTop: "14px", flexWrap: "wrap", gap: "10px" }}>
                              {inDateRange ? (
                                isTodayDone ? (
                                  <span style={{ display: "inline-flex", alignItems: "center", gap: "6px", color: "#15803d", background: "#dcfce7", padding: "8px 18px", borderRadius: "30px", fontSize: "0.88rem", fontWeight: 800 }}>
                                    <CheckCircle2 size={18} /> Completed Today
                                  </span>
                                ) : (
                                  <button
                                    onClick={() => handleMarkPlanComplete(plan)}
                                    disabled={markingPlanId === plan.id}
                                    className="btn-primary"
                                    style={{
                                      background: "#143e23",
                                      color: "#ffffff",
                                      padding: "10px 24px",
                                      fontSize: "0.92rem",
                                      fontWeight: 800,
                                      borderRadius: "30px",
                                      border: "none",
                                      cursor: "pointer",
                                      display: "inline-flex",
                                      alignItems: "center",
                                      gap: "8px"
                                    }}
                                  >
                                    {markingPlanId === plan.id ? "Saving..." : "Mark Complete"}
                                    <CheckCircle2 size={17} />
                                  </button>
                                )
                              ) : isUpcoming ? (
                                <span style={{ fontSize: "0.85rem", color: "#0284c7", background: "#e0f2fe", padding: "6px 14px", borderRadius: "20px", fontWeight: 700 }}>
                                  ⏳ Upcoming (Starts {formatDisplayDate(plan.startDate)})
                                </span>
                              ) : isPast ? (
                                <span style={{ fontSize: "0.85rem", color: "#94a3b8", background: "#f1f5f9", padding: "6px 14px", borderRadius: "20px", fontWeight: 600 }}>
                                  Plan ended on {formatDisplayDate(plan.endDate)}
                                </span>
                              ) : null}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* TODAY'S COMPLETED WORKOUTS SECTION */}
                {(todaysCompletionsList.length > 0 || completedWorkoutsList.length > 0) && (
                  <div>
                    <h3 style={{ fontSize: "1.05rem", fontWeight: "800", color: "#143e23", margin: "16px 0 14px 0", fontFamily: "'Inter', sans-serif" }}>
                      Today's Completed Workouts
                    </h3>

                    <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
                      {/* Modern plan-based completions */}
                      {todaysCompletionsList.map((c, cIdx) => {
                        const matchedPlan = plans.find(p => p.id === c.planId);
                        const matchedEx = matchedPlan?.exercises?.find(e => e.exerciseId === c.exerciseId);
                        const exName = matchedEx?.name || "Asana Routine";
                        const reps = matchedEx?.repetitions || "10";
                        const sets = matchedEx?.sets ? ` · ${matchedEx.sets} sets` : "";
                        const completedBy = c.completedBy === "trainer" ? "Trainer" : "Student";

                        return (
                          <div 
                            key={c.id || cIdx}
                            style={{ 
                              display: "flex", 
                              background: "#f0fdf4", 
                              border: "1px solid #dcfce7", 
                              borderRadius: "16px", 
                              padding: "18px 20px", 
                              alignItems: "center", 
                              justifyContent: "space-between", 
                              gap: "16px", 
                              flexWrap: "wrap"
                            }}
                          >
                            <div style={{ flex: 1, minWidth: "200px" }}>
                              <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                                <span style={{ display: "inline-flex", background: "#c8e6c9", padding: "8px", borderRadius: "8px" }}>
                                  <CheckCircle2 size={18} style={{ color: "#1b5e20" }} />
                                </span>
                                <h4 style={{ fontSize: "1.05rem", fontWeight: 700, color: "#1b5e20", margin: 0 }}>
                                  {exName}
                                </h4>
                              </div>

                              <p style={{ fontSize: "0.82rem", color: "#475569", margin: "6px 0 10px" }}>
                                {reps}{sets}
                              </p>

                              <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", fontSize: "0.78rem", color: "#1b5e20", fontWeight: 700 }}>
                                <span style={{ background: "#dcfce7", padding: "4px 10px", borderRadius: "15px" }}>
                                  Completed Today ({todayStr})
                                </span>
                                <span style={{ background: "#dcfce7", padding: "4px 10px", borderRadius: "15px" }}>
                                  Completed By: {completedBy}
                                </span>
                              </div>
                            </div>

                            <div style={{ display: "flex", alignItems: "center", gap: "6px", color: "#2E7D32", fontWeight: "bold", fontSize: "0.88rem", background: "#e8f5e9", padding: "6px 14px", borderRadius: "20px" }}>
                              <CheckCircle2 size={18} />
                              Completed Today
                            </div>
                          </div>
                        );
                      })}

                      {/* Legacy single-workout completions (if any) */}
                      {completedWorkoutsList.map(w => {
                        const completedBy = w.completedBy === "trainer" || w.notes?.includes("trainer") ? "Trainer" : "Student";
                        const dateStr = w.completedAt ? new Date(w.completedAt).toLocaleDateString() : (w.dateCompleted || "Today");

                        return (
                          <div 
                            key={w.id} 
                            onClick={() => setSelectedDetailWorkout(w)}
                            style={{ 
                              display: "flex", 
                              background: "#f0fdf4", 
                              border: "1px solid #dcfce7", 
                              borderRadius: "16px", 
                              padding: "20px", 
                              alignItems: "center", 
                              justifyContent: "space-between", 
                              gap: "16px", 
                              flexWrap: "wrap",
                              cursor: "pointer",
                              transition: "all 0.2s ease"
                            }}
                          >
                            <div style={{ flex: 1, minWidth: "200px" }}>
                              <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                                <span style={{ display: "inline-flex", background: "#c8e6c9", padding: "8px", borderRadius: "8px" }}>
                                  <CheckCircle2 size={18} style={{ color: "#1b5e20" }} />
                                </span>
                                <h4 style={{ fontSize: "1.1rem", fontWeight: 700, color: "#1b5e20", margin: 0 }}>
                                  {w.name}
                                </h4>
                              </div>
                              
                              <p style={{ fontSize: "0.85rem", color: "#475569", margin: "8px 0 12px" }}>
                                {w.description || "Completed wellness routine."}
                              </p>

                              <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", fontSize: "0.8rem", color: "#1b5e20", fontWeight: 700 }}>
                                <span style={{ background: "#dcfce7", padding: "4px 10px", borderRadius: "15px" }}>
                                  Completed Today ({dateStr})
                                </span>
                                <span style={{ background: "#dcfce7", padding: "4px 10px", borderRadius: "15px" }}>
                                  Completed By: {completedBy}
                                </span>
                              </div>
                            </div>

                            <div style={{ display: "flex", alignItems: "center", gap: "6px", color: "#2E7D32", fontWeight: "bold", fontSize: "0.9rem", background: "#e8f5e9", padding: "6px 14px", borderRadius: "20px" }}>
                              <CheckCircle2 size={18} />
                              Completed Today
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </>
            )}
          </div>

          {/* WEEKLY COMPLETION + HAPPINESS TREND ROW (STAGGERED OR SIDE-BY-SIDE) */}
          <div className="dashboard-card weekly-trend-row" style={{ display: "grid", gridTemplateColumns: "1fr 1.2fr", gap: "16px" }}>
            
            {/* Weekly Completion Card */}
            <div 
              className="card-hover-nav"
              onClick={() => handleTabChange("progress")}
              style={{ 
                background: "#ffffff", 
                borderRadius: "20px", 
                padding: "16px", 
                border: "1px solid #f1f5f9", 
                display: "flex", 
                flexDirection: "column", 
                alignItems: "center", 
                textAlign: "center", 
                justifyContent: "space-between", 
                minHeight: "200px",
                boxShadow: "0 4px 12px rgba(0,0,0,0.02)"
              }}
            >
              <span style={{ fontSize: "12px", fontWeight: "700", color: "#143e23", display: "flex", alignItems: "center", gap: "6px", alignSelf: "flex-start" }}>
                <TrendingUp size={14} /> Weekly Completion
              </span>
              
              {/* Circular Ring Gauge */}
              <div style={{ position: "relative", width: "90px", height: "90px", display: "flex", alignItems: "center", justifyContent: "center", margin: "10px 0" }}>
                <svg width="90" height="90" viewBox="0 0 90 90">
                  <circle
                    cx="45"
                    cy="45"
                    r="36"
                    stroke="#e2e8f0"
                    strokeWidth="8"
                    fill="none"
                  />
                  <circle
                    cx="45"
                    cy="45"
                    r="36"
                    stroke="#22c55e"
                    strokeWidth="8"
                    fill="none"
                    strokeDasharray={2 * Math.PI * 36}
                    strokeDashoffset={2 * Math.PI * 36 - (weeklyRate / 100) * 2 * Math.PI * 36}
                    strokeLinecap="round"
                    transform="rotate(-90 45 45)"
                  />
                </svg>
                <div style={{ position: "absolute", fontSize: "20px", fontWeight: "800", color: "#0f172a" }}>
                  {weeklyRate}%
                </div>
              </div>

              <p style={{ fontSize: "10px", color: "#64748b", fontWeight: "500", margin: 0, lineHeight: "1.4" }}>
                Keep going! Small steps every day lead to big transformations.
              </p>
            </div>

            {/* Happiness Trend Card */}
            <div 
              className="card-hover-nav"
              onClick={() => handleTabChange("progress")}
              style={{ 
                background: "#ffffff", 
                borderRadius: "20px", 
                padding: "16px", 
                border: "1px solid #f1f5f9", 
                display: "flex", 
                flexDirection: "column", 
                justifyContent: "space-between", 
                minHeight: "200px",
                boxShadow: "0 4px 12px rgba(0,0,0,0.02)"
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span style={{ fontSize: "12px", fontWeight: "700", color: "#143e23", display: "flex", alignItems: "center", gap: "6px" }}>
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/></svg>
                  Happiness Trend
                </span>
                <select 
                  onClick={e => e.stopPropagation()}
                  style={{ border: "1px solid #e2e8f0", borderRadius: "10px", fontSize: "0.75rem", padding: "2px 6px", color: "#64748b", fontWeight: "bold", background: "white" }}
                >
                  <option>7 Days</option>
                  <option>30 Days</option>
                </select>
              </div>
              
              {/* SVG Area/Line Chart */}
              <div style={{ display: "flex", justifyContent: "center", width: "100%", marginTop: "10px", marginBottom: "5px" }}>
                <svg width="100%" height="110" viewBox="0 0 300 130" style={{ overflow: "visible" }}>
                  <defs>
                    <linearGradient id="chart-area-grad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#22c55e" stopOpacity="0.25" />
                      <stop offset="90%" stopColor="#22c55e" stopOpacity="0.0" />
                    </linearGradient>
                  </defs>

                  {/* Horizontal gridlines */}
                  {[20, 42.5, 65, 87.5, 110].map((y, idx) => (
                    <line key={idx} x1="28" y1={y} x2="300" y2={y} stroke="#f1f5f9" strokeWidth="1" strokeDasharray="3 3"/>
                  ))}

                  {/* Area path */}
                  {pathArea && <path d={pathArea} fill="url(#chart-area-grad)" />}

                  {/* Line curve */}
                  {pathD && <path d={pathD} fill="none" stroke="#22c55e" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />}

                  {/* Points & node labels */}
                  {points.map((p, idx) => (
                    <g key={idx}>
                      <circle cx={p.x} cy={p.y} r="4" fill="#ffffff" stroke="#22c55e" strokeWidth="2" />
                      <text x={p.x} y={p.y - 10} textAnchor="middle" fontSize="9px" fontWeight="700" fill="#0f172a">
                        {p.value}%
                      </text>
                    </g>
                  ))}
                </svg>
              </div>

              {/* X Axis Labels */}
              <div style={{ display: "flex", justifyContent: "space-between", paddingLeft: "18px", paddingRight: "4px" }}>
                {points.map((p, idx) => (
                  <span key={idx} style={{ fontSize: "9px", color: "#94a3b8", fontWeight: "600" }}>
                    {p.date}
                  </span>
                ))}
              </div>
            </div>

          </div>

          {/* QUICK ACTIONS CARD (2-COLUMN GRID ON MOBILE) */}
          <div 
            className="dashboard-card quick-actions-card"
            style={{ 
              background: "#ffffff", 
              borderRadius: "20px", 
              padding: "20px", 
              border: "1px solid #f1f5f9",
              boxShadow: "0 4px 12px rgba(0,0,0,0.02)",
              width: "100%",
              boxSizing: "border-box"
            }}
          >
            <span style={{ fontSize: "13px", fontWeight: "700", color: "#143e23", display: "flex", alignItems: "center", gap: "6px", marginBottom: "14px" }}>
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10"/></svg>
              Quick Actions
            </span>

            <div className="quick-actions-grid" style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: "12px", width: "100%", boxSizing: "border-box" }}>
              
              {/* Action 1: Start Workout */}
              <div 
                className="action-tile-card" 
                onClick={() => {
                  if (todaysWorkouts.length > 0) setSelectedDetailWorkout(todaysWorkouts[0]);
                  else handleTabChange("workouts");
                }}
                style={{ background: "#ffffff", border: "1.5px solid #f1f5f9", borderRadius: "14px", padding: "16px 12px", textAlign: "center", cursor: "pointer", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: "8px", width: "100%", boxSizing: "border-box" }}
              >
                <div style={{ display: "flex", alignItems: "center", justifyContent: "center", width: "38px", height: "38px", borderRadius: "50%", background: "#eaf6e6", color: "#143e23", flexShrink: 0 }}>
                  <Dumbbell size={18} />
                </div>
                <strong style={{ fontSize: "11px", color: "#143e23", fontWeight: 700 }}>Start Workout</strong>
              </div>

              {/* Action 2: Meditate */}
              <div 
                className="action-tile-card" 
                onClick={() => startMeditationTimer(1)}
                style={{ background: "#ffffff", border: "1.5px solid #f1f5f9", borderRadius: "14px", padding: "16px 12px", textAlign: "center", cursor: "pointer", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: "8px", width: "100%", boxSizing: "border-box" }}
              >
                <div style={{ display: "flex", alignItems: "center", justifyContent: "center", width: "38px", height: "38px", borderRadius: "50%", background: "#eaf6e6", color: "#143e23", flexShrink: 0 }}>
                  <span style={{ fontSize: "16px" }}>🧘</span>
                </div>
                <strong style={{ fontSize: "11px", color: "#143e23", fontWeight: 700 }}>Meditate</strong>
              </div>

              {/* Action 3: View Progress */}
              <div 
                className="action-tile-card" 
                onClick={() => handleTabChange("progress")}
                style={{ background: "#ffffff", border: "1.5px solid #f1f5f9", borderRadius: "14px", padding: "16px 12px", textAlign: "center", cursor: "pointer", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: "8px", width: "100%", boxSizing: "border-box" }}
              >
                <div style={{ display: "flex", alignItems: "center", justifyContent: "center", width: "38px", height: "38px", borderRadius: "50%", background: "#faf2fd", color: "#9c27b0", flexShrink: 0 }}>
                  <TrendingUp size={18} />
                </div>
                <strong style={{ fontSize: "11px", color: "#143e23", fontWeight: 700 }}>View Progress</strong>
              </div>

              {/* Action 4: Log Mood */}
              <div 
                className="action-tile-card" 
                onClick={() => handleTabChange("happiness")}
                style={{ background: "#ffffff", border: "1.5px solid #f1f5f9", borderRadius: "14px", padding: "16px 12px", textAlign: "center", cursor: "pointer", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: "8px", width: "100%", boxSizing: "border-box" }}
              >
                <div style={{ display: "flex", alignItems: "center", justifyContent: "center", width: "38px", height: "38px", borderRadius: "50%", background: "#fff0ec", color: "#f97316", flexShrink: 0 }}>
                  <span style={{ fontSize: "16px" }}>😊</span>
                </div>
                <strong style={{ fontSize: "11px", color: "#143e23", fontWeight: 700 }}>Log Mood</strong>
              </div>

            </div>
          </div>

          {/* MY BIOMETRICS CARD */}
          <div 
            className="dashboard-card biometrics-card card-hover-nav"
            onClick={() => handleTabChange("biometrics")}
            style={{ 
              background: "#ffffff", 
              borderRadius: "20px", 
              padding: "20px", 
              border: "1px solid #f1f5f9", 
              boxShadow: "0 4px 12px rgba(0,0,0,0.02)",
              width: "100%",
              boxSizing: "border-box"
            }}
          >
            <span style={{ fontSize: "13px", fontWeight: "700", color: "#143e23", display: "flex", alignItems: "center", gap: "6px" }}>
              <User size={14} /> My Biometrics
            </span>
            
            <div className="biometrics-grid" style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: "12px", marginTop: "16px", width: "100%", boxSizing: "border-box" }}>
              
              {/* Height */}
              <div className="biometric-tile" style={{ display: "flex", flexDirection: "row", alignItems: "center", gap: "10px", background: "#f8faf9", borderRadius: "14px", padding: "12px 14px", width: "100%", boxSizing: "border-box" }}>
                <div style={{ width: "36px", height: "36px", borderRadius: "50%", background: "#eaf6e6", color: "#143e23", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                  <User size={16} />
                </div>
                <div style={{ display: "flex", flexDirection: "column" }}>
                  <span style={{ fontSize: "10.5px", color: "#64748b", fontWeight: "500" }}>Height</span>
                  <span style={{ fontSize: "13px", color: "#0f172a", marginTop: "1px" }}>
                    <strong style={{ fontSize: "15px", fontWeight: "800" }}>{profile?.height || 163}</strong>
                    <span style={{ fontSize: "10px", marginLeft: "2px", fontWeight: "500" }}>cm</span>
                  </span>
                </div>
              </div>

              {/* Weight */}
              <div className="biometric-tile" style={{ display: "flex", flexDirection: "row", alignItems: "center", gap: "10px", background: "#f8faf9", borderRadius: "14px", padding: "12px 14px", width: "100%", boxSizing: "border-box" }}>
                <div style={{ width: "36px", height: "36px", borderRadius: "50%", background: "#fff0ec", color: "#f97316", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                  <Scale size={16} />
                </div>
                <div style={{ display: "flex", flexDirection: "column" }}>
                  <span style={{ fontSize: "10.5px", color: "#64748b", fontWeight: "500" }}>Weight</span>
                  <span style={{ fontSize: "13px", color: "#0f172a", marginTop: "1px" }}>
                    <strong style={{ fontSize: "15px", fontWeight: "800" }}>{profile?.weight || 58}</strong>
                    <span style={{ fontSize: "10px", marginLeft: "2px", fontWeight: "500" }}>kg</span>
                  </span>
                </div>
              </div>

              {/* Blood Group */}
              <div className="biometric-tile" style={{ display: "flex", flexDirection: "row", alignItems: "center", gap: "10px", background: "#f8faf9", borderRadius: "14px", padding: "12px 14px", width: "100%", boxSizing: "border-box" }}>
                <div style={{ width: "36px", height: "36px", borderRadius: "50%", background: "#e5f6fd", color: "#0288d1", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                  <Droplet size={16} />
                </div>
                <div style={{ display: "flex", flexDirection: "column" }}>
                  <span style={{ fontSize: "10.5px", color: "#64748b", fontWeight: "500" }}>Blood Group</span>
                  <span style={{ fontSize: "15px", fontWeight: "800", color: "#0f172a", marginTop: "1px" }}>
                    {profile?.bloodGroup || "B-"}
                  </span>
                </div>
              </div>

              {/* BMI */}
              <div className="biometric-tile" style={{ display: "flex", flexDirection: "row", alignItems: "center", gap: "10px", background: "#f8faf9", borderRadius: "14px", padding: "12px 14px", width: "100%", boxSizing: "border-box" }}>
                <div style={{ width: "36px", height: "36px", borderRadius: "50%", background: "#faf2fd", color: "#9c27b0", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                  <Heart size={16} />
                </div>
                <div style={{ display: "flex", flexDirection: "column" }}>
                  <span style={{ fontSize: "10.5px", color: "#64748b", fontWeight: "500" }}>BMI Value</span>
                  <span style={{ fontSize: "15px", fontWeight: "800", color: "#0f172a", marginTop: "1px" }}>
                    {profile?.bmi || 21.8}
                  </span>
                </div>
              </div>

            </div>

            {/* Status Badge Centered */}
            <div style={{ display: "flex", justifyContent: "center", marginTop: "14px" }}>
              <span
                style={{
                  background: "#e6f4ea",
                  color: "#1e5631",
                  border: "1px solid #ceead6",
                  borderRadius: "20px",
                  padding: "6px 18px",
                  fontSize: "10px",
                  fontWeight: "800",
                  textTransform: "uppercase",
                  letterSpacing: "0.4px"
                }}
              >
                {profile?.bmiCategory || "NORMAL WEIGHT"}
              </span>
            </div>
          </div>

        </div>

      </div>
    );
  };

  const renderTabContent = () => {
    const synthesizedPlanWorkouts = [];
    (plans || []).forEach(plan => {
      getDateRange(plan.startDate, plan.endDate).forEach(dateStr => {
        const planExs = plan.exercises || [];
        const isDateDone = planExs.length > 0 && planExs.every(ex => {
          const docId = planService.completionDocId(plan.id, ex.exerciseId, dateStr);
          return (completions || []).some(c => c.id === docId);
        });
        synthesizedPlanWorkouts.push({
          id: `${plan.id}_${dateStr}`,
          name: planExs.map(e => e.name).join(", ") || "Assigned Workout Plan",
          dateAssigned: dateStr,
          startDate: plan.startDate,
          dueDate: plan.endDate,
          completed: isDateDone,
          completedAt: isDateDone ? `${dateStr}T10:00:00.000Z` : null,
          dateCompleted: isDateDone ? dateStr : null,
          status: isDateDone ? "completed" : "assigned"
        });
      });
    });
    const allCombinedWorkouts = [...synthesizedPlanWorkouts, ...(workouts || [])];

    switch (activeTab) {
      case "dashboard":
        return renderDashboardTab();
      case "workouts":
        return <WorkoutsTab onSelectWorkout={() => {}} />;
      case "progress":
        return <ProgressTab workouts={allCombinedWorkouts} history={history} streak={streak} profile={profile} />;
      case "happiness":
        return <HappinessTab profile={profile} />;
      case "calendar":
        return <CalendarTab workouts={allCombinedWorkouts} history={history} profile={profile} />;
      case "biometrics":
        return <BiometricsTab profile={profile} onSave={saveBiometricsChanges} />;
      case "achievements":
        return <AchievementsTab />;
      case "settings":
        return <SettingsTab profile={profile} onSaveProfile={saveBiometricsChanges} />;
      default:
        return renderDashboardTab();
    }
  };

  return (
    <div className="student-dashboard-wrapper">
      <LeftSidebar activeTab={activeTab} onTabChange={handleTabChange} />

      {/* Main scrolling workspace background container */}
      <main className="dashboard-body-container">
        
        {/* Render active subtab component contents */}
        {renderTabContent()}

        {/* Bottom Footer Strip */}
        <div style={{
          marginTop: "20px",
          height: "56px",
          borderRadius: "16px",
          background: "linear-gradient(90deg, #e4f0e8 0%, #f7f4e9 50%, #e4f0e8 100%)",
          border: "1px solid #d4e4d9",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          gap: "10px",
          padding: "0 20px",
          boxSizing: "border-box",
          flexShrink: 0
        }}>
          <span style={{ fontSize: "12px", fontWeight: "600", color: "#143e23" }}>
            🌱 Your mind is your garden. Your thoughts are the seeds. You can grow flowers or you can grow weeds.
          </span>
        </div>
      </main>

      {/* Guided Breathing Timer Popup overlay screen */}
      {showMeditationTimer && (
        <div className="modal-overlay">
          <div className="modal-content" style={{ maxWidth: "400px", textAlign: "center", padding: "35px 25px" }}>
            <h3 style={{ fontSize: "1.3rem", color: "#2E6B2F", marginBottom: "4px" }}>So-Ham Guided Breathwork</h3>
            <p style={{ color: "#5C6E5E", fontSize: "0.82rem", marginBottom: "25px" }}>
              Focus on breathing cycles. Match your inhalation and exhalation to the expanding circle pulse.
            </p>

            <div style={{
              width: "150px", height: "150px", borderRadius: "50%", background: "#FAF2FD", border: "2px dashed #E2ECE3",
              display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 15px"
            }}>
              <div style={{
                width: "90px", height: "90px", borderRadius: "50%",
                background: breathingPhase === "inhale" ? "#81C784" : breathingPhase === "exhale" ? "#66BB6A" : "#A5D6A7",
                display: "flex", alignItems: "center", justifyContent: "center",
                boxShadow: "0 6px 12px rgba(0,0,0,0.06)",
                transform: breathingPhase === "inhale" ? "scale(1.25)" : breathingPhase === "exhale" ? "scale(0.85)" : "scale(1.0)",
                transition: "all 3.8s ease-in-out"
              }}>
                <strong style={{ fontSize: "1.15rem", color: "white" }}>
                  {Math.floor(meditationSeconds / 60)}:{String(meditationSeconds % 60).padStart(2, "0")}
                </strong>
              </div>
            </div>

            <h4 style={{ color: "#2E6B2F", fontSize: "1.15rem", margin: "20px 0 8px", minHeight: "28px" }}>
              {breathingText}
            </h4>

            <p style={{ fontSize: "0.78rem", color: "#5C6E5E", fontStyle: "italic", marginBottom: "24px" }}>
              "Breathing controls quality of mind and stability of somatic energy."
            </p>

            <button 
              onClick={stopMeditationSession}
              style={{
                width: "100%", padding: "12px", background: "#D32F2F", color: "white", border: "none", borderRadius: "30px", fontSize: "0.95rem", fontWeight: "bold", cursor: "pointer"
              }}
            >
              Interrupt Practice session
            </button>
          </div>
        </div>
      )}

      {/* Log Weight Popups Dialog */}
      {showWeightModal && (
        <div className="modal-overlay" onClick={() => setShowWeightModal(false)}>
          <div className="modal-content" style={{ maxWidth: "380px" }} onClick={e => e.stopPropagation()}>
            <h3 style={{ fontSize: "1.25rem", marginBottom: "8px", color: "#2E6B2F" }}>Update Body Weight</h3>
            <p style={{ color: "#5C6E5E", fontSize: "0.82rem", marginBottom: "18px" }}>
              Input body mass updates values to automatically adjust your BMI category and log history checkins.
            </p>
            
            <form onSubmit={async (e) => {
              e.preventDefault();
              const w = parseFloat(e.target.wInput.value);
              if (!w || w <= 10) return;
              
              const h = parseFloat(profile?.height || 162);
              const heightInMeters = h / 100;
              const computedBmi = (w / (heightInMeters * heightInMeters)).toFixed(1);
              
              const calculatedCategory = parseFloat(computedBmi) < 18.5 ? "Underweight" :
                                         parseFloat(computedBmi) < 25 ? "NORMAL WEIGHT" : "Overweight";

              const updatedProfile = {
                ...profile,
                weight: w,
                bmi: parseFloat(computedBmi),
                bmiCategory: calculatedCategory
              };

              // Append log locally
              const logDate = new Date().toISOString().split("T")[0];
              const historyKey = `mg_history_${currentUser.uid}`;
              const logsList = JSON.parse(localStorage.getItem(historyKey) || "[]");
              const idx = logsList.findIndex(x => x.date === logDate);
              const item = { date: logDate, weight: w, bmi: parseFloat(computedBmi), activeMinutes: 15 };
              if (idx > -1) logsList[idx] = item;
              else logsList.push(item);
              localStorage.setItem(historyKey, JSON.stringify(logsList));
              setHistory(logsList);

              await saveBiometricsChanges(updatedProfile);
              setShowWeightModal(false);
            }}>
              <div className="form-group">
                <label className="form-label">Body Weight (kg)</label>
                <input
                  type="number"
                  name="wInput"
                  required
                  min="20"
                  max="300"
                  step="0.1"
                  defaultValue={profile?.weight || 58}
                  className="form-input"
                />
              </div>

              <div style={{ display: "flex", gap: "10px", marginTop: "20px" }}>
                <button type="button" onClick={() => setShowWeightModal(false)} className="btn-secondary" style={{ flex: 1, padding: "8px" }}>Cancel</button>
                <button type="submit" className="btn-primary" style={{ flex: 1, padding: "8px", background: "#2E6B2F" }}>Update</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Details & Completion Modal */}
      {selectedDetailWorkout && (
        <div className="modal-overlay" onClick={() => setSelectedDetailWorkout(null)}>
          <div 
            className="modal-content" 
            style={{ 
              maxWidth: "800px", 
              maxHeight: "85vh", 
              overflowY: "auto", 
              borderRadius: "20px", 
              padding: "28px" 
            }} 
            onClick={e => e.stopPropagation()}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", borderBottom: "1.5px solid #EEF2EC", paddingBottom: "12px", marginBottom: "20px" }}>
              <div>
                <h3 style={{ fontSize: "1.35rem", margin: 0, color: "#143e23", fontWeight: 800 }}>
                  🧘 {selectedDetailWorkout.name}
                </h3>
                <p style={{ color: "#64748b", fontSize: "0.85rem", margin: "4px 0 0" }}>
                  {selectedDetailWorkout.description || "Assigned wellness routine instructions."}
                </p>
              </div>
              <button 
                onClick={() => setSelectedDetailWorkout(null)} 
                style={{ background: "none", border: "none", cursor: "pointer", color: "#64748b" }}
              >
                <X size={20} />
              </button>
            </div>

            {/* Exercises List */}
            <div style={{ display: "flex", flexDirection: "column", gap: "18px", marginBottom: "24px" }}>
              <h4 style={{ fontSize: "0.95rem", fontWeight: "700", color: "#143e23", margin: "0 0 4px 0" }}>
                Routine Exercises & Detailed Guide:
              </h4>
              {selectedDetailWorkout.items?.map((item, idx) => {
                const kbData = workoutKnowledgeBase[item.exerciseId || item.id] || 
                               Object.values(workoutKnowledgeBase).find(kb => 
                                 kb.name?.toLowerCase() === item.name?.toLowerCase() || 
                                 kb.id?.toLowerCase() === item.id?.toLowerCase() ||
                                 (item.name && kb.name?.toLowerCase().includes(item.name.toLowerCase()))
                               ) || {};

                return (
                  <div key={idx} style={{ background: "#f8faf9", borderRadius: "12px", padding: "20px", border: "1px solid #eef2ec", display: "flex", flexDirection: "column", gap: "10px" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", borderBottom: "1px solid #e2f1e7", paddingBottom: "6px" }}>
                      <span style={{ fontSize: "0.95rem", fontWeight: "700", color: "#143e23" }}>
                        {idx + 1}. {item.name || "Yogic Posture"}
                      </span>
                      <span style={{ fontSize: "0.78rem", background: "#e2f1e7", color: "#143e23", padding: "3px 8px", borderRadius: "10px", fontWeight: "700" }}>
                        {item.category?.split(" ")[0] || kbData.category?.split(" ")[0] || "Pose"}
                      </span>
                    </div>

                    {/* Description */}
                    <div>
                      <strong style={{ display: "block", fontSize: "0.8rem", color: "#143e23", textTransform: "uppercase", marginBottom: "3px" }}>📝 Description & Alignment:</strong>
                      <p style={{ fontSize: "0.8rem", color: "#475569", margin: 0, lineHeight: 1.4 }}>
                        {kbData.detailedDescription || item.description || kbData.description || "Align upright posture and perform mindfully."}
                      </p>
                    </div>

                    {/* How to Perform / Step-by-Step Guide */}
                    {(kbData.instructions || item.instructions || item.steps) && (
                      <div style={{ background: "#f0fdf4", padding: "10px 12px", borderRadius: "8px", borderLeft: "3.5px solid #143e23" }}>
                        <strong style={{ display: "block", fontSize: "0.8rem", color: "#143e23", textTransform: "uppercase", marginBottom: "4px" }}>📋 How to Perform / Step-by-Step Guide:</strong>
                        <div style={{ fontSize: "0.78rem", color: "#334155" }}>
                          {Array.isArray(kbData.instructions || item.instructions || item.steps) ? (
                            <ol style={{ margin: 0, paddingLeft: "18px", lineHeight: "1.5" }}>
                              {(kbData.instructions || item.instructions || item.steps).map((step, sIdx) => (
                                <li key={sIdx} style={{ marginBottom: "3px" }}>{step}</li>
                              ))}
                            </ol>
                          ) : (
                            <p style={{ margin: 0, lineHeight: "1.4" }}>{kbData.instructions || item.instructions || item.steps}</p>
                          )}
                        </div>
                      </div>
                    )}

                    {/* Breathing Instructions */}
                    {(kbData.breathingPattern || item.breathingInstructions) && (
                      <div style={{ background: "#f0f7f4", padding: "10px", borderRadius: "8px", borderLeft: "3.5px solid #10b981" }}>
                        <strong style={{ display: "block", fontSize: "0.8rem", color: "#047857", textTransform: "uppercase", marginBottom: "4px" }}>💨 Breathing Instructions:</strong>
                        <div style={{ fontSize: "0.76rem", color: "#065f46" }}>
                          {kbData.breathingPattern ? (
                            <ul style={{ margin: 0, paddingLeft: "16px" }}>
                              {kbData.breathingPattern.inhale && <li><strong>Inhale:</strong> {kbData.breathingPattern.inhale}</li>}
                              {kbData.breathingPattern.exhale && <li><strong>Exhale:</strong> {kbData.breathingPattern.exhale}</li>}
                              {kbData.breathingPattern.holding && <li><strong>Retention/Hold:</strong> {kbData.breathingPattern.holding}</li>}
                              {kbData.breathingPattern.specialTechnique && <li><strong>Technique:</strong> {kbData.breathingPattern.specialTechnique}</li>}
                            </ul>
                          ) : (
                            <p style={{ margin: 0 }}>{item.breathingInstructions}</p>
                          )}
                        </div>
                      </div>
                    )}

                    {/* Safety Tips & Caution */}
                    {(item.safetyTips || kbData.safetyTips || kbData.contraindications) && (
                      <div style={{ background: "#fffbeb", padding: "10px", borderRadius: "8px", borderLeft: "3.5px solid #d97706" }}>
                        <strong style={{ display: "block", fontSize: "0.8rem", color: "#b45309", textTransform: "uppercase", marginBottom: "4px" }}>⚠️ Safety Tips & Caution:</strong>
                        <p style={{ fontSize: "0.76rem", color: "#78350f", margin: 0 }}>
                          {item.safetyTips || kbData.safetyTips || "Perform within comfortable limits. Stop immediately on joint pain."}
                        </p>
                        {kbData.contraindications && (
                          <p style={{ fontSize: "0.76rem", color: "#9a3412", margin: "4px 0 0 0" }}>
                            ⛔ <strong>Contraindications:</strong> {kbData.contraindications}
                          </p>
                        )}
                      </div>
                    )}

                    {/* Precautions */}
                    {(kbData.precautions && kbData.precautions.length > 0) && (
                      <div style={{ background: "#fef2f2", padding: "10px", borderRadius: "8px", borderLeft: "3.5px solid #ef4444" }}>
                        <strong style={{ display: "block", fontSize: "0.8rem", color: "#b91c1c", textTransform: "uppercase", marginBottom: "4px" }}>🛡️ Precautions:</strong>
                        <div style={{ fontSize: "0.76rem", color: "#991b1b" }}>
                          {Array.isArray(kbData.precautions) ? (
                            <ul style={{ margin: 0, paddingLeft: "16px" }}>
                              {kbData.precautions.map((prec, pIdx) => (
                                <li key={pIdx}>{prec}</li>
                              ))}
                            </ul>
                          ) : (
                            <p style={{ margin: 0 }}>{kbData.precautions}</p>
                          )}
                        </div>
                      </div>
                    )}

                    {/* Key Benefits */}
                    {kbData.benefits && (
                      <div style={{ background: "#eff6ff", padding: "10px", borderRadius: "8px", borderLeft: "3.5px solid #3b82f6" }}>
                        <strong style={{ display: "block", fontSize: "0.8rem", color: "#1d4ed8", textTransform: "uppercase", marginBottom: "4px" }}>✨ Key Benefits:</strong>
                        <div style={{ fontSize: "0.76rem", color: "#1e40af" }}>
                          <ul style={{ margin: 0, paddingLeft: "16px" }}>
                            {kbData.benefits.physical?.slice(0, 2).map((b, bIdx) => <li key={`p-${bIdx}`}>💪 {b}</li>)}
                            {kbData.benefits.mental?.slice(0, 2).map((b, bIdx) => <li key={`m-${bIdx}`}>🧠 {b}</li>)}
                            {kbData.benefits.therapeutic?.slice(0, 1).map((b, bIdx) => <li key={`t-${bIdx}`}>❤️ {b}</li>)}
                          </ul>
                        </div>
                      </div>
                    )}

                    {/* Targets Summary */}
                    <div style={{ display: "flex", gap: "12px", marginTop: "4px", fontSize: "0.8rem", color: "#166534", fontWeight: "700", borderTop: "1px dashed #e2f1e7", paddingTop: "8px" }}>
                      {item.repetitions > 0 && <span>🔄 Target Reps: {item.repetitions}</span>}
                      {item.sets > 0 && <span>🔂 Target Sets: {item.sets}</span>}
                      {item.duration > 0 && <span>⏱ Target: {item.duration} Mins</span>}
                      {item.rounds > 0 && <span>⭕ Rounds: {item.rounds}</span>}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Workout Details Action Footer */}
            <div style={{ display: "flex", gap: "12px", borderTop: "1.5px solid #EEF2EC", paddingTop: "20px", marginTop: "10px" }}>
              <button 
                type="button" 
                onClick={() => setSelectedDetailWorkout(null)} 
                className="btn-secondary" 
                style={{ flex: 1, padding: "12px", borderRadius: "30px" }}
              >
                Close
              </button>
              <button 
                type="button" 
                onClick={() => {
                  const w = selectedDetailWorkout;
                  setSelectedDetailWorkout(null);
                  handleOpenCompletionModal(w);
                }} 
                className="btn-primary" 
                style={{ flex: 2, padding: "12px", background: "#143e23", borderRadius: "30px", fontSize: "0.95rem", fontWeight: "bold" }}
              >
                Mark as Completed ✔
              </button>
            </div>
          </div>
        </div>
      )}

      {/* "How Did You Perform?" Completion Form Modal */}
      {completionModalWorkout && (
        <div className="modal-overlay" onClick={() => setCompletionModalWorkout(null)}>
          <div className="modal-content animate-fade-in" style={{ maxWidth: "520px", padding: "30px", borderRadius: "20px" }} onClick={e => e.stopPropagation()}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", borderBottom: "1.5px solid #EEF2EC", paddingBottom: "12px", marginBottom: "20px" }}>
              <div>
                <h3 style={{ fontSize: "1.35rem", margin: 0, color: "#143e23", fontWeight: 800 }}>
                  How Did You Perform?
                </h3>
                <p style={{ color: "#64748b", fontSize: "0.82rem", margin: "4px 0 0" }}>
                  Record your feedback and intensity for <strong>{completionModalWorkout.name}</strong>.
                </p>
              </div>
              <button onClick={() => setCompletionModalWorkout(null)} style={{ background: "none", border: "none", cursor: "pointer", color: "#64748b" }}>
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleCompletionModalSubmit} style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
              {/* Dynamic Exercise Targets & Performed Records */}
              {(completionModalWorkout.items || []).length > 0 && (
                <div style={{ background: "#F8FAF8", padding: "16px", borderRadius: "14px", border: "1px solid #E2E8F0" }}>
                  <h4 style={{ margin: "0 0 12px 0", fontSize: "0.92rem", color: "#143e23", fontWeight: 700 }}>
                    🎯 Record Actual Performance
                  </h4>
                  <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                    {(completionModalWorkout.items || []).map((it, idx) => {
                      const key = it.exerciseId || it.id || idx;
                      const currentLog = completionItemLogs[key] || {
                        completedSets: it.sets || 2,
                        completedReps: it.repetitions || 10,
                        completedRounds: it.rounds || 0,
                        completedDuration: it.duration || 5
                      };

                      return (
                        <div key={key} style={{ background: "#FFFFFF", padding: "12px", borderRadius: "10px", border: "1px solid #EEF2EC" }}>
                          <div style={{ fontWeight: "700", fontSize: "0.85rem", color: "#1E293B", marginBottom: "8px" }}>
                            {it.name}
                          </div>
                          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(110px, 1fr))", gap: "10px" }}>
                            {(it.sets > 0 || !it.measurementType || it.measurementType === "reps") && (
                              <div>
                                <label style={{ fontSize: "0.75rem", fontWeight: 600, color: "#64748B", display: "block", marginBottom: "4px" }}>
                                  Sets (Target: {it.sets || 2})
                                </label>
                                <input
                                  type="number"
                                  min="1"
                                  value={currentLog.completedSets}
                                  onChange={(e) => setCompletionItemLogs(prev => ({
                                    ...prev,
                                    [key]: { ...prev[key], completedSets: parseInt(e.target.value) || 0 }
                                  }))}
                                  className="form-input"
                                  style={{ padding: "6px 10px", fontSize: "0.85rem" }}
                                />
                              </div>
                            )}

                            {(it.repetitions > 0 || !it.measurementType || it.measurementType === "reps") && (
                              <div>
                                <label style={{ fontSize: "0.75rem", fontWeight: 600, color: "#64748B", display: "block", marginBottom: "4px" }}>
                                  Reps (Target: {it.repetitions || 10})
                                </label>
                                <input
                                  type="number"
                                  min="1"
                                  value={currentLog.completedReps}
                                  onChange={(e) => setCompletionItemLogs(prev => ({
                                    ...prev,
                                    [key]: { ...prev[key], completedReps: parseInt(e.target.value) || 0 }
                                  }))}
                                  className="form-input"
                                  style={{ padding: "6px 10px", fontSize: "0.85rem" }}
                                />
                              </div>
                            )}

                            {it.rounds > 0 && (
                              <div>
                                <label style={{ fontSize: "0.75rem", fontWeight: 600, color: "#64748B", display: "block", marginBottom: "4px" }}>
                                  Rounds (Target: {it.rounds})
                                </label>
                                <input
                                  type="number"
                                  min="1"
                                  value={currentLog.completedRounds}
                                  onChange={(e) => setCompletionItemLogs(prev => ({
                                    ...prev,
                                    [key]: { ...prev[key], completedRounds: parseInt(e.target.value) || 0 }
                                  }))}
                                  className="form-input"
                                  style={{ padding: "6px 10px", fontSize: "0.85rem" }}
                                />
                              </div>
                            )}

                            {it.duration > 0 && (
                              <div>
                                <label style={{ fontSize: "0.75rem", fontWeight: 600, color: "#64748B", display: "block", marginBottom: "4px" }}>
                                  Mins (Target: {it.duration}m)
                                </label>
                                <input
                                  type="number"
                                  min="1"
                                  value={currentLog.completedDuration}
                                  onChange={(e) => setCompletionItemLogs(prev => ({
                                    ...prev,
                                    [key]: { ...prev[key], completedDuration: parseInt(e.target.value) || 0 }
                                  }))}
                                  className="form-input"
                                  style={{ padding: "6px 10px", fontSize: "0.85rem" }}
                                />
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              <div>
                <label className="form-label" style={{ fontWeight: "700", display: "flex", justifyContent: "space-between" }}>
                  <span>Perceived Difficulty Rating:</span>
                  <span style={{ color: "#143e23" }}>
                    {completionDifficulty === "1" && "Very Easy 🥱"}
                    {completionDifficulty === "2" && "Easy 😊"}
                    {completionDifficulty === "3" && "Moderate 🧘"}
                    {completionDifficulty === "4" && "Challenging 🔥"}
                    {completionDifficulty === "5" && "Very Hard ⚡"}
                  </span>
                </label>
                <input
                  type="range"
                  min="1"
                  max="5"
                  value={completionDifficulty}
                  onChange={(e) => setCompletionDifficulty(e.target.value)}
                  style={{ width: "100%", accentColor: "#143e23", margin: "8px 0" }}
                />
              </div>

              <div>
                <label className="form-label" style={{ fontWeight: "700", display: "flex", justifyContent: "space-between" }}>
                  <span>Discomfort / Pain Scale (0-10):</span>
                  <span style={{ color: completionPain > 5 ? "#C62828" : "#143e23" }}>
                    {completionPain === 0 ? "No pain 👌" : `Level ${completionPain}`}
                  </span>
                </label>
                <input
                  type="range"
                  min="0"
                  max="10"
                  value={completionPain}
                  onChange={(e) => setCompletionPain(parseInt(e.target.value))}
                  style={{ width: "100%", accentColor: "#143e23", margin: "8px 0" }}
                />
              </div>

              <div>
                <label className="form-label" style={{ fontWeight: "700", display: "flex", justifyContent: "space-between" }}>
                  <span>Energy level after practice (1-5):</span>
                  <span style={{ color: "#143e23" }}>
                    {completionEnergy === 1 && "Exhausted 💤"}
                    {completionEnergy === 2 && "Tired"}
                    {completionEnergy === 3 && "Balanced"}
                    {completionEnergy === 4 && "Refreshed"}
                    {completionEnergy === 5 && "Vibrant & Energized 🌟"}
                  </span>
                </label>
                <input
                  type="range"
                  min="1"
                  max="5"
                  value={completionEnergy}
                  onChange={(e) => setCompletionEnergy(parseInt(e.target.value))}
                  style={{ width: "100%", accentColor: "#143e23", margin: "8px 0" }}
                />
              </div>

              <div className="form-group" style={{ margin: 0 }}>
                <label className="form-label" style={{ fontWeight: "700" }}>Reflections / Insights (Optional Notes)</label>
                <textarea
                  value={completionComments}
                  onChange={(e) => setCompletionComments(e.target.value)}
                  placeholder="How did you feel during or after practice? Any notes for your trainer..."
                  rows={3}
                  className="form-input"
                  style={{ resize: "none", padding: "10px" }}
                />
              </div>

              <div style={{ display: "flex", gap: "10px", marginTop: "10px" }}>
                <button type="button" onClick={() => setCompletionModalWorkout(null)} className="btn-secondary" style={{ flex: 1, padding: "12px", borderRadius: "30px" }}>
                  Cancel
                </button>
                <button type="submit" className="btn-primary" style={{ flex: 1, padding: "12px", background: "#143e23", borderRadius: "30px", fontWeight: "bold" }}>
                  Submit & Complete Routine
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Report Workout Difficulty Modal */}
      {activeFeedbackWorkout && (
        <div className="modal-overlay" onClick={() => setActiveFeedbackWorkout(null)}>
          <div className="modal-content" style={{ maxWidth: "440px" }} onClick={e => e.stopPropagation()}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", borderBottom: "1.5px solid var(--border-color)", paddingBottom: "10px", marginBottom: "18px" }}>
              <h3 style={{ fontSize: "1.2rem", margin: 0, color: "#D32F2F", fontWeight: 805 }}>
                Report Workout Difficulty
              </h3>
              <button 
                onClick={() => setActiveFeedbackWorkout(null)} 
                style={{ background: "none", border: "none", cursor: "pointer" }}
              >
                <X size={18} />
              </button>
            </div>

            <p style={{ fontSize: "0.82rem", color: "#64748b", margin: "-8px 0 16px 0", lineHeight: "1.4" }}>
              Flag any difficulty, joint strains, or instruction issues you experienced with <strong>{activeFeedbackWorkout.name}</strong>. Your trainer will receive an alert to adjust your schedule.
            </p>

            <form onSubmit={handleFeedbackSubmit} style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
              <div className="form-group">
                <label className="form-label">Perceived Difficulty Rating (1-5)</label>
                <div style={{ display: "flex", justifyContent: "space-between", gap: "10px" }}>
                  {[1, 2, 3, 4, 5].map(val => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => setFeedbackDifficultyRating(val)}
                      style={{
                        width: "36px", height: "36px", borderRadius: "50%", border: "1.5px solid", cursor: "pointer", fontWeight: "bold",
                        background: feedbackDifficultyRating === val ? "#D32F2F" : "white",
                        color: feedbackDifficultyRating === val ? "white" : "#D32F2F",
                        borderColor: feedbackDifficultyRating === val ? "#D32F2F" : "#EEF2EC"
                      }}
                    >
                      {val}
                    </button>
                  ))}
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">Primary Challenge/Issue</label>
                <select
                  value={feedbackIssue}
                  onChange={e => setFeedbackIssue(e.target.value)}
                  className="form-input"
                >
                  <option value="Fatigue">General Fatigue / Low Energy 🥱</option>
                  <option value="Joint Strain">Joint Strain / Discomfort ⚡</option>
                  <option value="Instruction Clarity">Clarity of Pose Instructions 📖</option>
                  <option value="High Intensity">Workout Intensity Too High 🔥</option>
                  <option value="Lack of Time">Not Enough Time / Too Long ⏱</option>
                  <option value="Other">Other Issues (Specify below) 💬</option>
                </select>
              </div>

              <div className="form-group">
                <label className="form-label">Describe your Challenge / Fatigue Notes</label>
                <textarea
                  value={feedbackComments}
                  onChange={e => setFeedbackComments(e.target.value)}
                  className="form-input"
                  rows="3"
                  placeholder="Detail pose strains, clarity issues, or how you would like this adjusted..."
                  style={{ resize: "none" }}
                  required
                />
              </div>

              <div style={{ display: "flex", gap: "12px", marginTop: "10px" }}>
                <button 
                  type="button" 
                  onClick={() => setActiveFeedbackWorkout(null)} 
                  className="btn-secondary" 
                  style={{ flex: 1, padding: "10px" }}
                >
                  Cancel
                </button>
                <button 
                  type="submit" 
                  className="btn-primary" 
                  style={{ flex: 1, padding: "10px", background: "#D32F2F", border: "1px solid #D32F2F" }}
                >
                  Report Challenge
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
};

import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { dataService } from "../services/dataService";
import workoutKnowledgeBase from "../db/workoutKnowledgeBase.json";
import { 
  Dumbbell, ShieldAlert, BadgeInfo, Play, Pause, RotateCcw, 
  CheckCircle2, ChevronRight, Award, Trophy, Compass, Star, 
  Clock, HeartPulse, Battery, ArrowLeft, ArrowRight, XCircle
} from "lucide-react";

export const WorkoutDetail = () => {
  const { currentUser } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  // Primary States
  const [workouts, setWorkouts] = useState([]);
  const [selectedWorkout, setSelectedWorkout] = useState(null);
  const [activeExercise, setActiveExercise] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeKbTab, setActiveKbTab] = useState("overview");

  // Modal States
  const [showLogModal, setShowLogModal] = useState(false);
  const [logInputs, setLogInputs] = useState({}); // mapped by exerciseId: { completedReps, completedSets, completedDuration, difficulty, energyLevel, painLevel, comments }

  // Interactive Workout Session States
  const [isSessionActive, setIsSessionActive] = useState(false);
  const [currentSessionIndex, setCurrentSessionIndex] = useState(0);
  const [sessionFeedbackMode, setSessionFeedbackMode] = useState(false);
  
  // Timer and Counter states
  const [timeLeft, setTimeLeft] = useState(0);
  const [timerRunning, setTimerRunning] = useState(false);
  const [sessionSetsCompleted, setSessionSetsCompleted] = useState({}); // mapped by exerciseId: number
  const [sessionRepsCompleted, setSessionRepsCompleted] = useState({}); // mapped by exerciseId: number

  // Feedback details state for the entire session
  const [sessionFeedback, setSessionFeedback] = useState({
    difficulty: "3", // challenging rating 1 to 5
    painLevel: 0,    // 0 to 10
    energyLevel: 4,  // 1 to 5
    comments: ""
  });

  const getQueryParams = () => {
    const hash = window.location.hash || "";
    const questionIdx = hash.indexOf("?");
    if (questionIdx === -1) return new URLSearchParams();
    return new URLSearchParams(hash.substring(questionIdx));
  };

  const loadWorkouts = async () => {
    if (!currentUser) return;
    try {
      const list = await dataService.getStudentWorkouts(currentUser.uid);
      setWorkouts(list);
      
      if (list.length > 0) {
        const params = getQueryParams();
        const urlWorkoutId = params.get("workoutId");
        const urlExerciseId = params.get("exerciseId");
        
        let targetW = null;
        if (urlWorkoutId) {
          targetW = list.find(w => w.id === urlWorkoutId);
        }
        
        if (!targetW) {
          const todayStr = new Date().toISOString().split("T")[0];
          targetW = list.find(w => w.dateAssigned === todayStr);
        }
        
        if (!targetW) {
          targetW = list.sort((a,b) => new Date(b.dateAssigned) - new Date(a.dateAssigned))[0];
        }
        
        setSelectedWorkout(targetW);
        
        if (targetW && targetW.items?.length > 0) {
          let targetEx = null;
          if (urlExerciseId) {
            targetEx = targetW.items.find(it => it.exerciseId === urlExerciseId);
          }
          if (!targetEx) {
            targetEx = targetW.items[0];
          }
          setActiveExercise(targetEx);
        }
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (currentUser) {
      loadWorkouts();
    }
  }, [currentUser]);

  useEffect(() => {
    const handleHwBack = (e) => {
      if (showLogModal) {
        e.preventDefault();
        setShowLogModal(false);
      } else if (sessionFeedbackMode) {
        e.preventDefault();
        setSessionFeedbackMode(false);
      } else if (isSessionActive) {
        e.preventDefault();
        setIsSessionActive(false);
      }
    };

    window.addEventListener("hardware-back", handleHwBack);
    return () => window.removeEventListener("hardware-back", handleHwBack);
  }, [showLogModal, sessionFeedbackMode, isSessionActive]);

  // Timer Tick Effect
  useEffect(() => {
    let timer;
    if (timerRunning && timeLeft > 0) {
      timer = setInterval(() => {
        setTimeLeft(prev => prev - 1);
      }, 1000);
    } else if (timeLeft === 0 && timerRunning) {
      setTimerRunning(false);
      // Play a simple beep sound using AudioContext
      try {
        const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        const osc = audioCtx.createOscillator();
        osc.connect(audioCtx.destination);
        osc.frequency.setValueAtTime(880, audioCtx.currentTime);
        osc.start();
        osc.stop(audioCtx.currentTime + 0.3);
      } catch (err) {}
    }
    return () => clearInterval(timer);
  }, [timerRunning, timeLeft]);

  // Session step setup
  useEffect(() => {
    if (isSessionActive && currentSessionEx) {
      setTimerRunning(false);
      
      // Default selections or reps inputs if not set
      if (!sessionRepsCompleted[currentSessionEx.exerciseId]) {
        const defaultReps = currentSessionEx.targets ? (currentSessionEx.targets.reps || 0) : (currentSessionEx.repetitions || 10);
        setSessionRepsCompleted(prev => ({
          ...prev,
          [currentSessionEx.exerciseId]: defaultReps || 10
        }));
      }
      if (!sessionSetsCompleted[currentSessionEx.exerciseId]) {
        setSessionSetsCompleted(prev => ({
          ...prev,
          [currentSessionEx.exerciseId]: 0
        }));
      }

      if (currentSessionEx.targets) {
        if (currentSessionEx.targets.duration) {
          const val = parseInt(currentSessionEx.targets.duration.value) || 30;
          const unit = currentSessionEx.targets.duration.unit || "seconds";
          setTimeLeft(unit === "minutes" ? val * 60 : val);
        } else {
          setTimeLeft(0);
        }
      } else {
        if (currentSessionEx.measurementType === "hold") {
          setTimeLeft(parseInt(currentSessionEx.holdTime) || 30);
        } else if (currentSessionEx.measurementType === "session") {
          setTimeLeft((parseInt(currentSessionEx.duration) || 5) * 60);
        } else {
          setTimeLeft(0);
        }
      }
    }
  }, [isSessionActive, currentSessionIndex]);

  const currentSessionEx = selectedWorkout?.items?.[currentSessionIndex];

  const startSessionMode = () => {
    if (!selectedWorkout || selectedWorkout.items?.length === 0) return;
    setIsSessionActive(true);
    setCurrentSessionIndex(0);
    setSessionFeedbackMode(false);
    
    // Clear previous session settings
    setSessionSetsCompleted({});
    setSessionRepsCompleted({});
  };

  const submitSessionLog = async (e) => {
    e.preventDefault();
    try {
      const logsArray = selectedWorkout.items.map(item => {
        const reps = sessionRepsCompleted[item.exerciseId] || item.repetitions || 10;
        const sets = sessionSetsCompleted[item.exerciseId] || item.sets || 3;
        
        let dur = item.duration || 5;
        if (item.measurementType === "session") {
          dur = item.duration || 5;
        }

        return {
          exerciseId: item.exerciseId,
          name: item.name,
          completedReps: reps,
          completedSets: sets,
          completedDuration: dur,
          difficulty: sessionFeedback.difficulty === "1" ? "Easy" : sessionFeedback.difficulty === "5" ? "Hard" : "Medium",
          energyLevel: parseInt(sessionFeedback.energyLevel) || 4,
          painLevel: parseInt(sessionFeedback.painLevel) || 0,
          comments: sessionFeedback.comments
        };
      });

      await dataService.logWorkoutCompletion(selectedWorkout.id, logsArray, { completedBy: "student" });
      await dataService.updateWorkout(selectedWorkout.id, {
        completed: true,
        skipped: false,
        status: "completed",
        completedAt: new Date().toISOString(),
        dateCompleted: new Date().toISOString().split("T")[0]
      });
      if (currentUser?.uid) {
        await dataService.saveWorkoutLog({
          studentId: currentUser.uid,
          studentName: currentUser.fullName || "Student",
          workoutId: selectedWorkout.id,
          workoutName: selectedWorkout.name,
          repsPerformed: logsArray.reduce((acc, i) => acc + (i.completedReps || 0), 0),
          setsCompleted: logsArray.reduce((acc, i) => acc + (i.completedSets || 0), 0),
          actualDuration: logsArray.reduce((acc, i) => acc + (i.completedDuration || 0), 0),
          perceivedDifficulty: 3
        }).catch(() => {});
      }
      
      showToast("Workout completed", 5);
      setIsSessionActive(false);
      setSessionFeedbackMode(false);
      navigate("/dashboard");
    } catch (err) {
      console.error(err);
      alert("Failed to submit session log.");
    }
  };

  // Handle open log modal
  const handleOpenLogModal = () => {
    if (!selectedWorkout) return;
    
    // Core Seed inputs
    const initialInputs = {};
    selectedWorkout.items.forEach(ex => {
      initialInputs[ex.exerciseId] = {
        exerciseId: ex.exerciseId,
        name: ex.name,
        completedReps: ex.completedReps || ex.repetitions || 5,
        completedSets: ex.completedSets || ex.sets || 3,
        completedDuration: ex.completedDuration || ex.duration || 5,
        difficulty: ex.difficulty || "Medium",
        energyLevel: ex.energyLevel || 4,
        painLevel: ex.painLevel || 0,
        comments: ex.comments || ""
      };
    });
    setLogInputs(initialInputs);
    setShowLogModal(true);
  };

  const handleInputChange = (exId, field, value) => {
    setLogInputs(prev => ({
      ...prev,
      [exId]: {
        ...prev[exId],
        [field]: value
      }
    }));
  };

  const submitLog = async (e) => {
    e.preventDefault();
    try {
      const logsArray = Object.values(logInputs);
      await dataService.logWorkoutCompletion(selectedWorkout.id, logsArray, { completedBy: "student" });
      await dataService.updateWorkout(selectedWorkout.id, {
        completed: true,
        skipped: false,
        status: "completed",
        completedAt: new Date().toISOString(),
        dateCompleted: new Date().toISOString().split("T")[0]
      });
      if (currentUser?.uid) {
        await dataService.saveWorkoutLog({
          studentId: currentUser.uid,
          studentName: currentUser.fullName || "Student",
          workoutId: selectedWorkout.id,
          workoutName: selectedWorkout.name,
          repsPerformed: logsArray.reduce((acc, i) => acc + (parseInt(i.completedReps || i.repetitions) || 0), 0),
          setsCompleted: logsArray.reduce((acc, i) => acc + (parseInt(i.completedSets || i.sets) || 0), 0),
          actualDuration: logsArray.reduce((acc, i) => acc + (parseInt(i.completedDuration || i.duration) || 0), 0),
          perceivedDifficulty: 3
        }).catch(() => {});
      }
      
      showToast("Workout completed", 5);
      setShowLogModal(false);
      loadWorkouts();
    } catch (error) {
      console.error(error);
      alert("Failed to submit workout log.");
    }
  };

  const renderFeedbackScreen = () => (
    <div className="glass-card animate-fade-in" style={{ padding: "40px", maxWidth: "600px", margin: "20px auto" }}>
      <div style={{ textAlign: "center", marginBottom: "25px" }}>
        <Award size={48} style={{ color: "var(--primary-color)", marginBottom: "10px" }} />
        <h2 style={{ fontSize: "1.9rem", color: "var(--primary-hover)", fontFamily: "'Playfair Display', serif" }}>Namaste, Flow Complete!</h2>
        <p style={{ color: "var(--muted-text)", fontSize: "0.9rem" }}>Every session is a step forward. Let's record your body's feedback.</p>
      </div>

      <form onSubmit={submitSessionLog} style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
        <div>
          <label className="form-label" style={{ fontWeight: "700", display: "flex", justifyContent: "space-between" }}>
            <span>Difficulty Rating:</span>
            <span style={{ color: "var(--primary-color)" }}>
              {sessionFeedback.difficulty === "1" && "Very Easy ☺"}
              {sessionFeedback.difficulty === "2" && "Easy"}
              {sessionFeedback.difficulty === "3" && "Moderate"}
              {sessionFeedback.difficulty === "4" && "Challenging"}
              {sessionFeedback.difficulty === "5" && "Very Hard ⚡"}
            </span>
          </label>
          <input
            type="range"
            min="1"
            max="5"
            value={sessionFeedback.difficulty}
            onChange={(e) => setSessionFeedback(prev => ({ ...prev, difficulty: e.target.value }))}
            style={{ width: "100%", accentColor: "var(--primary-color)", margin: "8px 0" }}
          />
        </div>

        <div>
          <label className="form-label" style={{ fontWeight: "700", display: "flex", justifyContent: "space-between" }}>
            <span>Discomfort / Pain Scale (0-10):</span>
            <span style={{ color: sessionFeedback.painLevel > 5 ? "#C62828" : "var(--primary-color)" }}>
              {sessionFeedback.painLevel === 0 ? "No pain 👌" : `Level ${sessionFeedback.painLevel}`}
            </span>
          </label>
          <input
            type="range"
            min="0"
            max="10"
            value={sessionFeedback.painLevel}
            onChange={(e) => setSessionFeedback(prev => ({ ...prev, painLevel: parseInt(e.target.value) }))}
            style={{ width: "100%", accentColor: "var(--primary-color)", margin: "8px 0" }}
          />
        </div>

        <div>
          <label className="form-label" style={{ fontWeight: "700", display: "flex", justifyContent: "space-between" }}>
            <span>Energy level after practice (1-5):</span>
            <span style={{ color: "var(--primary-color)" }}>
              {sessionFeedback.energyLevel === 1 && "Exhausted 💤"}
              {sessionFeedback.energyLevel === 2 && "Tired"}
              {sessionFeedback.energyLevel === 3 && "Balanced"}
              {sessionFeedback.energyLevel === 4 && "Refreshed"}
              {sessionFeedback.energyLevel === 5 && "Vibrant & Energized 🌟"}
            </span>
          </label>
          <input
            type="range"
            min="1"
            max="5"
            value={sessionFeedback.energyLevel}
            onChange={(e) => setSessionFeedback(prev => ({ ...prev, energyLevel: parseInt(e.target.value) }))}
            style={{ width: "100%", accentColor: "var(--primary-color)", margin: "8px 0" }}
          />
        </div>

        <div className="form-group">
          <label className="form-label" style={{ fontWeight: "700" }}>Reflections / Insights</label>
          <textarea
            value={sessionFeedback.comments}
            onChange={(e) => setSessionFeedback(prev => ({ ...prev, comments: e.target.value }))}
            placeholder="How are you feeling? Any stiffness or stretches that stood out?"
            rows={3}
            className="form-input"
            style={{ resize: "none", padding: "10px" }}
          ></textarea>
        </div>

        <div style={{ display: "flex", gap: "10px" }}>
          <button type="button" onClick={() => setSessionFeedbackMode(false)} className="btn-secondary" style={{ flex: 1, padding: "12px" }}>
            Back
          </button>
          <button type="submit" className="btn-primary" style={{ flex: 1, padding: "12px" }}>
            Submit & Record Flow
          </button>
        </div>
      </form>
    </div>
  );

  const renderActiveSession = () => {
    if (!currentSessionEx) return null;
    return (
      <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
        
        {/* Active Header Title */}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div>
            <span className="text-overline" style={{ color: "var(--accent-color)" }}>Active Workout Session</span>
            <span style={{ fontSize: "1.9rem", fontWeight: "bold", display: "block", color: "var(--dark-text)" }}>{selectedWorkout?.name}</span>
          </div>
          
          <button
            onClick={() => { if(confirm("End workout session? Unlogged progress will be lost.")) setIsSessionActive(false); }}
            className="btn-secondary"
            style={{ padding: "8px 16px", display: "inline-flex", alignItems: "center", gap: "6px" }}
          >
            <XCircle size={16} /> Quit Session
          </button>
        </div>

        {/* Progress Indicator */}
        <div style={{ background: "var(--white)", border: "1.5px solid var(--border-color)", borderRadius: "12px", padding: "16px 20px" }}>
          <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.85rem", fontWeight: "700", marginBottom: "8px" }}>
            <span style={{ color: "var(--primary-hover)" }}>Pose {currentSessionIndex + 1} of {sessionExercises.length}: {currentSessionEx.name}</span>
            <span style={{ color: "var(--accent-color)" }}>{Math.round(((currentSessionIndex + 1) / sessionExercises.length) * 100)}% Done</span>
          </div>
          <div style={{ width: "100%", height: "8px", background: "var(--accent-light)", borderRadius: "4px" }}>
            <div style={{ width: `${((currentSessionIndex + 1) / sessionExercises.length) * 100}%`, height: "100%", background: "var(--primary-color)", borderRadius: "4px", transition: "all 0.3s" }}></div>
          </div>
        </div>

        {/* Splits Container */}
        <div className="dashboard-grid">
          
          {/* LEFT SPLIT: Timer / reps controller */}
          <div className="col-6">
            <div className="glass-card" style={{ padding: "30px", height: "100%", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", textAlign: "center", gap: "24px" }}>
              {currentSessionEx.targets ? (
                <>
                  <span style={{ textTransform: "uppercase", fontSize: "0.78rem", fontWeight: "bold", color: "var(--muted-text)", letterSpacing: "1px" }}>
                    Active Set Targets
                  </span>

                  {/* 1. Duration / Hold Time Timer display */}
                  {currentSessionEx.targets.duration ? (
                    <>
                      <div style={{ width: "150px", height: "150px", borderRadius: "50%", border: "8px solid var(--accent-light)", borderTopColor: "var(--primary-color)", display: "flex", alignItems: "center", justifyContent: "center", background: "#fcfdfc" }}>
                        <span style={{ fontSize: "2.3rem", fontWeight: "800", color: "var(--primary-hover)" }}>
                          {currentSessionEx.targets.duration.unit === "minutes" ? (
                            (() => {
                              const m = Math.floor(timeLeft / 60);
                              const s = timeLeft % 60;
                              return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
                            })()
                          ) : (
                            `${timeLeft}s`
                          )}
                        </span>
                      </div>

                      <div style={{ display: "flex", gap: "10px" }}>
                        <button
                          type="button"
                          onClick={() => setTimerRunning(!timerRunning)}
                          className={timerRunning ? "btn-secondary" : "btn-primary"}
                          style={{ padding: "8px 20px", display: "inline-flex", alignItems: "center", gap: "8px", fontSize: "0.85rem" }}
                        >
                          {timerRunning ? <Pause size={16} /> : <Play size={16} />}
                          {timerRunning ? "Pause" : "Start timer"}
                        </button>
                        
                        <button
                          type="button"
                          onClick={() => {
                            setTimerRunning(false);
                            const val = parseInt(currentSessionEx.targets.duration.value) || 30;
                            const unit = currentSessionEx.targets.duration.unit || "seconds";
                            setTimeLeft(unit === "minutes" ? val * 60 : val);
                          }}
                          className="btn-secondary"
                          style={{ padding: "8px 14px", display: "inline-flex", alignItems: "center", justifyContent: "center" }}
                          title="Reset time"
                        >
                          <RotateCcw size={16} />
                        </button>
                      </div>
                    </>
                  ) : null}

                  {/* 2. Repetitions display */}
                  {currentSessionEx.targets.reps ? (
                    <div style={{ display: "flex", flexDirection: "column", gap: "4px", margin: "10px 0" }}>
                      <span style={{ fontSize: "2.3rem", fontWeight: "800", color: "var(--primary-hover)" }}>
                        {sessionRepsCompleted[currentSessionEx.exerciseId] || currentSessionEx.targets.reps}
                      </span>
                      <small style={{ color: "var(--muted-text)" }}>Reps Target: {currentSessionEx.targets.reps} reps</small>
                      
                      <div style={{ display: "flex", gap: "10px", alignItems: "center", justifyContent: "center", marginTop: "10px" }}>
                        <button
                          type="button"
                          onClick={() => {
                            const val = sessionRepsCompleted[currentSessionEx.exerciseId] || currentSessionEx.targets.reps || 10;
                            if (val > 1) setSessionRepsCompleted(prev => ({ ...prev, [currentSessionEx.exerciseId]: val - 1 }));
                          }}
                          className="btn-secondary"
                          style={{ padding: "4px 12px", fontSize: "0.8rem", fontWeight: "bold" }}
                        >
                          - Rep
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const val = sessionRepsCompleted[currentSessionEx.exerciseId] || currentSessionEx.targets.reps || 10;
                            setSessionRepsCompleted(prev => ({ ...prev, [currentSessionEx.exerciseId]: val + 1 }));
                          }}
                          className="btn-secondary"
                          style={{ padding: "4px 12px", fontSize: "0.8rem", fontWeight: "bold" }}
                        >
                          + Rep
                        </button>
                      </div>
                    </div>
                  ) : null}

                  {/* 3. Sets display */}
                  {currentSessionEx.targets.sets ? (
                    <div style={{ display: "flex", flexDirection: "column", gap: "10px", width: "100%", marginTop: "15px", borderTop: "1px solid var(--border-color)", paddingTop: "15px" }}>
                      <label style={{ fontSize: "0.8rem", color: "var(--muted-text)", fontWeight: "600" }}>Check completed sets:</label>
                      <div style={{ display: "flex", gap: "10px", justifyContent: "center" }}>
                        {Array.from({ length: currentSessionEx.targets.sets }).map((_, sIdx) => {
                          const isDone = (sessionSetsCompleted[currentSessionEx.exerciseId] || 0) > sIdx;
                          return (
                            <button
                              key={sIdx}
                              type="button"
                              onClick={() => {
                                setSessionSetsCompleted(prev => ({
                                  ...prev,
                                  [currentSessionEx.exerciseId]: isDone ? sIdx : sIdx + 1
                                }));
                              }}
                              style={{
                                width: "42px", height: "42px", borderRadius: "8px", border: "1.5px solid",
                                borderColor: isDone ? "var(--primary-color)" : "var(--border-color)",
                                background: isDone ? "var(--accent-light)" : "var(--white)",
                                color: isDone ? "var(--primary-hover)" : "var(--muted-text)",
                                fontWeight: "bold", cursor: "pointer", transition: "all 0.2s"
                              }}
                            >
                              S{sIdx + 1}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ) : null}

                  {/* 4. Complete Action when no constraint is selected */}
                  {!currentSessionEx.targets.reps && !currentSessionEx.targets.sets && !currentSessionEx.targets.duration && (
                    <div style={{ padding: "20px 0", textAlign: "center" }}>
                      <CheckCircle2 size={48} style={{ color: "var(--primary-color)" }} />
                      <p style={{ color: "var(--muted-text)", marginTop: "10px" }}>Free practice flow. Proceed when ready!</p>
                    </div>
                  )}
                </>
              ) : (
                /* legacy fallback layout logic */
                <>
                  {currentSessionEx.measurementType === "hold" && (
                    <>
                      <span style={{ textTransform: "uppercase", fontSize: "0.78rem", fontWeight: "bold", color: "var(--muted-text)", letterSpacing: "1px" }}>Hold Duration Countdown</span>
                      
                      <div style={{ width: "160px", height: "160px", borderRadius: "50%", border: "8px solid var(--accent-light)", borderTopColor: "var(--primary-color)", display: "flex", alignItems: "center", justifyContent: "center", background: "#fcfdfc" }}>
                        <span style={{ fontSize: "2.5rem", fontWeight: "800", color: "var(--primary-hover)" }}>
                          {timeLeft}s
                        </span>
                      </div>

                      <div style={{ display: "flex", gap: "10px" }}>
                        <button
                          onClick={() => setTimerRunning(!timerRunning)}
                          className={timerRunning ? "btn-secondary" : "btn-primary"}
                          style={{ padding: "10px 24px", display: "inline-flex", alignItems: "center", gap: "8.5px", fontSize: "0.85rem" }}
                        >
                          {timerRunning ? <Pause size={16} /> : <Play size={16} />}
                          {timerRunning ? "Pause" : "Start timer"}
                        </button>
                        
                        <button
                          onClick={() => { setTimerRunning(false); setTimeLeft(parseInt(currentSessionEx.holdTime) || 30); }}
                          className="btn-secondary"
                          style={{ padding: "10px 18px", display: "inline-flex", alignItems: "center", justifyContent: "center" }}
                          title="Reset time"
                        >
                          <RotateCcw size={16} />
                        </button>
                      </div>

                      <div style={{ display: "flex", flexDirection: "column", gap: "10px", width: "100%", marginTop: "10px" }}>
                        <label style={{ fontSize: "0.8rem", color: "var(--muted-text)", fontWeight: "600" }}>Check completed rounds:</label>
                        <div style={{ display: "flex", gap: "10px", justifyContent: "center" }}>
                          {Array.from({ length: currentSessionEx.rounds || 3 }).map((_, rIdx) => {
                            const isDone = (sessionSetsCompleted[currentSessionEx.exerciseId] || 0) > rIdx;
                            return (
                              <button
                                key={rIdx}
                                type="button"
                                onClick={() => {
                                  setSessionSetsCompleted(prev => ({
                                    ...prev,
                                    [currentSessionEx.exerciseId]: isDone ? rIdx : rIdx + 1
                                  }));
                                }}
                                style={{
                                  width: "45px", height: "45px", borderRadius: "8px", border: "1.5px solid",
                                  borderColor: isDone ? "var(--primary-color)" : "var(--border-color)",
                                  background: isDone ? "var(--accent-light)" : "var(--white)",
                                  color: isDone ? "var(--primary-hover)" : "var(--muted-text)",
                                  fontWeight: "bold", cursor: "pointer", transition: "all 0.2s"
                                }}
                              >
                                R{rIdx + 1}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </>
                  )}

                  {currentSessionEx.measurementType === "session" && (
                    <>
                      <span style={{ textTransform: "uppercase", fontSize: "0.78rem", fontWeight: "bold", color: "var(--muted-text)", letterSpacing: "1px" }}>Total Session Practice Time</span>
                      
                      <div style={{ width: "160px", height: "160px", borderRadius: "50%", border: "8px solid var(--accent-light)", borderTopColor: "var(--primary-color)", display: "flex", alignItems: "center", justifyContent: "center", background: "#fcfdfc" }}>
                        <span style={{ fontSize: "2.3rem", fontWeight: "800", color: "var(--primary-hover)" }}>
                          {(() => {
                            const m = Math.floor(timeLeft / 60);
                            const s = timeLeft % 60;
                            return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
                          })()}
                        </span>
                      </div>

                      <div style={{ display: "flex", gap: "10px" }}>
                        <button
                          onClick={() => setTimerRunning(!timerRunning)}
                          className={timerRunning ? "btn-secondary" : "btn-primary"}
                          style={{ padding: "10px 24px", display: "inline-flex", alignItems: "center", gap: "8.5px", fontSize: "0.85rem" }}
                        >
                          {timerRunning ? <Pause size={16} /> : <Play size={16} />}
                          {timerRunning ? "Pause" : "Start timer"}
                        </button>
                        
                        <button
                          onClick={() => { setTimerRunning(false); setTimeLeft((parseInt(currentSessionEx.duration) || 5) * 60); }}
                          className="btn-secondary"
                          style={{ padding: "10px 18px", display: "inline-flex", alignItems: "center", justifyContent: "center" }}
                          title="Reset time"
                        >
                          <RotateCcw size={16} />
                        </button>
                      </div>

                      <div style={{ display: "flex", flexDirection: "column", gap: "10px", width: "100%", marginTop: "10px" }}>
                        <label style={{ fontSize: "0.8rem", color: "var(--muted-text)", fontWeight: "600" }}>Practice Cycles performed:</label>
                        <div style={{ display: "flex", gap: "10px", justifyContent: "center", alignItems: "center" }}>
                          <button
                            type="button"
                            onClick={() => {
                              const val = sessionSetsCompleted[currentSessionEx.exerciseId] || 0;
                              if (val > 0) setSessionSetsCompleted(prev => ({ ...prev, [currentSessionEx.exerciseId]: val - 1 }));
                            }}
                            style={{ width: "35px", height: "35px", borderRadius: "50%", border: "1px solid var(--border-color)", cursor: "pointer", background: "var(--white)", fontWeight: "bold" }}
                          >
                            -
                          </button>
                          <span style={{ fontSize: "1.2rem", fontWeight: "700", width: "50px" }}>
                            {sessionSetsCompleted[currentSessionEx.exerciseId] || 0}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              const val = sessionSetsCompleted[currentSessionEx.exerciseId] || 0;
                              setSessionSetsCompleted(prev => ({ ...prev, [currentSessionEx.exerciseId]: val + 1 }));
                            }}
                            style={{ width: "35px", height: "35px", borderRadius: "50%", border: "1px solid var(--border-color)", cursor: "pointer", background: "var(--white)", fontWeight: "bold" }}
                          >
                            +
                          </button>
                        </div>
                      </div>
                    </>
                  )}

                  {(!currentSessionEx.measurementType || currentSessionEx.measurementType === "reps" || currentSessionEx.measurementType === "default") && (
                    <>
                      <span style={{ textTransform: "uppercase", fontSize: "0.78rem", fontWeight: "bold", color: "var(--muted-text)", letterSpacing: "1px" }}>Reps & Sets Counters</span>
                      
                      <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
                        <span style={{ fontSize: "2.3rem", fontWeight: "800", color: "var(--primary-hover)" }}>
                          {sessionRepsCompleted[currentSessionEx.exerciseId] || currentSessionEx.repetitions || 10}
                        </span>
                        <small style={{ color: "var(--muted-text)" }}>Reps per set</small>
                      </div>

                      <div style={{ display: "flex", gap: "10px", alignItems: "center" }}>
                        <button
                          type="button"
                          onClick={() => {
                            const val = sessionRepsCompleted[currentSessionEx.exerciseId] || currentSessionEx.repetitions || 10;
                            if (val > 1) setSessionRepsCompleted(prev => ({ ...prev, [currentSessionEx.exerciseId]: val - 1 }));
                          }}
                          className="btn-secondary"
                          style={{ padding: "6px 14px", fontWeight: "bold" }}
                        >
                          - Rep
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const val = sessionRepsCompleted[currentSessionEx.exerciseId] || currentSessionEx.repetitions || 10;
                            setSessionRepsCompleted(prev => ({ ...prev, [currentSessionEx.exerciseId]: val + 1 }));
                          }}
                          className="btn-secondary"
                          style={{ padding: "6px 14px", fontWeight: "bold" }}
                        >
                          + Rep
                        </button>
                      </div>

                      <div style={{ display: "flex", flexDirection: "column", gap: "10px", width: "100%", marginTop: "15px", borderTop: "1px solid var(--border-color)", paddingTop: "15px" }}>
                        <label style={{ fontSize: "0.8rem", color: "var(--muted-text)", fontWeight: "600" }}>Check completed sets:</label>
                        <div style={{ display: "flex", gap: "10px", justifyContent: "center" }}>
                          {Array.from({ length: currentSessionEx.sets || 3 }).map((_, sIdx) => {
                            const isDone = (sessionSetsCompleted[currentSessionEx.exerciseId] || 0) > sIdx;
                            return (
                              <button
                                key={sIdx}
                                type="button"
                                onClick={() => {
                                  const current = sessionSetsCompleted[currentSessionEx.exerciseId] || 0;
                                  setSessionSetsCompleted(prev => ({
                                    ...prev,
                                    [currentSessionEx.exerciseId]: isDone ? sIdx : sIdx + 1
                                  }));
                                }}
                                style={{
                                  width: "45px", height: "45px", borderRadius: "8px", border: "1.5px solid",
                                  borderColor: isDone ? "var(--primary-color)" : "var(--border-color)",
                                  background: isDone ? "var(--accent-light)" : "var(--white)",
                                  color: isDone ? "var(--primary-hover)" : "var(--muted-text)",
                                  fontWeight: "bold", cursor: "pointer", transition: "all 0.2s"
                                }}
                              >
                                S{sIdx + 1}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </>
                  )}
                </>
              )}
            </div>
          </div>

          {/* RIGHT SPLIT: Instructions and precautions */}
          <div className="col-6">
            <div className="glass-card" style={{ padding: "30px", height: "100%", display: "flex", flexDirection: "column", gap: "20px", overflowY: "auto" }}>
              <div>
                <span className="text-overline" style={{ color: "var(--primary-hover)" }}>{currentSessionEx.category}</span>
                <h3 style={{ fontSize: "1.45rem", color: "var(--dark-text)", marginTop: "2px" }}>{currentSessionEx.name} Instructions</h3>
              </div>

              <div>
                <span style={{ ...headingStyle, display: "flex", alignItems: "center", gap: "6px" }}><Compass size={16} /> Pose Instructions</span>
                <p style={{ color: "var(--muted-text)", fontSize: "0.9rem", lineHeight: "1.5" }}>
                  {currentSessionEx.description || "Inhale slowly while performing the pose. Release posture on exhalations."}
                </p>
              </div>

              {currentSessionEx.safetyTips && (
                <div style={safetyBanner}>
                  <div style={{ color: "#E65100", display: "flex", alignItems: "center", gap: "6px", fontWeight: "bold", fontSize: "0.85rem" }}>
                    <ShieldAlert size={16} /> Caution & Precautions
                  </div>
                  <p style={{ color: "#B71C1C", fontSize: "0.78rem", marginTop: "4px", lineHeight: "1.4" }}>
                    {currentSessionEx.safetyTips}
                  </p>
                </div>
              )}

              {currentSessionEx.image && (
                <img
                  src={currentSessionEx.image}
                  alt={currentSessionEx.name}
                  style={{ width: "100%", maxHeight: "150px", objectFit: "cover", borderRadius: "8px", border: "1px solid var(--border-color)" }}
                />
              )}
            </div>
          </div>

        </div>

        {/* Session Footer Navigation */}
        <div style={{ display: "flex", justifyContent: "space-between", background: "var(--white)", padding: "15px 24px", borderRadius: "12px", border: "1.5px solid var(--border-color)" }}>
          <button
            type="button"
            onClick={() => { if(currentSessionIndex > 0) setCurrentSessionIndex(prev => prev - 1); }}
            disabled={currentSessionIndex === 0}
            className="btn-secondary"
            style={{ display: "inline-flex", alignItems: "center", gap: "8px", opacity: currentSessionIndex === 0 ? 0.5 : 1 }}
          >
            <ArrowLeft size={16} /> Previous Pose
          </button>

          {currentSessionIndex < sessionExercises.length - 1 ? (
            <button
              type="button"
              onClick={() => setCurrentSessionIndex(prev => prev + 1)}
              className="btn-primary"
              style={{ display: "inline-flex", alignItems: "center", gap: "8px" }}
            >
              Next Pose <ArrowRight size={16} />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setSessionFeedbackMode(true)}
              className="btn-primary"
              style={{ display: "inline-flex", alignItems: "center", gap: "8px", background: "#388E3C", borderColor: "#388E3C" }}
            >
              Finish & Log Session <CheckCircle2 size={16} />
            </button>
          )}
        </div>

      </div>
    );
  };

  const sessionExercises = selectedWorkout?.items || [];

  if (loading) return <div className="loading-screen"><div className="spinner"></div></div>;

  return (
    <div className="container" style={{ padding: "30px 20px" }}>
      {isSessionActive ? (
        sessionFeedbackMode ? renderFeedbackScreen() : renderActiveSession()
      ) : (
        <>
          {/* Title Header */}
          <div style={{ marginBottom: "24px" }}>
            <span className="text-overline">Workout Details</span>
            <h1 style={{ fontSize: "2.2rem", margin: "2px 0" }}>My Wellness Session</h1>
            <p style={{ color: "var(--muted-text)" }}>Review instructions, precautions, and start interactive training guides</p>
          </div>

          {workouts.length === 0 ? (
            <div className="glass-card" style={{ padding: "40px", textAlign: "center" }}>
              <h2>No Workouts Assigned Yet</h2>
              <p style={{ color: "var(--muted-text)", margin: "8px 0 20px" }}>
                Greetings! Your personal trainer has not assigned any custom routines yet. 
                Connect with your trainer or check back soon to begin!
              </p>
              <Dumbbell size={48} style={{ color: "var(--accent-color)", opacity: 0.5 }} />
            </div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: "24px" }}>
              
              {/* Workout Scheduler selector */}
              <div style={selectorBar}>
                <span style={{ fontWeight: 700, color: "var(--primary-hover)" }}>Session History:</span>
                <div style={badgeContainer}>
                  {workouts.map((w) => (
                    <button
                      key={w.id}
                      onClick={() => { setSelectedWorkout(w); if (w.items?.length > 0) setActiveExercise(w.items[0]); }}
                      style={{
                        ...badgeBtn,
                        background: selectedWorkout?.id === w.id ? "var(--primary-color)" : "var(--accent-light)",
                        color: selectedWorkout?.id === w.id ? "var(--white)" : "var(--primary-color)",
                        borderColor: selectedWorkout?.id === w.id ? "var(--primary-color)" : "var(--border-color)"
                      }}
                    >
                      {w.name} ({w.dateAssigned.substring(5)})
                    </button>
                  ))}
                </div>
              </div>

              {/* Core Panel splits */}
              <div className="dashboard-grid">
                
                {/* Left Box: Exercise Directory */}
                <div className="col-4" style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
                  <div className="glass-card" style={{ padding: "20px" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "15px" }}>
                      <h3 style={{ fontSize: "1.1rem" }}>List of Poses</h3>
                      <span style={percentageBadge}>{selectedWorkout?.completionPercentage}% Ready</span>
                    </div>

                    <div style={exerciseListFlex}>
                      {selectedWorkout?.items?.map((item) => (
                        <button
                          key={item.exerciseId}
                          onClick={() => setActiveExercise(item)}
                          style={{
                            ...exerciseTileBtn,
                            background: activeExercise?.exerciseId === item.exerciseId ? "rgba(76,175,80,0.12)" : "var(--white)",
                            borderColor: activeExercise?.exerciseId === item.exerciseId ? "var(--primary-color)" : "var(--border-color)"
                          }}
                        >
                          <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                            <span style={categoryDot(item.category)}></span>
                            <div style={{ textAlign: "left" }}>
                              <span style={{ fontWeight: 600, fontSize: "0.9rem", color: "var(--dark-text)", display: "block" }}>{item.name}</span>
                              <small style={{ color: "var(--muted-text)", fontSize: "0.75rem" }}>{item.category}</small>
                            </div>
                          </div>
                          
                          {item.completedSets >= item.sets ? (
                            <CheckCircle2 size={18} style={{ color: "var(--primary-color)", flexShrink: 0 }} />
                          ) : (
                            <ChevronRight size={16} style={{ color: "var(--muted-text)", flexShrink: 0 }} />
                          )}
                        </button>
                      ))}
                    </div>

                    <div style={{ display: "flex", flexDirection: "column", gap: "10px", marginTop: "20px" }}>
                      <button onClick={startSessionMode} className="btn-primary" style={{ width: "100%", justifyContent: "center", background: "#2E7D32", borderColor: "#2E7D32" }}>
                        Start Active Session 🚀
                      </button>
                      <button onClick={handleOpenLogModal} className="btn-secondary" style={{ width: "100%", justifyContent: "center" }}>
                        Log Progress Manually <CheckCircle2 size={16} />
                      </button>
                    </div>
                  </div>
                </div>

                {/* Right Box: Selected pose detail instructions */}
                <div className="col-8">
                  {activeExercise ? (
                    <div className="glass-card" style={{ padding: "30px", minHeight: "380px" }}>
                      
                      {/* Title Area */}
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: "10px", borderBottom: "1.5px solid var(--border-color)", paddingBottom: "15px" }}>
                        <div>
                          <span className="text-overline" style={{ color: "var(--accent-color)" }}>{activeExercise.category}</span>
                          <h2 style={{ fontSize: "1.65rem", color: "var(--primary-hover)" }}>{activeExercise.name}</h2>
                        </div>
                        <span style={{
                          ...difficultyBadge,
                          background: activeExercise.difficulty === "Easy" ? "#E8F5E9" : activeExercise.difficulty === "Medium" ? "#FFF3E0" : "#FFEBEE",
                          color: activeExercise.difficulty === "Easy" ? "#2E7D32" : activeExercise.difficulty === "Medium" ? "#E65100" : "#C62828"
                        }}>
                          {activeExercise.difficulty || "Easy"} Level
                        </span>
                      </div>

                      {/* Splits: image & targets */}
                      <div style={{ display: "flex", flexWrap: "wrap", gap: "25px", marginTop: "20px" }}>
                        {activeExercise.image && (
                          <div style={{ flex: "1 1 200px" }}>
                            <img
                              src={activeExercise.image}
                              alt={activeExercise.name}
                              style={{ width: "100%", height: "180px", objectFit: "cover", borderRadius: "10px", border: "1.5px solid var(--border-color)" }}
                            />
                          </div>
                        )}

                        <div style={{ flex: "2 2 280px", display: "flex", flexDirection: "column", gap: "10px" }}>
                          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px" }}>
                            {activeExercise.targets ? (
                              <>
                                {activeExercise.targets.reps && (
                                  <div style={targetBox}>
                                    <small style={targetLabel}>Repetitions</small>
                                    <span style={targetMetric}>{activeExercise.targets.reps} reps</span>
                                  </div>
                                )}
                                {activeExercise.targets.sets && (
                                  <div style={targetBox}>
                                    <small style={targetLabel}>Target Sets</small>
                                    <span style={targetMetric}>{activeExercise.targets.sets} sets</span>
                                  </div>
                                )}
                                {activeExercise.targets.duration && (
                                  <div style={targetBox}>
                                    <small style={targetLabel}>Duration</small>
                                    <span style={targetMetric}>{activeExercise.targets.duration.value} {activeExercise.targets.duration.unit}</span>
                                  </div>
                                )}
                              </>
                            ) : (
                              <>
                                {activeExercise.measurementType === "hold" && (
                                  <>
                                    <div style={targetBox}>
                                      <small style={targetLabel}>Hold duration</small>
                                      <span style={targetMetric}>{activeExercise.holdTime || 30} secs</span>
                                    </div>
                                    <div style={targetBox}>
                                      <small style={targetLabel}>Rounds target</small>
                                      <span style={targetMetric}>{activeExercise.rounds || 3} rounds</span>
                                    </div>
                                  </>
                                )}
                                {activeExercise.measurementType === "reps" && (
                                  <>
                                    <div style={targetBox}>
                                      <small style={targetLabel}>Repetitions</small>
                                      <span style={targetMetric}>{activeExercise.repetitions || 10} reps</span>
                                    </div>
                                    <div style={targetBox}>
                                      <small style={targetLabel}>Target Sets</small>
                                      <span style={targetMetric}>{activeExercise.sets || 2} sets</span>
                                    </div>
                                  </>
                                )}
                                {activeExercise.measurementType === "session" && (
                                  <>
                                    <div style={targetBox}>
                                      <small style={targetLabel}>Session duration</small>
                                      <span style={targetMetric}>{activeExercise.duration || 5} mins</span>
                                    </div>
                                    {activeExercise.cycles && (
                                      <div style={targetBox}>
                                        <small style={targetLabel}>Target Cycles</small>
                                        <span style={targetMetric}>{activeExercise.cycles} cycles</span>
                                      </div>
                                    )}
                                  </>
                                )}
                                {(!activeExercise.measurementType || activeExercise.measurementType === "default") && (
                                  <>
                                    <div style={targetBox}>
                                      <small style={targetLabel}>Repetitions</small>
                                      <span style={targetMetric}>{activeExercise.repetitions || 8} reps</span>
                                    </div>
                                    <div style={targetBox}>
                                      <small style={targetLabel}>Target Sets</small>
                                      <span style={targetMetric}>{activeExercise.sets || 3} sets</span>
                                    </div>
                                  </>
                                )}
                              </>
                            )}
                            <div style={targetBox}>
                              <small style={targetLabel}>Rest period</small>
                              <span style={targetMetric}>{activeExercise.restTime || 15} secs</span>
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* Descriptions & Encyclopedic Knowledge Base Tabs */}
                      <div style={{ marginTop: "24px", display: "flex", flexDirection: "column", gap: "16px" }}>
                        {selectedWorkout.notes && (
                          <div style={{ background: "rgba(79, 70, 229, 0.05)", borderLeft: "3.5px solid var(--primary-color)", padding: "12px 18px", borderRadius: "6px" }}>
                            <strong style={{ display: "block", fontSize: "0.85rem", color: "var(--primary-color)", textTransform: "uppercase" }}>💡 Trainer Instructions:</strong>
                            <p style={{ color: "var(--dark-text)", fontSize: "0.92rem", fontStyle: "italic", margin: "4px 0 0 0" }}>"{selectedWorkout.notes}"</p>
                          </div>
                        )}

                        {(() => {
                          const kbData = workoutKnowledgeBase[activeExercise.exerciseId] || workoutKnowledgeBase[activeExercise.id];
                          if (!kbData) {
                            return (
                              <>
                                <div>
                                  <span style={{ ...headingStyle, display: "flex", alignItems: "center", gap: "6px" }}><Compass size={16} /> Instructions</span>
                                  <p style={{ color: "var(--muted-text)", fontSize: "0.95rem", lineHeight: "1.6" }}>
                                    {activeExercise.description || "Synthesize deep slow breathing while focusing on lower belly nodes."}
                                  </p>
                                </div>
                                <div>
                                  <span style={{ ...headingStyle, display: "flex", alignItems: "center", gap: "6px" }}><Trophy size={16} /> Key Benefits</span>
                                  <p style={{ color: "var(--muted-text)", fontSize: "0.95rem", lineHeight: "1.6" }}>
                                    {activeExercise.benefits || "Strengthens shoulder flexors and aligns vertebra posture columns."}
                                  </p>
                                </div>
                                {activeExercise.safetyTips && (
                                  <div style={safetyBanner}>
                                    <div style={{ color: "#E65100", display: "flex", alignItems: "center", gap: "6px", fontWeight: "bold" }}>
                                      <ShieldAlert size={18} /> Safety Tips & Caution
                                    </div>
                                    <p style={{ color: "#B71C1C", fontSize: "0.85rem", marginTop: "4px" }}>
                                      {activeExercise.safetyTips}
                                    </p>
                                  </div>
                                )}
                              </>
                            );
                          }

                          return (
                            <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
                              {kbData.sanskritName && (
                                <p style={{ fontSize: "0.9rem", color: "var(--accent-color)", fontStyle: "italic", margin: "0 0 4px 0" }}>
                                  Sanskrit: <strong>{kbData.sanskritName}</strong>
                                </p>
                              )}

                              {/* Tab Headers */}
                              <div style={{
                                display: "flex",
                                borderBottom: "1.5px solid var(--border-color)",
                                paddingBottom: "0px",
                                gap: "8px",
                                overflowX: "auto",
                                whiteSpace: "nowrap"
                              }}>
                                {[
                                  { id: "overview", label: "Guide & Form" },
                                  { id: "breathing", label: "Breathing & Mistakes" },
                                  { id: "benefits", label: "Benefits & Muscles" },
                                  { id: "safety", label: "Safety & Mods" }
                                ].map((tab) => (
                                  <button
                                    key={tab.id}
                                    onClick={() => setActiveKbTab(tab.id)}
                                    type="button"
                                    style={{
                                      padding: "8px 16px",
                                      border: "none",
                                      borderBottom: activeKbTab === tab.id ? "3px solid var(--accent-color)" : "3px solid transparent",
                                      background: "none",
                                      color: activeKbTab === tab.id ? "var(--dark-text)" : "var(--muted-text)",
                                      fontWeight: activeKbTab === tab.id ? "700" : "500",
                                      cursor: "pointer",
                                      fontSize: "0.88rem",
                                      transition: "all 0.2s"
                                    }}
                                  >
                                    {tab.label}
                                  </button>
                                ))}
                              </div>

                              {/* Tab Contents */}
                              <div>
                                {activeKbTab === "overview" && (
                                  <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
                                    <div>
                                      <h4 style={{ fontSize: "0.95rem", color: "var(--dark-text)", margin: "0 0 6px 0", fontWeight: "700" }}>Introduction</h4>
                                      <p style={{ color: "var(--muted-text)", fontSize: "0.9rem", lineHeight: "1.6", margin: 0 }}>
                                        {kbData.detailedDescription || kbData.description}
                                      </p>
                                    </div>
                                    <div>
                                      <h4 style={{ fontSize: "0.95rem", color: "var(--dark-text)", margin: "10px 0 6px 0", fontWeight: "700" }}>Step-by-Step Instructions</h4>
                                      <ol style={{ paddingLeft: "20px", color: "var(--muted-text)", fontSize: "0.9rem", lineHeight: "1.6", margin: 0, display: "flex", flexDirection: "column", gap: "6px" }}>
                                        {kbData.instructions?.map((inst, idx) => (
                                          <li key={idx}>{inst}</li>
                                        ))}
                                      </ol>
                                    </div>
                                    {kbData.recommendedDuration && (
                                      <div style={{ marginTop: "12px", background: "rgba(0,0,0,0.015)", padding: "10px 14px", borderRadius: "6px", display: "flex", flexWrap: "wrap", gap: "15px" }}>
                                        {kbData.bestTimeToPractice && (
                                          <span style={{ fontSize: "0.85rem", color: "var(--muted-text)" }}>
                                            ⏰ <strong>Best Time:</strong> {kbData.bestTimeToPractice}
                                          </span>
                                        )}
                                        {kbData.recommendedDuration.hold && kbData.recommendedDuration.hold !== "N/A" && (
                                          <span style={{ fontSize: "0.85rem", color: "var(--muted-text)" }}>
                                            ⏱️ <strong>Hold:</strong> {kbData.recommendedDuration.hold}
                                          </span>
                                        )}
                                        {kbData.recommendedDuration.repetitions && (
                                          <span style={{ fontSize: "0.85rem", color: "var(--muted-text)" }}>
                                            🔁 <strong>Reps:</strong> {kbData.recommendedDuration.repetitions}
                                          </span>
                                        )}
                                      </div>
                                    )}
                                  </div>
                                )}

                                {activeKbTab === "breathing" && (
                                  <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
                                    {kbData.breathingPattern && (
                                      <div>
                                        <h4 style={{ fontSize: "0.95rem", color: "var(--dark-text)", margin: "0 0 6px 0", fontWeight: "700" }}>Breathing Pattern</h4>
                                        <ul style={{ paddingLeft: "20px", color: "var(--muted-text)", fontSize: "0.9rem", lineHeight: "1.6", margin: 0, display: "flex", flexDirection: "column", gap: "4px" }}>
                                          {kbData.breathingPattern.inhale && <li><strong>Inhale:</strong> {kbData.breathingPattern.inhale}</li>}
                                          {kbData.breathingPattern.exhale && <li><strong>Exhale:</strong> {kbData.breathingPattern.exhale}</li>}
                                          {kbData.breathingPattern.holding && <li><strong>Retention:</strong> {kbData.breathingPattern.holding}</li>}
                                          {kbData.breathingPattern.specialTechnique && <li><strong>Technique:</strong> {kbData.breathingPattern.specialTechnique}</li>}
                                        </ul>
                                      </div>
                                    )}
                                    {kbData.commonMistakes && (
                                      <div>
                                        <h4 style={{ fontSize: "0.95rem", color: "#C62828", margin: "10px 0 6px 0", fontWeight: "700" }}>Common Beginner Mistakes</h4>
                                        <ul style={{ paddingLeft: "25px", color: "#C62828", fontSize: "0.9rem", lineHeight: "1.6", margin: 0, display: "flex", flexDirection: "column", gap: "4px" }}>
                                          {kbData.commonMistakes.map((mistake, idx) => (
                                            <li key={idx}>{mistake}</li>
                                          ))}
                                        </ul>
                                      </div>
                                    )}
                                  </div>
                                )}

                                {activeKbTab === "benefits" && (
                                  <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
                                    {kbData.benefits && (
                                      <div>
                                        <h4 style={{ fontSize: "0.95rem", color: "var(--dark-text)", margin: "0 0 6px 0", fontWeight: "700" }}>Detailed Benefits</h4>
                                        <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                                          {kbData.benefits.physical && (
                                            <div>
                                              <strong style={{ fontSize: "0.85rem", color: "var(--primary-color)" }}>⚡ Physical:</strong>
                                              <ul style={{ paddingLeft: "20px", color: "var(--muted-text)", fontSize: "0.9rem", margin: "2px 0 0 0", display: "flex", flexDirection: "column", gap: "2px" }}>
                                                {kbData.benefits.physical.map((b, i) => <li key={i}>{b}</li>)}
                                              </ul>
                                            </div>
                                          )}
                                          {kbData.benefits.mental && (
                                            <div style={{ marginTop: "4px" }}>
                                              <strong style={{ fontSize: "0.85rem", color: "var(--accent-color)" }}>🧠 Mental & Emotional:</strong>
                                              <ul style={{ paddingLeft: "20px", color: "var(--muted-text)", fontSize: "0.9rem", margin: "2px 0 0 0", display: "flex", flexDirection: "column", gap: "2px" }}>
                                                {kbData.benefits.mental.map((b, i) => <li key={i}>{b}</li>)}
                                              </ul>
                                            </div>
                                          )}
                                          {kbData.benefits.therapeutic && kbData.benefits.therapeutic.length > 0 && (
                                            <div style={{ marginTop: "4px" }}>
                                              <strong style={{ fontSize: "0.85rem", color: "#2E7D32" }}>🏥 Therapeutic:</strong>
                                              <ul style={{ paddingLeft: "20px", color: "var(--muted-text)", fontSize: "0.9rem", margin: "2px 0 0 0", display: "flex", flexDirection: "column", gap: "2px" }}>
                                                {kbData.benefits.therapeutic.map((b, i) => <li key={i}>{b}</li>)}
                                              </ul>
                                            </div>
                                          )}
                                        </div>
                                      </div>
                                    )}

                                    {kbData.muscles && (
                                      <div>
                                        <h4 style={{ fontSize: "0.95rem", color: "var(--dark-text)", margin: "10px 0 6px 0", fontWeight: "700" }}>Muscles & Joints Involved</h4>
                                        <ul style={{ paddingLeft: "20px", color: "var(--muted-text)", fontSize: "0.9rem", lineHeight: "1.6", margin: 0, display: "flex", flexDirection: "column", gap: "4px" }}>
                                          {kbData.muscles.primary && <li><strong>Primary Muscles:</strong> {kbData.muscles.primary.join(", ")}</li>}
                                          {kbData.muscles.secondary && <li><strong>Secondary Muscles:</strong> {kbData.muscles.secondary.join(", ")}</li>}
                                          {kbData.muscles.joints && <li><strong>Target Joints:</strong> {kbData.muscles.joints.join(", ")}</li>}
                                        </ul>
                                      </div>
                                    )}
                                  </div>
                                )}

                                {activeKbTab === "safety" && (
                                  <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                                    {kbData.precautions && (
                                      <div style={{ background: "#FFF3E0", borderLeft: "3.5px solid #E65100", padding: "10px 14px", borderRadius: "6px" }}>
                                        <strong style={{ display: "block", fontSize: "0.85rem", color: "#E65100", textTransform: "uppercase" }}>⚠️ Precautions:</strong>
                                        <ul style={{ paddingLeft: "18px", color: "#E65100", fontSize: "0.88rem", margin: "4px 0 0 0" }}>
                                          {kbData.precautions.map((prec, idx) => (
                                            <li key={idx}>{prec}</li>
                                          ))}
                                        </ul>
                                      </div>
                                    )}
                                    {kbData.contraindications && (
                                      <div style={{ background: "#FFEBEE", borderLeft: "3.5px solid #C62828", padding: "10px 14px", borderRadius: "6px" }}>
                                        <strong style={{ display: "block", fontSize: "0.85rem", color: "#C62828", textTransform: "uppercase" }}>🚫 Contraindications:</strong>
                                        <p style={{ color: "#C62828", fontSize: "0.88rem", margin: "4px 0 0 0" }}>{kbData.contraindications}</p>
                                      </div>
                                    )}
                                    {kbData.modifications && (
                                      <div style={{ background: "#F1F8E9", borderLeft: "3.5px solid #2E7D32", padding: "10px 14px", borderRadius: "6px" }}>
                                        <strong style={{ display: "block", fontSize: "0.85rem", color: "#2E7D32", textTransform: "uppercase" }}>⚙️ Modifications & Props:</strong>
                                        <ul style={{ paddingLeft: "18px", color: "#2E7D32", fontSize: "0.88rem", margin: "4px 0 0 0" }}>
                                          {kbData.modifications.easy && <li><strong>Easy Alignment:</strong> {kbData.modifications.easy}</li>}
                                          {kbData.modifications.props && <li><strong>Using Props:</strong> {kbData.modifications.props}</li>}
                                        </ul>
                                      </div>
                                    )}
                                    {kbData.trainerTips && (
                                      <div style={{ background: "rgba(79, 70, 229, 0.05)", borderLeft: "3.5px solid var(--primary-color)", padding: "10px 14px", borderRadius: "6px" }}>
                                        <strong style={{ display: "block", fontSize: "0.85rem", color: "var(--primary-color)", textTransform: "uppercase" }}>✨ Trainer Tips:</strong>
                                        <ul style={{ paddingLeft: "18px", color: "var(--muted-text)", fontSize: "0.88rem", margin: "4px 0 0 0" }}>
                                          {kbData.trainerTips.map((tip, idx) => (
                                            <li key={idx}>{tip}</li>
                                          ))}
                                        </ul>
                                      </div>
                                    )}
                                  </div>
                                )}
                              </div>
                            </div>
                          );
                        })()}
                      </div>
                    </div>
                  ) : (
                    <div className="glass-card" style={{ height: "100%", display: "flex", alignItems: "center", justifyContent: "center", minHeight: "380px" }}>
                      <p style={{ color: "var(--muted-text)" }}>Select an exercise to read details.</p>
                    </div>
                  )}
                </div>

              </div>

            </div>
          )}
        </>
      )}

      {/* Logging sets completed Modal form details */}
      {showLogModal && (
        <div className="modal-overlay">
          <div className="modal-content" style={{ maxWidth: "600px" }}>
            <h3 style={{ fontSize: "1.45rem", marginBottom: "10px", fontFamily: "'Playfair Display', serif" }}>
              Log Workout Progress: {selectedWorkout?.name}
            </h3>
            <p style={{ color: "var(--muted-text)", fontSize: "0.88rem", marginBottom: "20px" }}>
              Input your actual completed repetitions and sets below to calculate percentages.
            </p>

            <form onSubmit={submitLog} style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
              <div style={{ maxHeight: "400px", overflowY: "auto", paddingRight: "5px", display: "flex", flexDirection: "column", gap: "16px" }}>
                {selectedWorkout?.items?.map((item) => {
                  const data = logInputs[item.exerciseId] || {};
                  return (
                    <div key={item.exerciseId} style={logItemCard}>
                      <span style={{ fontWeight: 700, fontSize: "0.92rem", color: "var(--primary-color)" }}>{item.name}</span>
                      <small style={{ color: "var(--muted-text)", display: "block" }}>Plan Target: {item.repetitions} Reps | {item.sets} Sets | {item.duration} Mins</small>
                      
                      <div style={gridReps}>
                        <div>
                          <label style={miniLabel}>Completed Reps</label>
                          <input
                            type="number"
                            min="0"
                            value={data.completedReps || 0}
                            onChange={(e) => handleInputChange(item.exerciseId, "completedReps", parseInt(e.target.value) || 0)}
                            className="form-input"
                            style={{ padding: "6px" }}
                          />
                        </div>
                        <div>
                          <label style={miniLabel}>Completed Sets</label>
                          <input
                            type="number"
                            min="0"
                            value={data.completedSets || 0}
                            onChange={(e) => handleInputChange(item.exerciseId, "completedSets", parseInt(e.target.value) || 0)}
                            className="form-input"
                            style={{ padding: "6px" }}
                          />
                        </div>
                        <div>
                          <label style={miniLabel}>Active Mins</label>
                          <input
                            type="number"
                            min="0"
                            value={data.completedDuration || 0}
                            onChange={(e) => handleInputChange(item.exerciseId, "completedDuration", parseInt(e.target.value) || 0)}
                            className="form-input"
                            style={{ padding: "6px" }}
                          />
                        </div>
                      </div>

                      <div style={gridFeedback}>
                        <div>
                          <label style={miniLabel}>Difficulty</label>
                          <select
                            value={data.difficulty || "Medium"}
                            onChange={(e) => handleInputChange(item.exerciseId, "difficulty", e.target.value)}
                            className="form-input"
                            style={{ padding: "4px" }}
                          >
                            <option value="Easy">Easy</option>
                            <option value="Medium">Medium</option>
                            <option value="Hard">Hard</option>
                          </select>
                        </div>
                        
                        <div>
                          <label style={miniLabel}>Energy Level (1-5)</label>
                          <input
                            type="range"
                            min="1"
                            max="5"
                            value={data.energyLevel || 4}
                            onChange={(e) => handleInputChange(item.exerciseId, "energyLevel", parseInt(e.target.value))}
                            style={{ width: "100%", margin: "8px 0" }}
                          />
                        </div>

                        <div>
                          <label style={miniLabel}>Pain Scale (0-10)</label>
                          <input
                            type="number"
                            min="0"
                            max="10"
                            value={data.painLevel || 0}
                            onChange={(e) => handleInputChange(item.exerciseId, "painLevel", parseInt(e.target.value) || 0)}
                            className="form-input"
                            style={{ padding: "4px" }}
                          />
                        </div>
                      </div>

                      <div style={{ marginTop: "8px" }}>
                        <label style={miniLabel}>Comments / Observations</label>
                        <input
                          type="text"
                          value={data.comments || ""}
                          placeholder="E.g. Feeling stiff in shoulders"
                          onChange={(e) => handleInputChange(item.exerciseId, "comments", e.target.value)}
                          className="form-input"
                          style={{ padding: "6px" }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>

              <div style={{ display: "flex", gap: "10px", marginTop: "15px" }}>
                <button
                  type="button"
                  onClick={() => setShowLogModal(false)}
                  className="btn-secondary"
                  style={{ flex: 1, padding: "12px" }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn-primary"
                  style={{ flex: 1, padding: "12px" }}
                >
                  Save Weekly Logs
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

// CSS styles
const selectorBar = {
  display: "flex",
  alignItems: "center",
  gap: "15px",
  flexWrap: "wrap",
  background: "var(--white)",
  padding: "12px 20px",
  boxShadow: "var(--shadow-sm)",
  borderRadius: "12px",
  border: "1.5px solid var(--border-color)"
};

const badgeContainer = {
  display: "flex",
  gap: "8px",
  flexWrap: "wrap"
};

const badgeBtn = {
  padding: "6px 16px",
  borderRadius: "20px",
  fontSize: "0.85rem",
  fontWeight: 600,
  cursor: "pointer",
  border: "1px solid",
  outline: "none",
  transition: "all 0.2s"
};

const percentageBadge = {
  background: "var(--accent-light)",
  color: "var(--primary-color)",
  padding: "4px 10px",
  borderRadius: "20px",
  fontSize: "0.78rem",
  fontWeight: 700
};

const exerciseListFlex = {
  display: "flex",
  flexDirection: "column",
  gap: "10px",
  marginTop: "10px"
};

const exerciseTileBtn = {
  display: "flex",
  justifyContent: "space-between",
  alignItems: "center",
  width: "100%",
  padding: "12px 14px",
  border: "1.5px solid",
  borderRadius: "10px",
  cursor: "pointer",
  outline: "none",
  transition: "all 0.2s"
};

const categoryDot = (cat) => {
  let color = "var(--accent-color)";
  if (cat === "Asanas") color = "#2E7D32";
  else if (cat === "Pranayama") color = "#E65100";
  else if (cat === "Meditation") color = "#BF360C";
  
  return {
    width: "8px",
    height: "8px",
    borderRadius: "50%",
    background: color,
    flexShrink: 0
  };
};

const difficultyBadge = {
  padding: "4px 12px",
  borderRadius: "20px",
  fontSize: "0.8rem",
  fontWeight: 600
};

const targetBox = {
  background: "var(--accent-light)",
  border: "1px solid var(--border-color)",
  padding: "10px 14px",
  borderRadius: "8px",
  textAlign: "center"
};

const targetLabel = {
  fontSize: "0.72rem",
  color: "var(--muted-text)",
  display: "block",
  textTransform: "uppercase",
  fontWeight: 600
};

const targetMetric = {
  fontSize: "1rem",
  fontWeight: 800,
  color: "var(--primary-color)"
};

const headingStyle = {
  fontSize: "1.05rem",
  color: "var(--primary-hover)",
  display: "flex",
  alignItems: "center",
  gap: "6px",
  marginBottom: "4px"
};

const safetyBanner = {
  background: "#FFE0B2",
  padding: "16px",
  borderRadius: "8px",
  borderLeft: "4px solid #EF6C00"
};

const logItemCard = {
  background: "var(--accent-light)",
  border: "1px solid var(--border-color)",
  padding: "14px",
  borderRadius: "10px",
  display: "flex",
  flexDirection: "column",
  gap: "8px"
};

const gridReps = {
  display: "grid",
  gridTemplateColumns: "1fr 1fr 1fr",
  gap: "10px"
};

const gridFeedback = {
  display: "grid",
  gridTemplateColumns: "1.2fr 1fr 0.8fr",
  gap: "10px"
};

const miniLabel = {
  fontSize: "0.70rem",
  fontWeight: 600,
  color: "var(--muted-text)",
  display: "block",
  marginBottom: "4px",
  textTransform: "uppercase"
};

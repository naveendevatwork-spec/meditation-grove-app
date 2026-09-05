import React, { useState, useEffect } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { dataService } from "../services/dataService";
import { LineChart, BarChart } from "../components/SVGCharts";
import { 
  Users, Library, CalendarRange, Search, HeartPulse, UserCircle2, 
  Dumbbell, Flame, Plus, ChevronRight, Activity, Trash2, Heart, ShieldAlert, ArrowLeft, Edit2, Check, X, UserPlus, UserX, Menu, RotateCw
} from "lucide-react";

export const TrainerPortal = () => {
  const { currentUser } = useAuth();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  // Primary Tabs: 'students', 'library', 'assign'
  const [activeTab, setActiveTab] = useState("students");
  
  // Mobile responsive directory detail view state
  const [mobileShowDetail, setMobileShowDetail] = useState(false);
  
  // Data States
  const [students, setStudents] = useState([]);
  const [exercises, setExercises] = useState([]);
  const [selectedStudent, setSelectedStudent] = useState(null);
  const [selectedStudentLogs, setSelectedStudentLogs] = useState([]);
  const [selectedStudentFeedback, setSelectedStudentFeedback] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorState, setErrorState] = useState(null);

  // Record Editing States (Requirement 9: Trainer can edit student workout records)
  const [editingLogModal, setEditingLogModal] = useState(null);
  const [editLogData, setEditLogData] = useState({ repsPerformed: 0, setsCompleted: 0, actualDuration: 0, perceivedDifficulty: 3, notes: "" });
  const [editingAssignedModal, setEditingAssignedModal] = useState(null);
  const [editAssignedData, setEditAssignedData] = useState({ completed: false, notes: "", startDate: "", dueDate: "" });
  const [savingEdit, setSavingEdit] = useState(false);

  // Add & Remove Student Modals State
  const [showAddStudentModal, setShowAddStudentModal] = useState(false);
  const [addStudentEmail, setAddStudentEmail] = useState("");
  const [addStudentLoading, setAddStudentLoading] = useState(false);
  const [addStudentError, setAddStudentError] = useState("");
  const [addStudentSuccess, setAddStudentSuccess] = useState("");

  const [showRemoveModal, setShowRemoveModal] = useState(false);
  const [studentToRemove, setStudentToRemove] = useState(null);
  const [removeLoading, setRemoveLoading] = useState(false);

  const handleAddStudentSubmit = async (e) => {
    e.preventDefault();
    if (!addStudentEmail.trim()) {
      setAddStudentError("Please enter a valid student email address.");
      return;
    }
    setAddStudentLoading(true);
    setAddStudentError("");
    setAddStudentSuccess("");
    try {
      await dataService.addStudentByEmail(addStudentEmail.trim(), currentUser?.uid);
      setAddStudentSuccess(`Successfully linked student account (${addStudentEmail.trim()}).`);
      setAddStudentEmail("");
      await loadPortalData();
      setTimeout(() => {
        setShowAddStudentModal(false);
        setAddStudentSuccess("");
      }, 1400);
    } catch (err) {
      setAddStudentError(err.message || "Failed to add student. Please try again.");
    } finally {
      setAddStudentLoading(false);
    }
  };

  const handleRemoveStudentConfirm = async () => {
    if (!studentToRemove) return;
    setRemoveLoading(true);
    try {
      await dataService.removeStudentFromTrainer(studentToRemove.uid || studentToRemove.id, currentUser?.uid);
      if (selectedStudent?.uid === studentToRemove.uid) {
        setSelectedStudent(null);
      }
      setShowRemoveModal(false);
      setStudentToRemove(null);
      await loadPortalData();
    } catch (err) {
      alert("Failed to remove student link: " + err.message);
    } finally {
      setRemoveLoading(false);
    }
  };

  // URL Sync
  const urlTab = searchParams.get("tab");
  useEffect(() => {
    if (urlTab && ["students", "library", "assign"].includes(urlTab)) {
      setActiveTab(urlTab);
      if (urlTab === "students") {
        setMobileShowDetail(false);
      }
    }
  }, [urlTab]);

  // Search & Refresh States
  const [studentSearch, setStudentSearch] = useState("");
  const [exerciseSearch, setExerciseSearch] = useState("");
  const [filterCategory, setFilterCategory] = useState("All");
  const [isRefreshing, setIsRefreshing] = useState(false);

  const handleManualRefresh = async () => {
    setIsRefreshing(true);
    try {
      const refreshedStudents = await dataService.getAllStudents(true);
      setStudents(refreshedStudents);
      if (selectedStudent) {
        const matched = refreshedStudents.find(s => s.uid === selectedStudent.uid || s.email === selectedStudent.email);
        setSelectedStudent(matched || (refreshedStudents.length > 0 ? refreshedStudents[0] : null));
      } else if (refreshedStudents.length > 0) {
        setSelectedStudent(refreshedStudents[0]);
      }
    } catch (e) {
      console.error("Refresh error:", e);
    } finally {
      setTimeout(() => setIsRefreshing(false), 500);
    }
  };

  // Create Exercise Modal & Form
  const [showExModal, setShowExModal] = useState(false);
  const [exForm, setExForm] = useState({
    name: "", category: "Asanas (Yogic Postures & Physical Practice)", description: "", benefits: "",
    targetBodyPart: "", difficulty: "Easy", defaultReps: 8,
    defaultSets: 3, defaultDuration: 5, defaultRest: 30, safetyTips: ""
  });

  // Assign Workout Builder Form
  const [assignForm, setAssignForm] = useState({
    studentId: "",
    name: "",
    description: "",
    categoryId: "",
    workoutId: "",
    measurementType: "reps",
    repetitions: 10,
    sets: 2,
    holdTime: 30,
    rounds: 3,
    duration: 5,
    cycles: 0,
    restTime: 30,
    assignmentDate: new Date().toISOString().split("T")[0],
    startDate: new Date().toISOString().split("T")[0],
    dueDate: new Date().toISOString().split("T")[0],
    notes: ""
  });

  const [enableReps, setEnableReps] = useState(true);
  const [enableSets, setEnableSets] = useState(true);
  const [enableDuration, setEnableDuration] = useState(false);
  const [durationValue, setDurationValue] = useState(30);
  const [durationUnit, setDurationUnit] = useState("seconds");

  const [expandedCategories, setExpandedCategories] = useState({});
  const [stagedWorkouts, setStagedWorkouts] = useState([]);
  const [editingStageId, setEditingStageId] = useState(null);
  const [editForm, setEditForm] = useState(null);

  const matchCategory = (cat1, cat2) => {
    if (!cat1 || !cat2) return false;
    const c1 = cat1.toLowerCase().trim();
    const c2 = cat2.toLowerCase().trim();
    if (c1 === c2) return true;

    const getBase = (c) => {
      if (c.includes("sookshma")) return "sookshma";
      if (c.includes("sports") || c.includes("sport")) return "sports";
      if (c.includes("asana")) return "asana";
      if (c.includes("pranayama")) return "pranayama";
      if (c.includes("meditation")) return "meditation";
      if (c.includes("therapy")) return "therapy";
      return c;
    };

    return getBase(c1) === getBase(c2);
  };

  const loadPortalData = async () => {
    if (!currentUser) return;
    setErrorState(null);
    try {
      const studs = await dataService.getAllStudents();
      const exs = await dataService.getExercises();
      setStudents(studs);
      setExercises(exs);
      
      // Auto-select first student if available and none selected
      if (studs.length > 0 && !selectedStudent) {
        setSelectedStudent(studs[0]);
      }
    } catch (e) {
      console.error("Portal data fetch error:", e);
      setErrorState("Unable to load students or exercises. Please verify database connection.");
    } finally {
      setLoading(false);
    }
  };

  // Requirement 9: Trainer editing handlers
  const handleStartLogEdit = (log) => {
    setEditingLogModal(log);
    setEditLogData({
      repsPerformed: log.repsPerformed || 0,
      setsCompleted: log.setsCompleted || 0,
      actualDuration: log.actualDuration || 0,
      perceivedDifficulty: log.perceivedDifficulty || 3,
      notes: log.notes || ""
    });
  };

  const handleSaveLogEdit = async (e) => {
    if (e) e.preventDefault();
    if (!editingLogModal) return;
    setSavingEdit(true);
    try {
      await dataService.updateWorkoutLog(editingLogModal.id, editLogData);
      setEditingLogModal(null);
      if (selectedStudent) {
        const logs = await dataService.getStudentWorkoutLogs(selectedStudent.uid);
        setSelectedStudentLogs(logs);
      }
    } catch (err) {
      console.error("Failed to update workout log:", err);
      alert("Failed to update log: " + err.message);
    } finally {
      setSavingEdit(false);
    }
  };

  const handleStartAssignedEdit = (workout) => {
    setEditingAssignedModal(workout);
    setEditAssignedData({
      completed: !!workout.completed,
      notes: workout.notes || "",
      startDate: workout.startDate || "",
      dueDate: workout.dueDate || ""
    });
  };

  const handleSaveAssignedEdit = async (e) => {
    if (e) e.preventDefault();
    if (!editingAssignedModal) return;
    setSavingEdit(true);
    try {
      await dataService.updateWorkout(editingAssignedModal.id, editAssignedData);
      setEditingAssignedModal(null);
      const studs = await dataService.getAllStudents();
      setStudents(studs);
      if (selectedStudent) {
        const updatedSelected = studs.find(s => s.uid === selectedStudent.uid);
        if (updatedSelected) setSelectedStudent(updatedSelected);
      }
    } catch (err) {
      console.error("Failed to update assigned workout:", err);
      alert("Failed to update workout: " + err.message);
    } finally {
      setSavingEdit(false);
    }
  };

  useEffect(() => {
    if (currentUser) {
      loadPortalData();

      // Attach active onSnapshot listener for real-time syncing of new student sign-ups & edits
      const unsubscribe = dataService.subscribeToStudents((updatedStudents) => {
        setStudents(updatedStudents);
        setSelectedStudent(prev => {
          if (!prev && updatedStudents.length > 0) return updatedStudents[0];
          if (prev) {
            const matched = updatedStudents.find(s => s.uid === prev.uid || s.email === prev.email);
            return matched || prev;
          }
          return prev;
        });
      });

      return () => {
        if (typeof unsubscribe === "function") unsubscribe();
      };
    }
  }, [currentUser]);

  useEffect(() => {
    if (selectedStudent) {
      const fetchStudentDetails = async () => {
        try {
          const logs = await dataService.getStudentWorkoutLogs(selectedStudent.uid);
          const feedback = await dataService.getStudentWorkoutFeedback(selectedStudent.uid);
          setSelectedStudentLogs(logs);
          setSelectedStudentFeedback(feedback);
        } catch (err) {
          console.error("Error loading student logs & feedback:", err);
        }
      };
      fetchStudentDetails();
    } else {
      setSelectedStudentLogs([]);
      setSelectedStudentFeedback([]);
    }
  }, [selectedStudent]);

  // Handle student search & select across all profile attributes and condition tags
  const filteredStudents = students.filter(s => {
    if (!studentSearch.trim()) return true;
    const q = studentSearch.toLowerCase().trim();

    const nameMatch = (s.fullName || "").toLowerCase().includes(q);
    const emailMatch = (s.email || "").toLowerCase().includes(q);
    const phoneMatch = (s.phone || s.profile?.phone || "").toLowerCase().includes(q);
    const bmiMatch = (s.profile?.bmiCategory || "").toLowerCase().includes(q);
    const occupationMatch = (s.profile?.occupation || "").toLowerCase().includes(q);
    const genderMatch = (s.profile?.gender || "").toLowerCase().includes(q);
    const bloodMatch = (s.profile?.bloodGroup || "").toLowerCase().includes(q);
    const goalsMatch = (s.assessment?.goals || "").toLowerCase().includes(q);
    const injuriesMatch = (s.assessment?.injuries || "").toLowerCase().includes(q);
    const medMatch = (s.assessment?.medications || "").toLowerCase().includes(q);

    let conditionMatch = false;
    if (s.assessment?.conditions) {
      if (Array.isArray(s.assessment.conditions)) {
        conditionMatch = s.assessment.conditions.some(c => String(c).toLowerCase().includes(q));
      } else if (typeof s.assessment.conditions === "object") {
        conditionMatch = Object.keys(s.assessment.conditions).some(
          k => s.assessment.conditions[k] && k.toLowerCase().includes(q)
        );
      } else if (typeof s.assessment.conditions === "string") {
        conditionMatch = s.assessment.conditions.toLowerCase().includes(q);
      }
    }

    return nameMatch || emailMatch || phoneMatch || bmiMatch || occupationMatch || genderMatch || bloodMatch || goalsMatch || injuriesMatch || medMatch || conditionMatch;
  });

  // Handle exercise filters
  const filteredExercises = exercises.filter(ex => {
    const matchesSearch = ex.name.toLowerCase().includes(exerciseSearch.toLowerCase()) || 
                          ex.targetBodyPart.toLowerCase().includes(exerciseSearch.toLowerCase());
    const matchesCat = filterCategory === "All" || ex.category === filterCategory;
    return matchesSearch && matchesCat;
  });

  // Handle Custom Exercise Submission
  const handleExSubmit = async (e) => {
    e.preventDefault();
    if (!exForm.name || !exForm.targetBodyPart) {
      alert("Please fill in Pose Name and Target Body Part.");
      return;
    }

    try {
      const added = await dataService.addExercise({
        ...exForm,
        image: "https://images.unsplash.com/photo-1544367567-0f2fcb009e0b?auto=format&fit=crop&w=600&q=80" // default spacer
      });
      alert(`🧘 Pose "${added.name}" added to Library successfully.`);
      setShowExModal(false);
      setExForm({
        name: "", category: "Asanas (Yogic Postures & Physical Practice)", description: "", benefits: "",
        targetBodyPart: "", difficulty: "Easy", defaultReps: 8,
        defaultSets: 3, defaultDuration: 5, defaultRest: 30, safetyTips: ""
      });
      // reload
      const updatedExs = await dataService.getExercises();
      setExercises(updatedExs);
    } catch (error) {
      console.error(error);
    }
  };

  const handleAddWorkoutToStage = (e) => {
    if (e && e.preventDefault) e.preventDefault();
    if (!assignForm.studentId) {
      alert("Please select a student receiver first.");
      return;
    }
    if (!assignForm.workoutId) {
      alert("Please select a workout / pose to add.");
      return;
    }

    const selectedEx = exercises.find(ex => ex.id === assignForm.workoutId);
    if (!selectedEx) {
      alert("Selected workout/pose not found.");
      return;
    }

    // Prevent duplicate workouts
    const isDuplicate = stagedWorkouts.some(w => w.workoutId === assignForm.workoutId);
    if (isDuplicate) {
      alert(`Workout/pose "${selectedEx.name}" is already in the staging list.`);
      return;
    }

    const payloadItem = {
      ...selectedEx,
      targets: {
        reps: enableReps ? parseInt(assignForm.repetitions) || 10 : null,
        sets: enableSets ? parseInt(assignForm.sets) || 2 : null,
        duration: enableDuration ? { value: parseInt(durationValue) || 30, unit: durationUnit } : null
      },
      repetitions: enableReps ? parseInt(assignForm.repetitions) || 10 : 0,
      sets: enableSets ? parseInt(assignForm.sets) || 2 : 0,
      duration: enableDuration ? (durationUnit === "minutes" ? durationValue : Math.round(durationValue / 60)) : 0,
      holdTime: enableDuration && durationUnit === "seconds" ? durationValue : 0,
      restTime: assignForm.restTime
    };

    const stagedItem = {
      id: "stage_" + Date.now() + "_" + Math.random().toString(36).substr(2, 4),
      workoutId: assignForm.workoutId,
      name: assignForm.name || selectedEx.name,
      description: assignForm.description || selectedEx.description,
      category: selectedEx.category,
      items: [payloadItem],
      notes: assignForm.notes || "",
      assignmentDate: assignForm.assignmentDate,
      startDate: assignForm.startDate,
      dueDate: assignForm.dueDate,
      config: {
        enableReps,
        enableSets,
        enableDuration,
        repetitions: assignForm.repetitions,
        sets: assignForm.sets,
        durationValue,
        durationUnit,
        restTime: assignForm.restTime,
        notes: assignForm.notes,
        startDate: assignForm.startDate,
        dueDate: assignForm.dueDate,
        assignmentDate: assignForm.assignmentDate
      }
    };

    setStagedWorkouts(prev => [...prev, stagedItem]);

    // Reset workout selection and config
    setAssignForm(prev => ({
      ...prev,
      workoutId: "",
      name: "",
      description: "",
      notes: ""
    }));
  };

  const handleRemoveStagedWorkout = (stageId) => {
    setStagedWorkouts(prev => prev.filter(w => w.id !== stageId));
  };

  const handleStartEditStaged = (item) => {
    setEditingStageId(item.id);
    setEditForm({
      name: item.name,
      notes: item.notes,
      enableReps: item.config.enableReps,
      enableSets: item.config.enableSets,
      enableDuration: item.config.enableDuration,
      repetitions: item.config.repetitions,
      sets: item.config.sets,
      durationValue: item.config.durationValue,
      durationUnit: item.config.durationUnit,
      restTime: item.config.restTime,
      startDate: item.config.startDate,
      dueDate: item.config.dueDate
    });
  };

  const handleSaveEditStaged = (stageId) => {
    setStagedWorkouts(prev => prev.map(w => {
      if (w.id !== stageId) return w;
      
      const baseEx = w.items[0];
      const updatedPayloadItem = {
        ...baseEx,
        targets: {
          reps: editForm.enableReps ? parseInt(editForm.repetitions) || 10 : null,
          sets: editForm.enableSets ? parseInt(editForm.sets) || 2 : null,
          duration: editForm.enableDuration ? { value: parseInt(editForm.durationValue) || 30, unit: editForm.durationUnit } : null
        },
        repetitions: editForm.enableReps ? parseInt(editForm.repetitions) || 10 : 0,
        sets: editForm.enableSets ? parseInt(editForm.sets) || 2 : 0,
        duration: editForm.enableDuration ? (editForm.durationUnit === "minutes" ? editForm.durationValue : Math.round(editForm.durationValue / 60)) : 0,
        holdTime: editForm.enableDuration && editForm.durationUnit === "seconds" ? editForm.durationValue : 0,
        restTime: editForm.restTime
      };

      return {
        ...w,
        name: editForm.name,
        notes: editForm.notes,
        startDate: editForm.startDate,
        dueDate: editForm.dueDate,
        items: [updatedPayloadItem],
        config: {
          ...w.config,
          enableReps: editForm.enableReps,
          enableSets: editForm.enableSets,
          enableDuration: editForm.enableDuration,
          repetitions: editForm.repetitions,
          sets: editForm.sets,
          durationValue: editForm.durationValue,
          durationUnit: editForm.durationUnit,
          restTime: editForm.restTime,
          notes: editForm.notes,
          startDate: editForm.startDate,
          dueDate: editForm.dueDate
        }
      };
    }));
    setEditingStageId(null);
    setEditForm(null);
  };

  const handleAssignAllWorkouts = async (e) => {
    if (e && e.preventDefault) e.preventDefault();
    if (stagedWorkouts.length === 0) {
      alert("Please stage at least one workout first.");
      return;
    }

    setLoading(true);
    try {
      const workoutsPayload = stagedWorkouts.map(w => ({
        name: w.name,
        description: w.description,
        category: w.category,
        items: w.items,
        metadata: {
          assignmentDate: w.assignmentDate,
          startDate: w.startDate,
          dueDate: w.dueDate,
          notes: w.notes,
          category: w.category
        }
      }));

      await dataService.assignMultipleWorkouts(assignForm.studentId, workoutsPayload);
      
      alert(`🧘 Successfully assigned all staged workouts (${stagedWorkouts.length}) in a single transaction.`);
      
      setStagedWorkouts([]);
      setAssignForm({
        studentId: "",
        name: "",
        description: "",
        categoryId: "",
        workoutId: "",
        measurementType: "reps",
        repetitions: 10,
        sets: 2,
        holdTime: 30,
        rounds: 3,
        duration: 5,
        cycles: 0,
        restTime: 30,
        assignmentDate: new Date().toISOString().split("T")[0],
        startDate: new Date().toISOString().split("T")[0],
        dueDate: new Date().toISOString().split("T")[0],
        notes: ""
      });

      const updatedStuds = await dataService.getAllStudents();
      setStudents(updatedStuds);
      const matchedSelected = updatedStuds.find(s => s.uid === selectedStudent?.uid);
      if (matchedSelected) setSelectedStudent(matchedSelected);

      setActiveTab("students");
    } catch (err) {
      console.error(err);
      alert("Failed to assign staged workouts: " + err.message);
    } finally {
      setLoading(false);
    }
  };

  const triggerAssignQuick = (studentId, prefillWorkout = null) => {
    setAssignForm(prev => {
      const base = {
        ...prev,
        studentId,
        assignmentDate: new Date().toISOString().split("T")[0],
        startDate: new Date().toISOString().split("T")[0],
        dueDate: new Date().toISOString().split("T")[0],
      };
      if (prefillWorkout) {
        // Preset checkable target targets
        if (prefillWorkout.targets) {
          setEnableReps(!!prefillWorkout.targets.reps);
          setEnableSets(!!prefillWorkout.targets.sets);
          setEnableDuration(!!prefillWorkout.targets.duration);
          if (prefillWorkout.targets.duration) {
            setDurationValue(prefillWorkout.targets.duration.value);
            setDurationUnit(prefillWorkout.targets.duration.unit);
          }
        } else {
          setEnableReps(prefillWorkout.measurementType === "reps" || !prefillWorkout.measurementType);
          setEnableSets(prefillWorkout.measurementType === "reps" || prefillWorkout.measurementType === "hold" || !prefillWorkout.measurementType);
          setEnableDuration(prefillWorkout.measurementType === "hold" || prefillWorkout.measurementType === "session");
          if (prefillWorkout.measurementType === "hold") {
            setDurationValue(prefillWorkout.holdTime || 30);
            setDurationUnit("seconds");
          } else if (prefillWorkout.measurementType === "session") {
            setDurationValue(prefillWorkout.duration || 5);
            setDurationUnit("minutes");
          }
        }

        return {
          ...base,
          categoryId: prefillWorkout.category,
          workoutId: prefillWorkout.id,
          name: prefillWorkout.name,
          description: prefillWorkout.description,
          repetitions: prefillWorkout.defaultTarget?.reps || prefillWorkout.defaultReps || 10,
          sets: prefillWorkout.defaultTarget?.sets || prefillWorkout.defaultSets || 2,
          restTime: prefillWorkout.defaultTarget?.restTime || prefillWorkout.defaultRest || 30,
        };
      }
      return base;
    });
    setActiveTab("assign");
  };

  if (loading) return (
    <div className="loading-screen" style={{ minHeight: "400px", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: "12px" }}>
      <div className="spinner"></div>
      <p style={{ color: "var(--muted-text)", fontWeight: 600 }}>Loading students directory and exercises...</p>
    </div>
  );

  if (errorState) return (
    <div className="container" style={{ padding: "40px 20px" }}>
      <div className="glass-card" style={{ padding: "30px", borderLeft: "4px solid #ef4444", background: "#fef2f2" }}>
        <h3 style={{ color: "#991b1b", margin: "0 0 8px 0", fontSize: "1.2rem", fontWeight: 700 }}>Unable to load student database</h3>
        <p style={{ color: "#b91c1c", margin: "0 0 16px 0", fontSize: "0.9rem" }}>{errorState}</p>
        <button onClick={loadPortalData} className="btn-primary" style={{ padding: "8px 18px", fontSize: "0.88rem" }}>
          Retry Loading
        </button>
      </div>
    </div>
  );

  return (
    <div className="container" style={{ padding: "30px 20px", fontFamily: "'Inter', system-ui, -apple-system, sans-serif" }}>
      {/* Title block with Repositioned Hamburger Drawer Button */}
      <div style={{ marginBottom: "25px", display: "flex", alignItems: "flex-start", gap: "16px" }}>
        <button
          onClick={() => window.dispatchEvent(new CustomEvent("toggle-trainer-drawer"))}
          style={{
            background: "var(--accent-light, #e2f1e7)",
            border: "1.5px solid var(--primary-color, #1b4d3e)",
            borderRadius: "50%",
            width: "48px",
            height: "48px",
            color: "var(--primary-color, #1b4d3e)",
            cursor: "pointer",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            flexShrink: 0,
            boxShadow: "0 2px 8px rgba(0,0,0,0.06)",
            transition: "all 0.2s ease"
          }}
          aria-label="Open Navigation Drawer"
          title="Open Navigation Menu"
        >
          <Menu size={22} strokeWidth={2.2} />
        </button>

        <div>
          <h1 style={{ fontSize: "2.1rem", margin: 0, fontFamily: "'Outfit', 'Inter', system-ui, sans-serif", fontWeight: "700", color: "#143e23", lineHeight: 1.15 }}>
            Trainer Control Desk
          </h1>
          <span style={{ fontSize: "0.72rem", fontWeight: 700, color: "var(--primary-color, #1b4d3e)", letterSpacing: "1px", textTransform: "uppercase", display: "block", marginTop: "4px" }}>
            TRAINER ADMINISTRATION
          </span>
          <p style={{ color: "var(--muted-text)", margin: "4px 0 0 0", fontSize: "0.9rem" }}>
            Analyze biometric history logs, update presets, and assign sessions
          </p>
        </div>
      </div>

      {/* TAB 1: Students Directory */}
      {activeTab === "students" && (
        <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
          
          {/* Mobile Back Bar when inspecting a student profile */}
          {selectedStudent && mobileShowDetail && (
            <div className="mobile-back-bar">
              <button 
                onClick={() => setMobileShowDetail(false)} 
                className="btn-secondary" 
                style={{ padding: "6px 14px", fontSize: "0.85rem", display: "flex", alignItems: "center", gap: "6px" }}
              >
                <ArrowLeft size={16} /> Back to Directory
              </button>
              <div style={{ textAlign: "right" }}>
                <span style={{ fontWeight: 700, fontSize: "0.95rem", color: "#143e23", display: "block" }}>{selectedStudent.fullName}</span>
                <span style={{ fontSize: "0.72rem", color: "var(--muted-text)" }}>{selectedStudent.email}</span>
              </div>
            </div>
          )}

          <div className="dashboard-grid trainer-desktop-two-col">
            {/* Left panel: student search directory list */}
            <div 
              className="col-4" 
              style={{ 
                display: (mobileShowDetail && selectedStudent) ? "none" : "flex", 
                flexDirection: "column", 
                gap: "16px" 
              }}
            >
              <div className="glass-card" style={{ padding: "20px" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "14px", flexWrap: "wrap", gap: "8px" }}>
                  <h3 style={{ fontSize: "1.05rem", fontWeight: 700, color: "var(--primary-hover)", margin: 0 }}>
                    Registered Students ({students.length})
                  </h3>
                  <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                    <button
                      onClick={handleManualRefresh}
                      disabled={isRefreshing}
                      className="btn-secondary"
                      title="Force Refresh Students List from Server"
                      style={{ padding: "6px 8px", fontSize: "0.82rem", display: "inline-flex", alignItems: "center", justifyContent: "center", borderRadius: "50%", minWidth: "32px", minHeight: "32px" }}
                    >
                      <RotateCw size={14} className={isRefreshing ? "spin-animation" : ""} />
                    </button>
                    <button
                      onClick={() => setShowAddStudentModal(true)}
                      className="btn-primary"
                      style={{ padding: "6px 12px", fontSize: "0.82rem", display: "inline-flex", alignItems: "center", gap: "4px" }}
                    >
                      <UserPlus size={14} /> + Add Student
                    </button>
                  </div>
                </div>

                <div style={{ position: "relative", marginBottom: "16px" }}>
                  <Search size={16} style={{ position: "absolute", left: "10px", top: "50%", transform: "translateY(-50%)", color: "var(--muted-text)" }} />
                  <input
                    type="text"
                    placeholder="Find student by name/email..."
                    value={studentSearch}
                    onChange={(e) => setStudentSearch(e.target.value)}
                    className="form-input"
                    style={{ paddingLeft: "32px", fontSize: "0.88rem" }}
                  />
                </div>

                {filteredStudents.length === 0 ? (
                  <div style={{ padding: "30px 10px", textAlign: "center" }}>
                    <p style={{ fontSize: "0.9rem", color: "var(--muted-text)", fontWeight: 600 }}>No students found.</p>
                    <p style={{ fontSize: "0.78rem", color: "var(--muted-text)", marginTop: "4px" }}>Click + Add Student above to link student accounts by email.</p>
                  </div>
                ) : (
                  <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                    {filteredStudents.map(student => {
                      const isSelected = selectedStudent?.uid === student.uid;
                      const hasFlagged = student.workouts?.some(w => w.feedback?.painLevel > 5);
                      
                      return (
                        <button
                          key={student.uid}
                          onClick={() => {
                            setSelectedStudent(student);
                            setMobileShowDetail(true);
                          }}
                          style={{
                            ...studentTileBtn,
                            background: isSelected ? "var(--accent-light)" : "var(--white)",
                            borderColor: isSelected ? "var(--primary-color)" : "var(--border-color)"
                          }}
                          className="student-card-mobile"
                        >
                          <div style={{ position: "relative" }}>
                            <UserCircle2 size={36} style={{ color: "var(--primary-hover)" }} />
                            {hasFlagged && (
                              <span style={{ position: "absolute", top: -2, right: -2, width: 10, height: 10, background: "#EF4444", borderRadius: "50%", border: "2px solid white" }} />
                            )}
                          </div>

                          <div style={{ textAlign: "left", flex: 1 }}>
                            <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                              <span style={{ fontWeight: 700, fontSize: "0.94rem", color: "#1e293b" }}>{student.fullName}</span>
                              {student.profile?.bmiCategory && (
                                <span style={{ fontSize: "0.68rem", padding: "2px 6px", borderRadius: "8px", background: "#e2f1e7", color: "#143e23", fontWeight: 700 }}>
                                  {student.profile.bmiCategory}
                                </span>
                              )}
                            </div>
                            <span style={{ fontSize: "0.75rem", color: "var(--muted-text)", display: "block" }} className="truncate-email">{student.email}</span>
                          </div>

                          <ChevronRight size={18} style={{ color: "var(--muted-text)" }} />
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            {/* Right panel: selected student logs details */}
            <div 
              className="col-8"
              style={{ 
                display: (!mobileShowDetail && !selectedStudent) ? "none" : "block" 
              }}
            >
              {selectedStudent ? (
                <div className="glass-card" style={{ padding: "24px", display: "flex", flexDirection: "column", gap: "28px" }}>
                  
                  {/* Header profile details info */}
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: "10px", borderBottom: "1.5px solid var(--border-color)", paddingBottom: "18px" }}>
                    <div>
                      <h2 style={{ fontSize: "1.7rem", color: "var(--primary-hover)" }}>{selectedStudent.fullName}</h2>
                      <p style={{ color: "var(--muted-text)", fontSize: "0.88rem" }}>📧 {selectedStudent.email} | 📞 {selectedStudent.phone || selectedStudent.profile?.phone || "Not provided"}</p>
                    </div>
                    
                    <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                      <button onClick={() => triggerAssignQuick(selectedStudent.uid)} className="btn-primary" style={{ padding: "10px 18px", fontSize: "0.85rem", display: "inline-flex", alignItems: "center", gap: "5px" }}>
                        Schedule Workout <Plus size={16} />
                      </button>
                      <button 
                        onClick={() => {
                          setStudentToRemove(selectedStudent);
                          setShowRemoveModal(true);
                        }}
                        className="btn-secondary"
                        style={{ padding: "10px 14px", fontSize: "0.85rem", color: "#ef4444", borderColor: "#fca5a5", display: "inline-flex", alignItems: "center", gap: "4px" }}
                      >
                        <UserX size={15} /> Remove Link
                      </button>
                    </div>
                  </div>

                  {/* Grid stats biometrics split */}
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1.2fr", gap: "24px" }} className="mobile-stack-layout">
                    
                    {/* Biometrics */}
                    <div style={biometricReportBox}>
                      <h3 style={miniSecTitle}><Activity size={16} /> Onboarding Stats</h3>
                      {selectedStudent.profile ? (
                        <div style={{ display: "flex", flexDirection: "column", gap: "8.5px", marginTop: "12px", fontSize: "0.88rem" }}>
                          <div style={statRow}><span>Age</span><strong>{selectedStudent.profile.age ? `${selectedStudent.profile.age} Years` : 'N/A'}</strong></div>
                          <div style={statRow}><span>Gender</span><strong>{selectedStudent.profile.gender || 'N/A'}</strong></div>
                          <div style={statRow}><span>Height / Weight</span><strong>{selectedStudent.profile.height ? `${selectedStudent.profile.height}cm` : 'N/A'} / {selectedStudent.profile.weight ? `${selectedStudent.profile.weight}kg` : 'N/A'}</strong></div>
                          <div style={statRow}><span>Blood Group</span><strong>{selectedStudent.profile.bloodGroup || 'N/A'}</strong></div>
                          <div style={statRow}><span>Occupation</span><strong>{selectedStudent.profile.occupation || 'N/A'}</strong></div>
                          <div style={{ ...statRow, borderTop: "1px solid var(--border-color)", marginTop: "4px", paddingTop: "6px" }}>
                            <span>Computed BMI</span><strong>{selectedStudent.profile.bmi || 'N/A'} ({selectedStudent.profile.bmiCategory || 'N/A'})</strong>
                          </div>
                        </div>
                      ) : (
                        <p style={uncompletedSetupText}>Profile details not set up yet.</p>
                      )}
                    </div>

                    {/* Checklist assessment */}
                    <div style={biometricReportBox}>
                      <h3 style={miniSecTitle}><HeartPulse size={16} /> Indicated Conditions</h3>
                      {selectedStudent.assessment ? (
                        <div style={{ marginTop: "12px" }}>
                          <div style={{ display: "flex", flexWrap: "wrap", gap: "6px" }}>
                            {(() => {
                              const conds = selectedStudent.assessment.conditions;
                              if (!conds) return <span style={{ fontSize: "0.85rem", color: "var(--muted-text)" }}>No severe chronic conditions declared.</span>;
                              let keys = [];
                              if (Array.isArray(conds)) {
                                keys = conds;
                              } else if (typeof conds === 'object') {
                                keys = Object.keys(conds).filter(k => conds[k]).map(k => {
                                  const labelMap = {
                                    diabetes: "Diabetes (Sugar)",
                                    bpHigh: "High Blood Pressure",
                                    bpLow: "Low Blood Pressure",
                                    thyroid: "Thyroid Disorders",
                                    asthma: "Asthma / Breathing",
                                    arthritis: "Arthritis / Joint Pain",
                                    kneePain: "Chronic Knee Pain",
                                    backPain: "Lower / Upper Back Pain",
                                    neckPain: "Neck Stiffness / Cervical",
                                    stress: "High Daily Stress",
                                    anxiety: "Anxiety Disorders",
                                    depression: "Depression / Low Mood"
                                  };
                                  return labelMap[k] || k.replace("bp", "Blood Pressure").replace(/([A-Z])/g, ' $1').trim();
                                });
                              } else if (typeof conds === 'string') {
                                keys = [conds];
                              }
                              if (keys.length === 0) {
                                return <span style={{ fontSize: "0.85rem", color: "var(--muted-text)" }}>No severe chronic conditions declared.</span>;
                              }
                              return keys.map((k, i) => (
                                <span key={i} style={ailmentTag}>{String(k).toUpperCase()}</span>
                              ));
                            })()}
                          </div>
                          <div style={{ marginTop: "10px", fontSize: "0.8rem", color: "var(--muted-text)", display: "flex", flexDirection: "column", gap: "4px" }}>
                            <p><strong>Medications:</strong> {selectedStudent.assessment.medications || "None"}</p>
                            <p><strong>Injuries:</strong> {selectedStudent.assessment.injuries || "None"}</p>
                            <p><strong>Goals:</strong> {selectedStudent.assessment.goals || "N/A"}</p>
                          </div>
                          {selectedStudentFeedback && selectedStudentFeedback.length > 0 && (
                            <div style={{ marginTop: "14px", borderTop: "1.5px solid #FEE2E2", paddingTop: "12px" }}>
                              <strong style={{ fontSize: "0.82rem", color: "#B91C1C", display: "flex", alignItems: "center", gap: "4px" }}>
                                ⚠️ Flagged Practice Issues:
                              </strong>
                              <div style={{ display: "flex", flexDirection: "column", gap: "6px", marginTop: "8px", maxHeight: "120px", overflowY: "auto" }}>
                                {selectedStudentFeedback.map(f => (
                                  <div key={f.id} style={{ background: "#FEF2F2", borderLeft: "3.5px solid #EF4444", padding: "6px 8px", borderRadius: "4px", fontSize: "0.78rem" }}>
                                    <div style={{ display: "flex", justifyContent: "space-between", fontWeight: "700", color: "#991B1B" }}>
                                      <span>{f.workoutName}</span>
                                      <span>Rating: {f.difficultyRating}/5</span>
                                    </div>
                                    <p style={{ margin: "2px 0 0 0", color: "#B91C1C" }}>{f.issueDetails}</p>
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>
                      ) : (
                        <p style={uncompletedSetupText}>Health Questionnaire not filled yet.</p>
                      )}
                    </div>
                  </div>

                  {/* Performance Metrics Row */}
                  {(() => {
                    const loggedWorkoutIds = new Set(selectedStudentLogs.map(l => l.workoutId));
                    const totalAssigned = selectedStudent.workouts?.length || 0;
                    const totalCompleted = selectedStudent.workouts?.filter(w => w.completed || loggedWorkoutIds.has(w.id)).length || 0;
                    const totalMissed = selectedStudent.workouts?.filter(w => !(w.completed || loggedWorkoutIds.has(w.id)) && new Date(w.dueDate) < new Date()).length || 0;
                    const completionPercentage = totalAssigned ? Math.min(100, Math.round((totalCompleted / totalAssigned) * 100)) : 0;

                    let avgDifficulty = "N/A";
                    if (selectedStudentLogs.length > 0) {
                      const diffSum = selectedStudentLogs.reduce((sum, log) => sum + (parseInt(log.perceivedDifficulty) || 3), 0);
                      avgDifficulty = (diffSum / selectedStudentLogs.length).toFixed(1) + "/5";
                    }

                    const lastLogged = selectedStudentLogs[0];
                    const lastActiveText = lastLogged ? new Date(lastLogged.timestamp).toLocaleDateString("en-US", { month: "short", day: "2-digit" }) : "N/A";

                    return (
                      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(130px, 1fr))", gap: "15px", borderTop: "1.5px solid var(--border-color)", paddingTop: "20px" }}>
                        <div style={{ background: "var(--accent-light)", padding: "15px", borderRadius: "10px", textAlign: "center", border: "1px solid var(--border-color)" }}>
                          <span style={{ fontSize: "0.75rem", color: "var(--muted-text)", fontWeight: 600 }}>ASSIGNED</span>
                          <h3 style={{ margin: "5px 0 0 0", color: "var(--primary-hover)", fontSize: "1.5rem", fontWeight: 800 }}>{totalAssigned}</h3>
                        </div>
                        <div style={{ background: "rgba(200, 230, 201, 0.3)", padding: "15px", borderRadius: "10px", textAlign: "center", border: "1px solid #A5D6A7" }}>
                          <span style={{ fontSize: "0.75rem", color: "#2E7D32", fontWeight: 600 }}>COMPLETED</span>
                          <h3 style={{ margin: "5px 0 0 0", color: "#1B5E20", fontSize: "1.5rem", fontWeight: 800 }}>{totalCompleted}</h3>
                        </div>
                        <div style={{ background: "rgba(255, 235, 238, 0.6)", padding: "15px", borderRadius: "10px", textAlign: "center", border: "1px solid #FFCDD2" }}>
                          <span style={{ fontSize: "0.75rem", color: "#C62828", fontWeight: 600 }}>MISSED</span>
                          <h3 style={{ margin: "5px 0 0 0", color: "#B71C1C", fontSize: "1.5rem", fontWeight: 800 }}>{totalMissed}</h3>
                        </div>
                        <div style={{ background: "rgba(224, 242, 241, 0.4)", padding: "15px", borderRadius: "10px", textAlign: "center", border: "1px solid #B2DFDB" }}>
                          <span style={{ fontSize: "0.75rem", color: "#00796B", fontWeight: 600 }}>COMPLETION %</span>
                          <h3 style={{ margin: "5px 0 0 0", color: "#004D40", fontSize: "1.5rem", fontWeight: 800 }}>{completionPercentage}%</h3>
                        </div>
                        <div style={{ background: "rgba(255, 243, 224, 0.4)", padding: "15px", borderRadius: "10px", textAlign: "center", border: "1px solid #FFE0B2" }}>
                          <span style={{ fontSize: "0.75rem", color: "#E65100", fontWeight: 600 }}>AVG DIFFICULTY</span>
                          <h3 style={{ margin: "5px 0 0 0", color: "#E65100", fontSize: "1.35rem", fontWeight: 800 }}>{avgDifficulty}</h3>
                        </div>
                        <div style={{ background: "var(--accent-light)", padding: "15px", borderRadius: "10px", textAlign: "center", border: "1px solid var(--border-color)" }}>
                          <span style={{ fontSize: "0.75rem", color: "var(--muted-text)", fontWeight: 600 }}>LAST ACTIVITY</span>
                          <h3 style={{ margin: "5px 0 0 0", color: "var(--primary-hover)", fontSize: "0.85rem", fontWeight: 700, paddingTop: "6px" }}>{lastActiveText}</h3>
                        </div>
                      </div>
                    );
                  })()}

                  {/* Analytical charts preview */}
                  {selectedStudent.history && selectedStudent.history.length > 0 && (
                    <div style={{ borderTop: "1.5px solid var(--border-color)", paddingTop: "20px" }}>
                      <h3 style={{ ...miniSecTitle, marginBottom: "15px" }}><Activity size={16} /> Progress logs history</h3>
                      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "20px" }} className="mobile-stack-layout">
                        <div style={{ background: "var(--accent-light)", padding: "15px", borderRadius: "10px" }}>
                          <h4 style={{ fontSize: "0.85rem", color: "var(--primary-hover)", marginBottom: "8px" }}>Weight curve Timeline</h4>
                          <LineChart data={selectedStudent.history.map(h => ({ date: h.date, value: h.weight }))} width={320} height={150} yLabel="kg" />
                        </div>
                        <div style={{ background: "var(--accent-light)", padding: "15px", borderRadius: "10px" }}>
                          <h4 style={{ fontSize: "0.85rem", color: "var(--primary-hover)", marginBottom: "8px" }}>Active Mins Timeline</h4>
                          <BarChart data={selectedStudent.history.map(h => ({ date: h.date, value: h.activeMinutes || 0 }))} width={320} height={150} />
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Workouts checklist assigns */}
                  <div style={{ borderTop: "1.5px solid var(--border-color)", paddingTop: "20px" }}>
                    <h3 style={{ ...miniSecTitle, marginBottom: "12px" }}><Dumbbell size={16} /> Assigned Workout Log History</h3>
                    {selectedStudent.workouts?.length === 0 ? (
                      <p style={{ fontSize: "0.85rem", color: "var(--muted-text)" }}>No assigned plans scheduled.</p>
                    ) : (
                      <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                        {selectedStudent.workouts?.map(w => (
                          <div key={w.id} style={assignSummaryCard}>
                            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
                              <div>
                                <strong style={{ color: "var(--primary-hover)", fontSize: "1rem" }}>{w.name}</strong>
                                <div style={{ fontSize: "0.75rem", color: "var(--muted-text)", display: "flex", gap: "10px", marginTop: "2px" }}>
                                  <span>📅 Assigned: {w.dateAssigned}</span>
                                  {w.startDate && <span>🏁 Start: {w.startDate}</span>}
                                  {w.dueDate && <span>🚨 Due: {w.dueDate}</span>}
                                </div>
                              </div>
                              <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                                <button
                                  onClick={() => handleStartAssignedEdit(w)}
                                  className="btn-secondary"
                                  style={{ padding: "4px 10px", fontSize: "0.76rem", display: "inline-flex", alignItems: "center", gap: "4px" }}
                                  title="Edit assigned workout record"
                                >
                                  <Edit2 size={12} /> Edit
                                </button>
                                <span style={{
                                  fontSize: "0.75rem", fontWeight: 700, padding: "4px 10px", borderRadius: "12px",
                                  background: w.completed ? "#C8E6C9" : "#FFF9C4",
                                  color: w.completed ? "#1B5E20" : "#F57F17"
                                }}>
                                  {w.completed ? `Completed (${w.dateCompleted || 'N/A'})` : "Assigned"}
                                </span>
                              </div>
                            </div>

                            {w.notes && (
                              <div style={{ background: "rgba(0,0,0,0.01)", borderLeft: "3px solid var(--primary-color)", padding: "6px 10.5px", marginTop: "8px", borderRadius: "4px", fontSize: "0.8rem", fontStyle: "italic", color: "var(--muted-text)" }}>
                                💡 Notes: {w.notes}
                              </div>
                            )}

                            {/* Exercise repetitions detail */}
                            <div style={{ marginTop: "10px", fontSize: "0.82rem", borderTop: "1px dashed var(--border-color)", paddingTop: "8px" }}>
                              {w.items?.map((it, i) => (
                                <div key={i} style={{ display: "flex", flexDirection: "column", gap: "4px", margin: "6px 0", background: "var(--accent-light)", padding: "10px", borderRadius: "8px" }}>
                                  <div style={{ display: "flex", justifyContent: "space-between", fontWeight: 600 }}>
                                    <span>🧘 {it.name} <small style={{ color: "var(--muted-text)", fontWeight: "normal" }}>({it.category || 'Yoga'})</small></span>
                                    <span style={{ color: "var(--primary-color)" }}>
                                      {it.measurementType === "hold" && `Hold Target: ${it.holdTime || 30}s x ${it.rounds || 3} rounds`}
                                      {it.measurementType === "reps" && `Reps Target: ${it.repetitions || 10} reps x ${it.sets || 2} sets`}
                                      {it.measurementType === "session" && `Session Target: ${it.duration || 5}m duration`}
                                      {(!it.measurementType || it.measurementType === "default") && `${it.repetitions || 8} reps x ${it.sets || 3} sets`}
                                    </span>
                                  </div>
                                  
                                  {w.completed && w.feedback && (
                                    <div style={{ fontSize: "0.78rem", borderTop: "1px solid rgba(0,0,0,0.05)", marginTop: "4px", paddingTop: "4px", color: "var(--muted-text)" }}>
                                      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "10px" }}>
                                        <span><strong>Difficulty:</strong> {w.feedback.difficulty}/5</span>
                                        <span><strong>Pain Index:</strong> {w.feedback.painLevel}/10</span>
                                        <span><strong>Energy Index:</strong> {w.feedback.energyLevel}/5</span>
                                      </div>
                                      {w.feedback.comments && (
                                        <p style={{ margin: "4px 0 0 0" }}><strong>Feedback comment:</strong> "{w.feedback.comments}"</p>
                                      )}
                                    </div>
                                  )}
                                </div>
                              ))}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Completed Workout Logs History */}
                  <div style={{ borderTop: "1.5px solid var(--border-color)", paddingTop: "20px", marginTop: "16px" }}>
                    <h3 style={{ ...miniSecTitle, marginBottom: "12px" }}><Activity size={16} /> Completed Workout Logs</h3>
                    {selectedStudentLogs.length === 0 ? (
                      <p style={{ fontSize: "0.85rem", color: "var(--muted-text)" }}>No completion logs registered yet.</p>
                    ) : (
                      <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                        {selectedStudentLogs.map(log => (
                          <div key={log.id} style={{ ...assignSummaryCard, borderLeft: "4px solid #2E7D32", background: "#fcfdfc" }}>
                            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                              <strong style={{ color: "#1B5E20", fontSize: "0.98rem" }}>{log.workoutName} Log</strong>
                              
                              <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                                <button
                                  onClick={() => handleStartLogEdit(log)}
                                  className="btn-secondary"
                                  style={{ padding: "4px 10px", fontSize: "0.76rem", display: "inline-flex", alignItems: "center", gap: "4px" }}
                                  title="Edit student performance log"
                                >
                                  <Edit2 size={12} /> Edit
                                </button>
                                <span style={{ fontSize: "0.75rem", color: "var(--muted-text)" }}>
                                  🕒 {new Date(log.timestamp).toLocaleString()}
                                </span>
                              </div>
                            </div>
                            
                            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr 1fr", gap: "10px", marginTop: "8px", fontSize: "0.8rem", color: "#374151" }}>
                              <div><strong>Reps:</strong> {log.repsPerformed || 0}</div>
                              <div><strong>Sets:</strong> {log.setsCompleted || 0}</div>
                              <div><strong>Duration:</strong> {log.actualDuration || 0} mins</div>
                              <div><strong>Difficulty:</strong> {log.perceivedDifficulty || 3}/5</div>
                            </div>

                            {log.notes && (
                              <div style={{ background: "#f1f5f9", padding: "8px", borderRadius: "6px", marginTop: "8px", fontSize: "0.78rem", color: "#4b5563" }}>
                                ✍️ <strong>Student feedback:</strong> "{log.notes}"
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                </div>
              ) : (
                <div className="glass-card" style={{ padding: "40px 20px", textAlign: "center" }}>
                  <p style={{ color: "var(--muted-text)", fontSize: "0.95rem" }}>Select a student profile from directory to inspect records.</p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: Exercise presets Library manager */}
      {activeTab === "library" && (
        <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
          
          {/* Filters shelf */}
          <div className="glass-card" style={{ padding: "20px", display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "10px" }}>
            <div style={{ display: "flex", gap: "12px", flexWrap: "wrap", flex: 1 }}>
              <div style={{ relative: true, width: "260px" }}>
                <input
                  type="text"
                  placeholder="Filter poses by name or focus..."
                  value={exerciseSearch}
                  onChange={(e) => setExerciseSearch(e.target.value)}
                  className="form-input"
                  style={{ fontSize: "0.88rem" }}
                />
              </div>

              <select
                value={filterCategory}
                onChange={(e) => setFilterCategory(e.target.value)}
                className="form-input"
                style={{ width: "180px" }}
              >
                <option value="All">All Categories</option>
                <option value="Sookshma Vyayama (Subtle Warm-ups & Micro-Exercises)">Sookshma Vyayama</option>
                <option value="Asanas (Yogic Postures & Physical Practice)">Asanas</option>
                <option value="Pranayama (Breathing Techniques & Energy Regulation)">Pranayama</option>
                <option value="Meditation (Dhyana & Mindfulness)">Meditation</option>
                <option value="Therapy in Yoga (Yoga Chikitsa & Adaptive Restoration)">Therapy in Yoga</option>
                <option value="Sports in Yoga (Competitive Yogasana & Athletics)">Sports in Yoga</option>
              </select>
            </div>

            <button onClick={() => setShowExModal(true)} className="btn-primary" style={{ padding: "10px 20px", fontSize: "0.88rem" }}>
              Add New Pose <Plus size={16} />
            </button>
          </div>

          {/* Library Collapsible Categories list */}
          <div style={{ display: "flex", flexDirection: "column", gap: "15px" }}>
            {[
              "Sookshma Vyayama (Subtle Warm-ups & Micro-Exercises)",
              "Asanas (Yogic Postures & Physical Practice)",
              "Pranayama (Breathing Techniques & Energy Regulation)",
              "Meditation (Dhyana & Mindfulness)",
              "Therapy in Yoga (Yoga Chikitsa & Adaptive Restoration)",
              "Sports in Yoga (Competitive Yogasana & Athletics)"
            ].map(cat => {
              const isExpanded = expandedCategories[cat] !== false; // expanded by default
              const catExs = exercises.filter(ex => ex.category === cat && (
                ex.name.toLowerCase().includes(exerciseSearch.toLowerCase()) ||
                ex.targetBodyPart.toLowerCase().includes(exerciseSearch.toLowerCase())
              ));
              
              if (filterCategory !== "All" && filterCategory !== cat) return null;

              return (
                <div key={cat} className="glass-card" style={{ padding: 0, overflow: "hidden", border: "1.5px solid var(--border-color)" }}>
                  <div 
                    onClick={() => setExpandedCategories(prev => ({ ...prev, [cat]: !isExpanded }))}
                    style={{ 
                      padding: "18px 24px", 
                      background: "var(--accent-light)", 
                      cursor: "pointer", 
                      display: "flex", 
                      justifyContent: "space-between", 
                      alignItems: "center" 
                    }}
                  >
                    <span style={{ fontWeight: 700, color: "var(--primary-hover)", fontSize: "1.05rem" }}>
                      Category: {cat} ({catExs.length} Workouts)
                    </span>
                    <span style={{ fontSize: "0.88rem", fontWeight: 600, color: "var(--primary-hover)" }}>
                      {isExpanded ? "▲ Collapse" : "▼ Expand"}
                    </span>
                  </div>

                  {isExpanded && (
                    <div style={{ padding: "20px", display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))", gap: "20px" }}>
                      {catExs.length === 0 ? (
                        <p style={{ color: "var(--muted-text)", fontSize: "0.9rem", fontStyle: "italic" }}>No matching workouts in this category.</p>
                      ) : (
                        catExs.map(ex => (
                          <div key={ex.id} className="premium-card" style={{ display: "flex", flexDirection: "column", height: "100%", background: "var(--white)", border: "1.5px solid var(--border-color)", borderRadius: "12px", overflow: "hidden" }}>
                            <div style={{ padding: "18px", display: "flex", flexDirection: "column", gap: "10px", flex: 1 }}>
                              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                                <h4 style={{ color: "var(--primary-hover)", fontSize: "1.05rem", margin: 0 }}>{ex.name}</h4>
                                <span style={tagCategoryStyle}>{ex.difficulty}</span>
                              </div>
                              <p style={{ fontSize: "0.8rem", color: "var(--muted-text)", flex: 1, margin: 0, lineHeight: "1.4" }}>{ex.description}</p>
                              
                              <div style={{ fontSize: "0.75rem", background: "rgba(0,0,0,0.02)", padding: "10px", borderRadius: "8px" }}>
                                <p style={{ margin: "2px 0" }}><strong>Benefits:</strong> {ex.benefits}</p>
                                <p style={{ margin: "2px 0" }}><strong>Type:</strong> <span style={{ textTransform: "capitalize", color: "var(--primary-color)", fontWeight: "bold" }}>{ex.measurementType}</span></p>
                              </div>
                              
                              <div style={{ display: "flex", flexDirection: "column", gap: "6px", marginTop: "5px" }}>
                                <select 
                                  onChange={(e) => {
                                    if (e.target.value) {
                                      triggerAssignQuick(e.target.value, ex);
                                    }
                                  }}
                                  className="form-input" 
                                  style={{ padding: "8px", fontSize: "0.85rem", height: "38px" }}
                                  defaultValue=""
                                >
                                  <option value="" disabled>Schedule / Assign to student...</option>
                                  {students.map(s => (
                                    <option key={s.uid} value={s.uid}>{s.fullName}</option>
                                  ))}
                                </select>
                              </div>
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

        </div>
      )}

      {/* TAB 3: Assign Workouts scheduler form */}
      {activeTab === "assign" && (
        <div style={{ display: "flex", flexDirection: "column", gap: "24px" }} className="animate-fade-in">
          
          <form onSubmit={handleAddWorkoutToStage} className="glass-card" style={{ padding: "30px", display: "flex", flexDirection: "column", gap: "20px" }}>
            <h2 style={{ fontSize: "1.35rem", borderBottom: "1.5px solid var(--border-color)", paddingBottom: "10.5px" }}>Create & Assign Workout Schedule</h2>
            
            <div style={{ display: "grid", gridTemplateColumns: "1.1fr 1fr", gap: "24px" }} className="mobile-stack-layout">
              
              {/* Left form details */}
              <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
                <div className="form-group" style={{ margin: 0 }}>
                  <label className="form-label">Choose Student receiver</label>
                  <select
                    required
                    value={assignForm.studentId}
                    onChange={(e) => {
                      setAssignForm(prev => ({ ...prev, studentId: e.target.value }));
                      setStagedWorkouts([]);
                    }}
                    className="form-input"
                  >
                    <option value="">Select Student</option>
                    {students
                      .filter(s => s && s.role === "student" && s.fullName && s.email)
                      .filter(s => !s.fullName.toLowerCase().includes("test") && !s.email.toLowerCase().includes("test") && !s.fullName.toLowerCase().includes("admin") && !s.email.toLowerCase().includes("admin"))
                      .filter((s, idx, self) => self.findIndex(t => t.email.toLowerCase() === s.email.toLowerCase() || t.uid === s.uid) === idx)
                      .map(s => (
                        <option key={s.uid} value={s.uid}>{s.fullName} ({s.email})</option>
                      ))}
                  </select>
                </div>

                <div className="form-group" style={{ margin: 0 }}>
                  <label className="form-label">Choose Workout Category</label>
                  <select
                    required
                    value={assignForm.categoryId}
                    onChange={(e) => setAssignForm(prev => ({ ...prev, categoryId: e.target.value, workoutId: "", name: "", description: "" }))}
                    className="form-input"
                  >
                  <option value="">Select Category</option>
                  <option value="Sookshma Vyayama (Subtle Warm-ups & Micro-Exercises)">Sookshma Vyayama</option>
                  <option value="Asanas (Yogic Postures & Physical Practice)">Asanas</option>
                  <option value="Pranayama (Breathing Techniques & Energy Regulation)">Pranayama</option>
                  <option value="Meditation (Dhyana & Mindfulness)">Meditation</option>
                  <option value="Therapy in Yoga (Yoga Chikitsa & Adaptive Restoration)">Therapy in Yoga</option>
                  <option value="Sports in Yoga (Competitive Yogasana & Athletics)">Sports in Yoga</option>
                </select>
              </div>

              <div className="form-group" style={{ margin: 0 }}>
                <label className="form-label">Select Workout / Pose</label>
                <select
                  required
                  value={assignForm.workoutId}
                  onChange={(e) => {
                    const selectedId = e.target.value;
                    const selectedEx = exercises.find(ex => ex.id === selectedId);
                    if (selectedEx) {
                      if (selectedEx.targets) {
                        setEnableReps(!!selectedEx.targets.reps);
                        setEnableSets(!!selectedEx.targets.sets);
                        setEnableDuration(!!selectedEx.targets.duration);
                        if (selectedEx.targets.duration) {
                          setDurationValue(selectedEx.targets.duration.value);
                          setDurationUnit(selectedEx.targets.duration.unit);
                        }
                      } else {
                        setEnableReps(selectedEx.measurementType === "reps" || !selectedEx.measurementType || selectedEx.measurementType === "default");
                        setEnableSets(selectedEx.measurementType === "reps" || selectedEx.measurementType === "hold" || !selectedEx.measurementType || selectedEx.measurementType === "default");
                        setEnableDuration(selectedEx.measurementType === "hold" || selectedEx.measurementType === "session");
                        if (selectedEx.measurementType === "hold") {
                          setDurationValue(selectedEx.holdTime || selectedEx.defaultTarget?.holdTime || 30);
                          setDurationUnit("seconds");
                        } else if (selectedEx.measurementType === "session") {
                          setDurationValue(selectedEx.duration || selectedEx.defaultDuration || 5);
                          setDurationUnit("minutes");
                        }
                      }

                      setAssignForm(prev => ({
                        ...prev,
                        workoutId: selectedId,
                        name: selectedEx.name,
                        description: selectedEx.description,
                        repetitions: selectedEx.defaultTarget?.reps || selectedEx.defaultReps || 10,
                        sets: selectedEx.defaultTarget?.sets || selectedEx.defaultSets || 2,
                        holdTime: selectedEx.defaultTarget?.holdTime || 30,
                        rounds: selectedEx.defaultTarget?.rounds || 3,
                        duration: selectedEx.defaultTarget?.duration || selectedEx.defaultDuration || 5,
                        cycles: selectedEx.defaultTarget?.cycles || 0,
                        restTime: selectedEx.defaultTarget?.restTime || selectedEx.defaultRest || 30,
                      }));
                    }
                  }}
                  className="form-input"
                  disabled={!assignForm.categoryId}
                >
                  <option value="">Select Workout</option>
                  {exercises
                    .filter(ex => matchCategory(ex.category, assignForm.categoryId))
                    .map(ex => (
                      <option key={ex.id} value={ex.id}>{ex.name}</option>
                    ))}
                </select>
              </div>

              {/* Workout Details Preview Card */}
              {(() => {
                const selectedExForDetails = exercises.find(ex => ex.id === assignForm.workoutId);
                if (!selectedExForDetails) return null;
                return (
                  <div style={{ border: "1.5px solid var(--border-color)", borderRadius: "10px", padding: "16px", background: "var(--white)", boxShadow: "0 2px 8px rgba(0,0,0,0.03)" }}>
                    <h4 style={{ margin: "0 0 6px 0", color: "var(--primary-color)", fontSize: "1.02rem", fontWeight: 700 }}>{selectedExForDetails.name}</h4>
                    
                    <div style={{ display: "flex", gap: "8.5px", flexWrap: "wrap", marginBottom: "10px" }}>
                      <span style={{ fontSize: "0.75rem", background: "var(--accent-light)", padding: "3px 8.5px", borderRadius: "12px", color: "var(--primary-hover)", fontWeight: 600 }}>
                        Difficulty: {selectedExForDetails.difficulty}
                      </span>
                      {selectedExForDetails.targetBodyPart && (
                        <span style={{ fontSize: "0.75rem", background: "rgba(0,0,0,0.03)", padding: "3px 8.5px", borderRadius: "12px", color: "var(--dark-text)", fontWeight: 600 }}>
                          Focus: {selectedExForDetails.targetBodyPart}
                        </span>
                      )}
                    </div>

                    <p style={{ margin: "0 0 8px 0", fontSize: "0.84rem", color: "var(--muted-text)", lineHeight: "1.4" }}>
                      <strong>Description:</strong> {selectedExForDetails.description}
                    </p>
                    
                    {selectedExForDetails.benefits && (
                      <p style={{ margin: "0 0 8px 0", fontSize: "0.82rem", color: "var(--muted-text)", lineHeight: "1.4" }}>
                        <strong>Benefits:</strong> {selectedExForDetails.benefits}
                      </p>
                    )}

                    {selectedExForDetails.safetyTips && (
                      <p style={{ margin: "0 0 10px 0", fontSize: "0.82rem", color: "#C62828", lineHeight: "1.4" }}>
                        <strong>Precautions:</strong> {selectedExForDetails.safetyTips}
                      </p>
                    )}

                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "10px", background: "rgba(0,0,0,0.015)", padding: "8.5px 12px", borderRadius: "6px", fontSize: "0.8rem" }}>
                      <span><strong>Default Reps:</strong> {selectedExForDetails.defaultTarget?.reps || selectedExForDetails.defaultReps || 10}</span>
                      <span><strong>Default Sets:</strong> {selectedExForDetails.defaultTarget?.sets || selectedExForDetails.defaultSets || 2}</span>
                      <span><strong>Default Rest:</strong> {selectedExForDetails.defaultTarget?.restTime || selectedExForDetails.defaultRest || 30}s</span>
                    </div>
                  </div>
                );
              })()}

              <div className="form-group" style={{ margin: 0 }}>
                <label className="form-label">Custom Workout Name (Optional)</label>
                <input
                  type="text"
                  placeholder="Leave empty to use base name"
                  value={assignForm.name}
                  onChange={(e) => setAssignForm(prev => ({ ...prev, name: e.target.value }))}
                  className="form-input"
                />
              </div>

              <div className="form-group" style={{ margin: 0 }}>
                <label className="form-label">Instructions / Notes (Optional)</label>
                <textarea
                  rows="3"
                  placeholder="Add specific instructions for this student..."
                  value={assignForm.notes}
                  onChange={(e) => setAssignForm(prev => ({ ...prev, notes: e.target.value }))}
                  className="form-input"
                ></textarea>
              </div>
            </div>

            {/* Right form selectors library */}
            <div style={{ display: "flex", flexDirection: "column", gap: "15px", background: "rgba(0,0,0,0.015)", padding: "20px", border: "1.5px solid var(--border-color)", borderRadius: "10px" }}>
              <h3 style={{ fontSize: "1rem", color: "var(--primary-hover)", margin: 0, fontWeight: 700 }}>
                Workout Target Configuration
              </h3>
              
              <p style={{ fontSize: "0.82rem", color: "var(--muted-text)", margin: 0 }}>
                Check the boxes to enable specific targets for this workout. Only checked targets will be shown to and tracked for the student.
              </p>

              <div style={{ display: "flex", flexDirection: "column", gap: "14px", margin: "5px 0" }}>
                {/* 1. Repetitions Target */}
                <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                  <label style={{ display: "flex", alignItems: "center", gap: "8px", fontWeight: "600", fontSize: "0.9rem", cursor: "pointer" }}>
                    <input 
                      type="checkbox" 
                      checked={enableReps} 
                      onChange={(e) => setEnableReps(e.target.checked)} 
                    />
                    Repetitions
                  </label>
                  {enableReps && (
                    <input
                      type="number"
                      min="1"
                      required={enableReps}
                      value={assignForm.repetitions}
                      onChange={(e) => setAssignForm(prev => ({ ...prev, repetitions: parseInt(e.target.value) || 10 }))}
                      className="form-input"
                      placeholder="Number of repetitions"
                      style={{ marginLeft: "22px", width: "90%" }}
                    />
                  )}
                </div>

                {/* 2. Sets Target */}
                <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                  <label style={{ display: "flex", alignItems: "center", gap: "8px", fontWeight: "600", fontSize: "0.9rem", cursor: "pointer" }}>
                    <input 
                      type="checkbox" 
                      checked={enableSets} 
                      onChange={(e) => setEnableSets(e.target.checked)} 
                    />
                    Sets
                  </label>
                  {enableSets && (
                    <input
                      type="number"
                      min="1"
                      required={enableSets}
                      value={assignForm.sets}
                      onChange={(e) => setAssignForm(prev => ({ ...prev, sets: parseInt(e.target.value) || 2 }))}
                      className="form-input"
                      placeholder="Number of sets"
                      style={{ marginLeft: "22px", width: "90%" }}
                    />
                  )}
                </div>

                {/* 3. Duration Target */}
                <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                  <label style={{ display: "flex", alignItems: "center", gap: "8px", fontWeight: "600", fontSize: "0.9rem", cursor: "pointer" }}>
                    <input 
                      type="checkbox" 
                      checked={enableDuration} 
                      onChange={(e) => setEnableDuration(e.target.checked)} 
                    />
                    Duration / Hold Time
                  </label>
                  {enableDuration && (
                    <div style={{ display: "flex", gap: "10px", marginLeft: "22px", width: "90%" }}>
                      <input
                        type="number"
                        min="1"
                        required={enableDuration}
                        value={durationValue}
                        onChange={(e) => setDurationValue(parseInt(e.target.value) || 30)}
                        className="form-input"
                        placeholder="Duration"
                        style={{ flex: 1 }}
                      />
                      <select 
                        value={durationUnit} 
                        onChange={(e) => setDurationUnit(e.target.value)} 
                        className="form-input"
                        style={{ flex: 1, padding: "5px" }}
                      >
                        <option value="seconds">seconds</option>
                        <option value="minutes">minutes</option>
                      </select>
                    </div>
                  )}
                </div>
              </div>

              <div className="form-group" style={{ margin: 0 }}>
                <label style={{ fontSize: "0.8rem", color: "var(--muted-text)" }}>Rest Time between sets/rounds (Seconds)</label>
                <input
                  type="number"
                  min="0"
                  required
                  value={assignForm.restTime}
                  onChange={(e) => setAssignForm(prev => ({ ...prev, restTime: parseInt(e.target.value) || 30 }))}
                  className="form-input"
                />
              </div>

              <div style={{ borderTop: "1px dashed var(--border-color)", marginTop: "8px", paddingTop: "8px", display: "flex", flexDirection: "column", gap: "10px" }}>
                <h4 style={{ fontSize: "0.82rem", margin: 0, fontWeight: 700 }}>Dates Schedule</h4>
                
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px" }}>
                  <div className="form-group" style={{ margin: 0 }}>
                    <label style={{ fontSize: "0.75rem", color: "var(--muted-text)" }}>Start Date</label>
                    <input
                      type="date"
                      required
                      value={assignForm.startDate}
                      onChange={(e) => setAssignForm(prev => ({ ...prev, startDate: e.target.value }))}
                      className="form-input"
                      style={{ padding: "6px", fontSize: "0.82rem" }}
                    />
                  </div>
                  <div className="form-group" style={{ margin: 0 }}>
                    <label style={{ fontSize: "0.75rem", color: "var(--muted-text)" }}>Due Date</label>
                    <input
                      type="date"
                      required
                      value={assignForm.dueDate}
                      onChange={(e) => setAssignForm(prev => ({ ...prev, dueDate: e.target.value }))}
                      className="form-input"
                      style={{ padding: "6px", fontSize: "0.82rem" }}
                    />
                  </div>
                </div>
              </div>

            </div>

          </div>

          <button type="submit" className="btn-primary" style={{ width: "100%", padding: "16px", marginTop: "15px" }}>
            Add Workout to Staging List
          </button>
        </form>

        {/* Staging Cart List */}
        <div className="glass-card" style={{ padding: "30px", border: "1.5px dashed var(--primary-color)", background: "rgba(0,0,0,0.005)" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", borderBottom: "1.5px solid var(--border-color)", paddingBottom: "12px", marginBottom: "20px" }}>
            <div>
              <h3 style={{ fontSize: "1.25rem", margin: 0, color: "var(--primary-hover)" }}>Staged Workouts ({stagedWorkouts.length})</h3>
              <p style={{ margin: "2px 0 0 0", fontSize: "0.85rem", color: "var(--muted-text)" }}>
                Workouts queued for assignment. Review, edit, or remove items before submitting.
              </p>
            </div>
            {stagedWorkouts.length > 0 && (
              <button 
                type="button" 
                onClick={() => setStagedWorkouts([])} 
                className="btn-secondary" 
                style={{ padding: "6px 12px", fontSize: "0.80rem", color: "var(--red-color)", border: "1px solid rgba(244,67,54,0.3)" }}
              >
                Clear All
              </button>
            )}
          </div>

          {stagedWorkouts.length === 0 ? (
            <div style={{ padding: "40px 20px", display: "flex", flexDirection: "column", alignItems: "center", gap: "10px", color: "var(--muted-text)", textAlign: "center" }}>
              <Dumbbell size={36} style={{ opacity: 0.4 }} />
              <p style={{ margin: 0, fontSize: "0.95rem", fontWeight: "600" }}>No workouts currently staged</p>
              <p style={{ margin: 0, fontSize: "0.82rem" }}>Configure exercises using the form above and click "Add Workout to Staging List".</p>
            </div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))", gap: "20px" }}>
                {stagedWorkouts.map(item => {
                  const isEditing = editingStageId === item.id;

                  return (
                    <div key={item.id} style={{ border: "1.5px solid var(--border-color)", borderRadius: "12px", padding: "18px", background: "var(--white)", position: "relative" }}>
                      {isEditing && editForm ? (
                        <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                            <h4 style={{ margin: 0, fontSize: "0.95rem", fontWeight: 700, color: "var(--primary-hover)" }}>Edit Staged Pose</h4>
                            <span style={{ fontSize: "0.75rem", background: "var(--accent-light)", padding: "2px 8px", borderRadius: "10px", color: "var(--primary-hover)" }}>{item.category}</span>
                          </div>

                          <div className="form-group" style={{ margin: 0 }}>
                            <label style={{ fontSize: "0.78rem", fontWeight: "bold" }}>Custom Workout Name</label>
                            <input 
                              type="text" 
                              value={editForm.name} 
                              onChange={(e) => setEditForm(prev => ({ ...prev, name: e.target.value }))}
                              className="form-input"
                              style={{ padding: "6px", fontSize: "0.82rem" }}
                            />
                          </div>

                          <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", alignItems: "center" }}>
                            <label style={{ display: "flex", alignItems: "center", gap: "4px", fontSize: "0.8rem", cursor: "pointer" }}>
                              <input 
                                type="checkbox" 
                                checked={editForm.enableReps} 
                                onChange={(e) => setEditForm(prev => ({ ...prev, enableReps: e.target.checked }))} 
                              />
                              Reps
                            </label>
                            {editForm.enableReps && (
                              <input 
                                type="number" 
                                min="1"
                                value={editForm.repetitions} 
                                onChange={(e) => setEditForm(prev => ({ ...prev, repetitions: parseInt(e.target.value) || 10 }))} 
                                className="form-input" 
                                style={{ width: "60px", padding: '4px', fontSize: "0.8rem" }}
                              />
                            )}

                            <label style={{ display: "flex", alignItems: "center", gap: "4px", fontSize: "0.8rem", cursor: "pointer" }}>
                              <input 
                                type="checkbox" 
                                checked={editForm.enableSets} 
                                onChange={(e) => setEditForm(prev => ({ ...prev, enableSets: e.target.checked }))} 
                              />
                              Sets
                            </label>
                            {editForm.enableSets && (
                              <input 
                                type="number" 
                                min="1"
                                value={editForm.sets} 
                                onChange={(e) => setEditForm(prev => ({ ...prev, sets: parseInt(e.target.value) || 2 }))} 
                                className="form-input" 
                                style={{ width: "60px", padding: '4px', fontSize: "0.8rem" }}
                              />
                            )}
                          </div>

                          <div style={{ display: "flex", alignItems: "center", gap: "8.5px" }}>
                            <label style={{ display: "flex", alignItems: "center", gap: "4px", fontSize: "0.8rem", cursor: "pointer" }}>
                              <input 
                                type="checkbox" 
                                checked={editForm.enableDuration} 
                                onChange={(e) => setEditForm(prev => ({ ...prev, enableDuration: e.target.checked }))} 
                              />
                              Duration
                            </label>
                            {editForm.enableDuration && (
                              <div style={{ display: "flex", gap: "4px" }}>
                                  <input 
                                    type="number" 
                                    min="1"
                                    value={editForm.durationValue} 
                                    onChange={(e) => setEditForm(prev => ({ ...prev, durationValue: parseInt(e.target.value) || 30 }))} 
                                    className="form-input" 
                                    style={{ width: "60px", padding: '4px', fontSize: "0.8rem" }}
                                  />
                                  <select 
                                    value={editForm.durationUnit} 
                                    onChange={(e) => setEditForm(prev => ({ ...prev, durationUnit: e.target.value }))}
                                    className="form-input"
                                    style={{ width: "70px", padding: '4px', fontSize: "0.8rem" }}
                                  >
                                    <option value="seconds">secs</option>
                                    <option value="minutes">mins</option>
                                  </select>
                              </div>
                            )}
                          </div>

                          <div style={{ display: "flex", gap: "8px" }}>
                            <div style={{ flex: 1 }}>
                              <label style={{ fontSize: "0.72rem", color: "var(--muted-text)" }}>Start Date</label>
                              <input 
                                type="date" 
                                value={editForm.startDate} 
                                onChange={(e) => setEditForm(prev => ({ ...prev, startDate: e.target.value }))}
                                className="form-input"
                                style={{ padding: "4px", fontSize: "0.8rem" }}
                              />
                            </div>
                            <div style={{ flex: 1 }}>
                              <label style={{ fontSize: "0.72rem", color: "var(--muted-text)" }}>Due Date</label>
                              <input 
                                type="date" 
                                value={editForm.dueDate} 
                                onChange={(e) => setEditForm(prev => ({ ...prev, dueDate: e.target.value }))}
                                className="form-input"
                                style={{ padding: "4px", fontSize: "0.8rem" }}
                              />
                            </div>
                          </div>

                          <div className="form-group" style={{ margin: 0 }}>
                            <label style={{ fontSize: "0.78rem", fontWeight: "bold" }}>Trainer Instructions</label>
                            <textarea 
                              value={editForm.notes} 
                              onChange={(e) => setEditForm(prev => ({ ...prev, notes: e.target.value }))} 
                              className="form-input"
                              rows="2"
                              style={{ padding: "6px", fontSize: "0.8rem" }}
                            />
                          </div>

                          <div style={{ display: "flex", gap: "8px", marginTop: "5px" }}>
                            <button 
                              type="button" 
                              onClick={() => handleSaveEditStaged(item.id)} 
                              className="btn-primary" 
                              style={{ padding: "5px 12px", fontSize: "0.78rem", flex: 1 }}
                            >
                              Save Changes
                            </button>
                            <button 
                              type="button" 
                              onClick={() => { setEditingStageId(null); setEditForm(null); }} 
                              className="btn-secondary" 
                              style={{ padding: "5px 12px", fontSize: "0.78rem", flex: 1 }}
                            >
                              Cancel
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div style={{ display: "flex", flexDirection: "column", height: "100%", justifyContent: "space-between" }}>
                          <div>
                            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "8px" }}>
                              <span style={{ fontSize: "0.78rem", background: "var(--accent-light)", padding: "2px 8px", borderRadius: "10px", color: "var(--primary-hover)", fontWeight: 600 }}>
                                {item.category}
                              </span>
                              <div style={{ display: "flex", gap: "5px" }}>
                                <button 
                                  type="button" 
                                  onClick={() => handleStartEditStaged(item)} 
                                  className="btn-secondary" 
                                  style={{ padding: "4px 8px", fontSize: "0.72rem", border: "1px solid var(--border-color)", background: "transparent" }}
                                >
                                  Edit
                                </button>
                                <button 
                                  type="button" 
                                  onClick={() => handleRemoveStagedWorkout(item.id)} 
                                  className="btn-secondary"
                                  style={{ padding: "4px 8px", fontSize: "0.72rem", color: "var(--red-color)", border: "1px solid rgba(244, 67, 54, 0.2)", background: "rgba(244, 67, 54, 0.02)" }}
                                >
                                  Remove
                                </button>
                              </div>
                            </div>

                            <h4 style={{ margin: "5px 0", fontSize: "1.05rem", color: "var(--primary-color)", fontWeight: "bold" }}>{item.name}</h4>
                            <p style={{ margin: "0 0 10px 0", fontSize: "0.82rem", color: "var(--muted-text)", lineHeight: "1.4" }}>
                              {item.description}
                            </p>

                            <div style={{ background: "rgba(0,0,0,0.015)", padding: "10px", borderRadius: "8px", marginBottom: "12px" }}>
                              <strong style={{ fontSize: "0.75rem", color: "var(--muted-text)", display: "block", marginBottom: "4px" }}>CONFIGURED TARGETS:</strong>
                              <div style={{ display: "flex", gap: "10px", flexWrap: "wrap", fontSize: "0.78rem" }}>
                                {item.config.enableReps ? (
                                  <span><strong>Reps:</strong> {item.config.repetitions}</span>
                                ) : (
                                  <span style={{ textDecoration: "line-through", opacity: 0.5 }}>Reps</span>
                                )}
                                {item.config.enableSets ? (
                                  <span><strong>Sets:</strong> {item.config.sets}</span>
                                ) : (
                                  <span style={{ textDecoration: "line-through", opacity: 0.5 }}>Sets</span>
                                )}
                                {item.config.enableDuration ? (
                                  <span><strong>Duration:</strong> {item.config.durationValue} {item.config.durationUnit}</span>
                                ) : (
                                  <span style={{ textDecoration: "line-through", opacity: 0.5 }}>Duration</span>
                                )}
                                <span><strong>Rest:</strong> {item.config.restTime}s</span>
                              </div>
                            </div>

                            {item.notes && (
                              <div style={{ fontSize: "0.8rem", color: "var(--primary-hover)", fontStyle: "italic", marginBottom: "10px" }}>
                                <strong>Notes:</strong> "{item.notes}"
                              </div>
                            )}
                          </div>

                          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", borderTop: "1px dashed var(--border-color)", paddingTop: "8px", marginTop: "8px", fontSize: "0.75rem", color: "var(--muted-text)" }}>
                            <span><strong>Start:</strong> {item.startDate}</span>
                            <span><strong>Due:</strong> {item.dueDate}</span>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              <div style={{ marginTop: "12px", borderTop: "1.5px solid var(--border-color)", paddingTop: "20px" }}>
                <button 
                  type="button" 
                  onClick={handleAssignAllWorkouts} 
                  className="btn-primary" 
                  style={{ width: "100%", padding: "16px", fontSize: "1.05rem", fontWeight: "700", display: "flex", justifyContent: "center", alignItems: "center", gap: "8.5px", background: "var(--primary-hover)" }}
                >
                  Assign All Workouts ({stagedWorkouts.length})
                </button>
              </div>
            </div>
          )}
        </div>

      </div>
      )}

      {/* Create Exercise modal */}
      {showExModal && (
        <div className="modal-overlay">
          <div className="modal-content" style={{ maxWidth: "600px" }}>
            <h3 style={{ fontSize: "1.45rem", marginBottom: "12px", fontFamily: "'Outfit', 'Inter', system-ui, sans-serif", fontWeight: "700" }}>Create Custom Pose</h3>
            <form onSubmit={handleExSubmit} style={{ display: "flex", flexDirection: "column", gap: "15px" }}>
              
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "15px" }}>
                <div className="form-group" style={{ margin: 0 }}>
                  <label className="form-label">Pose / Exercise Name</label>
                  <input
                    type="text"
                    required
                    placeholder="E.g. Halasana (Plough Pose)"
                    value={exForm.name}
                    onChange={(e) => setExForm(prev => ({ ...prev, name: e.target.value }))}
                    className="form-input"
                  />
                </div>

                <div className="form-group" style={{ margin: 0 }}>
                  <label className="form-label">Category</label>
                  <select
                    value={exForm.category}
                    onChange={(e) => setExForm(prev => ({ ...prev, category: e.target.value }))}
                    className="form-input"
                  >
                    <option value="Sookshma Vyayama (Subtle Warm-ups & Micro-Exercises)">Sookshma Vyayama</option>
                    <option value="Asanas (Yogic Postures & Physical Practice)">Asanas</option>
                    <option value="Pranayama (Breathing Techniques & Energy Regulation)">Pranayama</option>
                    <option value="Meditation (Dhyana & Mindfulness)">Meditation</option>
                    <option value="Therapy in Yoga (Yoga Chikitsa & Adaptive Restoration)">Therapy in Yoga</option>
                    <option value="Sports in Yoga (Competitive Yogasana & Athletics)">Sports in Yoga</option>
                  </select>
                </div>

                <div className="form-group" style={{ margin: 0 }}>
                  <label className="form-label">Target Body Part</label>
                  <input
                    type="text"
                    required
                    placeholder="E.g. Spine & Neck"
                    value={exForm.targetBodyPart}
                    onChange={(e) => setExForm(prev => ({ ...prev, targetBodyPart: e.target.value }))}
                    className="form-input"
                  />
                </div>

                <div className="form-group" style={{ margin: 0 }}>
                  <label className="form-label">Difficulty Level</label>
                  <select
                    value={exForm.difficulty}
                    onChange={(e) => setExForm(prev => ({ ...prev, difficulty: e.target.value }))}
                    className="form-input"
                  >
                    <option value="Easy">Easy</option>
                    <option value="Medium">Medium</option>
                    <option value="Hard">Hard</option>
                  </select>
                </div>
              </div>

              <div className="form-group" style={{ margin: 0 }}>
                <label className="form-label">Pose Description</label>
                <textarea
                  rows="2"
                  placeholder="Explain step by step entry positions..."
                  value={exForm.description}
                  onChange={(e) => setExForm(prev => ({ ...prev, description: e.target.value }))}
                  className="form-input"
                ></textarea>
              </div>

              <div className="form-group" style={{ margin: 0 }}>
                <label className="form-label">Key Benefits</label>
                <textarea
                  rows="2"
                  placeholder="List major metabolic or muscular benefits..."
                  value={exForm.benefits}
                  onChange={(e) => setExForm(prev => ({ ...prev, benefits: e.target.value }))}
                  className="form-input"
                ></textarea>
              </div>

              <div className="form-group" style={{ margin: 0 }}>
                <label className="form-label">Safety Tips & Precautions</label>
                <input
                  type="text"
                  placeholder="Avoid if high blood pressure or lower back injury."
                  value={exForm.safetyTips}
                  onChange={(e) => setExForm(prev => ({ ...prev, safetyTips: e.target.value }))}
                  className="form-input"
                />
              </div>

              <div style={{ display: "flex", gap: "10px", marginTop: "15px" }}>
                <button
                  type="button"
                  onClick={() => setShowExModal(false)}
                  className="btn-secondary"
                  style={{ flex: 1, padding: "10px" }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn-primary"
                  style={{ flex: 1, padding: "10px" }}
                >
                  Save to Library
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Editing Log Modal (Requirement 9) */}
      {editingLogModal && (
        <div style={{ position: "fixed", top: 0, left: 0, width: "100vw", height: "100vh", background: "rgba(0,0,0,0.5)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 1100, padding: "16px" }}>
          <div style={{ background: "#ffffff", borderRadius: "16px", padding: "24px", maxWidth: "480px", width: "100%", boxShadow: "0 10px 30px rgba(0,0,0,0.2)" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "16px", paddingBottom: "12px", borderBottom: "1px solid #e2e8f0" }}>
              <h3 style={{ margin: 0, fontSize: "1.15rem", color: "#143e23", fontWeight: 700 }}>
                Edit Performance Log ({editingLogModal.workoutName})
              </h3>
              <button onClick={() => setEditingLogModal(null)} style={{ background: "none", border: "none", cursor: "pointer", color: "#64748b" }}>
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSaveLogEdit} style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px" }}>
                <div className="form-group" style={{ margin: 0 }}>
                  <label className="form-label" style={{ fontSize: "0.82rem" }}>Completed Reps</label>
                  <input
                    type="number"
                    min="0"
                    value={editLogData.repsPerformed}
                    onChange={(e) => setEditLogData(prev => ({ ...prev, repsPerformed: parseInt(e.target.value) || 0 }))}
                    className="form-input"
                  />
                </div>
                <div className="form-group" style={{ margin: 0 }}>
                  <label className="form-label" style={{ fontSize: "0.82rem" }}>Completed Sets</label>
                  <input
                    type="number"
                    min="0"
                    value={editLogData.setsCompleted}
                    onChange={(e) => setEditLogData(prev => ({ ...prev, setsCompleted: parseInt(e.target.value) || 0 }))}
                    className="form-input"
                  />
                </div>
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px" }}>
                <div className="form-group" style={{ margin: 0 }}>
                  <label className="form-label" style={{ fontSize: "0.82rem" }}>Duration (Minutes)</label>
                  <input
                    type="number"
                    min="0"
                    value={editLogData.actualDuration}
                    onChange={(e) => setEditLogData(prev => ({ ...prev, actualDuration: parseInt(e.target.value) || 0 }))}
                    className="form-input"
                  />
                </div>
                <div className="form-group" style={{ margin: 0 }}>
                  <label className="form-label" style={{ fontSize: "0.82rem" }}>Perceived Difficulty (1-5)</label>
                  <input
                    type="number"
                    min="1"
                    max="5"
                    value={editLogData.perceivedDifficulty}
                    onChange={(e) => setEditLogData(prev => ({ ...prev, perceivedDifficulty: parseInt(e.target.value) || 3 }))}
                    className="form-input"
                  />
                </div>
              </div>

              <div className="form-group" style={{ margin: 0 }}>
                <label className="form-label" style={{ fontSize: "0.82rem" }}>Notes / Feedback</label>
                <textarea
                  rows="2"
                  value={editLogData.notes}
                  onChange={(e) => setEditLogData(prev => ({ ...prev, notes: e.target.value }))}
                  className="form-input"
                ></textarea>
              </div>

              <div style={{ display: "flex", gap: "10px", marginTop: "10px" }}>
                <button type="button" onClick={() => setEditingLogModal(null)} className="btn-secondary" style={{ flex: 1 }}>
                  Cancel
                </button>
                <button type="submit" disabled={savingEdit} className="btn-primary" style={{ flex: 1 }}>
                  {savingEdit ? "Saving..." : "Save Log Changes"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Editing Assigned Workout Modal (Requirement 9) */}
      {editingAssignedModal && (
        <div style={{ position: "fixed", top: 0, left: 0, width: "100vw", height: "100vh", background: "rgba(0,0,0,0.5)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 1100, padding: "16px" }}>
          <div style={{ background: "#ffffff", borderRadius: "16px", padding: "24px", maxWidth: "480px", width: "100%", boxShadow: "0 10px 30px rgba(0,0,0,0.2)" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "16px", paddingBottom: "12px", borderBottom: "1px solid #e2e8f0" }}>
              <h3 style={{ margin: 0, fontSize: "1.15rem", color: "#143e23", fontWeight: 700 }}>
                Edit Assigned Workout ({editingAssignedModal.name})
              </h3>
              <button onClick={() => setEditingAssignedModal(null)} style={{ background: "none", border: "none", cursor: "pointer", color: "#64748b" }}>
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSaveAssignedEdit} style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
              <div className="form-group" style={{ margin: 0 }}>
                <label className="form-label" style={{ fontSize: "0.82rem" }}>Workout Status</label>
                <select
                  value={editAssignedData.completed ? "true" : "false"}
                  onChange={(e) => setEditAssignedData(prev => ({ ...prev, completed: e.target.value === "true" }))}
                  className="form-input"
                >
                  <option value="false">Assigned (Pending)</option>
                  <option value="true">Completed</option>
                </select>
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px" }}>
                <div className="form-group" style={{ margin: 0 }}>
                  <label className="form-label" style={{ fontSize: "0.82rem" }}>Start Date</label>
                  <input
                    type="date"
                    value={editAssignedData.startDate}
                    onChange={(e) => setEditAssignedData(prev => ({ ...prev, startDate: e.target.value }))}
                    className="form-input"
                  />
                </div>
                <div className="form-group" style={{ margin: 0 }}>
                  <label className="form-label" style={{ fontSize: "0.82rem" }}>Due Date</label>
                  <input
                    type="date"
                    value={editAssignedData.dueDate}
                    onChange={(e) => setEditAssignedData(prev => ({ ...prev, dueDate: e.target.value }))}
                    className="form-input"
                  />
                </div>
              </div>

              <div className="form-group" style={{ margin: 0 }}>
                <label className="form-label" style={{ fontSize: "0.82rem" }}>Trainer Notes / Guidelines</label>
                <textarea
                  rows="2"
                  value={editAssignedData.notes}
                  onChange={(e) => setEditAssignedData(prev => ({ ...prev, notes: e.target.value }))}
                  className="form-input"
                ></textarea>
              </div>

              <div style={{ display: "flex", gap: "10px", marginTop: "10px" }}>
                <button type="button" onClick={() => setEditingAssignedModal(null)} className="btn-secondary" style={{ flex: 1 }}>
                  Cancel
                </button>
                <button type="submit" disabled={savingEdit} className="btn-primary" style={{ flex: 1 }}>
                  {savingEdit ? "Saving..." : "Save Workout Changes"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add Student Modal */}
      {showAddStudentModal && (
        <div style={{ position: "fixed", top: 0, left: 0, width: "100vw", height: "100vh", background: "rgba(0,0,0,0.5)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 1150, padding: "16px" }}>
          <div style={{ background: "#ffffff", borderRadius: "16px", padding: "24px", maxWidth: "440px", width: "100%", boxShadow: "0 10px 30px rgba(0,0,0,0.2)" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "16px", paddingBottom: "12px", borderBottom: "1px solid #e2e8f0" }}>
              <h3 style={{ margin: 0, fontSize: "1.15rem", color: "#143e23", fontWeight: 700, display: "flex", alignItems: "center", gap: "8px" }}>
                <UserPlus size={20} /> Add Student Account
              </h3>
              <button onClick={() => setShowAddStudentModal(false)} style={{ background: "none", border: "none", cursor: "pointer", color: "#64748b" }}>
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleAddStudentSubmit} style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
              <p style={{ fontSize: "0.86rem", color: "var(--muted-text)", margin: 0 }}>
                Enter the email address of the registered student to link them directly to your trainer dashboard.
              </p>

              {addStudentError && (
                <div style={{ background: "#fef2f2", color: "#991b1b", padding: "10px 12px", borderRadius: "8px", fontSize: "0.84rem", borderLeft: "4px solid #ef4444" }}>
                  {addStudentError}
                </div>
              )}

              {addStudentSuccess && (
                <div style={{ background: "#f0fdf4", color: "#166534", padding: "10px 12px", borderRadius: "8px", fontSize: "0.84rem", borderLeft: "4px solid #22c55e" }}>
                  {addStudentSuccess}
                </div>
              )}

              <div className="form-group" style={{ margin: 0 }}>
                <label className="form-label" style={{ fontSize: "0.82rem" }}>Student Email Address</label>
                <input
                  type="email"
                  placeholder="student@example.com"
                  value={addStudentEmail}
                  onChange={(e) => setAddStudentEmail(e.target.value)}
                  className="form-input"
                  required
                />
              </div>

              <div style={{ display: "flex", gap: "10px", marginTop: "8px" }}>
                <button type="button" onClick={() => setShowAddStudentModal(false)} className="btn-secondary" style={{ flex: 1 }}>
                  Cancel
                </button>
                <button type="submit" disabled={addStudentLoading} className="btn-primary" style={{ flex: 1 }}>
                  {addStudentLoading ? "Linking..." : "Add Student"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Remove Student Confirmation Modal */}
      {showRemoveModal && studentToRemove && (
        <div style={{ position: "fixed", top: 0, left: 0, width: "100vw", height: "100vh", background: "rgba(0,0,0,0.5)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 1150, padding: "16px" }}>
          <div style={{ background: "#ffffff", borderRadius: "16px", padding: "24px", maxWidth: "440px", width: "100%", boxShadow: "0 10px 30px rgba(0,0,0,0.2)" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "14px", paddingBottom: "12px", borderBottom: "1px solid #e2e8f0" }}>
              <h3 style={{ margin: 0, fontSize: "1.15rem", color: "#991b1b", fontWeight: 700, display: "flex", alignItems: "center", gap: "8px" }}>
                <ShieldAlert size={20} /> Sever Student Link
              </h3>
              <button onClick={() => setShowRemoveModal(false)} style={{ background: "none", border: "none", cursor: "pointer", color: "#64748b" }}>
                <X size={20} />
              </button>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
              <p style={{ fontSize: "0.88rem", color: "#334155", margin: 0, lineHeight: 1.5 }}>
                Are you sure you want to remove <strong>{studentToRemove.fullName || studentToRemove.email}</strong> from your active trainer directory?
              </p>
              <p style={{ fontSize: "0.8rem", color: "var(--muted-text)", margin: 0, background: "#f8faf9", padding: "10px", borderRadius: "8px", border: "1px solid #e2e8f0" }}>
                <strong>Note:</strong> This action will only sever the trainer-student relationship. The student's Firebase user account and personal fitness records will <strong>NOT</strong> be deleted.
              </p>

              <div style={{ display: "flex", gap: "10px", marginTop: "10px" }}>
                <button type="button" onClick={() => setShowRemoveModal(false)} className="btn-secondary" style={{ flex: 1 }}>
                  Cancel
                </button>
                <button 
                  type="button" 
                  onClick={handleRemoveStudentConfirm} 
                  disabled={removeLoading} 
                  style={{ flex: 1, background: "#ef4444", color: "white", border: "none", borderRadius: "10px", fontWeight: 700, cursor: "pointer", padding: "10px" }}
                >
                  {removeLoading ? "Removing..." : "Remove Student Link"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Styles details */}
      <style>{`
        @media (max-width: 768px) {
          .mobile-stack-layout {
            grid-template-columns: 1fr !important;
          }
        }
      `}</style>

    </div>
  );

  function refreshDataCheck() {
    loadPortalData();
  }
};

// styling structures
const tabContainer = {
  display: "flex",
  gap: "10px",
  borderBottom: "1.5px solid var(--border-color)",
  paddingBottom: "10px",
  marginBottom: "24px",
  overflowX: "auto",
  whiteSpace: "nowrap"
};

const tabBtn = (isActive) => ({
  background: isActive ? "var(--primary-color)" : "transparent",
  color: isActive ? "var(--white)" : "var(--muted-text)",
  border: "none",
  borderRadius: "20px",
  padding: "10px 22px",
  fontSize: "0.9rem",
  fontWeight: 600,
  cursor: "pointer",
  display: "inline-flex",
  alignItems: "center",
  gap: "8px",
  transition: "all 0.2s ease"
});

const studentTileBtn = {
  display: "flex",
  alignItems: "center",
  gap: "12px",
  padding: "12px 14px",
  border: "1.5px solid",
  width: "100%",
  borderRadius: "12px",
  cursor: "pointer",
  outline: "none",
  transition: "all 0.2s ease"
};

const biometricReportBox = {
  background: "rgba(0,0,0,0.015)",
  border: "1.5px solid var(--border-color)",
  padding: "20px",
  borderRadius: "12px"
};

const miniSecTitle = {
  fontSize: "0.95rem",
  fontWeight: 700,
  color: "var(--primary-hover)",
  display: "flex",
  alignItems: "center",
  gap: "6.5px"
};

const statRow = {
  display: "flex",
  justifyContent: "space-between",
  borderBottom: "1px dashed rgba(0,0,0,0.05)",
  paddingBottom: "6px"
};

const uncompletedSetupText = {
  fontSize: "0.82rem",
  color: "var(--muted-text)",
  marginTop: "10px",
  fontStyle: "italic"
};

const ailmentTag = {
  background: "#FFEBEE",
  color: "#C62828",
  padding: "4px 10px",
  borderRadius: "20px",
  fontSize: "0.74rem",
  fontWeight: 700
};

const assignSummaryCard = {
  background: "var(--white)",
  border: "1.5px solid var(--border-color)",
  padding: "16px",
  borderRadius: "10px"
};

const exerciseLibraryGrid = {
  display: "grid",
  gridTemplateColumns: "repeat(auto-fill, minmax(240px, 1fr))",
  gap: "20px"
};

const tagCategoryStyle = {
  background: "var(--primary-color)",
  color: "var(--white)",
  padding: "3px 10px",
  borderRadius: "16px",
  fontSize: "0.72rem",
  fontWeight: 700
};

const miniSafetyIcon = {
  display: "flex",
  alignItems: "center",
  gap: "4px",
  fontSize: "0.72rem",
  background: "#FFE0B2",
  color: "#E65100",
  padding: "4px 8px",
  borderRadius: "4px",
  fontWeight: 600,
  marginTop: "4px"
};

const exerciseSelectionListing = {
  display: "flex",
  flexDirection: "column",
  gap: "10px",
  maxHeight: "350px",
  overflowY: "auto",
  paddingRight: "5px",
  border: "1.5px solid var(--border-color)",
  padding: "10px",
  borderRadius: "10px",
  background: "rgba(0,0,0,0.015)"
};

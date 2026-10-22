import React, { useState, useEffect } from "react";
import { useNavigate, useSearchParams, useParams } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { dataService, getLocalTodayStr } from "../services/dataService";
import { planService } from "../services/workoutPlanService";
import { LineChart, BarChart } from "../components/SVGCharts";
import { CalendarTab } from "../components/CalendarTab";
import { ClassAttendanceTab } from "../components/ClassAttendanceTab";
import { BackButton } from "../components/BackButton";
import jsPDF from "jspdf";
import { SMILE_LOGO_BASE64 } from "../assets/logoBase64";
import { 
  Users, Library, CalendarRange, Search, HeartPulse, UserCircle2, User,
  Dumbbell, Flame, Plus, ChevronRight, Activity, Trash2, Heart, ShieldAlert, ArrowLeft, Edit2, Check, X, UserPlus, UserX, Menu, RotateCw, CheckCircle2, XCircle, ChevronDown,
  Download, CreditCard, Wallet, Clock, ChevronLeft, IndianRupee, MoreVertical, Banknote, Calendar,
  FileText
} from "lucide-react";

export const TrainerPortal = () => {
  const { currentUser } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { studentId } = useParams();

  // Primary Tabs: 'students', 'library', 'assign'
  const [activeTab, setActiveTab] = useState("students");
  
  // Mobile responsive directory detail view state
  const [mobileShowDetail, setMobileShowDetail] = useState(false);
  const [showAttendanceModal, setShowAttendanceModal] = useState(false);
  
  // Data States - Synchronously load cached data for instant 0ms rendering
  const [students, setStudents] = useState(() => dataService.getCachedStudents(currentUser?.uid));
  const [exercises, setExercises] = useState(() => dataService.getCachedExercises());
  const [selectedStudent, setSelectedStudent] = useState(() => {
    const initialStuds = dataService.getCachedStudents(currentUser?.uid);
    return initialStuds && initialStuds.length > 0 ? initialStuds[0] : null;
  });
  const [studentWorkouts, setStudentWorkouts] = useState(() => {
    const initialStuds = dataService.getCachedStudents(currentUser?.uid);
    const firstStudent = initialStuds && initialStuds.length > 0 ? initialStuds[0] : null;
    const sid = firstStudent?.uid || firstStudent?.id;
    return sid ? (dataService.getCachedStudentWorkouts?.(sid) || firstStudent?.workouts || []) : [];
  });
  const [selectedStudentLogs, setSelectedStudentLogs] = useState([]);
  const [selectedStudentFeedback, setSelectedStudentFeedback] = useState([]);
  const [loading, setLoading] = useState(() => {
    const initialStuds = dataService.getCachedStudents(currentUser?.uid);
    const initialExs = dataService.getCachedExercises();
    const hasCache = Array.isArray(initialStuds) && initialStuds.length > 0 && Array.isArray(initialExs) && initialExs.length > 0;
    return !hasCache;
  });
  const [errorState, setErrorState] = useState(null);

  // Record Editing States (Requirement 9: Trainer can edit student workout records)
  const [editingLogModal, setEditingLogModal] = useState(null);
  const [editLogData, setEditLogData] = useState({ repsPerformed: 0, setsCompleted: 0, actualDuration: 0, perceivedDifficulty: 3, notes: "" });
  const [editingAssignedModal, setEditingAssignedModal] = useState(null);
  const [editAssignedData, setEditAssignedData] = useState({ completed: false, notes: "", startDate: "", dueDate: "" });
  const [savingEdit, setSavingEdit] = useState(false);

  // Trainer Completion Performance Modal State (Requirement 2 & 5)
  const [trainerCompletionModalWorkout, setTrainerCompletionModalWorkout] = useState(null);
  const [trainerLogReps, setTrainerLogReps] = useState(10);
  const [trainerLogSets, setTrainerLogSets] = useState(2);
  const [trainerLogDuration, setTrainerLogDuration] = useState(15);
  const [trainerLogDifficulty, setTrainerLogDifficulty] = useState(3);
  const [trainerLogNotes, setTrainerLogNotes] = useState("");
  const [submittingTrainerCompletion, setSubmittingTrainerCompletion] = useState(false);

  const [showRemoveModal, setShowRemoveModal] = useState(false);
  const [studentToRemove, setStudentToRemove] = useState(null);
  const [removeLoading, setRemoveLoading] = useState(false);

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
      showToast("Student link removed successfully.");
    } catch (err) {
      alert("Failed to remove student link: " + err.message);
    } finally {
      setRemoveLoading(false);
    }
  };

  // Fees Tracking State
  const todayDateObj = new Date();
  const [feeYear, setFeeYear] = useState(todayDateObj.getFullYear());
  const [feeMonth, setFeeMonth] = useState(todayDateObj.getMonth() + 1); // 1-12
  const [feeRecords, setFeeRecords] = useState({});
  const [loadingFees, setLoadingFees] = useState(false);
  const [editingFeeStudent, setEditingFeeStudent] = useState(null);
  const [feeFormData, setFeeFormData] = useState({
    status: "Paid",
    amount: 1000,
    paymentMethod: "UPI",
    paymentDate: new Date().toISOString().split("T")[0],
    note: ""
  });
  const [savingFee, setSavingFee] = useState(false);
  const [feeSearchQuery, setFeeSearchQuery] = useState("");
  const [feeStatusFilter, setFeeStatusFilter] = useState("all");
  const [feeMenuStudentId, setFeeMenuStudentId] = useState(null);

  useEffect(() => {
    const handleClickOutside = () => setFeeMenuStudentId(null);
    window.addEventListener("click", handleClickOutside);
    return () => window.removeEventListener("click", handleClickOutside);
  }, []);

  const monthNames = [
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December"
  ];

  // URL Sync
  const urlTab = searchParams.get("tab");
  useEffect(() => {
    if (urlTab && ["students", "attendance", "class-attendance", "fees", "library", "assign"].includes(urlTab)) {
      setActiveTab(urlTab);
      if (urlTab === "students" || urlTab === "attendance" || urlTab === "class-attendance" || urlTab === "fees") {
        setMobileShowDetail(false);
      }
    }
  }, [urlTab]);

  // Subscribe to real-time fee records when feeYear, feeMonth, or activeTab changes
  useEffect(() => {
    if (activeTab === "fees") {
      setLoadingFees(true);
      const unsubscribe = dataService.subscribeToFeeRecords(feeYear, feeMonth, (records) => {
        setFeeRecords(records || {});
        setLoadingFees(false);
      });
      return () => {
        if (typeof unsubscribe === "function") unsubscribe();
      };
    }
  }, [activeTab, feeYear, feeMonth]);

  const handlePrevFeeMonth = () => {
    if (feeMonth === 1) {
      setFeeMonth(12);
      setFeeYear(prev => prev - 1);
    } else {
      setFeeMonth(prev => prev - 1);
    }
  };

  const handleNextFeeMonth = () => {
    if (feeMonth === 12) {
      setFeeMonth(1);
      setFeeYear(prev => prev + 1);
    } else {
      setFeeMonth(prev => prev + 1);
    }
  };

  const handleOpenEditFee = (student) => {
    setEditingFeeStudent(student);
    const existing = feeRecords[student.uid || student.id];
    if (existing) {
      setFeeFormData({
        status: existing.status || "Paid",
        amount: existing.amount !== undefined ? existing.amount : 1000,
        paymentMethod: existing.paymentMethod || "UPI",
        paymentDate: existing.paymentDate || new Date().toISOString().split("T")[0],
        note: existing.note || ""
      });
    } else {
      setFeeFormData({
        status: "Paid",
        amount: 1000,
        paymentMethod: "UPI",
        paymentDate: new Date().toISOString().split("T")[0],
        note: ""
      });
    }
  };

  const handleSaveFeeRecord = async (e) => {
    e.preventDefault();
    if (!editingFeeStudent) return;
    setSavingFee(true);

    try {
      const sId = editingFeeStudent.uid || editingFeeStudent.id;
      const record = {
        studentId: sId,
        studentName: editingFeeStudent.fullName || editingFeeStudent.name || "Student",
        chapter: editingFeeStudent.chapter || "Default",
        year: feeYear,
        month: feeMonth,
        status: feeFormData.status,
        amount: feeFormData.status === "Paid" ? (parseFloat(feeFormData.amount) || 0) : 0,
        paymentMethod: feeFormData.status === "Paid" ? feeFormData.paymentMethod : "Other",
        paymentDate: feeFormData.status === "Paid" ? feeFormData.paymentDate : "-",
        note: feeFormData.note
      };

      await dataService.saveFeeRecord(record);

      setFeeRecords(prev => ({
        ...prev,
        [sId]: record
      }));

      setEditingFeeStudent(null);
      showToast(`Payment record saved for ${record.studentName}`);
    } catch (err) {
      alert("Failed to save fee record: " + err.message);
    } finally {
      setSavingFee(false);
    }
  };

  const formatFeeDate = (dateStr) => {
    if (!dateStr || dateStr === "-" || dateStr === "No payment") return "No payment";
    try {
      const d = new Date(dateStr);
      if (isNaN(d.getTime())) return dateStr;
      const day = String(d.getDate()).padStart(2, "0");
      const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
      return `${day} ${months[d.getMonth()]} ${d.getFullYear()}`;
    } catch (e) {
      return dateStr;
    }
  };

  const handleQuickSetFeeStatus = async (student, newStatus) => {
    setFeeMenuStudentId(null);
    const sId = student.uid || student.id;
    const existing = feeRecords[sId];
    const record = {
      studentId: sId,
      studentName: student.fullName || student.name || "Student",
      chapter: student.chapter || student.profile?.chapter || "Nedumangad",
      year: feeYear,
      month: feeMonth,
      status: newStatus,
      amount: newStatus === "Paid" ? (existing?.amount !== undefined ? existing.amount : 1000) : 0,
      paymentMethod: newStatus === "Paid" ? (existing?.paymentMethod || "UPI") : "Other",
      paymentDate: newStatus === "Paid" ? (existing?.paymentDate || new Date().toISOString().split("T")[0]) : "-",
      note: existing?.note || ""
    };
    try {
      await dataService.saveFeeRecord(record);
      setFeeRecords(prev => ({
        ...prev,
        [sId]: record
      }));
      showToast(`Marked ${record.studentName} as ${newStatus}`);
    } catch (err) {
      alert("Failed to update status: " + err.message);
    }
  };

  const handleDownloadFeePDF = () => {
    try {
      const doc = new jsPDF();
      const monthName = monthNames[feeMonth - 1];
      const title = `MONTHLY FEES REPORT - ${monthName.toUpperCase()} ${feeYear}`;
      const trainerName = currentUser?.fullName || "Trainer";

      let totalPaid = 0;
      let totalPending = 0;
      let totalAmount = 0;

      students.forEach(s => {
        const r = feeRecords[s.uid || s.id];
        if (r && r.status === "Paid") {
          totalPaid++;
          totalAmount += (r.amount || 0);
        } else {
          totalPending++;
        }
      });

      // Header Branding Bar
      doc.setFillColor(15, 61, 37);
      doc.rect(0, 0, 210, 34, "F");

      // Exact Smile App Logo Image at Top-Left
      try {
        doc.addImage(SMILE_LOGO_BASE64, "JPEG", 12, 5, 24, 24);
      } catch (imgErr) {
        console.warn("PDF Logo render fallback:", imgErr);
      }

      // Branding Title & Subtitle beside Logo
      doc.setTextColor(255, 255, 255);
      doc.setFontSize(18);
      doc.setFont("helvetica", "bold");
      doc.text("Smile", 40, 17);

      doc.setFontSize(9.5);
      doc.setFont("helvetica", "bold");
      doc.setTextColor(253, 224, 71);
      doc.text("By The Meditation Grove", 40, 25);

      // Report Title & Metadata
      doc.setTextColor(30, 41, 59);
      doc.setFontSize(13);
      doc.setFont("helvetica", "bold");
      doc.text(title, 14, 46);

      doc.setFontSize(9);
      doc.setFont("helvetica", "normal");
      doc.setTextColor(100, 116, 139);
      doc.text(`Generated By: ${trainerName}`, 14, 53);
      doc.text(`Date Generated: ${new Date().toLocaleDateString()}`, 14, 58);

      // Summary Box
      doc.setFillColor(248, 250, 252);
      doc.roundedRect(14, 64, 182, 22, 3, 3, "F");
      doc.setDrawColor(226, 232, 240);
      doc.roundedRect(14, 64, 182, 22, 3, 3, "D");

      doc.setTextColor(30, 41, 59);
      doc.setFontSize(9.5);
      doc.setFont("helvetica", "bold");
      doc.text(`Total Students: ${students.length}`, 20, 77);
      doc.text(`Paid Students: ${totalPaid}`, 68, 77);
      doc.text(`Pending Students: ${totalPending}`, 108, 77);
      doc.text(`Total Received: Rs. ${totalAmount.toLocaleString()}`, 150, 77);

      // Table Header Row - Height 10mm, clearly separated
      doc.setFillColor(15, 61, 37);
      doc.rect(14, 92, 182, 10, "F");

      doc.setTextColor(255, 255, 255);
      doc.setFontSize(9);
      doc.setFont("helvetica", "bold");
      doc.text("#", 17, 98.5);
      doc.text("Student Name", 25, 98.5);
      doc.text("Location", 80, 98.5);
      doc.text("Amount", 115, 98.5);
      doc.text("Method", 138, 98.5);
      doc.text("Date", 160, 98.5);
      doc.text("Status", 182, 98.5);

      // Data Rows Start at y = 110 (Clean 8mm gap after table header)
      let startY = 110;
      doc.setTextColor(30, 41, 59);
      doc.setFont("helvetica", "normal");

      students.forEach((s, idx) => {
        if (startY > 270) {
          doc.addPage();

          // Repeat Header on new page
          doc.setFillColor(15, 61, 37);
          doc.rect(14, 12, 182, 10, "F");
          doc.setTextColor(255, 255, 255);
          doc.setFontSize(9);
          doc.setFont("helvetica", "bold");
          doc.text("#", 17, 18.5);
          doc.text("Student Name", 25, 18.5);
          doc.text("Location", 80, 18.5);
          doc.text("Amount", 115, 18.5);
          doc.text("Method", 138, 18.5);
          doc.text("Date", 160, 18.5);
          doc.text("Status", 182, 18.5);

          startY = 30;
          doc.setTextColor(30, 41, 59);
          doc.setFont("helvetica", "normal");
        }

        const r = feeRecords[s.uid || s.id];
        const isPaid = r && r.status === "Paid";
        const amtStr = isPaid ? `Rs. ${(r.amount || 0).toLocaleString()}` : "Rs. 0";
        const methodStr = isPaid ? (r.paymentMethod || "Cash") : "-";
        const dateStr = isPaid ? formatFeeDate(r.paymentDate) : "No payment";
        const locStr = s.chapter || s.profile?.chapter || s.location || "Nedumangad";

        if (idx % 2 === 0) {
          doc.setFillColor(248, 250, 252);
          doc.rect(14, startY - 5, 182, 8, "F");
        }

        doc.setFontSize(8.5);
        doc.text(`${idx + 1}`, 17, startY);
        doc.text(`${s.fullName || s.name || 'Student'}`, 25, startY);
        doc.text(`${locStr}`, 80, startY);
        doc.text(amtStr, 115, startY);
        doc.text(methodStr, 138, startY);
        doc.text(dateStr, 160, startY);

        doc.setFont("helvetica", "bold");
        if (isPaid) {
          doc.setTextColor(22, 163, 74);
          doc.text("PAID", 182, startY);
        } else {
          doc.setTextColor(234, 88, 12);
          doc.text("PENDING", 182, startY);
        }

        doc.setFont("helvetica", "normal");
        doc.setTextColor(30, 41, 59);

        startY += 9;
      });

      const fileName = `Monthly_Fees_Report_${monthName}_${feeYear}.pdf`;
      const dataUri = doc.output("datauristring");
      const base64Data = dataUri.split(",")[1];

      // Native Android Javascript Interface Bridge Call
      if (window.AndroidBridge && typeof window.AndroidBridge.downloadPdf === "function") {
        window.AndroidBridge.downloadPdf(base64Data, fileName);
      } else {
        // Web Browser Fallback
        doc.save(fileName);
        showToast("PDF downloaded");
      }
    } catch (err) {
      console.error("PDF generation error:", err);
      showToast("Failed to download PDF");
    }
  };

  // Search & Refresh States
  const [studentSearch, setStudentSearch] = useState("");
  const [chapterFilter, setChapterFilter] = useState("All");
  const [exerciseSearch, setExerciseSearch] = useState("");
  const [filterCategory, setFilterCategory] = useState("All");
  const [isRefreshing, setIsRefreshing] = useState(false);

  const handleManualRefresh = async () => {
    setIsRefreshing(true);
    try {
      const refreshedStudents = await dataService.getStudentsForTrainer(currentUser?.uid, true);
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
  const [savingExercise, setSavingExercise] = useState(false);
  const [exForm, setExForm] = useState({
    name: "", category: "Asanas (Yogic Postures & Physical Practice)", description: "", benefits: "",
    targetBodyPart: "", difficulty: "Easy", defaultReps: 8,
    defaultSets: 3, defaultDuration: 5, defaultRest: 30, safetyTips: ""
  });

  // Remove Pose Modal States (two-step: category → pose selection → confirm)
  const [showRemovePoseModal, setShowRemovePoseModal] = useState(false);
  const [removePoseCategory, setRemovePoseCategory] = useState("Asanas (Yogic Postures & Physical Practice)");
  const [removePoseSelected, setRemovePoseSelected] = useState(null); // exercise object
  const [removePoseConfirmStep, setRemovePoseConfirmStep] = useState(false);
  const [removingPose, setRemovingPose] = useState(false);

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
      const studs = await dataService.getStudentsForTrainer(currentUser?.uid);
      const exs = await dataService.getExercises();
      setStudents(studs);
      setExercises(exs);
      
      // Auto-select first student if available and none selected or keep matching selection
      setSelectedStudent(prev => {
        if (!prev && studs.length > 0) return studs[0];
        if (prev && studs.length > 0) {
          const matched = studs.find(s => s.uid === prev.uid || s.email === prev.email);
          return matched || prev;
        }
        return prev;
      });
    } catch (e) {
      console.error("Portal data fetch error:", e);
      setStudents(prev => {
        if (!prev || prev.length === 0) {
          setErrorState("Unable to load students or exercises. Please verify database connection.");
        }
        return prev;
      });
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
    
    const matchedEx = exercises.find(ex => ex.name === (workout.name || workout.workoutName) || ex.id === workout.exerciseId);
    const firstItem = workout.items?.[0] || {};
    
    const reps = workout.repetitions || firstItem.repetitions || workout.repsPerformed || matchedEx?.defaultReps || matchedEx?.defaultTarget?.reps || 10;
    const sets = workout.sets || firstItem.sets || workout.setsCompleted || matchedEx?.defaultSets || matchedEx?.defaultTarget?.sets || 2;
    const duration = workout.duration || firstItem.duration || workout.actualDuration || matchedEx?.defaultDuration || matchedEx?.defaultTarget?.duration || 4;
    const difficulty = workout.difficulty || matchedEx?.difficulty || 3;
    const category = workout.category || matchedEx?.category || "Sookshma Vyayama (Subtle Warm-ups & Micro-Exercises)";

    setEditAssignedData({
      workoutId: workout.exerciseId || matchedEx?.id || "",
      category: category,
      selectedExerciseName: workout.name || workout.workoutName || matchedEx?.name || "",
      repetitions: reps,
      sets: sets,
      duration: duration,
      difficulty: difficulty,
      completed: !!(workout.completed || workout.status === "completed"),
      notes: workout.notes || workout.metadata?.notes || "",
      startDate: workout.startDate || workout.metadata?.startDate || workout.dateAssigned || new Date().toISOString().split("T")[0],
      dueDate: workout.dueDate || workout.metadata?.dueDate || workout.dateAssigned || new Date().toISOString().split("T")[0]
    });
  };

  const handleSaveAssignedEdit = async (e) => {
    if (e) e.preventDefault();
    if (!editingAssignedModal) return;
    setSavingEdit(true);
    try {
      const matchedEx = exercises.find(ex => ex.name === editAssignedData.selectedExerciseName || ex.id === editAssignedData.workoutId);

      const updatePayload = {
        name: editAssignedData.selectedExerciseName,
        workoutName: editAssignedData.selectedExerciseName,
        category: editAssignedData.category,
        description: matchedEx?.description || editingAssignedModal.description || "",
        exerciseId: matchedEx?.id || editingAssignedModal.exerciseId || "",
        completed: editAssignedData.completed,
        status: editAssignedData.completed ? "completed" : "assigned",
        notes: editAssignedData.notes,
        startDate: editAssignedData.startDate,
        dueDate: editAssignedData.dueDate,
        difficulty: parseInt(editAssignedData.difficulty) || 3,
        repetitions: parseInt(editAssignedData.repetitions) || 10,
        sets: parseInt(editAssignedData.sets) || 2,
        duration: parseInt(editAssignedData.duration) || 4,
        items: [{
          exerciseId: matchedEx?.id || editingAssignedModal.exerciseId || "",
          name: editAssignedData.selectedExerciseName,
          repetitions: parseInt(editAssignedData.repetitions) || 10,
          sets: parseInt(editAssignedData.sets) || 2,
          duration: parseInt(editAssignedData.duration) || 4
        }],
        metadata: {
          ...(editingAssignedModal.metadata || {}),
          startDate: editAssignedData.startDate,
          dueDate: editAssignedData.dueDate,
          notes: editAssignedData.notes,
          category: editAssignedData.category
        }
      };

      await dataService.updateWorkout(editingAssignedModal.id, updatePayload);
      setEditingAssignedModal(null);
      const targetSid = selectedStudent?.uid;
      const [studs, updatedWorkouts] = await Promise.all([
        dataService.getAllStudents(),
        targetSid ? dataService.getStudentWorkouts(targetSid) : Promise.resolve([])
      ]);
      const studsWithWorkouts = studs.map(s => s.uid === targetSid ? { ...s, workouts: updatedWorkouts } : s);
      setStudents(studsWithWorkouts);
      if (selectedStudent) {
        const updatedSelected = studsWithWorkouts.find(s => s.uid === selectedStudent.uid);
        if (updatedSelected) setSelectedStudent({ ...updatedSelected, workouts: updatedWorkouts });
      }
      showToast("Workout updated");
    } catch (err) {
      console.error("Failed to update assigned workout:", err);
      alert("Failed to update workout: " + err.message);
    } finally {
      setSavingEdit(false);
    }
  };

  const handleOpenTrainerCompletionModal = (workout) => {
    setTrainerCompletionModalWorkout(workout);
    const totalReps = workout.items?.reduce((acc, i) => acc + (parseInt(i.repetitions) || 0), 0) || 10;
    const totalSets = workout.items?.reduce((acc, i) => acc + (parseInt(i.sets) || 0), 0) || 2;
    const totalDuration = workout.items?.reduce((acc, i) => acc + (parseInt(i.duration) || 0), 0) || 15;
    setTrainerLogReps(totalReps);
    setTrainerLogSets(totalSets);
    setTrainerLogDuration(totalDuration);
    setTrainerLogDifficulty(3);
    setTrainerLogNotes("Marked as completed by trainer");
  };

  const handleTrainerCompletionSubmit = async (e) => {
    if (e && e.preventDefault) e.preventDefault();
    if (!trainerCompletionModalWorkout || !selectedStudent) return;
    const w = trainerCompletionModalWorkout;
    setSubmittingTrainerCompletion(true);
    try {
      const itemLogs = (w.items || []).map(it => ({
        exerciseId: it.exerciseId || it.id,
        completedReps: trainerLogReps,
        completedSets: trainerLogSets,
        completedDuration: trainerLogDuration,
        difficulty: parseInt(trainerLogDifficulty) >= 4 ? "Hard" : parseInt(trainerLogDifficulty) === 3 ? "Medium" : "Easy",
        comments: trainerLogNotes
      }));

      const nowIso = new Date().toISOString();
      const localToday = getLocalTodayStr();

      await dataService.logWorkoutCompletion(w.id, itemLogs, {
        completed: true,
        completedBy: "trainer",
        completionPercentage: 100
      });

      await dataService.updateWorkout(w.id, {
        completed: true,
        completedBy: "trainer",
        skipped: false,
        status: "completed",
        completedAt: nowIso,
        dateCompleted: localToday
      });

      // Optimistically update selected student's workouts state
      const targetSid = selectedStudent.uid || selectedStudent.id;
      setStudentWorkouts(prev => {
        return prev.map(item => item.id === w.id ? {
          ...item,
          completed: true,
          status: "completed",
          completedBy: "trainer",
          completedAt: nowIso,
          dateCompleted: localToday
        } : item);
      });
      setSelectedStudent(prev => {
        if (!prev) return null;
        const currentWorkouts = prev.workouts || [];
        const updated = currentWorkouts.map(item => item.id === w.id ? {
          ...item,
          completed: true,
          status: "completed",
          completedBy: "trainer",
          completedAt: nowIso,
          dateCompleted: localToday
        } : item);
        return { ...prev, workouts: updated };
      });

      await dataService.saveWorkoutLog({
        studentId: targetSid,
        studentName: selectedStudent.fullName || selectedStudent.email,
        workoutId: w.id,
        workoutName: w.name,
        dateCompleted: localToday,
        repsPerformed: trainerLogReps,
        setsCompleted: trainerLogSets,
        actualDuration: trainerLogDuration,
        perceivedDifficulty: parseInt(trainerLogDifficulty),
        notes: trainerLogNotes
      });

      // Refresh student workouts and logs locally
      const updatedWorkouts = await dataService.getStudentWorkouts(targetSid);
      setStudentWorkouts(updatedWorkouts);
      setSelectedStudent(prev => prev ? { ...prev, workouts: updatedWorkouts } : null);
      const logs = await dataService.getStudentWorkoutLogs(targetSid);
      setSelectedStudentLogs(logs);
      setStudents(prev => prev.map(s => (s.uid === targetSid || s.id === targetSid) ? { ...s, workouts: updatedWorkouts } : s));

      setTrainerCompletionModalWorkout(null);
      showToast("Workout completed");
    } catch (err) {
      console.error("Trainer mark completed error:", err);
      alert("Failed to mark workout completed: " + err.message);
    } finally {
      setSubmittingTrainerCompletion(false);
    }
  };

  useEffect(() => {
    if (currentUser) {
      loadPortalData();

      // Attach active onSnapshot listener for real-time syncing of new student sign-ups & edits
      const unsubscribe = dataService.subscribeToStudents(currentUser.uid, (updatedStudents) => {
        setStudents(updatedStudents);
        setSelectedStudent(prev => {
          if (!prev && updatedStudents.length > 0) return updatedStudents[0];
          if (prev && updatedStudents.length > 0) {
            const matched = updatedStudents.find(s => (prev.uid && s.uid === prev.uid) || (prev.id && s.id === prev.id) || (prev.email && s.email === prev.email));
            return matched ? { ...matched, workouts: prev.workouts || matched.workouts } : prev;
          }
          return prev;
        });
        setLoading(false);
      });

      return () => {
        if (typeof unsubscribe === "function") unsubscribe();
      };
    }
  }, [currentUser?.uid]);

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: "instant" });
    if (document.documentElement) document.documentElement.scrollTop = 0;
    if (document.body) document.body.scrollTop = 0;
    const containers = document.querySelectorAll(".app-main-content, .dashboard-main-container, .dashboard-root-layout, .standard-root-layout, main, section");
    containers.forEach(el => { if (el) el.scrollTop = 0; });
  }, [activeTab, selectedStudent, mobileShowDetail]);

  // Handle System Hardware Back button for active modals inside Trainer Portal
  useEffect(() => {
    const handleHwBack = (e) => {
      if (trainerCompletionModalWorkout) {
        e.preventDefault();
        setTrainerCompletionModalWorkout(null);
      } else if (editingLogModal) {
        e.preventDefault();
        setEditingLogModal(null);
      } else if (editingAssignedModal) {
        e.preventDefault();
        setEditingAssignedModal(null);
      } else if (showAttendanceModal) {
        e.preventDefault();
        setShowAttendanceModal(false);
      } else if (showRemoveModal) {
        e.preventDefault();
        setShowRemoveModal(false);
      } else if (showRemovePoseModal) {
        e.preventDefault();
        if (removePoseConfirmStep) {
          setRemovePoseConfirmStep(false);
        } else {
          setShowRemovePoseModal(false);
          setRemovePoseSelected(null);
        }
      } else if (showExModal) {
        e.preventDefault();
        setShowExModal(false);
      }
    };

    window.addEventListener("hardware-back", handleHwBack);
    return () => window.removeEventListener("hardware-back", handleHwBack);
  }, [trainerCompletionModalWorkout, editingLogModal, editingAssignedModal, showAttendanceModal, showRemoveModal, showExModal, showRemovePoseModal, removePoseConfirmStep]);

  useEffect(() => {
    if (studentId && students.length > 0) {
      const matched = students.find(s => s.uid === studentId || s.id === studentId);
      if (matched) {
        setSelectedStudent(prev => {
          if (prev && (prev.uid === studentId || prev.id === studentId)) {
            return { ...matched, workouts: prev.workouts || matched.workouts };
          }
          return matched;
        });
        setMobileShowDetail(true);
      }
    } else if (!studentId) {
      setMobileShowDetail(false);
    }
  }, [studentId, students]);

  // Unified effect for loading student details & real-time workout subscription
  useEffect(() => {
    const sid = selectedStudent?.uid || selectedStudent?.id;
    if (!sid) {
      setStudentWorkouts([]);
      setSelectedStudentLogs([]);
      setSelectedStudentFeedback([]);
      return;
    }

    // 1. Immediately provide cached workouts for instant 0ms display
    const cachedWorkouts = dataService.getCachedStudentWorkouts ? dataService.getCachedStudentWorkouts(sid) : [];
    if (Array.isArray(cachedWorkouts) && cachedWorkouts.length > 0) {
      setStudentWorkouts(cachedWorkouts);
    } else if (selectedStudent?.workouts && selectedStudent.workouts.length > 0) {
      setStudentWorkouts(selectedStudent.workouts);
    }

    // 2. Load workout logs and feedback
    Promise.all([
      dataService.getStudentWorkoutLogs(sid),
      dataService.getStudentWorkoutFeedback(sid)
    ]).then(([logs, feedback]) => {
      setSelectedStudentLogs(logs || []);
      setSelectedStudentFeedback(feedback || []);
    }).catch(err => {
      console.error("Error loading student logs/feedback:", err);
    });

    // 3. Real-time subscription to selected student's workout updates
    let unsubscribe = () => {};
    if (dataService.subscribeToStudentWorkouts) {
      unsubscribe = dataService.subscribeToStudentWorkouts(sid, (freshWorkouts) => {
        if (Array.isArray(freshWorkouts)) {
          setStudentWorkouts(freshWorkouts);
          setSelectedStudent(prev => {
            if (!prev || (prev.uid !== sid && prev.id !== sid)) return prev;
            return { ...prev, workouts: freshWorkouts };
          });
          setStudents(prev => prev.map(s => (s.uid === sid || s.id === sid) ? { ...s, workouts: freshWorkouts } : s));
        }
      });
    }

    return () => {
      if (typeof unsubscribe === "function") unsubscribe();
    };
  }, [selectedStudent?.uid, selectedStudent?.id]);

  // Handle student search & select across all profile attributes, chapters, and condition tags
  const filteredStudents = students.filter(s => {
    // 1. Chapter Filter
    const sChapter = (s.chapter || s.profile?.chapter || "").toLowerCase().trim();
    if (chapterFilter !== "All" && sChapter !== chapterFilter.toLowerCase().trim()) {
      return false;
    }

    // 2. Search Query Filter
    if (!studentSearch.trim()) return true;
    const q = studentSearch.toLowerCase().trim();

    const nameMatch = (s.fullName || "").toLowerCase().includes(q);
    const emailMatch = (s.email || "").toLowerCase().includes(q);
    const phoneMatch = (s.phone || s.profile?.phone || "").toLowerCase().includes(q);
    const chapterMatch = sChapter.includes(q);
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

    return nameMatch || emailMatch || phoneMatch || chapterMatch || bmiMatch || occupationMatch || genderMatch || bloodMatch || goalsMatch || injuriesMatch || medMatch || conditionMatch;
  });

  // Handle exercise filters with safe optional chaining
  const filteredExercises = exercises.filter(ex => {
    if (!ex) return false;
    const nameStr = ex.name || "";
    const targetStr = ex.targetBodyPart || "";
    const searchStr = exerciseSearch || "";
    const matchesSearch = nameStr.toLowerCase().includes(searchStr.toLowerCase()) || 
                          targetStr.toLowerCase().includes(searchStr.toLowerCase());
    const matchesCat = filterCategory === "All" || ex.category === filterCategory;
    return matchesSearch && matchesCat;
  });

  // Handle Custom Exercise Submission
  const handleExSubmit = async (e) => {
    e.preventDefault();
    if (!exForm.name.trim()) {
      showToast("Please fill in Pose Name.");
      return;
    }
    if (!exForm.targetBodyPart.trim()) {
      showToast("Please fill in Target Body Part.");
      return;
    }
    if (savingExercise) return; // prevent double-submit
    setSavingExercise(true);
    try {
      await dataService.addExercise({
        name: exForm.name.trim(),
        category: exForm.category,
        description: exForm.description.trim(),
        benefits: exForm.benefits.trim(),
        targetBodyPart: exForm.targetBodyPart.trim(),
        difficulty: exForm.difficulty,
        defaultReps: parseInt(exForm.defaultReps) || 8,
        defaultSets: parseInt(exForm.defaultSets) || 3,
        defaultDuration: parseInt(exForm.defaultDuration) || 5,
        defaultRest: parseInt(exForm.defaultRest) || 30,
        safetyTips: exForm.safetyTips.trim(),
        measurementType: "reps",
        isCustom: true,
        image: "https://images.unsplash.com/photo-1544367567-0f2fcb009e0b?auto=format&fit=crop&w=600&q=80"
      });
      showToast("Pose added to library successfully.");
      setShowExModal(false);
      setExForm({
        name: "", category: "Asanas (Yogic Postures & Physical Practice)", description: "", benefits: "",
        targetBodyPart: "", difficulty: "Easy", defaultReps: 8,
        defaultSets: 3, defaultDuration: 5, defaultRest: 30, safetyTips: ""
      });
      // Reload exercise list from source of truth
      const updatedExs = await dataService.getExercises();
      setExercises(updatedExs);
    } catch (error) {
      console.error("Save exercise error:", error);
      showToast("Failed to save pose. Please try again.");
    } finally {
      setSavingExercise(false);
    }
  };

  // Handle Remove Pose
  const handleRemovePoseConfirm = async () => {
    if (!removePoseSelected || removingPose) return;
    setRemovingPose(true);
    try {
      await dataService.deleteExercise(removePoseSelected.id);
      // Refresh exercises list
      const updatedExs = await dataService.getExercises();
      setExercises(updatedExs);
      showToast("Pose removed successfully.");
      // Reset modal state
      setShowRemovePoseModal(false);
      setRemovePoseSelected(null);
      setRemovePoseConfirmStep(false);
    } catch (error) {
      console.error("Remove exercise error:", error);
      showToast("Failed to remove pose. Please try again.");
    } finally {
      setRemovingPose(false);
    }
  };

  const applyExerciseConfig = (selectedEx) => {
    if (!selectedEx) return;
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
  };

  const handleSelectExercise = (selectedId) => {
    const selectedEx = exercises.find(ex => ex.id === selectedId);
    if (selectedEx) {
      applyExerciseConfig(selectedEx);
      setAssignForm(prev => ({
        ...prev,
        workoutId: selectedId,
        name: selectedEx.name,
        description: selectedEx.description || "",
        categoryId: selectedEx.category || prev.categoryId
      }));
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

    setSavingEdit(true);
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

      const targetSid = assignForm.studentId;
      await dataService.assignMultipleWorkouts(targetSid, workoutsPayload, currentUser?.uid);
      
      showToast("Workout assigned");
      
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

      const [updatedStuds, freshlyFetchedWorkouts] = await Promise.all([
        dataService.getStudentsForTrainer(currentUser?.uid),
        dataService.getStudentWorkouts(targetSid)
      ]);

      const updatedStudsWithWorkouts = updatedStuds.map(s => {
        if (s.uid === targetSid || s.id === targetSid) {
          return { ...s, workouts: freshlyFetchedWorkouts };
        }
        return s;
      });

      setStudents(updatedStudsWithWorkouts);

      if (selectedStudent && (selectedStudent.uid === targetSid || selectedStudent.id === targetSid)) {
        const matchedSelected = updatedStudsWithWorkouts.find(s => s.uid === targetSid || s.id === targetSid) || selectedStudent;
        setSelectedStudent({
          ...matchedSelected,
          workouts: freshlyFetchedWorkouts
        });
      }

      setActiveTab("students");
    } catch (err) {
      console.error(err);
      showToast("Failed to assign staged workouts: " + err.message);
    } finally {
      setSavingEdit(false);
    }
  };

  const triggerAssignQuick = (studentId, prefillWorkout = null) => {
    const defaultEx = prefillWorkout || exercises.find(ex => ex.category === "Asanas (Yogic Postures & Physical Practice)") || exercises[0];
    if (defaultEx) {
      applyExerciseConfig(defaultEx);
    }

    setAssignForm(prev => ({
      ...prev,
      studentId,
      categoryId: defaultEx ? defaultEx.category : "Asanas (Yogic Postures & Physical Practice)",
      workoutId: defaultEx ? defaultEx.id : "",
      name: defaultEx ? defaultEx.name : "",
      description: defaultEx ? (defaultEx.description || "") : "",
      assignmentDate: new Date().toISOString().split("T")[0],
      startDate: new Date().toISOString().split("T")[0],
      dueDate: new Date().toISOString().split("T")[0],
    }));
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

  const isDetailScreen = Boolean(studentId);
  const isInnerTab = activeTab !== "students" || isDetailScreen;

  const handleBackToStudents = () => {
    setActiveTab("students");
    setSearchParams({ tab: "students" });
    setMobileShowDetail(false);
    navigate("/trainer?tab=students", { replace: true });
  };

  return (
    <div className="container trainer-main-wrapper" style={{ padding: isInnerTab ? "8px 18px 24px 18px" : "12px 18px 24px 18px", fontFamily: "'Inter', system-ui, -apple-system, sans-serif" }}>
      <style>{`
        @keyframes slideInRight {
          from { transform: translateX(40px); opacity: 0; }
          to { transform: translateX(0); opacity: 1; }
        }
        .student-detail-animated {
          animation: slideInRight 0.25s cubic-bezier(0.16, 1, 0.3, 1) forwards;
        }
        @media (max-width: 768px) {
          .trainer-main-wrapper {
            padding: 8px 18px 24px 18px !important;
          }
          .trainer-directory-card {
            padding: 16px 18px !important;
          }
        }
      `}</style>

      {/* Title block - Rendered ONLY on Root Trainer Directory (tab === "students") */}
      {!isDetailScreen && activeTab === "students" && (
        <div style={{ marginBottom: "14px", display: "flex", alignItems: "flex-start", gap: "16px" }}>
          <button
            onClick={() => window.dispatchEvent(new CustomEvent("toggle-trainer-drawer"))}
            style={{
              background: "#ffffff",
              border: "1.5px solid #bbf7d0",
              borderRadius: "14px",
              width: "48px",
              height: "48px",
              color: "#16a34a",
              cursor: "pointer",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              flexShrink: 0,
              boxShadow: "0 2px 6px rgba(0,0,0,0.03)",
              transition: "all 0.2s ease"
            }}
            aria-label="Open Navigation Drawer"
            title="Open Navigation Menu"
          >
            <Menu size={22} strokeWidth={2} />
          </button>

          <div>
            <h1 style={{ 
              fontSize: "clamp(1.55rem, 5.2vw, 2.35rem)", 
              margin: 0, 
              fontFamily: "'Outfit', 'Inter', system-ui, sans-serif", 
              fontWeight: "700", 
              color: "#143e23", 
              lineHeight: 1.15,
              whiteSpace: "nowrap" 
            }}>
              Trainer Dashboard
            </h1>
            <p style={{ color: "var(--muted-text)", margin: "4px 0 0 0", fontSize: "0.88rem" }}>
              Manage students and assign workout sessions.
            </p>
          </div>
        </div>
      )}

      {/* TAB 1: Students Directory */}
      {activeTab === "students" && (
        <div>
          {/* MAIN SCREEN: Registered Students Directory List */}
          {!isDetailScreen && (
            <div className="glass-card trainer-directory-card" style={{ padding: "16px 18px" }}>
              {/* Registered Students Heading */}
              <div style={{ marginBottom: "16px", display: "flex", alignItems: "center", gap: "10px" }}>
                <div style={{
                  width: "36px",
                  height: "36px",
                  borderRadius: "12px",
                  background: "#dcfce7",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  color: "#16a34a",
                  flexShrink: 0
                }}>
                  <Users size={18} />
                </div>
                <h3 style={{ fontSize: "1.35rem", fontWeight: 800, color: "#143e23", margin: 0, fontFamily: "'Outfit', 'Inter', system-ui, sans-serif", letterSpacing: "-0.3px" }}>
                  Registered Students ({filteredStudents.length})
                </h3>
              </div>

              {/* Full-width Search Input */}
              <div style={{ marginBottom: "12px" }}>
                <div style={{ position: "relative", width: "100%" }}>
                  <Search size={16} style={{ position: "absolute", left: "12px", top: "50%", transform: "translateY(-50%)", color: "var(--muted-text)" }} />
                  <input
                    type="text"
                    placeholder="Find student by name/email..."
                    value={studentSearch}
                    onChange={(e) => setStudentSearch(e.target.value)}
                    className="form-input"
                    style={{ paddingLeft: "36px", fontSize: "0.9rem", width: "100%" }}
                  />
                </div>
              </div>

              {/* Chapter Filter Row */}
              <div style={{ marginBottom: "16px" }}>
                <select
                  value={chapterFilter}
                  onChange={(e) => setChapterFilter(e.target.value)}
                  className="form-input"
                  style={{ width: "auto", minWidth: "140px", fontSize: "0.88rem", background: "white", cursor: "pointer", fontWeight: 600 }}
                >
                  <option value="All">All Chapters</option>
                  <option value="Nedumangad">Nedumangad</option>
                  <option value="Mundela">Mundela</option>
                </select>
              </div>

              {/* Student Cards Grid */}
              {filteredStudents.length === 0 ? (
                <div style={{ padding: "40px 10px", textAlign: "center" }}>
                  <p style={{ fontSize: "0.95rem", color: "var(--muted-text)", fontWeight: 600 }}>No students found.</p>
                </div>
              ) : (
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))", gap: "12px" }}>
                  {filteredStudents.map(student => {
                    const sid = student.uid || student.id;
                    const activeAssignedCount = (student.workouts || []).filter(w => !(w.completed || w.status === 'completed')).length;

                    return (
                      <div
                        key={sid}
                        onClick={() => {
                          setSelectedStudent(student);
                          const cached = dataService.getCachedStudentWorkouts ? dataService.getCachedStudentWorkouts(sid) : [];
                          if (Array.isArray(cached) && cached.length > 0) {
                            setStudentWorkouts(cached);
                          } else if (student.workouts && student.workouts.length > 0) {
                            setStudentWorkouts(student.workouts);
                          }
                          setMobileShowDetail(true);
                          navigate(`/trainer/students/${sid}`);
                        }}
                        style={{
                          padding: "14px 16px",
                          borderRadius: "14px",
                          border: "1.5px solid #e2e8f0",
                          background: "#ffffff",
                          cursor: "pointer",
                          transition: "all 0.2s ease",
                          display: "flex",
                          flexDirection: "column",
                          justifyContent: "space-between",
                          boxShadow: "0 2px 6px rgba(0,0,0,0.03)"
                        }}
                      >
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "10px" }}>
                          <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                            <UserCircle2 size={38} style={{ color: "#143e23", flexShrink: 0 }} />
                            <div>
                              <strong style={{ fontSize: "1.02rem", color: "#143e23", display: "block" }}>{student.fullName || student.email}</strong>
                              <span style={{ fontSize: "0.78rem", color: "var(--muted-text)" }}>{student.email}</span>
                            </div>
                          </div>
                          <ChevronRight size={18} style={{ color: "var(--muted-text)" }} />
                        </div>

                        <div style={{ marginTop: "14px", display: "flex", gap: "8px", alignItems: "center", flexWrap: "wrap" }}>
                          <span style={{ background: "#dcfce7", color: "#15803d", padding: "3px 10px", borderRadius: "12px", fontSize: "0.75rem", fontWeight: 700 }}>
                            📍 {student.chapter || student.profile?.chapter || 'Nedumangad'}
                          </span>
                          <span style={{ fontSize: "0.75rem", color: "var(--muted-text)", background: "#f1f5f9", padding: "3px 10px", borderRadius: "12px", fontWeight: 600 }}>
                            🏋️ {activeAssignedCount} active assigned
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* DEDICATED ISOLATED STUDENT DETAIL VIEW (Full Screen, Slide In) */}
          {isDetailScreen && selectedStudent && (
            <div className="student-detail-animated" style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
              {/* Top Navigation Bar */}
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: "10px" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                  <button
                    onClick={() => window.dispatchEvent(new CustomEvent("toggle-trainer-drawer"))}
                    style={{
                      background: "var(--accent-light, #e2f1e7)",
                      border: "1.5px solid var(--primary-color, #1b4d3e)",
                      borderRadius: "50%",
                      width: "42px",
                      height: "42px",
                      color: "var(--primary-color, #1b4d3e)",
                      cursor: "pointer",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      flexShrink: 0,
                      boxShadow: "0 2px 6px rgba(0,0,0,0.06)",
                      transition: "all 0.2s ease"
                    }}
                    aria-label="Open Navigation Drawer"
                    title="Open Navigation Menu"
                  >
                    <Menu size={20} strokeWidth={2.2} />
                  </button>

                  <button
                    onClick={() => {
                      setMobileShowDetail(false);
                      navigate("/trainer?tab=students", { replace: true });
                    }}
                    className="btn-secondary"
                    style={{ padding: "8px 16px", fontSize: "0.88rem", display: "inline-flex", alignItems: "center", gap: "6px", fontWeight: 600 }}
                  >
                    <ArrowLeft size={16} /> Back to Directory
                  </button>
                </div>
              </div>

              {/* Student Primary Banner */}
              <div className="glass-card" style={{ padding: "20px" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: "14px" }}>
                  <div>
                    <h2 style={{ fontSize: "1.6rem", color: "#143e23", margin: "0 0 4px 0", fontWeight: 800, fontFamily: "'Inter', 'Outfit', system-ui, -apple-system, sans-serif" }}>
                      {selectedStudent.fullName || 'Student'}
                    </h2>
                    <div style={{ fontSize: "0.85rem", color: "var(--muted-text)", display: "flex", gap: "12px", alignItems: "center", flexWrap: "wrap" }}>
                      <span>📧 {selectedStudent.email}</span>
                      <span>📞 {selectedStudent.phone || selectedStudent.profile?.phone || "Not provided"}</span>
                    </div>
                    <div style={{ marginTop: "10px" }}>
                      <span style={{ background: "#dcfce7", color: "#15803d", padding: "4px 12px", borderRadius: "12px", fontSize: "0.78rem", fontWeight: 700 }}>
                        📍 Chapter: {selectedStudent.chapter || selectedStudent.profile?.chapter || 'Nedumangad'}
                      </span>
                    </div>
                  </div>

                  {/* Side-by-side action buttons: Schedule Workout & Attendance */}
                  <div style={{ display: "flex", gap: "10px", flexWrap: "wrap", alignItems: "center" }}>
                    <button
                      onClick={async () => {
                        const sid = selectedStudent.uid || selectedStudent.id;
                        if (!sid) return;
                        try {
                          const activePlan = await planService.getActivePlanForStudent(sid);
                          if (activePlan) {
                            navigate(`/trainer/assign-workout?studentId=${sid}&assignTab=assignments`);
                          } else {
                            navigate(`/trainer/assign-workout?studentId=${sid}&assignTab=assign`);
                          }
                        } catch (err) {
                          console.error("Error checking student active plan:", err);
                          navigate(`/trainer/assign-workout?studentId=${sid}&assignTab=assignments`);
                        }
                      }}
                      className="btn-primary"
                      style={{ padding: "10px 18px", fontSize: "0.88rem", display: "inline-flex", alignItems: "center", gap: "6px", background: "#15803d", fontWeight: 700 }}
                    >
                      <Plus size={16} /> Schedule Workout
                    </button>

                    <button
                      onClick={() => setShowAttendanceModal(true)}
                      className="btn-secondary"
                      style={{ padding: "10px 18px", fontSize: "0.88rem", display: "inline-flex", alignItems: "center", gap: "6px", border: "1.5px solid #15803d", color: "#15803d", fontWeight: 700 }}
                    >
                      <CalendarRange size={16} /> Attendance
                    </button>

                    <button
                      onClick={() => {
                        const sid = selectedStudent.uid || selectedStudent.id;
                        const chap = selectedStudent.chapter || selectedStudent.profile?.chapter || 'Mundela';
                        navigate(`/trainer/reports?studentId=${sid}&chapter=${encodeURIComponent(chap)}`);
                      }}
                      className="btn-secondary"
                      style={{ padding: "10px 18px", fontSize: "0.88rem", display: "inline-flex", alignItems: "center", gap: "6px", border: "1.5px solid #15803d", color: "#15803d", fontWeight: 700 }}
                    >
                      <FileText size={16} /> Reports
                    </button>
                  </div>
                </div>
              </div>

              {/* Onboarding Stats & Indicated Conditions split layout */}
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "20px" }} className="mobile-stack-layout">
                {/* Onboarding Stats */}
                <div className="glass-card" style={{ padding: "20px 18px" }}>
                  <h3 style={{ ...miniSecTitle, marginBottom: "14px" }}><Activity size={18} /> Onboarding Stats</h3>
                  {selectedStudent.profile ? (
                    <div style={{ display: "flex", flexDirection: "column", gap: "8.5px", fontSize: "0.88rem" }}>
                      <div style={statRow}><span>Age</span><strong>{selectedStudent.profile.age ? `${selectedStudent.profile.age} Years` : '22 Years'}</strong></div>
                      <div style={statRow}><span>Gender</span><strong>{selectedStudent.profile.gender || 'Male'}</strong></div>
                      <div style={statRow}><span>Height / Weight</span><strong>{selectedStudent.profile.height ? `${selectedStudent.profile.height}cm` : '162cm'} / {selectedStudent.profile.weight ? `${selectedStudent.profile.weight}kg` : '58kg'}</strong></div>
                      <div style={statRow}><span>Blood Group</span><strong>{selectedStudent.profile.bloodGroup || 'B-'}</strong></div>
                      <div style={statRow}><span>Occupation</span><strong>{selectedStudent.profile.occupation || 'Student'}</strong></div>
                      <div style={{ ...statRow, borderBottom: "none" }}>
                        <span>Computed BMI</span><strong>{selectedStudent.profile.bmi || '22.1'} ({selectedStudent.profile.bmiCategory || 'NORMAL WEIGHT'})</strong>
                      </div>
                    </div>
                  ) : (
                    <p style={uncompletedSetupText}>Profile details not set up yet.</p>
                  )}
                </div>

                {/* Indicated Conditions */}
                <div className="glass-card" style={{ padding: "20px 18px" }}>
                  <h3 style={{ ...miniSecTitle, marginBottom: "14px" }}><HeartPulse size={18} /> Indicated Conditions</h3>
                  {selectedStudent.assessment ? (
                    <div>
                      <div style={{ display: "flex", flexWrap: "wrap", gap: "6px", marginBottom: "10px" }}>
                        {(() => {
                          const conds = selectedStudent.assessment.conditions;
                          if (!conds) return <span style={{ fontSize: "0.85rem", color: "var(--muted-text)" }}>No severe chronic conditions declared.</span>;
                          let keys = [];
                          if (Array.isArray(conds)) keys = conds;
                          else if (typeof conds === 'object') keys = Object.keys(conds).filter(k => conds[k]);
                          else if (typeof conds === 'string') keys = [conds];
                          if (keys.length === 0) return <span style={{ fontSize: "0.85rem", color: "var(--muted-text)" }}>No severe chronic conditions declared.</span>;
                          return keys.map((k, i) => (
                            <span key={i} style={ailmentTag}>{String(k).toUpperCase()}</span>
                          ));
                        })()}
                      </div>
                      <div style={{ fontSize: "0.82rem", color: "var(--muted-text)", display: "flex", flexDirection: "column", gap: "4px" }}>
                        <p style={{ margin: 0 }}><strong>Medications:</strong> {selectedStudent.assessment.medications || "None"}</p>
                        <p style={{ margin: 0 }}><strong>Injuries:</strong> {selectedStudent.assessment.injuries || "None"}</p>
                        <p style={{ margin: 0 }}><strong>Goals:</strong> {selectedStudent.assessment.goals || "N/A"}</p>
                      </div>
                    </div>
                  ) : (
                    <p style={uncompletedSetupText}>Health Questionnaire not filled yet.</p>
                  )}
                </div>
              </div>

              {/* Workout Statistics Section (Key/Value Compact Style) */}
              {(() => {
                const todayStr = getLocalTodayStr();
                const currentWorkouts = studentWorkouts.length > 0 ? studentWorkouts : (selectedStudent.workouts || []);
                const activeAssigned = currentWorkouts.filter(w => !(w.completed || w.status === "completed"));
                const completedList = [...currentWorkouts.filter(w => w.completed || w.status === "completed"), ...(selectedStudentLogs || [])];
                const missedList = currentWorkouts.filter(w => !(w.completed || w.status === "completed") && (w.dueDate ? w.dueDate < todayStr : w.dateAssigned ? w.dateAssigned < todayStr : false));

                const assignedCount = activeAssigned.length;
                const completedCount = completedList.length;
                const missedCount = missedList.length;
                const totalCount = assignedCount + completedCount;
                const completionRate = totalCount > 0 ? Math.min(100, Math.round((completedCount / totalCount) * 100)) : 0;

                let avgDiff = "3.0";
                if (completedList.length > 0) {
                  const sum = completedList.reduce((acc, log) => acc + (parseInt(log.perceivedDifficulty || log.difficulty) || 3), 0);
                  avgDiff = (sum / completedList.length).toFixed(1);
                }

                const lastLog = completedList[0];
                const lastActivity = lastLog ? new Date(lastLog.timestamp || lastLog.dateCompleted || todayStr).toLocaleDateString("en-US", { month: "short", day: "2-digit", year: "numeric" }) : "N/A";

                const happinessScore = selectedStudent.profile?.happinessIndex !== undefined 
                  ? selectedStudent.profile.happinessIndex 
                  : (selectedStudent.profile?.happinessScore || selectedStudent.happinessScore || (completedCount > 0 ? Math.min(100, Math.round(70 + (completedCount * 3))) : 75));

                return (
                  <div className="glass-card" style={{ padding: "20px 18px" }}>
                    <h3 style={{ ...miniSecTitle, marginBottom: "14px" }}><Activity size={18} /> Workout Statistics</h3>
                    <div style={{ display: "flex", flexDirection: "column", gap: "8.5px", fontSize: "0.88rem" }}>
                      <div style={statRow}><span>Assigned</span><strong style={{ color: "#143e23" }}>{assignedCount}</strong></div>
                      <div style={statRow}><span>Completed</span><strong style={{ color: "#2E7D32" }}>{completedCount}</strong></div>
                      <div style={statRow}><span>Missed</span><strong style={{ color: "#C62828" }}>{missedCount}</strong></div>
                      <div style={statRow}><span>Completion Rate</span><strong style={{ color: "#143e23" }}>{completionRate}%</strong></div>
                      <div style={statRow}><span>Average Difficulty</span><strong style={{ color: "#143e23" }}>{avgDiff}/5</strong></div>
                      <div style={statRow}><span>Last Activity</span><strong style={{ color: "#143e23" }}>{lastActivity}</strong></div>
                      <div style={{ ...statRow, borderBottom: "none" }}>
                        <span>Happiness Score</span>
                        <span style={{ fontSize: "0.85rem", fontWeight: 800, color: "#15803d", background: "#dcfce7", padding: "2px 10px", borderRadius: "12px" }}>
                          {happinessScore}/100
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })()}

              {/* Assigned Workouts */}
              <div className="glass-card" style={{ padding: "20px 18px" }}>
                <h3 style={{ ...miniSecTitle, marginBottom: "14px" }}>Assigned Workouts</h3>
                {(() => {
                  const currentWorkouts = studentWorkouts.length > 0 ? studentWorkouts : (selectedStudent.workouts || []);
                  const activeAssigned = currentWorkouts.filter(w => !(w.completed || w.status === "completed"));
                  if (activeAssigned.length === 0) {
                    return <p style={{ fontSize: "0.88rem", color: "var(--muted-text)" }}>No active assigned workouts.</p>;
                  }

                  return (
                    <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                      {activeAssigned.map(w => {
                        const totalReps = w.items?.reduce((acc, i) => acc + (parseInt(i.repetitions) || 0), 0) || 10;
                        const totalSets = w.items?.reduce((acc, i) => acc + (parseInt(i.sets) || 0), 0) || 2;
                        const totalDuration = w.items?.reduce((acc, i) => acc + (parseInt(i.duration) || 0), 0) || 15;

                        return (
                          <div key={w.id} style={assignSummaryCard}>
                            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: "8px" }}>
                              <div>
                                <strong style={{ color: "#143e23", fontSize: "1rem" }}>{w.name}</strong>
                                <div style={{ fontSize: "0.78rem", color: "var(--muted-text)", display: "flex", gap: "10px", marginTop: "2px" }}>
                                  <span>📅 Assigned: {w.dateAssigned || w.createdAt?.split('T')[0]}</span>
                                  <span>Status: Assigned</span>
                                </div>
                              </div>

                              <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                                <button
                                  onClick={() => handleOpenTrainerCompletionModal(w)}
                                  className="btn-primary"
                                  style={{ padding: "5px 12px", fontSize: "0.78rem", display: "inline-flex", alignItems: "center", gap: "4px", background: "#15803d" }}
                                >
                                  <CheckCircle2 size={13} /> Mark as Completed
                                </button>
                                <button
                                  onClick={() => handleStartAssignedEdit(w)}
                                  className="btn-secondary"
                                  style={{ padding: "5px 12px", fontSize: "0.78rem", display: "inline-flex", alignItems: "center", gap: "4px" }}
                                >
                                  <Edit2 size={13} /> Edit
                                </button>
                              </div>
                            </div>

                            <div style={{ marginTop: "10px", fontSize: "0.82rem", color: "#475569", display: "flex", gap: "14px", flexWrap: "wrap", background: "#f8faf9", padding: "8px 12px", borderRadius: "6px", border: "1px solid #eef2ec" }}>
                              <span>Reps: <strong>{totalReps}</strong></span>
                              <span>Sets: <strong>{totalSets}</strong></span>
                              <span>Duration: <strong>{totalDuration}m</strong></span>
                              <span>Difficulty: <strong>{w.difficulty || 3}/5</strong></span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  );
                })()}
              </div>

              {/* Completed Workouts & History */}
              <div className="glass-card" style={{ padding: "20px 18px" }}>
                <h3 style={{ ...miniSecTitle, marginBottom: "14px" }}>Completed Workouts & History</h3>
                {(() => {
                  const currentWorkouts = studentWorkouts.length > 0 ? studentWorkouts : (selectedStudent.workouts || []);
                  const rawList = [...currentWorkouts.filter(w => w.completed || w.status === "completed"), ...(selectedStudentLogs || [])];
                  
                  const todayStr = getLocalTodayStr();

                  const getCompletionDateStr = (w) => {
                    const raw = w.dateCompleted || w.completedAt || w.timestamp;
                    if (!raw) return "";
                    
                    if (typeof raw === "string") {
                      const s = raw.trim();
                      if (s.toLowerCase() === "done" || s.toLowerCase() === "today") {
                        return todayStr;
                      }
                      if (s.includes("/")) {
                        const parts = s.split("/");
                        if (parts.length === 3) {
                          const d = parts[0].padStart(2, "0");
                          const m = parts[1].padStart(2, "0");
                          const y = parts[2];
                          return `${y}-${m}-${d}`;
                        }
                      }
                      const d = new Date(s);
                      if (!isNaN(d.getTime())) {
                        return getLocalTodayStr(d);
                      }
                      if (s.includes("-") && s.length === 10) {
                        return s;
                      }
                    }

                    const d = new Date(raw?.toDate ? raw.toDate() : raw);
                    if (!isNaN(d.getTime())) {
                      return getLocalTodayStr(d);
                    }
                    
                    return "";
                  };

                  // Deduplicate items by underlying workout ID or name + completion date
                  const seenMap = new Map();
                  rawList.forEach(w => {
                    const workoutIdKey = w.workoutId || (w.id && !String(w.id).startsWith("log_") ? w.id : null);
                    const dateStr = getCompletionDateStr(w) || (w.completed || w.status === "completed" ? todayStr : "");
                    if (!dateStr) return;
                    const nameKey = (w.name || w.workoutName || "Workout").toLowerCase().trim();
                    
                    const key = workoutIdKey ? `${workoutIdKey}_${dateStr}` : `${nameKey}_${dateStr}`;
                    
                    if (!seenMap.has(key)) {
                      seenMap.set(key, { ...w, resolvedDate: dateStr });
                    } else {
                      const existing = seenMap.get(key);
                      seenMap.set(key, { ...existing, ...w, resolvedDate: dateStr });
                    }
                  });
                  const uniqueCompleted = Array.from(seenMap.values());

                  const todayList = uniqueCompleted.filter(w => w.resolvedDate === todayStr);
                  const historyList = uniqueCompleted.filter(w => w.resolvedDate !== todayStr);

                  const renderCard = (w, idx) => {
                    const totalReps = w.repsPerformed || w.items?.reduce((acc, i) => acc + (parseInt(i.repetitions) || 0), 0) || 10;
                    const totalSets = w.setsCompleted || w.items?.reduce((acc, i) => acc + (parseInt(i.sets) || 0), 0) || 2;
                    const totalDuration = w.actualDuration || w.items?.reduce((acc, i) => acc + (parseInt(i.duration) || 0), 0) || 15;
                    const difficulty = w.perceivedDifficulty || w.feedback?.difficulty || w.difficulty || 3;
                    const completedBy = w.completedBy === "trainer" || w.notes?.includes("trainer") ? "Trainer" : "Student";
                    const displayDate = w.resolvedDate || todayStr;

                    return (
                      <div key={w.id || idx} style={{ ...assignSummaryCard, borderLeft: "4px solid #2E7D32" }}>
                        <div>
                          <strong style={{ color: "#1B5E20", fontSize: "1.02rem", display: "block" }}>{w.name || w.workoutName}</strong>
                          
                          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px", marginTop: "8px", fontSize: "0.82rem" }}>
                            <div>
                              <div style={{ display: "flex", alignItems: "center", gap: "6px", color: "var(--muted-text)", fontWeight: 600 }}>
                                <span>📅</span>
                                <span>Completion Date:</span>
                              </div>
                              <div style={{ paddingLeft: "22px", fontWeight: 700, color: "#1e293b", marginTop: "2px" }}>
                                {displayDate}
                              </div>
                            </div>

                            <div>
                              <div style={{ display: "flex", alignItems: "center", gap: "6px", color: "var(--muted-text)", fontWeight: 600 }}>
                                <span>👤</span>
                                <span>Completed By:</span>
                              </div>
                              <div style={{ paddingLeft: "22px", fontWeight: 700, color: "#1e293b", marginTop: "2px" }}>
                                {completedBy}
                              </div>
                            </div>
                          </div>
                        </div>

                        <div style={{ marginTop: "12px", fontSize: "0.82rem", color: "#475569", display: "flex", gap: "14px", flexWrap: "wrap", background: "#f0fdf4", padding: "8px 12px", borderRadius: "6px", border: "1px solid #dcfce7" }}>
                          <span>Reps: <strong>{totalReps}</strong></span>
                          <span>Sets: <strong>{totalSets}</strong></span>
                          <span>Duration: <strong>{totalDuration}m</strong></span>
                          <span>Difficulty: <strong>{difficulty}/5</strong></span>
                        </div>
                      </div>
                    );
                  };

                  return (
                    <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
                      {/* Today's Completed Section */}
                      <div>
                        <h4 style={{ fontSize: "0.92rem", fontWeight: 700, color: "#15803d", margin: "0 0 10px 0" }}>
                          Today's Completed Workouts
                        </h4>
                        {todayList.length > 0 ? (
                          <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                            {todayList.map((w, idx) => renderCard(w, `today-${idx}`))}
                          </div>
                        ) : (
                          <p style={{ fontSize: "0.88rem", color: "var(--muted-text)", margin: 0 }}>No workouts completed today.</p>
                        )}
                      </div>
                    </div>
                  );
                })()}
              </div>

              {/* Remove Student Action */}
              <div style={{ display: "flex", justifyContent: "flex-end", marginTop: "10px" }}>
                <button
                  onClick={() => {
                    setStudentToRemove(selectedStudent);
                    setShowRemoveModal(true);
                  }}
                  className="btn-secondary"
                  style={{ padding: "8px 16px", fontSize: "0.85rem", color: "#ef4444", borderColor: "#fca5a5", display: "inline-flex", alignItems: "center", gap: "6px" }}
                >
                  <UserX size={15} /> Remove Link
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: Attendance & Calendar */}
      {activeTab === "attendance" && (
        <div style={{ display: "flex", flexDirection: "column", gap: "10px", maxWidth: "840px", margin: "0 auto", width: "100%", boxSizing: "border-box" }}>
          
          {/* 1. BACK BUTTON */}
          <BackButton onClick={handleBackToStudents} style={{ margin: "0 0 2px 0" }} />

          {/* 2. HEADING & SUBTITLE */}
          <div style={{ marginBottom: "0px" }}>
            <h1
              style={{
                fontSize: "1.65rem",
                margin: 0,
                fontFamily: "'Playfair Display', 'Outfit', serif",
                fontWeight: 700,
                color: "#0a3d25",
                lineHeight: 1.15
              }}
            >
              Student Attendance
            </h1>
            <p style={{ color: "#64748b", margin: "2px 0 0 0", fontSize: "0.82rem", lineHeight: 1.3 }}>
              Monitor student daily routine participation, completion status, and missed workouts.
            </p>
          </div>

          {/* 3. SELECT STUDENT CARD */}
          <div
            style={{
              background: "#ffffff",
              borderRadius: "14px",
              padding: "10px 12px",
              boxShadow: "0 2px 8px rgba(0, 0, 0, 0.02)",
              border: "1px solid #edf2ee",
              display: "flex",
              flexDirection: "column",
              gap: "4px"
            }}
          >
            <span style={{ fontSize: "0.78rem", fontWeight: 600, color: "#64748b" }}>
              Select Student
            </span>

            <div style={{ position: "relative", width: "100%" }}>
              <select
                value={selectedStudent?.uid || selectedStudent?.id || ""}
                onChange={(e) => {
                  const matched = students.find(s => (s.uid || s.id) === e.target.value);
                  if (matched) setSelectedStudent(matched);
                }}
                style={{
                  position: "absolute",
                  top: 0,
                  left: 0,
                  width: "100%",
                  height: "100%",
                  opacity: 0,
                  cursor: "pointer",
                  zIndex: 2
                }}
              >
                {students.map(s => (
                  <option key={s.uid || s.id} value={s.uid || s.id}>
                    {s.fullName || s.name || s.email} ({s.chapter || s.profile?.chapter || 'Nedumangad'})
                  </option>
                ))}
              </select>

              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  background: "#ffffff",
                  border: "1px solid #e2e8f0",
                  borderRadius: "12px",
                  padding: "6px 10px",
                  pointerEvents: "none"
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                  <div
                    style={{
                      width: "30px",
                      height: "30px",
                      borderRadius: "50%",
                      background: "#e8f8ee",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      overflow: "hidden",
                      flexShrink: 0
                    }}
                  >
                    {selectedStudent?.avatar ? (
                      <img src={selectedStudent.avatar} alt="avatar" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                    ) : (
                      <User size={16} style={{ color: "#0a3d25" }} />
                    )}
                  </div>

                  <span style={{ fontSize: "0.86rem", fontWeight: 700, color: "#0f172a" }}>
                    {selectedStudent
                      ? `${selectedStudent.fullName || selectedStudent.name || selectedStudent.email} (${selectedStudent.chapter || selectedStudent.profile?.chapter || 'Nedumangad'})`
                      : "Select Student..."}
                  </span>
                </div>

                <ChevronDown size={16} style={{ color: "#64748b" }} />
              </div>
            </div>
          </div>

          {selectedStudent ? (
            <>
              {/* 4. THREE SUMMARY CARDS & 5. OVERALL COMPLETION CARD */}
              {(() => {
                const studentWorkouts = selectedStudent.workouts || [];
                const totalAssigned = studentWorkouts.length;
                const totalCompleted = studentWorkouts.filter(w => w.completed || w.status === "completed").length;
                const todayStr = new Date().toISOString().split("T")[0];
                const totalMissed = studentWorkouts.filter(w => (!w.completed && w.status !== "completed") && (w.dueDate ? w.dueDate < todayStr : false)).length;
                const completionPct = totalAssigned ? Math.min(100, Math.round((totalCompleted / totalAssigned) * 100)) : 0;

                return (
                  <div style={{ display: "flex", flexDirection: "column", gap: "10px", width: "100%", boxSizing: "border-box" }}>
                    {/* 3 Summary Stat Cards */}
                    <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: "12px", width: "100%", boxSizing: "border-box" }}>
                      {/* Card 1: Assigned */}
                      <div
                        style={{
                          background: "#eff6ff",
                          borderRadius: "12px",
                          padding: "8px 8px",
                          display: "flex",
                          flexDirection: "column",
                          justifyContent: "center",
                          gap: "3px",
                          border: "1px solid #dbeafe",
                          minWidth: 0,
                          boxSizing: "border-box"
                        }}
                      >
                        <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                          <div
                            style={{
                              width: "28px",
                              height: "28px",
                              borderRadius: "50%",
                              background: "#93c5fd",
                              display: "flex",
                              alignItems: "center",
                              justifyContent: "center",
                              flexShrink: 0
                            }}
                          >
                            <Calendar size={15} style={{ color: "#ffffff" }} />
                          </div>
                          <span style={{ fontSize: "1.15rem", fontWeight: 800, color: "#1e40af", lineHeight: 1 }}>
                            {totalAssigned}
                          </span>
                        </div>
                        <span style={{ fontSize: "0.72rem", fontWeight: 700, color: "#3b82f6", marginTop: "1px", lineHeight: 1.1, whiteSpace: "normal" }}>
                          Assigned
                        </span>
                      </div>

                      {/* Card 2: Completed */}
                      <div
                        style={{
                          background: "#eaf8ef",
                          borderRadius: "12px",
                          padding: "8px 8px",
                          display: "flex",
                          flexDirection: "column",
                          justifyContent: "center",
                          gap: "3px",
                          border: "1px solid #dcfce7",
                          minWidth: 0,
                          boxSizing: "border-box"
                        }}
                      >
                        <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                          <div
                            style={{
                              width: "28px",
                              height: "28px",
                              borderRadius: "50%",
                              background: "#4ade80",
                              display: "flex",
                              alignItems: "center",
                              justifyContent: "center",
                              flexShrink: 0
                            }}
                          >
                            <CheckCircle2 size={16} style={{ color: "#ffffff" }} />
                          </div>
                          <span style={{ fontSize: "1.15rem", fontWeight: 800, color: "#15803d", lineHeight: 1 }}>
                            {totalCompleted}
                          </span>
                        </div>
                        <span style={{ fontSize: "0.72rem", fontWeight: 700, color: "#16a34a", marginTop: "1px", lineHeight: 1.1, whiteSpace: "normal" }}>
                          Completed
                        </span>
                      </div>

                      {/* Card 3: Missed */}
                      <div
                        style={{
                          background: "#fdedee",
                          borderRadius: "12px",
                          padding: "8px 8px",
                          display: "flex",
                          flexDirection: "column",
                          justifyContent: "center",
                          gap: "3px",
                          border: "1px solid #fee2e2",
                          minWidth: 0,
                          boxSizing: "border-box"
                        }}
                      >
                        <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                          <div
                            style={{
                              width: "28px",
                              height: "28px",
                              borderRadius: "50%",
                              background: "#f87171",
                              display: "flex",
                              alignItems: "center",
                              justifyContent: "center",
                              flexShrink: 0
                            }}
                          >
                            <XCircle size={16} style={{ color: "#ffffff" }} />
                          </div>
                          <span style={{ fontSize: "1.15rem", fontWeight: 800, color: "#991b1b", lineHeight: 1 }}>
                            {totalMissed}
                          </span>
                        </div>
                        <span style={{ fontSize: "0.72rem", fontWeight: 700, color: "#dc2626", marginTop: "1px", lineHeight: 1.1, whiteSpace: "normal" }}>
                          Missed
                        </span>
                      </div>
                    </div>

                    {/* Overall Completion Card */}
                    <div
                      style={{
                        background: "#ffffff",
                        borderRadius: "14px",
                        padding: "8px 12px",
                        border: "1px solid #edf2ee",
                        boxShadow: "0 2px 8px rgba(0, 0, 0, 0.02)",
                        display: "flex",
                        alignItems: "center",
                        gap: "12px",
                        width: "100%",
                        boxSizing: "border-box"
                      }}
                    >
                      {/* Left Donut Ring SVG */}
                      <div style={{ position: "relative", width: "48px", height: "48px", flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center" }}>
                        <svg width="48" height="48" viewBox="0 0 50 50">
                          <circle
                            cx="25"
                            cy="25"
                            r="20"
                            stroke="#e2e8f0"
                            strokeWidth="5"
                            fill="none"
                          />
                          <circle
                            cx="25"
                            cy="25"
                            r="20"
                            stroke="#0a3d25"
                            strokeWidth="5"
                            fill="none"
                            strokeDasharray={2 * Math.PI * 20}
                            strokeDashoffset={2 * Math.PI * 20 * (1 - completionPct / 100)}
                            strokeLinecap="round"
                            transform="rotate(-90 25 25)"
                            style={{ transition: "stroke-dashoffset 0.4s ease" }}
                          />
                        </svg>
                        <span style={{ position: "absolute", fontSize: "0.82rem", fontWeight: 800, color: "#0f172a" }}>
                          {completionPct}%
                        </span>
                      </div>

                      {/* Right Details & Progress Bar */}
                      <div style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: "2px" }}>
                        <h3 style={{ fontSize: "0.9rem", fontWeight: 700, color: "#0f172a", margin: 0, fontFamily: "'Inter', sans-serif" }}>
                          Overall Completion
                        </h3>
                        <p style={{ fontSize: "0.76rem", color: "#64748b", margin: 0 }}>
                          {totalCompleted} of {totalAssigned} sessions completed
                        </p>

                        <div style={{ width: "100%", height: "5px", borderRadius: "3px", background: "#e2e8f0", marginTop: "2px", overflow: "hidden" }}>
                          <div
                            style={{
                              height: "100%",
                              width: `${completionPct}%`,
                              background: "#0a3d25",
                              borderRadius: "3px",
                              transition: "width 0.4s ease"
                            }}
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })()}

              {/* 6. ROUTINE CALENDAR & DAILY WORKOUT HISTORY */}
              <CalendarTab
                workouts={selectedStudent.workouts || []}
                history={selectedStudent.history || []}
                profile={selectedStudent.profile || {}}
              />
            </>
          ) : (
            <p style={{ textAlign: "center", padding: "40px", color: "var(--muted-text)" }}>
              Please select a student from the directory to view attendance history.
            </p>
          )}
        </div>
      )}

      {/* TAB 2.5: Class Attendance */}
      {activeTab === "class-attendance" && (
        <ClassAttendanceTab students={students} onBack={handleBackToStudents} onRefreshStudents={refreshDataCheck} />
      )}

      {/* TAB 3: Fees Tracking */}
      {activeTab === "fees" && (
        <div style={{ display: "flex", flexDirection: "column", gap: "8px", maxWidth: "840px", margin: "0 auto", width: "100%", boxSizing: "border-box" }}>
          <BackButton onClick={handleBackToStudents} />
          
          {/* CARD 1: Monthly Fees Tracking Header Card */}
          <div 
            style={{
              background: "#ffffff",
              borderRadius: "20px",
              padding: "20px 18px",
              boxShadow: "0 4px 20px rgba(0, 0, 0, 0.03)",
              display: "flex",
              flexDirection: "column",
              gap: "16px",
              border: "1px solid #edf2ee"
            }}
          >
            {/* Title & Description */}
            <div>
              <h2 
                style={{
                  fontSize: "1.45rem",
                  color: "#0a3d25",
                  margin: 0,
                  fontWeight: 800,
                  fontFamily: "'Outfit', 'Inter', system-ui, sans-serif",
                  letterSpacing: "-0.2px"
                }}
              >
                Monthly Fees Tracking
              </h2>
              <p style={{ margin: "4px 0 0 0", fontSize: "0.86rem", color: "#5e7365", lineHeight: 1.4 }}>
                Personal trainer records for student monthly fee collection & status.
              </p>
            </div>

            {/* Control Row: Month Selector (Left) + PDF Button (Right) on SAME HORIZONTAL ROW */}
            <div style={{ display: "flex", alignItems: "center", gap: "10px", width: "100%" }}>
              
              {/* Month Selector Box */}
              <div 
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  flex: 1,
                  background: "#f8faf9",
                  border: "1px solid #e2e8f0",
                  borderRadius: "14px",
                  padding: "4px 8px",
                  height: "44px",
                  boxSizing: "border-box"
                }}
              >
                <button
                  onClick={handlePrevFeeMonth}
                  style={{
                    background: "transparent",
                    border: "none",
                    borderRadius: "50%",
                    width: "28px",
                    height: "28px",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    cursor: "pointer",
                    color: "#0a3d25",
                    padding: 0,
                    flexShrink: 0
                  }}
                  aria-label="Previous Month"
                >
                  <ChevronLeft size={18} />
                </button>

                <div style={{ display: "flex", alignItems: "center", gap: "6px", justifyContent: "center", flex: 1, padding: "0 4px" }}>
                  <Calendar size={16} style={{ color: "#0a3d25", flexShrink: 0 }} />
                  <span style={{ fontSize: "0.88rem", fontWeight: 700, color: "#0a3d25", whiteSpace: "nowrap" }}>
                    {monthNames[feeMonth - 1]} {feeYear}
                  </span>
                </div>

                <button
                  onClick={handleNextFeeMonth}
                  style={{
                    background: "transparent",
                    border: "none",
                    borderRadius: "50%",
                    width: "28px",
                    height: "28px",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    cursor: "pointer",
                    color: "#0a3d25",
                    padding: 0,
                    flexShrink: 0
                  }}
                  aria-label="Next Month"
                >
                  <ChevronRight size={18} />
                </button>
              </div>

              {/* PDF Button */}
              <button
                onClick={handleDownloadFeePDF}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: "6px",
                  padding: "0 16px",
                  height: "44px",
                  borderRadius: "14px",
                  background: "#e2f7eb",
                  color: "#0a3d25",
                  border: "none",
                  fontWeight: 700,
                  fontSize: "0.85rem",
                  cursor: "pointer",
                  whiteSpace: "nowrap",
                  flexShrink: 0,
                  transition: "all 0.2s ease"
                }}
              >
                <Download size={16} style={{ color: "#0a3d25" }} />
                <span>PDF</span>
              </button>
            </div>

            {/* Summary Statistics Row (4 Equal Width Cards) */}
            {(() => {
              let totalPaid = 0;
              let totalPending = 0;
              let totalAmount = 0;

              students.forEach(s => {
                const r = feeRecords[s.uid || s.id];
                if (r && r.status === "Paid") {
                  totalPaid++;
                  totalAmount += (r.amount || 0);
                } else {
                  totalPending++;
                }
              });

              return (
                <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: "8px", width: "100%" }}>
                  
                  {/* Card 1: Total */}
                  <div 
                    style={{
                      background: "#eef5ff",
                      borderRadius: "14px",
                      padding: "10px 4px",
                      display: "flex",
                      flexDirection: "column",
                      alignItems: "center",
                      justifyContent: "center",
                      textAlign: "center"
                    }}
                  >
                    <Users size={20} style={{ color: "#2563eb", marginBottom: "4px" }} />
                    <div style={{ fontSize: "1.2rem", fontWeight: 800, color: "#1e3a8a", lineHeight: 1.1 }}>
                      {students.length}
                    </div>
                    <span style={{ fontSize: "0.72rem", fontWeight: 600, color: "#64748b", marginTop: "2px" }}>
                      Total
                    </span>
                  </div>

                  {/* Card 2: Paid */}
                  <div 
                    style={{
                      background: "#e8f8ee",
                      borderRadius: "14px",
                      padding: "10px 4px",
                      display: "flex",
                      flexDirection: "column",
                      alignItems: "center",
                      justifyContent: "center",
                      textAlign: "center"
                    }}
                  >
                    <CheckCircle2 size={20} style={{ color: "#16a34a", marginBottom: "4px" }} />
                    <div style={{ fontSize: "1.2rem", fontWeight: 800, color: "#15803d", lineHeight: 1.1 }}>
                      {totalPaid}
                    </div>
                    <span style={{ fontSize: "0.72rem", fontWeight: 600, color: "#64748b", marginTop: "2px" }}>
                      Paid
                    </span>
                  </div>

                  {/* Card 3: Pending */}
                  <div 
                    style={{
                      background: "#fff0e6",
                      borderRadius: "14px",
                      padding: "10px 4px",
                      display: "flex",
                      flexDirection: "column",
                      alignItems: "center",
                      justifyContent: "center",
                      textAlign: "center"
                    }}
                  >
                    <Clock size={20} style={{ color: "#ea580c", marginBottom: "4px" }} />
                    <div style={{ fontSize: "1.2rem", fontWeight: 800, color: "#c2410c", lineHeight: 1.1 }}>
                      {totalPending}
                    </div>
                    <span style={{ fontSize: "0.72rem", fontWeight: 600, color: "#64748b", marginTop: "2px" }}>
                      Pending
                    </span>
                  </div>

                  {/* Card 4: Received */}
                  <div 
                    style={{
                      background: "#e6f8f2",
                      borderRadius: "14px",
                      padding: "10px 4px",
                      display: "flex",
                      flexDirection: "column",
                      alignItems: "center",
                      justifyContent: "center",
                      textAlign: "center"
                    }}
                  >
                    <IndianRupee size={20} style={{ color: "#0d9488", marginBottom: "4px" }} />
                    <div style={{ fontSize: "1.05rem", fontWeight: 800, color: "#0f5930", lineHeight: 1.1, whiteSpace: "nowrap" }}>
                      ₹{totalAmount.toLocaleString()}
                    </div>
                    <span style={{ fontSize: "0.72rem", fontWeight: 600, color: "#64748b", marginTop: "2px" }}>
                      Received
                    </span>
                  </div>

                </div>
              );
            })()}
          </div>

          {/* CARD 2: Student Search / Filters / Records List */}
          <div
            style={{
              background: "#ffffff",
              borderRadius: "20px",
              padding: "20px 18px",
              boxShadow: "0 4px 20px rgba(0, 0, 0, 0.03)",
              display: "flex",
              flexDirection: "column",
              gap: "16px",
              border: "1px solid #edf2ee"
            }}
          >
            {/* Search Bar */}
            <div style={{ position: "relative", width: "100%" }}>
              <Search 
                size={18} 
                style={{ 
                  position: "absolute", 
                  left: "14px", 
                  top: "50%", 
                  transform: "translateY(-50%)", 
                  color: "#94a3b8" 
                }} 
              />
              <input
                type="text"
                value={feeSearchQuery}
                onChange={(e) => setFeeSearchQuery(e.target.value)}
                placeholder="Search student by name..."
                style={{
                  width: "100%",
                  padding: "12px 14px 12px 42px",
                  borderRadius: "12px",
                  border: "1px solid #e2e8f0",
                  background: "#ffffff",
                  fontSize: "0.9rem",
                  color: "#0f172a",
                  outline: "none",
                  boxSizing: "border-box"
                }}
              />
            </div>

            {/* Filter Buttons */}
            <div style={{ display: "flex", gap: "10px" }}>
              {[
                { id: "all", label: "All Students" },
                { id: "Paid", label: "Paid" },
                { id: "Pending", label: "Pending" }
              ].map(filter => (
                <button
                  key={filter.id}
                  onClick={() => setFeeStatusFilter(filter.id)}
                  style={{
                    padding: "8px 16px",
                    borderRadius: "10px",
                    border: feeStatusFilter === filter.id ? "none" : "1px solid #e2e8f0",
                    background: feeStatusFilter === filter.id ? "#0a3d25" : "#ffffff",
                    color: feeStatusFilter === filter.id ? "#ffffff" : "#475569",
                    fontWeight: 700,
                    fontSize: "0.85rem",
                    cursor: "pointer",
                    transition: "all 0.2s ease"
                  }}
                >
                  {filter.label}
                </button>
              ))}
            </div>

            {/* Student Records List */}
            <div>
              {(() => {
                const filtered = students.filter(s => {
                  const name = (s.fullName || s.name || "").toLowerCase();
                  const matchesSearch = name.includes(feeSearchQuery.toLowerCase());
                  const r = feeRecords[s.uid || s.id];
                  const status = r?.status === "Paid" ? "Paid" : "Pending";
                  const matchesFilter = feeStatusFilter === "all" || status === feeStatusFilter;
                  return matchesSearch && matchesFilter;
                });

                if (filtered.length === 0) {
                  return (
                    <p style={{ fontSize: "0.88rem", color: "#64748b", textAlign: "center", margin: "24px 0" }}>
                      No student payment records found for {monthNames[feeMonth - 1]} {feeYear}.
                    </p>
                  );
                }

                return (
                  <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                    {filtered.map(student => {
                      const sId = student.uid || student.id;
                      const record = feeRecords[sId];
                      const isPaid = record && record.status === "Paid";
                      const amount = isPaid ? (record.amount !== undefined ? record.amount : 1000) : 0;
                      const method = isPaid ? (record.paymentMethod || "Cash") : "-";
                      const dateStr = isPaid ? formatFeeDate(record.paymentDate) : "No payment";
                      const location = student.chapter || student.profile?.chapter || student.location || "Nedumangad";
                      const isMenuOpen = feeMenuStudentId === sId;

                      return (
                        <div
                          key={sId}
                          style={{
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "space-between",
                            padding: "14px 16px",
                            borderRadius: "14px",
                            background: "#ffffff",
                            border: "1px solid #edf2ee",
                            boxShadow: "0 1px 4px rgba(0,0,0,0.02)",
                            gap: "10px",
                            position: "relative"
                          }}
                        >
                          {/* Left Column: Student Name, Location, Date */}
                          <div style={{ flex: "1 1 auto", minWidth: 0, paddingRight: "8px" }}>
                            <h4 style={{ margin: 0, fontSize: "0.92rem", fontWeight: 700, color: "#0f291e", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                              {student.fullName || student.name || "Student"}
                            </h4>
                            <span style={{ fontSize: "0.78rem", color: "#64748b", marginTop: "2px", display: "block" }}>
                              {location}
                            </span>
                            <div style={{ fontSize: "0.75rem", color: "#64748b", marginTop: "6px", display: "flex", alignItems: "center", gap: "4px" }}>
                              <Calendar size={13} style={{ color: "#94a3b8", flexShrink: 0 }} />
                              <span>{dateStr}</span>
                            </div>
                          </div>

                          {/* Right Column: Amount, Payment Method, Status Badge */}
                          <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: "4px", flexShrink: 0 }}>
                            <div style={{ fontSize: "0.92rem", fontWeight: 700, color: "#0f291e", lineHeight: 1.1 }}>
                              ₹{amount.toLocaleString()}
                            </div>
                            <div style={{ fontSize: "0.75rem", color: "#64748b", display: "flex", alignItems: "center", gap: "3px" }}>
                              {isPaid ? (
                                method === "Cash" ? <Banknote size={12} /> : <CreditCard size={12} />
                              ) : null}
                              <span>{method}</span>
                            </div>

                            <span
                              style={{
                                display: "inline-flex",
                                alignItems: "center",
                                gap: "4px",
                                padding: "4px 10px",
                                borderRadius: "20px",
                                fontSize: "0.70rem",
                                fontWeight: 800,
                                letterSpacing: "0.3px",
                                background: isPaid ? "#dcfce7" : "#ffedd5",
                                color: isPaid ? "#15803d" : "#c2410c",
                                marginTop: "2px"
                              }}
                            >
                              {isPaid ? <CheckCircle2 size={12} /> : <Clock size={12} />}
                              {isPaid ? "PAID" : "PENDING"}
                            </span>
                          </div>

                          {/* Far-Right Column: Fixed Action Menu Button (ALWAYS RIGHTMOST + VERTICALLY CENTERED) */}
                          <div style={{ display: "flex", alignItems: "center", justifyContent: "center", alignSelf: "center", flexShrink: 0, position: "relative", marginLeft: "4px" }}>
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                setFeeMenuStudentId(isMenuOpen ? null : sId);
                              }}
                              style={{
                                background: "none",
                                border: "none",
                                cursor: "pointer",
                                padding: "6px",
                                color: "#64748b",
                                display: "flex",
                                alignItems: "center",
                                justifyContent: "center",
                                borderRadius: "50%"
                              }}
                              aria-label="Actions menu"
                            >
                              <MoreVertical size={18} />
                            </button>

                            {/* Dropdown Menu Popover */}
                            {isMenuOpen && (
                              <div
                                onClick={(e) => e.stopPropagation()}
                                style={{
                                  position: "absolute",
                                  right: 0,
                                  top: "36px",
                                  background: "#ffffff",
                                  borderRadius: "12px",
                                  boxShadow: "0 10px 25px rgba(0,0,0,0.15)",
                                  border: "1px solid #e2e8f0",
                                  zIndex: 100,
                                  minWidth: "165px",
                                  padding: "6px",
                                  display: "flex",
                                  flexDirection: "column",
                                  gap: "2px"
                                }}
                              >
                                <button
                                  onClick={() => {
                                    setFeeMenuStudentId(null);
                                    handleOpenEditFee(student);
                                  }}
                                  style={{
                                    display: "flex",
                                    alignItems: "center",
                                    gap: "8px",
                                    width: "100%",
                                    padding: "8px 12px",
                                    border: "none",
                                    background: "none",
                                    borderRadius: "8px",
                                    fontSize: "0.82rem",
                                    fontWeight: 600,
                                    color: "#0f172a",
                                    cursor: "pointer",
                                    textAlign: "left"
                                  }}
                                >
                                  <Edit2 size={14} /> Edit Payment
                                </button>

                                {!isPaid ? (
                                  <button
                                    onClick={() => handleQuickSetFeeStatus(student, "Paid")}
                                    style={{
                                      display: "flex",
                                      alignItems: "center",
                                      gap: "8px",
                                      width: "100%",
                                      padding: "8px 12px",
                                      border: "none",
                                      background: "none",
                                      borderRadius: "8px",
                                      fontSize: "0.82rem",
                                      fontWeight: 600,
                                      color: "#16a34a",
                                      cursor: "pointer",
                                      textAlign: "left"
                                    }}
                                  >
                                    <CheckCircle2 size={14} /> Mark as Paid
                                  </button>
                                ) : (
                                  <button
                                    onClick={() => handleQuickSetFeeStatus(student, "Pending")}
                                    style={{
                                      display: "flex",
                                      alignItems: "center",
                                      gap: "8px",
                                      width: "100%",
                                      padding: "8px 12px",
                                      border: "none",
                                      background: "none",
                                      borderRadius: "8px",
                                      fontSize: "0.82rem",
                                      fontWeight: 600,
                                      color: "#ea580c",
                                      cursor: "pointer",
                                      textAlign: "left"
                                    }}
                                  >
                                    <Clock size={14} /> Mark as Pending
                                  </button>
                                )}
                              </div>
                            )}
                          </div>

                        </div>
                      );
                    })}
                  </div>
                );
              })()}
            </div>

          </div>

        </div>
      )}

      {/* TAB 3: Exercise presets Library manager */}
      {activeTab === "library" && (
        <div style={{ display: "flex", flexDirection: "column", gap: "8px", maxWidth: "840px", margin: "0 auto", width: "100%", boxSizing: "border-box" }}>
          <BackButton onClick={handleBackToStudents} />
          <div>
            <h2 style={{ fontSize: "1.45rem", color: "#143e23", margin: 0, fontWeight: 800, fontFamily: "'Outfit', 'Inter', system-ui, sans-serif" }}>
              Exercise Library
            </h2>
            <p style={{ margin: "4px 0 0 0", fontSize: "0.88rem", color: "var(--muted-text)" }}>
              Manage custom yogic postures and exercise routines.
            </p>
          </div>
          
          {/* Filters shelf */}
          <div className="glass-card" style={{ padding: "20px 18px", display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "10px" }}>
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

            <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
              <button onClick={() => setShowExModal(true)} className="btn-primary" style={{ padding: "9px 16px", fontSize: "0.85rem", display: "inline-flex", alignItems: "center", gap: "6px" }}>
                Add New Pose <Plus size={15} />
              </button>
              <button
                onClick={() => {
                  setRemovePoseCategory("Asanas (Yogic Postures & Physical Practice)");
                  setRemovePoseSelected(null);
                  setRemovePoseConfirmStep(false);
                  setShowRemovePoseModal(true);
                }}
                className="btn-secondary"
                style={{ padding: "9px 16px", fontSize: "0.85rem", display: "inline-flex", alignItems: "center", gap: "6px", color: "#C62828", border: "1.5px solid rgba(198,40,40,0.35)", borderRadius: "10px" }}
              >
                <Trash2 size={15} /> Remove Pose
              </button>
            </div>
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
                      padding: "16px 18px", 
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
                    <div style={{ padding: "18px", display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))", gap: "14px" }}>
                      {catExs.length === 0 ? (
                        <p style={{ color: "var(--muted-text)", fontSize: "0.9rem", fontStyle: "italic" }}>No matching workouts in this category.</p>
                      ) : (
                        catExs.map(ex => (
                          <div key={ex.id} className="premium-card" style={{ display: "flex", flexDirection: "column", height: "100%", background: "var(--white)", border: "1.5px solid var(--border-color)", borderRadius: "12px", overflow: "hidden" }}>
                            <div style={{ padding: "16px", display: "flex", flexDirection: "column", gap: "10px", flex: 1 }}>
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
          
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <button
              type="button"
              onClick={() => setActiveTab("students")}
              className="btn-secondary"
              style={{ display: "inline-flex", alignItems: "center", gap: "6px", padding: "8px 16px", fontSize: "0.88rem", fontWeight: 600 }}
            >
              <ArrowLeft size={16} /> Back to Trainer Desk
            </button>
            {selectedStudent && (
              <span style={{ fontSize: "0.88rem", fontWeight: 600, color: "var(--primary-hover)" }}>
                Target Student: <strong>{selectedStudent.fullName}</strong> ({selectedStudent.email})
              </span>
            )}
          </div>

          <form onSubmit={handleAddWorkoutToStage} className="glass-card" style={{ padding: "24px 18px", display: "flex", flexDirection: "column", gap: "20px" }}>
            <h2 style={{ fontSize: "1.35rem", borderBottom: "1.5px solid var(--border-color)", paddingBottom: "10.5px", margin: 0 }}>Create & Assign Workout Schedule</h2>
            
            <div style={{ display: "grid", gridTemplateColumns: "1.1fr 1fr", gap: "24px" }} className="mobile-stack-layout">
              
              {/* Left form details */}
              <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
                <div className="form-group" style={{ margin: 0 }}>
                  <label className="form-label">Choose Student receiver</label>
                  <select
                    required
                    value={assignForm.studentId || selectedStudent?.uid || ""}
                    onChange={(e) => {
                      const newUid = e.target.value;
                      setAssignForm(prev => ({ ...prev, studentId: newUid }));
                      const matched = students.find(s => s.uid === newUid);
                      if (matched) setSelectedStudent(matched);
                      setStagedWorkouts([]);
                    }}
                    className="form-input"
                  >
                    <option value="">Select Student</option>
                    {students
                      .filter(s => s && s.role !== "trainer" && !(s.email || "").toLowerCase().includes("trainer"))
                      .filter(s => !s.removed && s.role !== "removed_student")
                      .filter((s, idx, self) => self.findIndex(t => (t.uid && s.uid ? t.uid === s.uid : t.email?.toLowerCase() === s.email?.toLowerCase())) === idx)
                      .map(s => (
                        <option key={s.uid || s.id} value={s.uid || s.id}>
                          {s.fullName || s.email?.split("@")[0] || "Student"} ({s.email || "No Email"})
                        </option>
                      ))}
                  </select>
                </div>

                <div className="form-group" style={{ margin: 0 }}>
                  <label className="form-label">Choose Workout Category</label>
                  <select
                    required
                    value={assignForm.categoryId}
                    onChange={(e) => {
                      const cat = e.target.value;
                      const matchedEx = exercises.find(ex => matchCategory(ex.category, cat));
                      if (matchedEx) {
                        handleSelectExercise(matchedEx.id);
                      } else {
                        setAssignForm(prev => ({ ...prev, categoryId: cat, workoutId: "", name: "", description: "" }));
                      }
                    }}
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
            <div style={{ display: "flex", flexDirection: "column", gap: "15px", background: "rgba(0,0,0,0.015)", padding: "18px 18px", border: "1.5px solid var(--border-color)", borderRadius: "10px" }}>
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
        <div className="glass-card" style={{ padding: "24px 18px", border: "1.5px dashed var(--primary-color)", background: "rgba(0,0,0,0.005)" }}>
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
                  disabled={savingExercise}
                  className="btn-primary"
                  style={{ flex: 1, padding: "10px", opacity: savingExercise ? 0.7 : 1 }}
                >
                  {savingExercise ? "Saving..." : "Save to Library"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Remove Pose Modal */}
      {showRemovePoseModal && (
        <div style={{ position: "fixed", top: 0, left: 0, width: "100vw", height: "100vh", background: "rgba(0,0,0,0.55)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 1150, padding: "16px" }}>
          <div style={{ background: "#ffffff", borderRadius: "16px", padding: "24px", maxWidth: "480px", width: "100%", maxHeight: "90vh", overflowY: "auto", boxShadow: "0 10px 30px rgba(0,0,0,0.25)" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "18px", paddingBottom: "12px", borderBottom: "1px solid #e2e8f0" }}>
              <h3 style={{ margin: 0, fontSize: "1.2rem", color: "#143e23", fontWeight: 700, display: "flex", alignItems: "center", gap: "8px" }}>
                <Trash2 size={18} style={{ color: "#C62828" }} /> Remove Pose from Library
              </h3>
              <button onClick={() => { setShowRemovePoseModal(false); setRemovePoseSelected(null); setRemovePoseConfirmStep(false); }} style={{ background: "none", border: "none", cursor: "pointer", color: "#64748b" }}>
                <X size={20} />
              </button>
            </div>

            {!removePoseConfirmStep ? (
              <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
                <div className="form-group" style={{ margin: 0 }}>
                  <label className="form-label">Step 1 — Select Category</label>
                  <select
                    value={removePoseCategory}
                    onChange={(e) => { setRemovePoseCategory(e.target.value); setRemovePoseSelected(null); }}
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
                  <label className="form-label">Step 2 — Select Pose to Remove</label>
                  <div style={{ display: "flex", flexDirection: "column", gap: "4px", maxHeight: "260px", overflowY: "auto", border: "1px solid #e2e8f0", borderRadius: "10px", padding: "8px" }}>
                    {exercises.filter(ex => ex.category === removePoseCategory).length === 0 ? (
                      <p style={{ color: "#94a3b8", fontSize: "0.85rem", padding: "8px", margin: 0 }}>No poses in this category.</p>
                    ) : (
                      exercises.filter(ex => ex.category === removePoseCategory).map(ex => (
                        <label
                          key={ex.id}
                          style={{
                            display: "flex", alignItems: "center", gap: "10px", padding: "10px 12px",
                            borderRadius: "8px", cursor: "pointer", fontSize: "0.88rem", fontWeight: 500,
                            background: removePoseSelected?.id === ex.id ? "#fef2f2" : "transparent",
                            border: removePoseSelected?.id === ex.id ? "1.5px solid rgba(198,40,40,0.4)" : "1px solid transparent",
                            transition: "background 0.15s"
                          }}
                        >
                          <input
                            type="radio"
                            name="remove_pose"
                            value={ex.id}
                            checked={removePoseSelected?.id === ex.id}
                            onChange={() => setRemovePoseSelected(ex)}
                            style={{ accentColor: "#C62828", flexShrink: 0 }}
                          />
                          <span style={{ flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{ex.name}</span>
                          {ex.isCustom && (
                            <span style={{ fontSize: "0.7rem", background: "#dcfce7", color: "#15803d", padding: "1px 8px", borderRadius: "8px", fontWeight: 600, flexShrink: 0 }}>Custom</span>
                          )}
                        </label>
                      ))
                    )}
                  </div>
                </div>

                <div style={{ display: "flex", gap: "10px", marginTop: "4px" }}>
                  <button type="button" onClick={() => { setShowRemovePoseModal(false); setRemovePoseSelected(null); }} className="btn-secondary" style={{ flex: 1, padding: "10px" }}>
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={!removePoseSelected}
                    onClick={() => setRemovePoseConfirmStep(true)}
                    style={{ flex: 1, padding: "10px", background: removePoseSelected ? "#C62828" : "#e2e8f0", color: removePoseSelected ? "white" : "#94a3b8", border: "none", borderRadius: "10px", fontWeight: 700, cursor: removePoseSelected ? "pointer" : "not-allowed", fontSize: "0.9rem" }}
                  >
                    Remove Pose
                  </button>
                </div>
              </div>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
                <div style={{ background: "#fef2f2", border: "1.5px solid rgba(198,40,40,0.3)", borderRadius: "12px", padding: "16px" }}>
                  <p style={{ margin: "0 0 6px 0", fontSize: "0.9rem", color: "#334155", fontWeight: 600 }}>Are you sure you want to remove this pose?</p>
                  <p style={{ margin: 0, fontSize: "1rem", color: "#C62828", fontWeight: 700 }}>"{removePoseSelected?.name}"</p>
                  <p style={{ margin: "8px 0 0 0", fontSize: "0.78rem", color: "#64748b", fontStyle: "italic" }}>Category: {removePoseSelected?.category}</p>
                </div>
                <p style={{ margin: 0, fontSize: "0.82rem", color: "#64748b", background: "#f8fafc", padding: "10px", borderRadius: "8px", border: "1px solid #e2e8f0" }}>
                  <strong>Note:</strong> This removes the pose from the Exercise Library and future workout assignments. Existing student workout records are not affected.
                </p>
                <div style={{ display: "flex", gap: "10px" }}>
                  <button type="button" onClick={() => setRemovePoseConfirmStep(false)} className="btn-secondary" style={{ flex: 1, padding: "10px" }}>
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={removingPose}
                    onClick={handleRemovePoseConfirm}
                    style={{ flex: 1, padding: "10px", background: removingPose ? "#94a3b8" : "#C62828", color: "white", border: "none", borderRadius: "10px", fontWeight: 700, cursor: removingPose ? "not-allowed" : "pointer", fontSize: "0.9rem" }}
                  >
                    {removingPose ? "Removing..." : "Remove"}
                  </button>
                </div>
              </div>
            )}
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

      {/* Editing Assigned Workout Modal (Requirement 9 & Task 4) */}
      {editingAssignedModal && (
        <div style={{ position: "fixed", top: 0, left: 0, width: "100vw", height: "100vh", background: "rgba(0,0,0,0.5)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 1100, padding: "16px" }}>
          <div style={{ background: "#ffffff", borderRadius: "16px", padding: "24px", maxWidth: "520px", width: "100%", maxHeight: "90vh", overflowY: "auto", boxShadow: "0 10px 30px rgba(0,0,0,0.2)" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "16px", paddingBottom: "12px", borderBottom: "1px solid #e2e8f0" }}>
              <h3 style={{ margin: 0, fontSize: "1.15rem", color: "#143e23", fontWeight: 700 }}>
                Edit Assigned Workout ({editAssignedData.selectedExerciseName || editingAssignedModal.name})
              </h3>
              <button onClick={() => setEditingAssignedModal(null)} style={{ background: "none", border: "none", cursor: "pointer", color: "#64748b" }}>
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSaveAssignedEdit} style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
              
              {/* Category Dropdown */}
              <div className="form-group" style={{ margin: 0 }}>
                <label className="form-label" style={{ fontSize: "0.82rem", fontWeight: 700 }}>Workout Category</label>
                <select
                  value={editAssignedData.category}
                  onChange={(e) => {
                    const newCat = e.target.value;
                    const matchedEx = exercises.find(ex => matchCategory(ex.category, newCat));
                    setEditAssignedData(prev => ({
                      ...prev,
                      category: newCat,
                      selectedExerciseName: matchedEx ? matchedEx.name : prev.selectedExerciseName,
                      workoutId: matchedEx ? matchedEx.id : prev.workoutId,
                      repetitions: matchedEx ? (matchedEx.defaultReps || matchedEx.defaultTarget?.reps || 10) : prev.repetitions,
                      sets: matchedEx ? (matchedEx.defaultSets || matchedEx.defaultTarget?.sets || 2) : prev.sets,
                      duration: matchedEx ? (matchedEx.defaultDuration || matchedEx.defaultTarget?.duration || 4) : prev.duration,
                      difficulty: matchedEx ? (matchedEx.difficulty || 3) : prev.difficulty
                    }));
                  }}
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

              {/* Workout / Pose Dropdown */}
              <div className="form-group" style={{ margin: 0 }}>
                <label className="form-label" style={{ fontSize: "0.82rem", fontWeight: 700 }}>Select Workout / Pose</label>
                <select
                  value={editAssignedData.selectedExerciseName}
                  onChange={(e) => {
                    const selName = e.target.value;
                    const matchedEx = exercises.find(ex => ex.name === selName);
                    if (matchedEx) {
                      setEditAssignedData(prev => ({
                        ...prev,
                        selectedExerciseName: matchedEx.name,
                        workoutId: matchedEx.id,
                        category: matchedEx.category || prev.category,
                        repetitions: matchedEx.defaultReps || matchedEx.defaultTarget?.reps || prev.repetitions,
                        sets: matchedEx.defaultSets || matchedEx.defaultTarget?.sets || prev.sets,
                        duration: matchedEx.defaultDuration || matchedEx.defaultTarget?.duration || prev.duration,
                        difficulty: matchedEx.difficulty || prev.difficulty
                      }));
                    } else {
                      setEditAssignedData(prev => ({ ...prev, selectedExerciseName: selName }));
                    }
                  }}
                  className="form-input"
                >
                  <option value={editAssignedData.selectedExerciseName}>
                    {editAssignedData.selectedExerciseName || "Select Exercise"}
                  </option>
                  {exercises
                    .filter(ex => matchCategory(ex.category, editAssignedData.category))
                    .filter(ex => ex.name !== editAssignedData.selectedExerciseName)
                    .map(ex => (
                      <option key={ex.id || ex.name} value={ex.name}>
                        {ex.name}
                      </option>
                    ))}
                </select>
              </div>

              {/* Configurable Parameters Grid: Reps, Sets, Duration, Difficulty */}
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr 1fr", gap: "10px" }}>
                <div className="form-group" style={{ margin: 0 }}>
                  <label className="form-label" style={{ fontSize: "0.78rem", fontWeight: 600 }}>Reps</label>
                  <input
                    type="number"
                    min="1"
                    value={editAssignedData.repetitions}
                    onChange={(e) => setEditAssignedData(prev => ({ ...prev, repetitions: parseInt(e.target.value) || 1 }))}
                    className="form-input"
                  />
                </div>
                <div className="form-group" style={{ margin: 0 }}>
                  <label className="form-label" style={{ fontSize: "0.78rem", fontWeight: 600 }}>Sets</label>
                  <input
                    type="number"
                    min="1"
                    value={editAssignedData.sets}
                    onChange={(e) => setEditAssignedData(prev => ({ ...prev, sets: parseInt(e.target.value) || 1 }))}
                    className="form-input"
                  />
                </div>
                <div className="form-group" style={{ margin: 0 }}>
                  <label className="form-label" style={{ fontSize: "0.78rem", fontWeight: 600 }}>Duration (m)</label>
                  <input
                    type="number"
                    min="1"
                    value={editAssignedData.duration}
                    onChange={(e) => setEditAssignedData(prev => ({ ...prev, duration: parseInt(e.target.value) || 1 }))}
                    className="form-input"
                  />
                </div>
                <div className="form-group" style={{ margin: 0 }}>
                  <label className="form-label" style={{ fontSize: "0.78rem", fontWeight: 600 }}>Difficulty</label>
                  <select
                    value={editAssignedData.difficulty}
                    onChange={(e) => setEditAssignedData(prev => ({ ...prev, difficulty: parseInt(e.target.value) || 3 }))}
                    className="form-input"
                    style={{ padding: "6px" }}
                  >
                    <option value={1}>1/5</option>
                    <option value={2}>2/5</option>
                    <option value={3}>3/5</option>
                    <option value={4}>4/5</option>
                    <option value={5}>5/5</option>
                  </select>
                </div>
              </div>

              {/* Workout Status */}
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

              {/* Start Date & Due Date */}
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

              {/* Trainer Notes / Guidelines */}
              <div className="form-group" style={{ margin: 0 }}>
                <label className="form-label" style={{ fontSize: "0.82rem" }}>Trainer Notes / Guidelines</label>
                <textarea
                  rows="2"
                  value={editAssignedData.notes}
                  onChange={(e) => setEditAssignedData(prev => ({ ...prev, notes: e.target.value }))}
                  className="form-input"
                ></textarea>
              </div>

              {/* Submit Buttons */}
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

      {/* Single Student Attendance Modal (Requirement C) */}
      {showAttendanceModal && selectedStudent && (
        <div style={{ position: "fixed", top: 0, left: 0, width: "100vw", height: "100vh", background: "rgba(0,0,0,0.6)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 1200, padding: "16px" }}>
          <div style={{ background: "#ffffff", borderRadius: "16px", padding: "24px", maxWidth: "820px", width: "100%", maxHeight: "90vh", overflowY: "auto", boxShadow: "0 10px 30px rgba(0,0,0,0.25)" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", borderBottom: "1.5px solid #e2e8f0", paddingBottom: "14px", marginBottom: "18px" }}>
              <div>
                <h2 style={{ fontSize: "1.25rem", color: "#143e23", margin: 0, fontWeight: 700, display: "flex", alignItems: "center", gap: "8px" }}>
                  <CalendarRange size={20} /> Attendance & Routine Calendar: {selectedStudent.fullName || selectedStudent.email}
                </h2>
                <span style={{ fontSize: "0.8rem", color: "var(--muted-text)" }}>
                  {selectedStudent.email} • Chapter: {selectedStudent.chapter || selectedStudent.profile?.chapter || 'Nedumangad'}
                </span>
              </div>
              <button onClick={() => setShowAttendanceModal(false)} className="btn-secondary" style={{ padding: "6px 12px" }}>
                <X size={18} />
              </button>
            </div>

            <CalendarTab 
              workouts={selectedStudent.workouts || []} 
              history={selectedStudent.history || []} 
              profile={selectedStudent.profile || {}} 
            />
          </div>
        </div>
      )}

      {/* Trainer Completion Performance Details Modal (Requirement 2 & 5) */}
      {trainerCompletionModalWorkout && (
        <div style={{ position: "fixed", top: 0, left: 0, width: "100vw", height: "100vh", background: "rgba(0,0,0,0.55)", backdropFilter: "blur(4px)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 1250, padding: "16px" }}>
          <div style={{ background: "#ffffff", borderRadius: "18px", padding: "26px", maxWidth: "500px", width: "100%", boxShadow: "0 12px 36px rgba(0,0,0,0.25)" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "16px", paddingBottom: "12px", borderBottom: "1.5px solid #e2e8f0" }}>
              <div>
                <h3 style={{ margin: 0, fontSize: "1.2rem", color: "#143e23", fontWeight: 700, display: "flex", alignItems: "center", gap: "8px" }}>
                  <CheckCircle2 size={20} style={{ color: "#15803d" }} /> Complete Workout
                </h3>
                <span style={{ fontSize: "0.8rem", color: "#64748b" }}>
                  Entering completion performance details for <strong>{trainerCompletionModalWorkout.name}</strong>
                </span>
              </div>
              <button onClick={() => setTrainerCompletionModalWorkout(null)} style={{ background: "none", border: "none", cursor: "pointer", color: "#64748b" }}>
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleTrainerCompletionSubmit} style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px" }}>
                <div className="form-group" style={{ margin: 0 }}>
                  <label className="form-label" style={{ fontSize: "0.82rem", fontWeight: 700 }}>Reps Performed</label>
                  <input
                    type="number"
                    min="0"
                    required
                    value={trainerLogReps}
                    onChange={(e) => setTrainerLogReps(parseInt(e.target.value) || 0)}
                    className="form-input"
                  />
                </div>
                <div className="form-group" style={{ margin: 0 }}>
                  <label className="form-label" style={{ fontSize: "0.82rem", fontWeight: 700 }}>Sets Completed</label>
                  <input
                    type="number"
                    min="0"
                    required
                    value={trainerLogSets}
                    onChange={(e) => setTrainerLogSets(parseInt(e.target.value) || 0)}
                    className="form-input"
                  />
                </div>
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px" }}>
                <div className="form-group" style={{ margin: 0 }}>
                  <label className="form-label" style={{ fontSize: "0.82rem", fontWeight: 700 }}>Duration (Minutes)</label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={trainerLogDuration}
                    onChange={(e) => setTrainerLogDuration(parseInt(e.target.value) || 0)}
                    className="form-input"
                  />
                </div>
                <div className="form-group" style={{ margin: 0 }}>
                  <label className="form-label" style={{ fontSize: "0.82rem", fontWeight: 700 }}>Perceived Difficulty (1-5)</label>
                  <select
                    value={trainerLogDifficulty}
                    onChange={(e) => setTrainerLogDifficulty(parseInt(e.target.value) || 3)}
                    className="form-input"
                  >
                    <option value="1">1 - Very Easy</option>
                    <option value="2">2 - Easy</option>
                    <option value="3">3 - Moderate / Target</option>
                    <option value="4">4 - Challenging</option>
                    <option value="5">5 - Maximum Effort</option>
                  </select>
                </div>
              </div>

              <div className="form-group" style={{ margin: 0 }}>
                <label className="form-label" style={{ fontSize: "0.82rem", fontWeight: 700 }}>Performance Notes / Comments</label>
                <textarea
                  rows="3"
                  value={trainerLogNotes}
                  onChange={(e) => setTrainerLogNotes(e.target.value)}
                  className="form-input"
                  placeholder="Add trainer feedback or performance observations..."
                ></textarea>
              </div>

              <div style={{ display: "flex", gap: "10px", marginTop: "8px" }}>
                <button type="button" onClick={() => setTrainerCompletionModalWorkout(null)} className="btn-secondary" style={{ flex: 1, padding: "10px" }}>
                  Cancel
                </button>
                <button type="submit" disabled={submittingTrainerCompletion} className="btn-primary" style={{ flex: 1, padding: "10px", background: "#15803d" }}>
                  {submittingTrainerCompletion ? "Submitting..." : "Save & Complete"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* EDIT FEE RECORD MODAL */}
      {editingFeeStudent && (
        <div style={{ position: "fixed", top: 0, left: 0, width: "100vw", height: "100vh", background: "rgba(0,0,0,0.5)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 1200, padding: "16px" }}>
          <div style={{ background: "#ffffff", borderRadius: "16px", padding: "24px", maxWidth: "440px", width: "100%", boxShadow: "0 10px 30px rgba(0,0,0,0.25)" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "18px", borderBottom: "1px solid #e2e8f0", paddingBottom: "12px" }}>
              <div>
                <h3 style={{ margin: 0, color: "#143e23", fontSize: "1.2rem", fontWeight: 700 }}>
                  Fee Record: {editingFeeStudent.fullName || editingFeeStudent.name}
                </h3>
                <span style={{ fontSize: "0.82rem", color: "#64748b", fontWeight: 600 }}>
                  Month: {monthNames[feeMonth - 1]} {feeYear}
                </span>
              </div>
              <button
                onClick={() => setEditingFeeStudent(null)}
                style={{ background: "none", border: "none", cursor: "pointer", color: "#64748b" }}
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSaveFeeRecord} style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
              <div className="form-group" style={{ margin: 0 }}>
                <label className="form-label">Payment Status</label>
                <select
                  value={feeFormData.status}
                  onChange={(e) => setFeeFormData(prev => ({ ...prev, status: e.target.value }))}
                  className="form-input"
                >
                  <option value="Paid">Paid</option>
                  <option value="Pending">Pending</option>
                </select>
              </div>

              {feeFormData.status === "Paid" && (
                <>
                  <div className="form-group" style={{ margin: 0 }}>
                    <label className="form-label">Payment Amount (₹)</label>
                    <input
                      type="number"
                      required
                      min="0"
                      value={feeFormData.amount}
                      onChange={(e) => setFeeFormData(prev => ({ ...prev, amount: e.target.value }))}
                      className="form-input"
                      placeholder="e.g. 1000"
                    />
                  </div>

                  <div className="form-group" style={{ margin: 0 }}>
                    <label className="form-label">Payment Method</label>
                    <select
                      value={feeFormData.paymentMethod}
                      onChange={(e) => setFeeFormData(prev => ({ ...prev, paymentMethod: e.target.value }))}
                      className="form-input"
                    >
                      <option value="UPI">UPI</option>
                      <option value="Cash">Cash</option>
                      <option value="Other">Other</option>
                    </select>
                  </div>

                  <div className="form-group" style={{ margin: 0 }}>
                    <label className="form-label">Payment Date</label>
                    <input
                      type="date"
                      required
                      value={feeFormData.paymentDate}
                      onChange={(e) => setFeeFormData(prev => ({ ...prev, paymentDate: e.target.value }))}
                      className="form-input"
                    />
                  </div>
                </>
              )}

              <div className="form-group" style={{ margin: 0 }}>
                <label className="form-label">Optional Note / Reference</label>
                <input
                  type="text"
                  value={feeFormData.note}
                  onChange={(e) => setFeeFormData(prev => ({ ...prev, note: e.target.value }))}
                  className="form-input"
                  placeholder="e.g. Received via GPay / Receipt #102"
                />
              </div>

              <div style={{ display: "flex", justifyContent: "flex-end", gap: "10px", marginTop: "10px" }}>
                <button
                  type="button"
                  onClick={() => setEditingFeeStudent(null)}
                  className="btn-secondary"
                  style={{ padding: "8px 16px" }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingFee}
                  className="btn-primary"
                  style={{ padding: "8px 20px" }}
                >
                  {savingFee ? "Saving..." : "Save Record"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Styles details */}
      <style>{`
        @keyframes toastSlideIn {
          from { transform: translateY(-20px); opacity: 0; }
          to { transform: translateY(0); opacity: 1; }
        }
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

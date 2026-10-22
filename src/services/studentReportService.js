import jsPDF from "jspdf";
import { db, isFirebaseConfigured } from "./firebase";
import { collection, query, where, getDocs } from "firebase/firestore";
import { dataService } from "./dataService";
import {
  planService,
  getDateRange,
  formatDisplayDate,
  formatShortDisplayDate,
  formatExerciseSummary,
  getLocalTodayStr,
  isExerciseEffectiveOnDate,
  getHappinessMoodDetails
} from "./workoutPlanService";
import { SMILE_LOGO_BASE64 } from "../assets/logoBase64";

export const loadImageAsBase64 = (src) => {
  return new Promise((resolve) => {
    try {
      const img = new Image();
      img.crossOrigin = "Anonymous";
      img.onload = () => {
        try {
          const canvas = document.createElement("canvas");
          const naturalWidth = img.naturalWidth || img.width;
          const naturalHeight = img.naturalHeight || img.height;
          canvas.width = naturalWidth;
          canvas.height = naturalHeight;
          const ctx = canvas.getContext("2d");
          ctx.drawImage(img, 0, 0);
          resolve({
            base64: canvas.toDataURL("image/png"),
            width: naturalWidth,
            height: naturalHeight,
            aspectRatio: naturalWidth / (naturalHeight || 1)
          });
        } catch (err) {
          console.warn("Canvas toDataURL failed:", err);
          resolve(null);
        }
      };
      img.onerror = (err) => {
        console.warn("Image load failed for URL:", src, err);
        resolve(null);
      };
      img.src = src;
    } catch (e) {
      console.warn("loadImageAsBase64 exception:", e);
      resolve(null);
    }
  });
};

/**
 * Service to aggregate student report data across:
 * 1. Attendance (classAttendance)
 * 2. Workout Plans (workouts) & Workout Completions (workout_logs)
 * 3. Monthly Fees (feeRecords)
 * 4. Generate & download professional Student Wellness & Progress Report PDF
 */

// Helper to normalize chapter names for consistent matching
export const normalizeChapter = (chapter) => {
  if (!chapter) return "Mundela";
  const s = String(chapter).toLowerCase().trim();
  if (s.includes("nedu")) return "Nedumangad";
  return "Mundela";
};

export const studentReportService = {
  /**
   * Fetch attendance records for chapter and student in date range [startDate, endDate]
   */
  async getAttendanceStats(chapter, studentId, startDate, endDate) {
    const normChapter = normalizeChapter(chapter);
    const cleanChapterKey = normChapter.replace(/[^a-zA-Z0-9]/g, "");
    const dateRangeList = getDateRange(startDate, endDate);
    const dateSet = new Set(dateRangeList);

    let sessions = [];

    // 1. Fetch from Firestore if configured
    if (isFirebaseConfigured && db) {
      try {
        const q = query(
          collection(db, "classAttendance"),
          where("date", ">=", startDate),
          where("date", "<=", endDate)
        );
        const snap = await getDocs(q);
        snap.forEach((docSnap) => {
          const data = docSnap.data();
          if (data && normalizeChapter(data.chapter) === normChapter) {
            sessions.push(data);
          }
        });
      } catch (err) {
        console.warn("Firestore attendance query warning in report service:", err);
      }
    }

    // 2. Check local storage cache fallback for dates in range if Firestore had no records
    if (sessions.length === 0) {
      try {
        dateRangeList.forEach((dateStr) => {
          const cacheKey = `mg_att_cache_${cleanChapterKey}_${dateStr}`;
          const cached = localStorage.getItem(cacheKey);
          if (cached) {
            try {
              const parsed = JSON.parse(cached);
              if (parsed && normalizeChapter(parsed.chapter) === normChapter) {
                sessions.push(parsed);
              }
            } catch (e) {}
          }
        });
      } catch (e) {}
    }

    // Deduplicate sessions by date
    const uniqueSessionsMap = new Map();
    sessions.forEach((sess) => {
      if (sess.date && dateSet.has(sess.date)) {
        uniqueSessionsMap.set(sess.date, sess);
      }
    });

    const uniqueSessions = Array.from(uniqueSessionsMap.values());
    const totalScheduled = uniqueSessions.length;

    let attended = 0;
    let missed = 0;

    uniqueSessions.forEach((sess) => {
      const isPresent =
        (sess.records && sess.records[studentId] === "present") ||
        (Array.isArray(sess.presentStudentIds) && sess.presentStudentIds.includes(studentId));

      const isAbsent =
        (sess.records && sess.records[studentId] === "absent") ||
        (Array.isArray(sess.absentStudentIds) && sess.absentStudentIds.includes(studentId));

      if (isPresent) {
        attended++;
      } else if (isAbsent) {
        missed++;
      } else {
        // If not explicitly marked present, consider absent for scheduled class
        missed++;
      }
    });

    const attendancePct = totalScheduled > 0 ? Math.round((attended / totalScheduled) * 100) : 0;

    return {
      totalScheduled,
      attended,
      missed,
      attendancePct
    };
  },

  /**
   * Fetch workout plans and completion records in date range [startDate, endDate]
   */
  async getWorkoutStats(studentId, startDate, endDate) {
    const todayStr = getLocalTodayStr();
    // 1. Fetch all plans (active and historical/soft-deleted) and all completions
    const allPlans = (typeof planService.getAllPlansForStudent === "function")
      ? await planService.getAllPlansForStudent(studentId)
      : await planService.getPlansForStudent(studentId);
    const completions = await planService.getCompletionsForStudent(studentId);

    // Filter active plans overlapping the report period
    const activeOverlappingPlans = allPlans.filter((p) => {
      if (!p || p.status === "deleted" || p.status === "archived" || p.active === false) return false;
      if (!p.startDate || !p.endDate) return false;
      return p.startDate <= endDate && p.endDate >= startDate;
    });

    const deletedPlans = allPlans.filter((p) => {
      if (!p) return false;
      return p.status === "deleted" || p.status === "archived" || p.active === false;
    });

    // Build completion lookup map and store period completions
    const completionMap = new Map();
    const periodCompletions = [];

    completions.forEach((c) => {
      if (c && c.completed !== false && c.status !== "pending" && c.status !== "deleted" && c.date) {
        if (c.planId && c.exerciseId) {
          const directKey = planService.completionDocId(c.planId, c.exerciseId, c.date);
          completionMap.set(directKey, c);
        }
        if (c.exerciseId) {
          completionMap.set(`${c.exerciseId}_${c.date}`, c);
        }
        if (c.planId) {
          completionMap.set(`${c.planId}_${c.date}`, c);
        }

        if (c.date >= startDate && c.date <= endDate) {
          periodCompletions.push(c);
        }
      }
    });

    const workoutRows = [];
    const dietSections = [];
    let totalAssignedWorkoutEntries = 0;
    let completedWorkoutEntries = 0;
    const periodCompletedDatesSet = new Set();
    const accountedCompletionKeys = new Set();

    // 1. Process active overlapping plans
    activeOverlappingPlans.forEach((plan) => {
      const planDiet = (plan.diet || plan.overallNotes || "").trim();
      if (planDiet) {
        dietSections.push({
          planId: plan.id,
          periodStr: `${formatShortDisplayDate(plan.startDate)} – ${formatShortDisplayDate(plan.endDate)}`,
          diet: planDiet
        });
      }

      const exercises = Array.isArray(plan.exercises) ? plan.exercises : [];

      exercises.forEach((ex) => {
        if (!ex || !ex.name || !ex.name.trim()) return;
        const exId = ex.exerciseId || ex.id;
        const exEffStart = (ex.effectiveStartDate && ex.effectiveStartDate >= plan.startDate) ? ex.effectiveStartDate : plan.startDate;
        const exEffEnd = (ex.effectiveEndDate && ex.effectiveEndDate <= plan.endDate) ? ex.effectiveEndDate : plan.endDate;

        // Effective date range within the selected report period, capped at todayStr so future dates are not counted as due
        const rangeStart = exEffStart > startDate ? exEffStart : startDate;
        const potentialEnd = exEffEnd < endDate ? exEffEnd : endDate;
        const rangeEnd = potentialEnd < todayStr ? potentialEnd : todayStr;

        let assignedCount = 0;
        let compCount = 0;

        if (rangeStart <= rangeEnd) {
          const dates = getDateRange(rangeStart, rangeEnd);
          dates.forEach((d) => {
            if (isExerciseEffectiveOnDate(ex, d, plan)) {
              assignedCount++;
              const directKey = planService.completionDocId(plan.id, exId, d);
              const fallbackKey = `${exId}_${d}`;
              if (completionMap.has(directKey) || completionMap.has(fallbackKey)) {
                compCount++;
                periodCompletedDatesSet.add(d);
                accountedCompletionKeys.add(directKey);
                accountedCompletionKeys.add(fallbackKey);
                accountedCompletionKeys.add(`${plan.id}_${d}`);
              }
            }
          });
        }

        const pendingCount = Math.max(0, assignedCount - compCount);
        const completionRate = assignedCount > 0 ? Math.round((compCount / assignedCount) * 100) : 0;

        totalAssignedWorkoutEntries += assignedCount;
        completedWorkoutEntries += compCount;

        const targetSummary = formatExerciseSummary(ex);
        const periodStr = `${formatShortDisplayDate(exEffStart)} – ${formatShortDisplayDate(exEffEnd)}`;

        workoutRows.push({
          planId: plan.id,
          exerciseId: exId,
          name: ex.name.trim(),
          targetSummary,
          periodStr,
          assignedDatesCount: assignedCount,
          completedDatesCount: compCount,
          pendingDatesCount: pendingCount,
          completionRate
        });
      });
    });

    // 2. Process historical/deleted plans or decoupled completions (Requirement 5)
    const remainingCompletions = periodCompletions.filter((c) => {
      const directKey = planService.completionDocId(c.planId, c.exerciseId, c.date);
      const fallbackKey = `${c.exerciseId}_${c.date}`;
      const planDateKey = `${c.planId}_${c.date}`;
      return !accountedCompletionKeys.has(directKey) &&
             !accountedCompletionKeys.has(fallbackKey) &&
             !accountedCompletionKeys.has(planDateKey);
    });

    if (remainingCompletions.length > 0) {
      // Group remaining completions by planId and exercise
      const orphanGroups = new Map();
      remainingCompletions.forEach((c) => {
        const groupKey = `${c.planId || "historical"}_${c.exerciseId || c.exerciseName || "asana"}`;
        if (!orphanGroups.has(groupKey)) {
          orphanGroups.set(groupKey, []);
        }
        orphanGroups.get(groupKey).push(c);
      });

      orphanGroups.forEach((compList) => {
        const sample = compList[0];
        const plan = deletedPlans.find((p) => p.id === sample.planId);
        const exObj = plan && Array.isArray(plan.exercises) ? plan.exercises.find((e) => (e.exerciseId || e.id) === sample.exerciseId) : null;

        const exName = (sample.exerciseName || exObj?.name || sample.planName || "Assigned Workout").trim();
        const targetSummary = sample.targetSummary || (exObj ? formatExerciseSummary(exObj) : "");

        const compDates = Array.from(new Set(compList.map((c) => c.date).filter(Boolean)));
        compDates.forEach((d) => periodCompletedDatesSet.add(d));

        const compCount = compDates.length;
        const assignedCount = compCount;
        const pendingCount = 0;
        const completionRate = 100;

        totalAssignedWorkoutEntries += assignedCount;
        completedWorkoutEntries += compCount;

        const sortedDates = [...compDates].sort();
        const startDateStr = sample.planStartDate || plan?.startDate || sortedDates[0] || startDate;
        const endDateStr = sample.planEndDate || plan?.endDate || sortedDates[sortedDates.length - 1] || endDate;
        const periodStr = `${formatShortDisplayDate(startDateStr)} – ${formatShortDisplayDate(endDateStr)}`;

        workoutRows.push({
          planId: sample.planId || "historical",
          exerciseId: sample.exerciseId || "historical",
          name: exName,
          targetSummary,
          periodStr,
          assignedDatesCount: assignedCount,
          completedDatesCount: compCount,
          pendingDatesCount: pendingCount,
          completionRate
        });

        // Collect historical diet if no active diet is present
        if (dietSections.length === 0 && plan && (plan.diet || plan.overallNotes)) {
          const dText = (plan.diet || plan.overallNotes).trim();
          if (dText) {
            dietSections.push({
              planId: plan.id,
              periodStr,
              diet: dText
            });
          }
        }
      });
    }

    const pendingWorkoutEntries = Math.max(0, totalAssignedWorkoutEntries - completedWorkoutEntries);
    const completionPercentage =
      totalAssignedWorkoutEntries > 0
        ? Math.round((completedWorkoutEntries / totalAssignedWorkoutEntries) * 100)
        : 0;

    const distinctAsanas = new Set(workoutRows.map((r) => r.name.toLowerCase()));
    // Active Days derived from distinct completed dates in period
    const daysWithCompletedWorkouts = periodCompletedDatesSet.size;

    // Calculate Streaks from actual consecutive calendar dates on which the student completed assigned workouts
    const streakEndDate = endDate < todayStr ? endDate : todayStr;
    const streakDates = getDateRange(startDate, streakEndDate);

    let maxStreak = 0;
    let tempStreak = 0;

    streakDates.forEach((d) => {
      if (periodCompletedDatesSet.has(d)) {
        tempStreak++;
        if (tempStreak > maxStreak) {
          maxStreak = tempStreak;
        }
      } else {
        tempStreak = 0;
      }
    });

    // Current Streak: working backwards from today / streakEndDate
    let currentStreak = 0;
    for (let i = streakDates.length - 1; i >= 0; i--) {
      const d = streakDates[i];
      if (periodCompletedDatesSet.has(d)) {
        currentStreak++;
      } else {
        if (i === streakDates.length - 1 && d === todayStr) {
          continue;
        }
        break;
      }
    }

    return {
      workoutRows,
      dietSections,
      totalAssignedWorkoutEntries,
      completedWorkoutEntries,
      pendingWorkoutEntries,
      completionPercentage,
      activePlansCount: activeOverlappingPlans.length,
      distinctAsanasCount: distinctAsanas.size,
      daysWithCompletedWorkouts,
      longestStreak: maxStreak,
      currentStreak
    };
  },

  /**
   * Fetch month-specific fee record for the student based on year and month
   */
  async getFeeForMonth(studentId, year, month, customPendingAmount) {
    const numYear = Number(year);
    const numMonth = Number(month);

    const monthNames = [
      "January", "February", "March", "April", "May", "June",
      "July", "August", "September", "October", "November", "December"
    ];
    const monthLabel = `${monthNames[numMonth - 1] || "Month"} ${numYear}`;

    let feeRecords = {};
    try {
      feeRecords = await dataService.getFeeRecords(numYear, numMonth);
    } catch (err) {
      console.warn("getFeeRecords error:", err);
    }

    const r = (feeRecords && feeRecords[studentId]) ? feeRecords[studentId] : null;

    if (!r) {
      const hasCustom = customPendingAmount !== undefined && customPendingAmount !== null && customPendingAmount !== "";
      const pendingVal = hasCustom ? Math.max(0, parseFloat(customPendingAmount) || 0) : null;

      return {
        monthLabel,
        year: numYear,
        month: numMonth,
        isMissingRecord: true,
        monthlyFee: pendingVal !== null ? pendingVal : 0,
        paidAmount: 0,
        pendingAmount: pendingVal !== null ? pendingVal : 0,
        hasPendingAmount: pendingVal !== null,
        status: "Pending",
        paymentDate: "—",
        paymentMethod: "—",
        note: ""
      };
    }

    const isPaid = r.status === "Paid";
    const isPartial = r.status === "Partially Paid";
    const monthlyFee = r.amount ? parseFloat(r.amount) : (r.totalDue ? parseFloat(r.totalDue) : (r.feeAmount ? parseFloat(r.feeAmount) : 1000));
    const paidAmount = isPaid ? monthlyFee : (r.paidAmount ? parseFloat(r.paidAmount) : 0);
    const actualOutstanding = isPaid ? 0 : Math.max(0, monthlyFee - paidAmount);

    let pendingAmount = actualOutstanding;
    let hasPendingAmount = true;

    if (!isPaid && customPendingAmount !== undefined && customPendingAmount !== null) {
      if (customPendingAmount === "") {
        hasPendingAmount = false;
        pendingAmount = 0;
      } else {
        pendingAmount = Math.max(0, parseFloat(customPendingAmount) || 0);
        hasPendingAmount = true;
      }
    }

    return {
      monthLabel,
      year: numYear,
      month: numMonth,
      isMissingRecord: false,
      monthlyFee: isPaid ? paidAmount : Math.max(monthlyFee, paidAmount + pendingAmount),
      paidAmount,
      pendingAmount,
      hasPendingAmount: !isPaid && hasPendingAmount,
      status: isPaid ? "Paid" : (pendingAmount === 0 && customPendingAmount === "0" ? "Paid" : (isPartial ? "Partially Paid" : "Pending")),
      paymentDate: isPaid ? (r.paymentDate || "—") : (r.paymentDate && r.paymentDate !== "-" ? r.paymentDate : "—"),
      paymentMethod: isPaid ? (r.paymentMethod || "UPI") : "—",
      note: r.note || ""
    };
  },

  /**
   * Fetch current-month fee record for the student (backward compatibility helper)
   */
  async getCurrentMonthFee(studentId, customPendingAmount) {
    const today = new Date();
    return this.getFeeForMonth(studentId, today.getFullYear(), today.getMonth() + 1, customPendingAmount);
  },

  /**
   * Calculate Wellness Consistency Score
   */
  calculateHappinessScore(attendanceStats, workoutStats, feeSummary) {
    const { totalScheduled, attended } = attendanceStats;
    const { totalAssignedWorkoutEntries, completedWorkoutEntries } = workoutStats;
    const { status, paidAmount, monthlyFee } = feeSummary;

    // 1. Attendance Score: 40%
    const attendanceScore = totalScheduled > 0 ? Math.min(40, (attended / totalScheduled) * 40) : 40;

    // 2. Workout Score: 40%
    const workoutScore =
      totalAssignedWorkoutEntries > 0
        ? Math.min(40, (completedWorkoutEntries / totalAssignedWorkoutEntries) * 40)
        : (totalScheduled > 0 ? 40 : 40);

    // 3. Fee Score: 20%
    let feeScore = 0;
    if (status === "Paid") {
      feeScore = 20;
    } else if (status === "Partially Paid" && monthlyFee > 0) {
      feeScore = Math.min(20, (paidAmount / monthlyFee) * 20);
    } else {
      feeScore = 0;
    }

    const overallScore = Math.min(100, Math.round(attendanceScore + workoutScore + feeScore));

    let interpretation = "Needs attention";
    if (overallScore >= 80) {
      interpretation = "Excellent consistency";
    } else if (overallScore >= 50) {
      interpretation = "Building consistency";
    }

    return {
      overallScore,
      attendanceScore: Math.round(attendanceScore),
      workoutScore: Math.round(workoutScore),
      feeScore: Math.round(feeScore),
      interpretation
    };
  },

  /**
   * Produce tailored motivational message based on performance statistics
   */
  getWellnessMessage(overallScore, attendanceStats, workoutStats) {
    if (overallScore >= 85) {
      return "Outstanding dedication and consistency! You have shown exemplary commitment to your yoga practice and wellness routine. Continue honouring your body and mind with this mindful daily rhythm.";
    }
    if (overallScore >= 70) {
      return "Great progress! You are steadily building a balanced, mindful routine. Keep showing up for yourself and taking each session as an opportunity to deepen strength and inner calm.";
    }
    if (overallScore >= 50) {
      return "Good foundation established! Focusing on regular attendance and daily workout completion will help you build even greater stamina, flexibility, and overall well-being.";
    }
    return "Every wellness journey begins with a single mindful step. Prioritize your scheduled classes and regular daily practice—consistency will bring greater vitality, flexibility, and peace of mind.";
  },

  /**
   * Main function: Fetch all statistics, generate formatted PDF, and trigger download
   */
  async generateStudentReport({ student, chapter, startDate, endDate, trainerName = "Trainer", customPendingAmount }) {
    if (!student || (!student.id && !student.uid)) {
      throw new Error("Valid student record is required.");
    }
    if (!startDate || !endDate) {
      throw new Error("Start date and end date are required.");
    }
    if (endDate < startDate) {
      throw new Error("End date cannot be earlier than start date.");
    }

    const studentId = student.id || student.uid;
    const studentName = student.fullName || student.name || "Student";
    const cleanChapter = normalizeChapter(chapter || student.chapter);

    // 1. Fetch Attendance
    const attendanceStats = await this.getAttendanceStats(cleanChapter, studentId, startDate, endDate);

    // 2. Fetch Workouts & Diet from all overlapping baskets
    const workoutStats = await this.getWorkoutStats(studentId, startDate, endDate);

    // 3. Extract fee month & year from Start Date (Requirements 1 & 6)
    const [startYearStr, startMonthStr] = (startDate || getLocalTodayStr()).split("-");
    const feeYear = parseInt(startYearStr, 10);
    const feeMonth = parseInt(startMonthStr, 10);

    // Fetch Fee Summary for the Start Date's month/year
    const feeSummary = await this.getFeeForMonth(studentId, feeYear, feeMonth, customPendingAmount);

    // 4. Retrieve complete student profile & health assessment for personal details
    let studentProfile = student.profile || {};
    let studentAssessment = student.assessment || {};
    if (!studentProfile.height || !studentProfile.age || !studentProfile.weight) {
      try {
        const fetched = await dataService.getStudentProfile(studentId);
        if (fetched) {
          studentProfile = { ...fetched, ...(fetched.profile || {}), ...studentProfile };
          if (fetched.assessment) studentAssessment = { ...fetched.assessment, ...studentAssessment };
        }
      } catch (e) {
        console.warn("Could not fetch student profile:", e);
      }
    }

    // Computed BMI and classification (Requirement 4 & 7)
    let bmiVal = studentProfile.bmi ? String(studentProfile.bmi) : "";
    let bmiCat = studentProfile.bmiCategory ? String(studentProfile.bmiCategory).trim() : "";
    const heightNum = parseFloat(studentProfile.height);
    const weightNum = parseFloat(studentProfile.weight);

    if ((!bmiVal || bmiVal === "-") && heightNum > 0 && weightNum > 0) {
      const heightM = heightNum / 100;
      bmiVal = (weightNum / (heightM * heightM)).toFixed(1);
    }

    if (bmiVal && !bmiCat) {
      const b = parseFloat(bmiVal);
      if (b < 18.5) bmiCat = "UNDERWEIGHT";
      else if (b <= 24.9) bmiCat = "NORMAL WEIGHT";
      else if (b <= 29.9) bmiCat = "OVERWEIGHT";
      else bmiCat = "OBESE";
    }

    // Indicated health conditions
    let conditionsText = "";
    const rawConds = studentAssessment.conditions || student.conditions;
    if (rawConds) {
      if (Array.isArray(rawConds)) {
        conditionsText = rawConds.filter(Boolean).join(", ");
      } else if (typeof rawConds === "object") {
        conditionsText = Object.keys(rawConds).filter((k) => rawConds[k]).join(", ");
      } else if (typeof rawConds === "string") {
        conditionsText = rawConds;
      }
    }

    // Retrieve exact happiness score from student profile (same source of truth as student dashboard)
    const happinessScore = studentProfile?.happinessIndex !== undefined
      ? studentProfile.happinessIndex
      : (student.happinessIndex !== undefined ? student.happinessIndex : 80);

    const moodDetails = getHappinessMoodDetails(happinessScore);

    // Preload mood image with natural dimensions and aspect ratio preserved (Requirement 3)
    let moodImgObj = null;
    try {
      moodImgObj = await loadImageAsBase64(`/happiness_index/${moodDetails.img}`);
    } catch (e) {
      console.warn("Could not load mood image base64:", e);
    }

    // 5. Motivational Message
    const wellnessMsg = this.getWellnessMessage(happinessScore, attendanceStats, workoutStats);

    // 6. Generate PDF with jsPDF
    const doc = new jsPDF({
      orientation: "portrait",
      unit: "mm",
      format: "a4"
    });

    const pageWidth = 210;
    const pageHeight = 297;
    const marginX = 14;
    const printableWidth = pageWidth - marginX * 2; // 182mm

    // Draw Document Header
    const drawPageHeader = (isFirstPage = false) => {
      // Top Accent Line
      doc.setFillColor(15, 61, 37); // Dark Green #0f3d25
      doc.rect(marginX, 10, printableWidth, 1.5, "F");

      if (isFirstPage) {
        // Logo
        try {
          doc.addImage(SMILE_LOGO_BASE64, "JPEG", marginX, 14, 20, 20);
        } catch (e) {
          console.warn("PDF Logo fallback:", e);
        }

        // Title Left Lockup
        doc.setFont("helvetica", "bold");
        doc.setFontSize(19);
        doc.setTextColor(15, 61, 37);
        doc.text("The Meditation Grove", marginX + 23, 22);

        doc.setFontSize(8.5);
        doc.setFont("helvetica", "normal");
        doc.setTextColor(51, 65, 85); // Darker high-contrast font
        doc.text("YOGA & WELLNESS ACADEMY", marginX + 23, 27);

        // Header Right Lockup
        doc.setFont("helvetica", "bold");
        doc.setFontSize(9);
        doc.setTextColor(192, 122, 33); // Gold/Orange #c07a21
        doc.text("YOGA & MEDITATION CENTRE", pageWidth - marginX, 20, { align: "right" });

        doc.setFont("helvetica", "normal");
        doc.setFontSize(8.5);
        doc.setTextColor(51, 65, 85);
        doc.text("Mundela & Nedumangad", pageWidth - marginX, 26, { align: "right" });

        // Main Document Title
        doc.setFont("helvetica", "bold");
        doc.setFontSize(13);
        doc.setTextColor(15, 61, 37);
        doc.text("STUDENT WELLNESS & PROGRESS REPORT", marginX, 42);

        doc.setDrawColor(209, 237, 222);
        doc.setLineWidth(0.5);
        doc.line(marginX, 45, pageWidth - marginX, 45);
      } else {
        // Subsequent page header
        doc.setFont("helvetica", "bold");
        doc.setFontSize(9);
        doc.setTextColor(15, 61, 37);
        doc.text("THE MEDITATION GROVE · STUDENT WELLNESS & PROGRESS REPORT", marginX, 17);

        doc.setFont("helvetica", "normal");
        doc.setFontSize(8.5);
        doc.setTextColor(51, 65, 85);
        doc.text(`${studentName} · ${cleanChapter}`, pageWidth - marginX, 17, { align: "right" });

        doc.setDrawColor(209, 237, 222);
        doc.setLineWidth(0.5);
        doc.line(marginX, 20, pageWidth - marginX, 20);
      }
    };

    // Draw First Page Header
    drawPageHeader(true);

    let curY = 50;

    // ─────────────────────────────────────────────────────────────────────────
    // SECTION 1: STUDENT DETAILS & PERSONAL WELLNESS PROFILE (Requirements 7 & 9)
    // ─────────────────────────────────────────────────────────────────────────
    doc.setFont("helvetica", "bold");
    doc.setFontSize(10.5);
    doc.setTextColor(15, 61, 37);
    doc.text("STUDENT DETAILS", marginX, curY);
    curY += 3.5;

    // Student Details Box (Light green panel matching design system)
    const detailsBoxH = 32;
    doc.setFillColor(244, 251, 247); // #f4fbf7
    doc.setDrawColor(209, 237, 222); // #d1edde
    doc.setLineWidth(0.4);
    doc.roundedRect(marginX, curY, printableWidth, detailsBoxH, 2.5, 2.5, "FD");

    // Grid: Left column (col1X) and Right column (col2X)
    const col1X = marginX + 6;
    const col2X = marginX + printableWidth / 2 + 4;

    const ageStr = studentProfile.age ? `${studentProfile.age} Yrs` : "—";
    const genderStr = studentProfile.gender || "—";
    const hwStr =
      studentProfile.height && studentProfile.weight
        ? `${studentProfile.height}cm / ${studentProfile.weight}kg`
        : studentProfile.height
        ? `${studentProfile.height}cm`
        : studentProfile.weight
        ? `${studentProfile.weight}kg`
        : "—";
    const bloodStr = studentProfile.bloodGroup || "—";

    // Row 1: Student Name (left), Report Period (right)
    doc.setFontSize(8.5);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(51, 65, 85);
    doc.text("Student Name:", col1X, curY + 5.5);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(15, 23, 42);
    doc.text(studentName, col1X + 26, curY + 5.5);

    doc.setFont("helvetica", "bold");
    doc.setTextColor(51, 65, 85);
    doc.text("Report Period:", col2X, curY + 5.5);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(15, 23, 42);
    doc.text(`${formatShortDisplayDate(startDate)} to ${formatShortDisplayDate(endDate)}`, col2X + 26, curY + 5.5);

    // Row 2: Centre / Batch (left), Report Date (right)
    doc.setFont("helvetica", "bold");
    doc.setTextColor(51, 65, 85);
    doc.text("Centre / Batch:", col1X, curY + 11);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(15, 23, 42);
    const batchStr = studentProfile.batch || student.batch || "Regular Practice";
    doc.text(`${cleanChapter} / ${batchStr}`, col1X + 26, curY + 11);

    doc.setFont("helvetica", "bold");
    doc.setTextColor(51, 65, 85);
    doc.text("Report Date:", col2X, curY + 11);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(15, 23, 42);
    doc.text(formatDisplayDate(getLocalTodayStr()), col2X + 26, curY + 11);

    // Row 3: Age on left; Height / Weight on right
    doc.setFont("helvetica", "bold");
    doc.setTextColor(51, 65, 85);
    doc.text("Age:", col1X, curY + 16.5);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(15, 23, 42);
    doc.text(ageStr, col1X + 26, curY + 16.5);

    doc.setFont("helvetica", "bold");
    doc.setTextColor(51, 65, 85);
    doc.text("Height / Weight:", col2X, curY + 16.5);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(15, 23, 42);
    doc.text(hwStr, col2X + 26, curY + 16.5);

    // Row 4: Gender on separate line directly below Age; BMI on separate line directly below Height / Weight
    doc.setFont("helvetica", "bold");
    doc.setTextColor(51, 65, 85);
    doc.text("Gender:", col1X, curY + 22);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(15, 23, 42);
    doc.text(genderStr, col1X + 26, curY + 22);

    doc.setFont("helvetica", "bold");
    doc.setTextColor(51, 65, 85);
    doc.text("BMI:", col2X, curY + 22);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(15, 23, 42);
    const bmiDisplayText = bmiVal ? `${bmiVal}${bmiCat ? ` (${bmiCat})` : ""}` : "—";
    doc.text(bmiDisplayText, col2X + 26, curY + 22);

    // Row 5: Conditions on left; Blood Group directly below BMI on right
    doc.setFont("helvetica", "bold");
    doc.setTextColor(51, 65, 85);
    doc.text("Conditions:", col1X, curY + 27.5);
    if (conditionsText) {
      doc.setFont("helvetica", "bold");
      doc.setTextColor(194, 65, 12);
      doc.text(conditionsText.toUpperCase(), col1X + 26, curY + 27.5);
    } else {
      doc.setFont("helvetica", "normal");
      doc.setTextColor(15, 23, 42);
      doc.text("None", col1X + 26, curY + 27.5);
    }

    doc.setFont("helvetica", "bold");
    doc.setTextColor(51, 65, 85);
    doc.text("Blood Group:", col2X, curY + 27.5);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(15, 23, 42);
    doc.text(bloodStr, col2X + 26, curY + 27.5);

    curY += detailsBoxH + 5.5;

    // ─────────────────────────────────────────────────────────────────────────
    // SECTION 2: HAPPINESS SCORE (Requirement 3 - ~50% Enlarged & Proportional)
    // ─────────────────────────────────────────────────────────────────────────
    doc.setFont("helvetica", "bold");
    doc.setFontSize(10.5);
    doc.setTextColor(15, 61, 37);
    doc.text("HAPPINESS SCORE", marginX, curY);
    curY += 3.5;

    // Enlarged happiness card: 50% larger image height (34mm vs 23mm) preserving natural aspect ratio
    const targetHeight = 34;
    const targetAspect = (moodImgObj && moodImgObj.aspectRatio) ? moodImgObj.aspectRatio : 1.34;
    const targetWidth = Math.min(50, Math.round(targetHeight * targetAspect));
    const scoreBoxHeight = 40;

    doc.setFillColor(236, 253, 245); // #ecfdf5
    doc.setDrawColor(167, 243, 208); // #a7f3d0
    doc.setLineWidth(0.4);
    doc.roundedRect(marginX, curY, printableWidth, scoreBoxHeight, 3, 3, "FD");

    const imgX = marginX + 4;
    const imgY = curY + 3;

    if (moodImgObj && moodImgObj.base64) {
      try {
        doc.addImage(moodImgObj.base64, "PNG", imgX, imgY, targetWidth, targetHeight);
      } catch (err) {
        console.warn("Failed to embed mood image:", err);
      }
    }

    const textLeftX = moodImgObj ? imgX + targetWidth + 7 : marginX + 12;

    // Big Score
    doc.setFont("helvetica", "bold");
    doc.setFontSize(23);
    doc.setTextColor(15, 61, 37);
    doc.text(`${happinessScore} / 100`, textLeftX, curY + 14);

    // Status Label under score
    doc.setFontSize(9.5);
    doc.setFont("helvetica", "bold");
    if (happinessScore >= 80) {
      doc.setTextColor(21, 128, 61); // Green
    } else if (happinessScore >= 50) {
      doc.setTextColor(180, 83, 9); // Amber
    } else {
      doc.setTextColor(194, 65, 12); // Orange
    }
    doc.text(`Status: ${moodDetails.text}`, textLeftX, curY + 21);

    // Mood Phrase / Subtitle note (high contrast dark slate)
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(51, 65, 85);
    doc.text(moodDetails.phrase, textLeftX, curY + 28);

    curY += scoreBoxHeight + 5.5;

    // ─────────────────────────────────────────────────────────────────────────
    // SECTION 3: YOUR PROGRESS AT A GLANCE (Requirement 2 - Workout Completion)
    // ─────────────────────────────────────────────────────────────────────────
    doc.setFont("helvetica", "bold");
    doc.setFontSize(10.5);
    doc.setTextColor(15, 61, 37);
    doc.text("YOUR PROGRESS AT A GLANCE", marginX, curY);
    curY += 3.5;

    const glanceBoxHeight = 22;
    doc.setFillColor(244, 251, 247);
    doc.setDrawColor(209, 237, 222);
    doc.roundedRect(marginX, curY, printableWidth, glanceBoxHeight, 2.5, 2.5, "FD");

    const colWidth = printableWidth / 3;

    // Column Divider lines
    doc.setDrawColor(209, 237, 222);
    doc.line(marginX + colWidth, curY, marginX + colWidth, curY + glanceBoxHeight);
    doc.line(marginX + colWidth * 2, curY, marginX + colWidth * 2, curY + glanceBoxHeight);

    // Card 1: CLASS ATTENDANCE
    const c1CenterX = marginX + colWidth / 2;
    doc.setFontSize(7.5);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(51, 65, 85);
    doc.text("CLASS ATTENDANCE", c1CenterX, curY + 5.5, { align: "center" });

    doc.setFontSize(11.5);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(15, 61, 37);
    const attStr = `${attendanceStats.attended} / ${attendanceStats.totalScheduled} classes`;
    doc.text(attStr, c1CenterX, curY + 12.5, { align: "center" });

    doc.setFontSize(7.5);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(71, 85, 105);
    doc.text(`${attendanceStats.attendancePct}% attendance`, c1CenterX, curY + 18, { align: "center" });

    // Card 2: WORKOUT SESSIONS
    const c2CenterX = marginX + colWidth * 1.5;
    doc.setFontSize(7.5);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(51, 65, 85);
    doc.text("WORKOUT SESSIONS", c2CenterX, curY + 5.5, { align: "center" });

    doc.setFontSize(11.5);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(15, 61, 37);
    const wkStr = `${workoutStats.completedWorkoutEntries} / ${workoutStats.totalAssignedWorkoutEntries} completed`;
    doc.text(wkStr, c2CenterX, curY + 12.5, { align: "center" });

    doc.setFontSize(7.5);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(71, 85, 105);
    doc.text(`${workoutStats.daysWithCompletedWorkouts || 0} active days`, c2CenterX, curY + 18, { align: "center" });

    // Card 3: WORKOUT COMPLETION (Requirement 2: Replaces BMI / Weight Status card)
    const c3CenterX = marginX + colWidth * 2.5;
    doc.setFontSize(7.5);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(51, 65, 85);
    doc.text("WORKOUT COMPLETION", c3CenterX, curY + 5.5, { align: "center" });

    doc.setFontSize(11.5);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(15, 61, 37);
    doc.text(`${workoutStats.completionPercentage}%`, c3CenterX, curY + 12.5, { align: "center" });

    doc.setFontSize(7.5);
    doc.setFont("helvetica", "bold");
    if (workoutStats.completionPercentage >= 80) {
      doc.setTextColor(21, 128, 61); // Green
    } else if (workoutStats.completionPercentage >= 50) {
      doc.setTextColor(180, 83, 9); // Amber
    } else {
      doc.setTextColor(194, 65, 12); // Orange
    }
    doc.text(`${workoutStats.completionPercentage}% completed`, c3CenterX, curY + 18, { align: "center" });

    curY += glanceBoxHeight + 5.5;

    // ─────────────────────────────────────────────────────────────────────────
    // SECTION 4: WORKOUT DETAILS TABLE (Requirement 5)
    // ─────────────────────────────────────────────────────────────────────────
    const checkPageBreak = (neededHeight) => {
      if (curY + neededHeight > pageHeight - 20) {
        doc.addPage();
        drawPageHeader(false);
        curY = 25;
        return true;
      }
      return false;
    };

    checkPageBreak(28);

    doc.setFont("helvetica", "bold");
    doc.setFontSize(10.5);
    doc.setTextColor(15, 61, 37);
    doc.text("WORKOUT DETAILS", marginX, curY);

    // Consistency mini-badge on top-right of section header
    doc.setFontSize(7.5);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(71, 85, 105);
    doc.text(
      `Longest Streak: ${workoutStats.longestStreak} days  ·  Active Days: ${workoutStats.daysWithCompletedWorkouts}`,
      pageWidth - marginX,
      curY,
      { align: "right" }
    );
    curY += 4;

    const colX = [
      marginX,               // 14
      marginX + 50,          // 64
      marginX + 50 + 36,     // 100
      marginX + 50 + 36 + 24,// 124
      marginX + 50 + 36 + 48,// 148
      marginX + 50 + 36 + 72 // 172
    ];

    const drawTableHeader = (yPos) => {
      doc.setFillColor(15, 61, 37); // Dark Green #0f3d25
      doc.rect(marginX, yPos, printableWidth, 8, "F");

      doc.setFont("helvetica", "bold");
      doc.setFontSize(7.5);
      doc.setTextColor(255, 255, 255);

      doc.text("Workout / Asana", colX[0] + 3, yPos + 5.5);
      doc.text("Assigned Period", colX[1] + 2, yPos + 5.5);
      doc.text("Assigned", colX[2] + 12, yPos + 5.5, { align: "center" });
      doc.text("Completed", colX[3] + 12, yPos + 5.5, { align: "center" });
      doc.text("Pending", colX[4] + 12, yPos + 5.5, { align: "center" });
      doc.text("Completion", colX[5] + 12, yPos + 5.5, { align: "center" });
    };

    drawTableHeader(curY);
    curY += 8;

    if (workoutStats.workoutRows.length === 0) {
      // Empty Table Row
      doc.setFillColor(248, 250, 252);
      doc.rect(marginX, curY, printableWidth, 10, "F");
      doc.setDrawColor(226, 232, 240);
      doc.rect(marginX, curY, printableWidth, 10, "D");

      doc.setFont("helvetica", "italic");
      doc.setFontSize(8);
      doc.setTextColor(71, 85, 105);
      doc.text("No workout assignments recorded for this reporting period.", marginX + 6, curY + 6.5);
      curY += 12;
    } else {
      workoutStats.workoutRows.forEach((row, idx) => {
        const rowHeight = row.targetSummary ? 9.5 : 7.5;
        const didBreak = checkPageBreak(rowHeight + 10);
        if (didBreak) {
          drawTableHeader(curY);
          curY += 8;
        }

        // Alternating background
        if (idx % 2 === 0) {
          doc.setFillColor(248, 250, 252);
          doc.rect(marginX, curY, printableWidth, rowHeight, "F");
        }

        // Subtle bottom border
        doc.setDrawColor(241, 245, 249);
        doc.line(marginX, curY + rowHeight, pageWidth - marginX, curY + rowHeight);

        // Col 1: Workout / Asana name + target
        doc.setFont("helvetica", "bold");
        doc.setFontSize(8);
        doc.setTextColor(15, 23, 42);
        doc.text(row.name, colX[0] + 3, curY + 4.5);

        if (row.targetSummary) {
          doc.setFont("helvetica", "normal");
          doc.setFontSize(6.8);
          doc.setTextColor(71, 85, 105);
          doc.text(row.targetSummary, colX[0] + 3, curY + 8);
        }

        // Col 2: Assigned Period
        doc.setFont("helvetica", "normal");
        doc.setFontSize(7.2);
        doc.setTextColor(51, 65, 85);
        doc.text(row.periodStr, colX[1] + 2, curY + 5.2);

        // Col 3: Assigned Dates
        doc.setFontSize(8);
        doc.setTextColor(15, 23, 42);
        doc.text(String(row.assignedDatesCount), colX[2] + 12, curY + 5.2, { align: "center" });

        // Col 4: Completed Dates
        doc.setFont("helvetica", "bold");
        doc.setTextColor(21, 128, 61);
        doc.text(String(row.completedDatesCount), colX[3] + 12, curY + 5.2, { align: "center" });

        // Col 5: Pending Dates
        doc.setFont("helvetica", "normal");
        doc.setTextColor(row.pendingDatesCount > 0 ? 194 : 71, row.pendingDatesCount > 0 ? 65 : 85, row.pendingDatesCount > 0 ? 12 : 105);
        doc.text(String(row.pendingDatesCount), colX[4] + 12, curY + 5.2, { align: "center" });

        // Col 6: Completion Rate
        doc.setFont("helvetica", "bold");
        doc.setTextColor(15, 61, 37);
        doc.text(`${row.completionRate}%`, colX[5] + 12, curY + 5.2, { align: "center" });

        curY += rowHeight;
      });
      curY += 4;
    }

    // ─────────────────────────────────────────────────────────────────────────
    // SECTION 4B: DIET & NUTRITIONAL GUIDANCE (Requirement 5)
    // ─────────────────────────────────────────────────────────────────────────
    if (workoutStats.dietSections && workoutStats.dietSections.length > 0) {
      checkPageBreak(25);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(10.5);
      doc.setTextColor(15, 61, 37);
      doc.text("DIET & NUTRITIONAL GUIDANCE", marginX, curY);
      curY += 3.5;

      workoutStats.dietSections.forEach((ds) => {
        const dietLines = doc.splitTextToSize(ds.diet, printableWidth - 14);
        const boxH = Math.max(14, dietLines.length * 4 + 9);
        checkPageBreak(boxH + 4);

        doc.setFillColor(244, 251, 247);
        doc.setDrawColor(209, 237, 222);
        doc.setLineWidth(0.4);
        doc.roundedRect(marginX, curY, printableWidth, boxH, 2.5, 2.5, "FD");

        // Period header
        doc.setFont("helvetica", "bold");
        doc.setFontSize(7.8);
        doc.setTextColor(15, 61, 37);
        doc.text(`Diet Plan (${ds.periodStr}):`, marginX + 6, curY + 5.5);

        // Diet content
        doc.setFont("helvetica", "normal");
        doc.setFontSize(7.5);
        doc.setTextColor(30, 41, 59);
        doc.text(dietLines, marginX + 6, curY + 10);

        curY += boxH + 4;
      });
      curY += 2;
    }

    // ─────────────────────────────────────────────────────────────────────────
    // SECTION 5: FEE SUMMARY (Requirement 6 - Month-Specific Single Compact Row)
    // ─────────────────────────────────────────────────────────────────────────
    checkPageBreak(20);

    doc.setFont("helvetica", "bold");
    doc.setFontSize(10.5);
    doc.setTextColor(15, 61, 37);
    doc.text(`FEE SUMMARY (${feeSummary.monthLabel.toUpperCase()})`, marginX, curY);
    curY += 3.5;

    const feeBoxHeight = 11;
    doc.setFillColor(244, 251, 247);
    doc.setDrawColor(209, 237, 222);
    doc.setLineWidth(0.4);
    doc.roundedRect(marginX, curY, printableWidth, feeBoxHeight, 2, 2, "FD");

    const col4W = printableWidth / 4;

    // Vertical split dividers (4 columns)
    doc.setDrawColor(209, 237, 222);
    doc.line(marginX + col4W, curY, marginX + col4W, curY + feeBoxHeight);
    doc.line(marginX + col4W * 2, curY, marginX + col4W * 2, curY + feeBoxHeight);
    doc.line(marginX + col4W * 3, curY, marginX + col4W * 3, curY + feeBoxHeight);

    // Col 1: Month
    doc.setFontSize(7.5);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(51, 65, 85);
    doc.text("Month:", marginX + 4, curY + 6.8);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(15, 23, 42);
    doc.text(feeSummary.monthLabel, marginX + 16, curY + 6.8);

    // Col 2: Status
    doc.setFont("helvetica", "bold");
    doc.setTextColor(51, 65, 85);
    doc.text("Status:", marginX + col4W + 4, curY + 6.8);
    doc.setFont("helvetica", "bold");
    if (feeSummary.status === "Paid") {
      doc.setTextColor(21, 128, 61);
    } else if (feeSummary.status === "Partially Paid") {
      doc.setTextColor(180, 83, 9);
    } else {
      doc.setTextColor(194, 65, 12);
    }
    doc.text(feeSummary.status, marginX + col4W + 16, curY + 6.8);

    // Col 3: Amount Paid / Outstanding
    doc.setFont("helvetica", "bold");
    doc.setTextColor(51, 65, 85);
    if (feeSummary.status === "Paid") {
      doc.text("Amount Paid:", marginX + col4W * 2 + 4, curY + 6.8);
      doc.setFont("helvetica", "bold");
      doc.setTextColor(21, 128, 61);
      doc.text(`Rs. ${feeSummary.paidAmount.toLocaleString()}`, marginX + col4W * 2 + 25, curY + 6.8);
    } else {
      doc.text("Outstanding:", marginX + col4W * 2 + 4, curY + 6.8);
      doc.setFont("helvetica", "bold");
      doc.setTextColor(194, 65, 12);
      const pendingStr = feeSummary.hasPendingAmount ? `Rs. ${feeSummary.pendingAmount.toLocaleString()}` : "—";
      doc.text(pendingStr, marginX + col4W * 2 + 24, curY + 6.8);
    }

    // Col 4: Payment Date
    doc.setFont("helvetica", "bold");
    doc.setTextColor(51, 65, 85);
    doc.text("Payment Date:", marginX + col4W * 3 + 4, curY + 6.8);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(15, 23, 42);
    doc.text(feeSummary.paymentDate || "—", marginX + col4W * 3 + 26, curY + 6.8);

    curY += feeBoxHeight + 5.5;

    // ─────────────────────────────────────────────────────────────────────────
    // SECTION 6: WELLNESS MESSAGE
    // ─────────────────────────────────────────────────────────────────────────
    checkPageBreak(22);

    doc.setFont("helvetica", "bold");
    doc.setFontSize(10.5);
    doc.setTextColor(15, 61, 37);
    doc.text("WELLNESS MESSAGE", marginX, curY);
    curY += 3.5;

    // Lavender message panel
    const splitMsg = doc.splitTextToSize(wellnessMsg, printableWidth - 10);
    const msgBoxHeight = Math.max(14, splitMsg.length * 4 + 7);
    doc.setFillColor(250, 245, 255); // #faf5ff
    doc.setDrawColor(233, 213, 255); // #e9d5ff
    doc.roundedRect(marginX, curY, printableWidth, msgBoxHeight, 2.5, 2.5, "FD");

    doc.setFont("helvetica", "bold");
    doc.setFontSize(8);
    doc.setTextColor(126, 34, 206); // Soft purple #7e22ce
    doc.text(splitMsg, marginX + 5, curY + 6);

    // ─────────────────────────────────────────────────────────────────────────
    // FOOTER (Requirement 8 - Clean organization & contact footer, formula line removed)
    // ─────────────────────────────────────────────────────────────────────────
    const totalPages = doc.getNumberOfPages();
    for (let p = 1; p <= totalPages; p++) {
      doc.setPage(p);

      const footerY = pageHeight - 14;
      doc.setDrawColor(226, 232, 240);
      doc.setLineWidth(0.4);
      doc.line(marginX, footerY, pageWidth - marginX, footerY);

      doc.setFont("helvetica", "normal");
      doc.setFontSize(7.5);
      doc.setTextColor(51, 65, 85); // High-contrast slate #334155
      doc.text(
        "The Meditation Grove | Yoga & Meditation Centre, Mundela & Nedumangad | Contact: +91 88482 65004",
        marginX,
        footerY + 5.5
      );

      doc.setFont("helvetica", "bold");
      doc.setFontSize(7.5);
      doc.setTextColor(51, 65, 85);
      doc.text(`Page ${p} of ${totalPages}`, pageWidth - marginX, footerY + 5.5, { align: "right" });
    }

    // ─────────────────────────────────────────────────────────────────────────
    // RETURN / DOWNLOAD PDF
    // ─────────────────────────────────────────────────────────────────────────
    const cleanStudentNameForFile = studentName.replace(/[^a-zA-Z0-9_-]/g, "_");
    const fileName = `StudentReport_${cleanStudentNameForFile}_${startDate}_to_${endDate}.pdf`;

    const dataUri = doc.output("datauristring");
    const base64Data = dataUri.split(",")[1];

    if (window.AndroidBridge && typeof window.AndroidBridge.downloadPdf === "function") {
      window.AndroidBridge.downloadPdf(base64Data, fileName);
    } else {
      doc.save(fileName);
    }

    const scoreData = {
      overallScore: happinessScore,
      interpretation: moodDetails.text,
      ...this.calculateHappinessScore(attendanceStats, workoutStats, feeSummary)
    };

    return {
      success: true,
      fileName,
      dataUri,
      scoreData,
      attendanceStats,
      workoutStats,
      feeSummary
    };
  }
};


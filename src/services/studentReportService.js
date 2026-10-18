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
  getLocalTodayStr
} from "./workoutPlanService";
import { SMILE_LOGO_BASE64 } from "../assets/logoBase64";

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
    const plans = await planService.getPlansForStudent(studentId);
    const completions = await planService.getCompletionsForStudent(studentId);

    // Filter overlapping plans
    const overlappingPlans = plans.filter((p) => {
      if (!p || p.status === "deleted" || p.status === "archived" || p.active === false) return false;
      if (!p.startDate || !p.endDate) return false;
      return p.startDate <= endDate && p.endDate >= startDate;
    });

    // Build completion lookup map: `${planId}_${exerciseId}_${date}` -> true
    const completionMap = new Map();
    // Also track set of unique dates on which student completed at least one workout
    const completedDateSet = new Set();

    completions.forEach((c) => {
      if (c && c.completed && c.date) {
        const key = planService.completionDocId(c.planId, c.exerciseId, c.date);
        completionMap.set(key, true);
        // Fallback key: `${exerciseId}_${date}`
        completionMap.set(`${c.exerciseId}_${c.date}`, true);

        if (c.date >= startDate && c.date <= endDate) {
          completedDateSet.add(c.date);
        }
      }
    });

    const workoutRows = [];
    let totalAssignedWorkoutEntries = 0;
    let completedWorkoutEntries = 0;

    overlappingPlans.forEach((plan) => {
      const effStart = plan.startDate < startDate ? startDate : plan.startDate;
      const effEnd = plan.endDate > endDate ? endDate : plan.endDate;
      const assignedDates = getDateRange(effStart, effEnd);
      const assignedCount = assignedDates.length;

      const exercises = Array.isArray(plan.exercises) ? plan.exercises : [];

      exercises.forEach((ex) => {
        if (!ex || !ex.name || !ex.name.trim()) return;

        let compCount = 0;
        assignedDates.forEach((d) => {
          const directKey = planService.completionDocId(plan.id, ex.id, d);
          const fallbackKey = `${ex.id}_${d}`;
          if (completionMap.has(directKey) || completionMap.has(fallbackKey)) {
            compCount++;
          }
        });

        const pendingCount = Math.max(0, assignedCount - compCount);
        const completionRate = assignedCount > 0 ? Math.round((compCount / assignedCount) * 100) : 0;

        totalAssignedWorkoutEntries += assignedCount;
        completedWorkoutEntries += compCount;

        const targetSummary = formatExerciseSummary(ex);
        const periodStr = `${formatShortDisplayDate(plan.startDate)} – ${formatShortDisplayDate(plan.endDate)}`;

        workoutRows.push({
          planId: plan.id,
          exerciseId: ex.id,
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

    const pendingWorkoutEntries = Math.max(0, totalAssignedWorkoutEntries - completedWorkoutEntries);
    const completionPercentage =
      totalAssignedWorkoutEntries > 0
        ? Math.round((completedWorkoutEntries / totalAssignedWorkoutEntries) * 100)
        : 0;

    const distinctAsanas = new Set(workoutRows.map((r) => r.name.toLowerCase()));
    const daysWithCompletedWorkouts = completedDateSet.size;

    // Calculate Streaks
    // Scan all calendar dates from startDate to min(endDate, todayStr)
    const streakEndDate = endDate < todayStr ? endDate : todayStr;
    const streakDates = getDateRange(startDate, streakEndDate);

    let maxStreak = 0;
    let tempStreak = 0;

    streakDates.forEach((d) => {
      if (completedDateSet.has(d)) {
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
      if (completedDateSet.has(d)) {
        currentStreak++;
      } else {
        // If today has no workout yet, check if yesterday was completed
        if (i === streakDates.length - 1 && d === todayStr) {
          continue;
        }
        break;
      }
    }

    return {
      workoutRows,
      totalAssignedWorkoutEntries,
      completedWorkoutEntries,
      pendingWorkoutEntries,
      completionPercentage,
      activePlansCount: overlappingPlans.length,
      distinctAsanasCount: distinctAsanas.size,
      daysWithCompletedWorkouts,
      longestStreak: maxStreak,
      currentStreak
    };
  },

  /**
   * Fetch current-month fee record for the student
   */
  async getCurrentMonthFee(studentId) {
    const today = new Date();
    const currentYear = today.getFullYear();
    const currentMonth = today.getMonth() + 1; // 1-indexed

    const feeRecords = await dataService.getFeeRecords(currentYear, currentMonth);
    const r = feeRecords[studentId] || null;

    const monthNames = [
      "January", "February", "March", "April", "May", "June",
      "July", "August", "September", "October", "November", "December"
    ];
    const currentMonthLabel = `${monthNames[currentMonth - 1]} ${currentYear}`;

    if (!r) {
      return {
        monthLabel: currentMonthLabel,
        monthlyFee: 1000,
        paidAmount: 0,
        pendingAmount: 1000,
        status: "Pending",
        paymentDate: "-",
        paymentMethod: "-",
        note: "No payment recorded yet"
      };
    }

    const isPaid = r.status === "Paid";
    const isPartial = r.status === "Partially Paid";
    const monthlyFee = r.amount ? parseFloat(r.amount) : (r.totalDue ? parseFloat(r.totalDue) : 1000);
    const paidAmount = isPaid ? monthlyFee : (r.paidAmount ? parseFloat(r.paidAmount) : 0);
    const pendingAmount = isPaid ? 0 : Math.max(0, monthlyFee - paidAmount);

    return {
      monthLabel: currentMonthLabel,
      monthlyFee,
      paidAmount,
      pendingAmount,
      status: isPaid ? "Paid" : isPartial ? "Partially Paid" : "Pending",
      paymentDate: isPaid ? (r.paymentDate || "-") : "-",
      paymentMethod: isPaid ? (r.paymentMethod || "UPI") : "-",
      note: r.note || "-"
    };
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
  async generateStudentReport({ student, chapter, startDate, endDate, trainerName = "Trainer" }) {
    if (!student || !student.id) {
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

    // 2. Fetch Workouts
    const workoutStats = await this.getWorkoutStats(studentId, startDate, endDate);

    // 3. Fetch Fee Summary
    const feeSummary = await this.getCurrentMonthFee(studentId);

    // 4. Calculate Scores
    const scoreData = this.calculateHappinessScore(attendanceStats, workoutStats, feeSummary);

    // 5. Motivational Message
    const wellnessMsg = this.getWellnessMessage(scoreData.overallScore, attendanceStats, workoutStats);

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
        doc.setTextColor(100, 116, 139);
        doc.text("YOGA & WELLNESS ACADEMY", marginX + 23, 27);

        // Header Right Lockup
        doc.setFont("helvetica", "bold");
        doc.setFontSize(9);
        doc.setTextColor(192, 122, 33); // Gold/Orange #c07a21
        doc.text("YOGA & MEDITATION CENTRE", pageWidth - marginX, 20, { align: "right" });

        doc.setFont("helvetica", "normal");
        doc.setFontSize(8.5);
        doc.setTextColor(100, 116, 139);
        doc.text("Mundela & Nedumangad", pageWidth - marginX, 26, { align: "right" });

        // Main Document Title
        doc.setFont("helvetica", "bold");
        doc.setFontSize(13);
        doc.setTextColor(15, 61, 37);
        doc.text("STUDENT WELLNESS & PROGRESS REPORT", marginX, 42);

        doc.setDrawColor(226, 232, 240);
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
        doc.setTextColor(100, 116, 139);
        doc.text(`${studentName} · ${cleanChapter}`, pageWidth - marginX, 17, { align: "right" });

        doc.setDrawColor(226, 232, 240);
        doc.setLineWidth(0.5);
        doc.line(marginX, 20, pageWidth - marginX, 20);
      }
    };

    // Draw First Page Header
    drawPageHeader(true);

    let curY = 50;

    // ─────────────────────────────────────────────────────────────────────────
    // SECTION 1: STUDENT DETAILS
    // ─────────────────────────────────────────────────────────────────────────
    doc.setFont("helvetica", "bold");
    doc.setFontSize(10.5);
    doc.setTextColor(15, 61, 37);
    doc.text("STUDENT DETAILS", marginX, curY);
    curY += 3.5;

    // Student Details Box (Light green panel matching reference)
    doc.setFillColor(244, 251, 247); // #f4fbf7
    doc.setDrawColor(209, 237, 222); // #d1edde
    doc.setLineWidth(0.4);
    doc.roundedRect(marginX, curY, printableWidth, 20, 2.5, 2.5, "FD");

    // Inner Grid: 2 rows × 2 columns
    const col1X = marginX + 6;
    const col2X = marginX + (printableWidth / 2) + 6;

    // Row 1
    doc.setFontSize(8.5);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(71, 85, 105);
    doc.text("Student Name:", col1X, curY + 6.5);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(15, 23, 42);
    doc.text(studentName, col1X + 24, curY + 6.5);

    doc.setFont("helvetica", "bold");
    doc.setTextColor(71, 85, 105);
    doc.text("Report Period:", col2X, curY + 6.5);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(15, 23, 42);
    doc.text(`${formatShortDisplayDate(startDate)} to ${formatShortDisplayDate(endDate)}`, col2X + 24, curY + 6.5);

    // Row 2
    doc.setFont("helvetica", "bold");
    doc.setTextColor(71, 85, 105);
    doc.text("Centre / Batch:", col1X, curY + 14.5);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(15, 23, 42);
    const batchStr = student.profile?.batch || student.batch || "Regular Practice";
    doc.text(`${cleanChapter} / ${batchStr}`, col1X + 24, curY + 14.5);

    doc.setFont("helvetica", "bold");
    doc.setTextColor(71, 85, 105);
    doc.text("Report Date:", col2X, curY + 14.5);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(15, 23, 42);
    doc.text(formatDisplayDate(getLocalTodayStr()), col2X + 24, curY + 14.5);

    curY += 26;

    // ─────────────────────────────────────────────────────────────────────────
    // SECTION 2: HAPPINESS / CONSISTENCY SCORE
    // ─────────────────────────────────────────────────────────────────────────
    doc.setFont("helvetica", "bold");
    doc.setFontSize(10.5);
    doc.setTextColor(15, 61, 37);
    doc.text("HAPPINESS SCORE", marginX, curY);
    curY += 3.5;

    // Large light green card matching reference design
    const scoreBoxHeight = 31;
    doc.setFillColor(236, 253, 245); // #ecfdf5
    doc.setDrawColor(167, 243, 208); // #a7f3d0
    doc.setLineWidth(0.4);
    doc.roundedRect(marginX, curY, printableWidth, scoreBoxHeight, 3, 3, "FD");

    // Big Center Score
    doc.setFont("helvetica", "bold");
    doc.setFontSize(27);
    doc.setTextColor(15, 61, 37);
    const scoreText = `${scoreData.overallScore} / 100`;
    doc.text(scoreText, pageWidth / 2, curY + 13, { align: "center" });

    // Interpretation Label under score
    doc.setFontSize(9);
    doc.setFont("helvetica", "bold");
    if (scoreData.overallScore >= 80) {
      doc.setTextColor(21, 128, 61); // Green
    } else if (scoreData.overallScore >= 50) {
      doc.setTextColor(180, 83, 9); // Amber
    } else {
      doc.setTextColor(194, 65, 12); // Orange
    }
    doc.text(`Status: ${scoreData.interpretation}`, pageWidth / 2, curY + 18, { align: "center" });

    // Subtitle note
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.text(
      "A wellness indicator based on attendance, workout completion, and fee status. This is not a clinical or psychological assessment.",
      pageWidth / 2,
      curY + 23,
      { align: "center" }
    );

    // Scale markers along bottom of box
    doc.setFontSize(7);
    doc.setTextColor(100, 116, 139);
    doc.text("0% Needs attention", marginX + 10, curY + 28);
    doc.text("50% Building consistency", pageWidth / 2, curY + 28, { align: "center" });
    doc.text("100% Excellent consistency", pageWidth - marginX - 10, curY + 28, { align: "right" });

    curY += scoreBoxHeight + 6;

    // ─────────────────────────────────────────────────────────────────────────
    // SECTION 3: YOUR PROGRESS AT A GLANCE (3 Cards)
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
    doc.setTextColor(71, 85, 105);
    doc.text("CLASS ATTENDANCE", c1CenterX, curY + 5.5, { align: "center" });

    doc.setFontSize(11.5);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(15, 61, 37);
    const attStr = `${attendanceStats.attended} / ${attendanceStats.totalScheduled} classes`;
    doc.text(attStr, c1CenterX, curY + 12.5, { align: "center" });

    doc.setFontSize(7.5);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(100, 116, 139);
    doc.text(`${attendanceStats.attendancePct}% attendance`, c1CenterX, curY + 18, { align: "center" });

    // Card 2: WORKOUT COMPLETION
    const c2CenterX = marginX + colWidth * 1.5;
    doc.setFontSize(7.5);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(71, 85, 105);
    doc.text("WORKOUT COMPLETION", c2CenterX, curY + 5.5, { align: "center" });

    doc.setFontSize(11.5);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(15, 61, 37);
    const wkStr = `${workoutStats.completedWorkoutEntries} / ${workoutStats.totalAssignedWorkoutEntries} workouts`;
    doc.text(wkStr, c2CenterX, curY + 12.5, { align: "center" });

    doc.setFontSize(7.5);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(100, 116, 139);
    doc.text(`${workoutStats.completionPercentage}% completed`, c2CenterX, curY + 18, { align: "center" });

    // Card 3: FEE STATUS
    const c3CenterX = marginX + colWidth * 2.5;
    doc.setFontSize(7.5);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(71, 85, 105);
    doc.text("FEE STATUS (CURRENT MONTH)", c3CenterX, curY + 5.5, { align: "center" });

    doc.setFontSize(11.5);
    doc.setFont("helvetica", "bold");
    if (feeSummary.status === "Paid") {
      doc.setTextColor(21, 128, 61); // Green
      doc.text("Paid", c3CenterX, curY + 12.5, { align: "center" });
    } else if (feeSummary.status === "Partially Paid") {
      doc.setTextColor(180, 83, 9);
      doc.text("Partially Paid", c3CenterX, curY + 12.5, { align: "center" });
    } else {
      doc.setTextColor(194, 65, 12);
      doc.text("Pending", c3CenterX, curY + 12.5, { align: "center" });
    }

    doc.setFontSize(7.5);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(100, 116, 139);
    doc.text(`Rs. ${feeSummary.pendingAmount} pending`, c3CenterX, curY + 18, { align: "center" });

    curY += glanceBoxHeight + 6;

    // ─────────────────────────────────────────────────────────────────────────
    // SECTION 4: WORKOUT DETAILS TABLE
    // ─────────────────────────────────────────────────────────────────────────
    const checkPageBreak = (neededHeight) => {
      if (curY + neededHeight > pageHeight - 24) {
        doc.addPage();
        drawPageHeader(false);
        curY = 26;
        return true;
      }
      return false;
    };

    checkPageBreak(30);

    doc.setFont("helvetica", "bold");
    doc.setFontSize(10.5);
    doc.setTextColor(15, 61, 37);
    doc.text("WORKOUT DETAILS", marginX, curY);

    // Consistency mini-badge on top-right of section header
    doc.setFontSize(7.5);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(100, 116, 139);
    doc.text(
      `Longest Streak: ${workoutStats.longestStreak} days  ·  Active Days: ${workoutStats.daysWithCompletedWorkouts}`,
      pageWidth - marginX,
      curY,
      { align: "right" }
    );
    curY += 4;

    // Table Header Dimensions (Total 182mm)
    // 1. Asana: 50mm
    // 2. Assigned Period: 36mm
    // 3. Assigned Dates: 24mm
    // 4. Completed: 24mm
    // 5. Pending: 24mm
    // 6. Rate: 24mm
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
      doc.setTextColor(100, 116, 139);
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
          doc.setTextColor(100, 116, 139);
          doc.text(row.targetSummary, colX[0] + 3, curY + 8);
        }

        // Col 2: Assigned Period
        doc.setFont("helvetica", "normal");
        doc.setFontSize(7.2);
        doc.setTextColor(71, 85, 105);
        doc.text(row.periodStr, colX[1] + 2, curY + 5.2);

        // Col 3: Assigned Dates
        doc.setFontSize(8);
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
    // SECTION 5: CURRENT-MONTH FEE SUMMARY
    // ─────────────────────────────────────────────────────────────────────────
    checkPageBreak(40);

    doc.setFont("helvetica", "bold");
    doc.setFontSize(10.5);
    doc.setTextColor(15, 61, 37);
    doc.text(`FEE SUMMARY (${feeSummary.monthLabel.toUpperCase()})`, marginX, curY);
    curY += 3.5;

    const feeBoxHeight = 19;
    doc.setFillColor(244, 251, 247);
    doc.setDrawColor(209, 237, 222);
    doc.roundedRect(marginX, curY, printableWidth, feeBoxHeight, 2.5, 2.5, "FD");

    // Horizontal split divider
    doc.setDrawColor(209, 237, 222);
    doc.line(marginX, curY + 9.5, pageWidth - marginX, curY + 9.5);

    // Vertical split dividers
    doc.line(marginX + colWidth, curY, marginX + colWidth, curY + feeBoxHeight);
    doc.line(marginX + colWidth * 2, curY, marginX + colWidth * 2, curY + feeBoxHeight);

    // Row 1
    // Monthly Fee
    doc.setFontSize(7.5);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(71, 85, 105);
    doc.text("Monthly Fee:", marginX + 6, curY + 6.2);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(15, 23, 42);
    doc.text(`Rs. ${feeSummary.monthlyFee.toLocaleString()}`, marginX + 28, curY + 6.2);

    // Paid Amount
    doc.setFont("helvetica", "normal");
    doc.setTextColor(71, 85, 105);
    doc.text("Paid Amount:", marginX + colWidth + 6, curY + 6.2);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(21, 128, 61);
    doc.text(`Rs. ${feeSummary.paidAmount.toLocaleString()}`, marginX + colWidth + 28, curY + 6.2);

    // Pending Amount
    doc.setFont("helvetica", "normal");
    doc.setTextColor(71, 85, 105);
    doc.text("Pending Amount:", marginX + colWidth * 2 + 6, curY + 6.2);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(feeSummary.pendingAmount > 0 ? 194 : 21, feeSummary.pendingAmount > 0 ? 65 : 128, feeSummary.pendingAmount > 0 ? 12 : 61);
    doc.text(`Rs. ${feeSummary.pendingAmount.toLocaleString()}`, marginX + colWidth * 2 + 32, curY + 6.2);

    // Row 2
    // Payment Status
    doc.setFont("helvetica", "normal");
    doc.setTextColor(71, 85, 105);
    doc.text("Payment Status:", marginX + 6, curY + 15.5);
    doc.setFont("helvetica", "bold");
    if (feeSummary.status === "Paid") {
      doc.setTextColor(21, 128, 61);
    } else if (feeSummary.status === "Partially Paid") {
      doc.setTextColor(180, 83, 9);
    } else {
      doc.setTextColor(194, 65, 12);
    }
    doc.text(feeSummary.status, marginX + 31, curY + 15.5);

    // Last Payment Date
    doc.setFont("helvetica", "normal");
    doc.setTextColor(71, 85, 105);
    doc.text("Payment Date:", marginX + colWidth + 6, curY + 15.5);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(15, 23, 42);
    doc.text(feeSummary.paymentDate, marginX + colWidth + 30, curY + 15.5);

    // Payment Note
    doc.setFont("helvetica", "normal");
    doc.setTextColor(71, 85, 105);
    doc.text("Payment Note:", marginX + colWidth * 2 + 6, curY + 15.5);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(15, 23, 42);
    const shortNote = feeSummary.note.length > 20 ? `${feeSummary.note.substring(0, 18)}...` : feeSummary.note;
    doc.text(shortNote, marginX + colWidth * 2 + 29, curY + 15.5);

    curY += feeBoxHeight + 6;

    // ─────────────────────────────────────────────────────────────────────────
    // SECTION 6: WELLNESS MESSAGE
    // ─────────────────────────────────────────────────────────────────────────
    checkPageBreak(25);

    doc.setFont("helvetica", "bold");
    doc.setFontSize(10.5);
    doc.setTextColor(15, 61, 37);
    doc.text("WELLNESS MESSAGE", marginX, curY);
    curY += 3.5;

    // Lavender message panel matching reference
    const msgBoxHeight = 15;
    doc.setFillColor(250, 245, 255); // #faf5ff
    doc.setDrawColor(233, 213, 255); // #e9d5ff
    doc.roundedRect(marginX, curY, printableWidth, msgBoxHeight, 2.5, 2.5, "FD");

    doc.setFont("helvetica", "bold");
    doc.setFontSize(8);
    doc.setTextColor(126, 34, 206); // Soft purple #7e22ce

    // Split message into 2 lines if needed
    const splitMsg = doc.splitTextToSize(wellnessMsg, printableWidth - 10);
    doc.text(splitMsg, marginX + 5, curY + 6);

    // ─────────────────────────────────────────────────────────────────────────
    // FOOTER (Rendered on all pages)
    // ─────────────────────────────────────────────────────────────────────────
    const totalPages = doc.getNumberOfPages();
    for (let p = 1; p <= totalPages; p++) {
      doc.setPage(p);

      const footerY = pageHeight - 16;
      doc.setDrawColor(226, 232, 240);
      doc.setLineWidth(0.4);
      doc.line(marginX, footerY, pageWidth - marginX, footerY);

      doc.setFont("helvetica", "normal");
      doc.setFontSize(6.2);
      doc.setTextColor(148, 163, 184);
      doc.text(
        "Happiness Score: Attendance 40% + Workout completion 40% + Fee status 20%. Displayed as a motivational consistency indicator, not a clinical measure.",
        marginX,
        footerY + 4
      );

      doc.setFontSize(7.2);
      doc.setTextColor(100, 116, 139);
      doc.text(
        "The Meditation Grove | Yoga & Meditation Centre, Mundela & Nedumangad | Contact: +91 88482 65004",
        marginX,
        footerY + 9
      );

      doc.setFont("helvetica", "bold");
      doc.setFontSize(7.5);
      doc.setTextColor(100, 116, 139);
      doc.text(`Page ${p} of ${totalPages}`, pageWidth - marginX, footerY + 9, { align: "right" });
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

    return {
      success: true,
      fileName,
      scoreData,
      attendanceStats,
      workoutStats,
      feeSummary
    };
  }
};

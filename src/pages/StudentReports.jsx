import React, { useState, useEffect, useMemo, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { dataService } from "../services/dataService";
import { BackButton } from "../components/BackButton";
import { isStudentInChapter, getLocalTodayStr, formatDisplayDate } from "../services/workoutPlanService";
import { studentReportService, normalizeChapter } from "../services/studentReportService";
import {
  FileText,
  Calendar,
  User,
  ChevronDown,
  Download,
  CheckCircle2,
  AlertCircle,
  Clock,
  Heart,
  TrendingUp,
  CreditCard,
  Flame,
  Loader2
} from "lucide-react";

// ─── Compact Chapter Selector Component ─────────────────────────────────────
function ChapterSelector({ value, onChange }) {
  const chapters = ["Mundela", "Nedumangad"];
  return (
    <div
      style={{
        display: "inline-flex",
        background: "#f1f5f9",
        padding: "3px",
        borderRadius: "24px",
        gap: "4px",
        alignItems: "center"
      }}
    >
      {chapters.map((ch) => {
        const active = value === ch;
        return (
          <button
            key={ch}
            type="button"
            onClick={() => onChange(ch)}
            style={{
              border: "none",
              background: active ? "#ffffff" : "transparent",
              color: active ? "#143e23" : "#64748b",
              fontWeight: active ? 800 : 600,
              fontSize: "0.86rem",
              padding: "6px 16px",
              borderRadius: "20px",
              cursor: "pointer",
              boxShadow: active ? "0 2px 5px rgba(0,0,0,0.06)" : "none",
              transition: "all 0.15s ease",
              whiteSpace: "nowrap"
            }}
          >
            {ch}
          </button>
        );
      })}
    </div>
  );
}

export const StudentReports = () => {
  const navigate = useNavigate();
  const { currentUser } = useAuth();
  const { showToast } = useToast();

  const todayStr = getLocalTodayStr();
  const [currentYear, currentMonth] = todayStr.split("-").map(Number);
  const defaultStart = `${currentYear}-${String(currentMonth).padStart(2, "0")}-01`;
  const defaultEnd = todayStr;

  // Form State
  const [selectedChapter, setSelectedChapter] = useState("Mundela");
  const [students, setStudents] = useState(() => dataService.getCachedStudents() || []);
  const [selectedStudentId, setSelectedStudentId] = useState("");
  const [startDate, setStartDate] = useState(defaultStart);
  const [endDate, setEndDate] = useState(defaultEnd);

  // Status & Preview State
  const [generating, setGenerating] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [reportResult, setReportResult] = useState(null);

  // Subscribe to students list
  useEffect(() => {
    if (!currentUser?.uid) return;
    const unsub = dataService.subscribeToStudents(currentUser.uid, (freshList) => {
      setStudents(freshList || []);
    });
    return () => {
      if (typeof unsub === "function") unsub();
    };
  }, [currentUser?.uid]);

  // Filter students by selected chapter
  const chapterStudents = useMemo(() => {
    return (students || []).filter((s) => isStudentInChapter(s, selectedChapter));
  }, [students, selectedChapter]);

  // When chapter changes, clear studentId if not in newly selected chapter
  const handleChapterChange = (newChapter) => {
    setSelectedChapter(newChapter);
    setReportResult(null);
    setErrorMsg("");

    const stillValid = (students || [])
      .filter((s) => isStudentInChapter(s, newChapter))
      .some((s) => (s.uid || s.id) === selectedStudentId);

    if (!stillValid) {
      setSelectedStudentId("");
    }
  };

  // Selected student object
  const selectedStudent = useMemo(() => {
    return chapterStudents.find((s) => (s.uid || s.id) === selectedStudentId) || null;
  }, [chapterStudents, selectedStudentId]);

  // Quick date presets
  const applyPreset = (preset) => {
    const today = new Date();
    const y = today.getFullYear();
    const m = today.getMonth() + 1;
    const d = today.getDate();

    if (preset === "current-month") {
      setStartDate(`${y}-${String(m).padStart(2, "0")}-01`);
      setEndDate(todayStr);
    } else if (preset === "last-30") {
      const past = new Date(today);
      past.setDate(past.getDate() - 30);
      const py = past.getFullYear();
      const pm = String(past.getMonth() + 1).padStart(2, "0");
      const pd = String(past.getDate()).padStart(2, "0");
      setStartDate(`${py}-${pm}-${pd}`);
      setEndDate(todayStr);
    } else if (preset === "last-month") {
      const lmDate = new Date(y, m - 2, 1);
      const lmy = lmDate.getFullYear();
      const lmm = lmDate.getMonth() + 1;
      const daysInLm = new Date(lmy, lmm, 0).getDate();
      setStartDate(`${lmy}-${String(lmm).padStart(2, "0")}-01`);
      setEndDate(`${lmy}-${String(lmm).padStart(2, "0")}-${String(daysInLm).padStart(2, "0")}`);
    }
    setErrorMsg("");
  };

  // Handle PDF Generation
  const handleGenerateReport = async () => {
    if (generating) return;
    setErrorMsg("");

    // Validations
    if (!selectedChapter) {
      setErrorMsg("Please select a chapter.");
      return;
    }
    if (!selectedStudentId || !selectedStudent) {
      setErrorMsg("Please select a student from the dropdown.");
      return;
    }
    if (!startDate) {
      setErrorMsg("Please choose a valid report start date.");
      return;
    }
    if (!endDate) {
      setErrorMsg("Please choose a valid report end date.");
      return;
    }
    if (startDate > endDate) {
      setErrorMsg("Start date cannot be later than end date.");
      return;
    }

    setGenerating(true);

    try {
      const result = await studentReportService.generateStudentReport({
        student: selectedStudent,
        chapter: selectedChapter,
        startDate,
        endDate,
        trainerName: currentUser?.fullName || "Trainer"
      });

      setReportResult(result);
      if (showToast) {
        showToast("PDF report generated successfully!");
      }
    } catch (err) {
      console.error("Failed to generate student report:", err);
      setErrorMsg(err.message || "Failed to generate PDF report. Please try again.");
      if (showToast) {
        showToast("Error generating report: " + (err.message || "Unknown error"));
      }
    } finally {
      setGenerating(false);
    }
  };

  return (
    <div
      style={{
        fontFamily: "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
        background: "#f8faf9",
        minHeight: "100vh",
        color: "#1e293b",
        paddingBottom: "60px",
        boxSizing: "border-box"
      }}
    >
      <div
        style={{
          maxWidth: "760px",
          margin: "0 auto",
          padding: "16px 16px 30px 16px",
          display: "flex",
          flexDirection: "column",
          gap: "16px",
          boxSizing: "border-box"
        }}
      >
        {/* A. Back Button */}
        <div>
          <BackButton onClick={() => navigate("/trainer?tab=students", { replace: true })} />
        </div>

        {/* B. Page Heading */}
        <div>
          <h1
            style={{
              fontSize: "clamp(1.45rem, 4.5vw, 1.85rem)",
              fontWeight: 800,
              color: "#143e23",
              margin: "0 0 4px 0",
              lineHeight: 1.2,
              fontFamily: "'Outfit', 'Inter', system-ui, sans-serif"
            }}
          >
            Student Reports
          </h1>
          <p style={{ fontSize: "0.88rem", color: "#64748b", margin: 0, fontWeight: 500 }}>
            Generate student wellness and progress reports.
          </p>
        </div>

        {/* Main Configuration Card */}
        <div
          style={{
            background: "#ffffff",
            borderRadius: "20px",
            padding: "22px 20px",
            border: "1.5px solid #edf2ee",
            boxShadow: "0 4px 20px rgba(0, 0, 0, 0.03)",
            display: "flex",
            flexDirection: "column",
            gap: "20px",
            boxSizing: "border-box"
          }}
        >
          {/* C. Chapter Selection */}
          <div>
            <label
              style={{
                fontSize: "0.86rem",
                color: "#475569",
                fontWeight: 700,
                marginBottom: "8px",
                display: "block"
              }}
            >
              Select Chapter
            </label>
            <ChapterSelector value={selectedChapter} onChange={handleChapterChange} />
          </div>

          {/* D. Student Selection */}
          <div>
            <label
              style={{
                fontSize: "0.86rem",
                color: "#475569",
                fontWeight: 700,
                marginBottom: "8px",
                display: "block"
              }}
            >
              Select Student ({chapterStudents.length} registered)
            </label>

            {chapterStudents.length === 0 ? (
              <div
                style={{
                  background: "#fffbeb",
                  border: "1px solid #fef3c7",
                  borderRadius: "14px",
                  padding: "14px 16px",
                  color: "#92400e",
                  fontSize: "0.88rem",
                  display: "flex",
                  alignItems: "center",
                  gap: "10px"
                }}
              >
                <AlertCircle size={18} style={{ color: "#d97706", flexShrink: 0 }} />
                <span>No students registered in this chapter.</span>
              </div>
            ) : (
              <div style={{ position: "relative", width: "100%" }}>
                <select
                  value={selectedStudentId}
                  onChange={(e) => {
                    setSelectedStudentId(e.target.value);
                    setReportResult(null);
                    setErrorMsg("");
                  }}
                  style={{
                    width: "100%",
                    padding: "13px 40px 13px 18px",
                    borderRadius: "32px",
                    border: "1.5px solid #cbd5e1",
                    background: "#ffffff",
                    color: selectedStudentId ? "#0f172a" : "#64748b",
                    fontSize: "0.95rem",
                    fontWeight: 600,
                    outline: "none",
                    appearance: "none",
                    WebkitAppearance: "none",
                    boxSizing: "border-box",
                    cursor: "pointer",
                    transition: "border-color 0.15s ease"
                  }}
                >
                  <option value="">-- Choose student --</option>
                  {chapterStudents.map((s) => {
                    const sid = s.uid || s.id;
                    const sname = s.fullName || s.name || "Student";
                    const sphone = s.phone ? ` (${s.phone})` : "";
                    return (
                      <option key={sid} value={sid}>
                        {sname}
                        {sphone}
                      </option>
                    );
                  })}
                </select>
                <ChevronDown
                  size={18}
                  style={{
                    position: "absolute",
                    right: "18px",
                    top: "50%",
                    transform: "translateY(-50%)",
                    pointerEvents: "none",
                    color: "#64748b"
                  }}
                />
              </div>
            )}
          </div>

          {/* E. Report Date Range */}
          <div>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                flexWrap: "wrap",
                gap: "8px",
                marginBottom: "8px"
              }}
            >
              <label
                style={{
                  fontSize: "0.86rem",
                  color: "#475569",
                  fontWeight: 700,
                  margin: 0
                }}
              >
                Reporting Period
              </label>

              {/* Date Presets */}
              <div style={{ display: "flex", gap: "6px" }}>
                {[
                  { id: "current-month", label: "This Month" },
                  { id: "last-30", label: "Last 30 Days" },
                  { id: "last-month", label: "Last Month" }
                ].map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => applyPreset(p.id)}
                    style={{
                      background: "#f1f5f9",
                      border: "none",
                      borderRadius: "12px",
                      padding: "4px 10px",
                      fontSize: "0.74rem",
                      fontWeight: 600,
                      color: "#475569",
                      cursor: "pointer",
                      transition: "all 0.15s ease"
                    }}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>

            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
                gap: "12px"
              }}
            >
              {/* Start Date */}
              <div>
                <span
                  style={{
                    fontSize: "0.78rem",
                    color: "#64748b",
                    fontWeight: 600,
                    marginBottom: "4px",
                    display: "block"
                  }}
                >
                  Start Date
                </span>
                <div style={{ position: "relative", width: "100%" }}>
                  <input
                    type="date"
                    value={startDate}
                    max={endDate || todayStr}
                    onChange={(e) => {
                      setStartDate(e.target.value);
                      setReportResult(null);
                      setErrorMsg("");
                    }}
                    style={{
                      width: "100%",
                      padding: "11px 14px",
                      borderRadius: "14px",
                      border: "1.5px solid #cbd5e1",
                      background: "#ffffff",
                      color: "#0f172a",
                      fontSize: "0.9rem",
                      fontWeight: 600,
                      outline: "none",
                      boxSizing: "border-box"
                    }}
                  />
                </div>
              </div>

              {/* End Date */}
              <div>
                <span
                  style={{
                    fontSize: "0.78rem",
                    color: "#64748b",
                    fontWeight: 600,
                    marginBottom: "4px",
                    display: "block"
                  }}
                >
                  End Date
                </span>
                <div style={{ position: "relative", width: "100%" }}>
                  <input
                    type="date"
                    value={endDate}
                    min={startDate}
                    max={todayStr}
                    onChange={(e) => {
                      setEndDate(e.target.value);
                      setReportResult(null);
                      setErrorMsg("");
                    }}
                    style={{
                      width: "100%",
                      padding: "11px 14px",
                      borderRadius: "14px",
                      border: "1.5px solid #cbd5e1",
                      background: "#ffffff",
                      color: "#0f172a",
                      fontSize: "0.9rem",
                      fontWeight: 600,
                      outline: "none",
                      boxSizing: "border-box"
                    }}
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Error Message Banner */}
          {errorMsg && (
            <div
              style={{
                background: "#fef2f2",
                border: "1px solid #fee2e2",
                borderRadius: "14px",
                padding: "12px 16px",
                color: "#b91c1c",
                fontSize: "0.86rem",
                display: "flex",
                alignItems: "center",
                gap: "8px"
              }}
            >
              <AlertCircle size={18} style={{ color: "#ef4444", flexShrink: 0 }} />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* F. Generate Report Button */}
          <button
            type="button"
            onClick={handleGenerateReport}
            disabled={generating || !selectedStudentId}
            style={{
              width: "100%",
              padding: "15px 24px",
              borderRadius: "32px",
              border: "none",
              background: generating || !selectedStudentId ? "#94a3b8" : "linear-gradient(135deg, #15803d 0%, #0a3d25 100%)",
              color: "#ffffff",
              fontSize: "1rem",
              fontWeight: 800,
              cursor: generating || !selectedStudentId ? "not-allowed" : "pointer",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: "10px",
              boxShadow: generating || !selectedStudentId ? "none" : "0 4px 14px rgba(21, 128, 61, 0.3)",
              transition: "all 0.2s ease"
            }}
          >
            {generating ? (
              <>
                <Loader2 size={20} className="animate-spin" />
                <span>Generating Report...</span>
              </>
            ) : (
              <>
                <Download size={20} />
                <span>Generate PDF Report</span>
              </>
            )}
          </button>
        </div>

        {/* Live Preview / Success Summary Card */}
        {reportResult && (
          <div
            style={{
              background: "#ffffff",
              borderRadius: "20px",
              padding: "22px 20px",
              border: "1.5px solid #a7f3d0",
              boxShadow: "0 6px 24px rgba(16, 185, 129, 0.08)",
              display: "flex",
              flexDirection: "column",
              gap: "18px",
              boxSizing: "border-box"
            }}
          >
            {/* Success Header */}
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: "8px" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                <CheckCircle2 size={24} style={{ color: "#16a34a" }} />
                <div>
                  <h3 style={{ margin: 0, fontSize: "1.1rem", fontWeight: 800, color: "#143e23" }}>
                    Report Generated
                  </h3>
                  <span style={{ fontSize: "0.8rem", color: "#64748b" }}>
                    {reportResult.fileName}
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={handleGenerateReport}
                disabled={generating}
                style={{
                  background: "#e2f1e7",
                  border: "none",
                  color: "#143e23",
                  borderRadius: "20px",
                  padding: "6px 14px",
                  fontSize: "0.82rem",
                  fontWeight: 700,
                  cursor: "pointer",
                  display: "flex",
                  alignItems: "center",
                  gap: "6px"
                }}
              >
                <Download size={14} />
                <span>Download Again</span>
              </button>
            </div>

            {/* Score Highlight Card */}
            <div
              style={{
                background: "#ecfdf5",
                borderRadius: "16px",
                padding: "16px",
                border: "1px solid #a7f3d0",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                flexWrap: "wrap",
                gap: "12px"
              }}
            >
              <div>
                <span style={{ fontSize: "0.78rem", fontWeight: 700, color: "#065f46", textTransform: "uppercase", letterSpacing: "0.5px" }}>
                  Consistency Score
                </span>
                <div style={{ fontSize: "2rem", fontWeight: 900, color: "#143e23", lineHeight: 1.1 }}>
                  {reportResult.scoreData.overallScore} <span style={{ fontSize: "1rem", color: "#64748b", fontWeight: 600 }}>/ 100</span>
                </div>
                <span
                  style={{
                    fontSize: "0.82rem",
                    fontWeight: 700,
                    color:
                      reportResult.scoreData.overallScore >= 80
                        ? "#15803d"
                        : reportResult.scoreData.overallScore >= 50
                        ? "#b45309"
                        : "#c2410c"
                  }}
                >
                  {reportResult.scoreData.interpretation}
                </span>
              </div>

              <div style={{ display: "flex", gap: "16px", flexWrap: "wrap" }}>
                <div style={{ textAlign: "center" }}>
                  <div style={{ fontSize: "1.1rem", fontWeight: 800, color: "#1e293b" }}>
                    {reportResult.attendanceStats.attendancePct}%
                  </div>
                  <span style={{ fontSize: "0.72rem", color: "#64748b" }}>Attendance</span>
                </div>
                <div style={{ textAlign: "center" }}>
                  <div style={{ fontSize: "1.1rem", fontWeight: 800, color: "#1e293b" }}>
                    {reportResult.workoutStats.completionPercentage}%
                  </div>
                  <span style={{ fontSize: "0.72rem", color: "#64748b" }}>Workouts</span>
                </div>
                <div style={{ textAlign: "center" }}>
                  <div style={{ fontSize: "1.1rem", fontWeight: 800, color: reportResult.feeSummary.status === "Paid" ? "#15803d" : "#ea580c" }}>
                    {reportResult.feeSummary.status}
                  </div>
                  <span style={{ fontSize: "0.72rem", color: "#64748b" }}>Fee Status</span>
                </div>
              </div>
            </div>

            {/* Quick Stats Grid */}
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))",
                gap: "10px"
              }}
            >
              <div style={{ background: "#f8faf9", borderRadius: "12px", padding: "10px 12px", border: "1px solid #e2e8f0" }}>
                <span style={{ fontSize: "0.72rem", color: "#64748b", display: "block" }}>Classes Attended</span>
                <strong style={{ fontSize: "1rem", color: "#0f172a" }}>
                  {reportResult.attendanceStats.attended} of {reportResult.attendanceStats.totalScheduled}
                </strong>
              </div>

              <div style={{ background: "#f8faf9", borderRadius: "12px", padding: "10px 12px", border: "1px solid #e2e8f0" }}>
                <span style={{ fontSize: "0.72rem", color: "#64748b", display: "block" }}>Workouts Completed</span>
                <strong style={{ fontSize: "1rem", color: "#0f172a" }}>
                  {reportResult.workoutStats.completedWorkoutEntries} of {reportResult.workoutStats.totalAssignedWorkoutEntries}
                </strong>
              </div>

              <div style={{ background: "#f8faf9", borderRadius: "12px", padding: "10px 12px", border: "1px solid #e2e8f0" }}>
                <span style={{ fontSize: "0.72rem", color: "#64748b", display: "block" }}>Longest Streak</span>
                <strong style={{ fontSize: "1rem", color: "#0f172a" }}>
                  {reportResult.workoutStats.longestStreak} consecutive days
                </strong>
              </div>

              <div style={{ background: "#f8faf9", borderRadius: "12px", padding: "10px 12px", border: "1px solid #e2e8f0" }}>
                <span style={{ fontSize: "0.72rem", color: "#64748b", display: "block" }}>Current Month Fee</span>
                <strong style={{ fontSize: "1rem", color: reportResult.feeSummary.status === "Paid" ? "#16a34a" : "#ea580c" }}>
                  {reportResult.feeSummary.status === "Paid" ? "Fully Paid" : `Rs. ${reportResult.feeSummary.pendingAmount} pending`}
                </strong>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

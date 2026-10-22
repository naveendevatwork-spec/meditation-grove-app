import React, { useState, useEffect, useMemo, useCallback } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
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
  const [searchParams] = useSearchParams();
  const { currentUser } = useAuth();
  const { showToast } = useToast();

  const urlStudentId = searchParams.get("studentId");
  const urlChapter = searchParams.get("chapter");

  const todayStr = getLocalTodayStr();
  const [currentYear, currentMonth] = todayStr.split("-").map(Number);
  const defaultStart = `${currentYear}-${String(currentMonth).padStart(2, "0")}-01`;
  const defaultEnd = todayStr;

  // Cached students for immediate preselection
  const initialCachedStudents = useMemo(() => dataService.getCachedStudents() || [], []);

  const initialChapter = useMemo(() => {
    if (urlChapter) return normalizeChapter(urlChapter);
    if (urlStudentId) {
      const cached = initialCachedStudents.find((s) => (s.uid || s.id) === urlStudentId);
      if (cached) return normalizeChapter(cached.chapter || cached.profile?.chapter);
    }
    return "Mundela";
  }, [urlChapter, urlStudentId, initialCachedStudents]);

  // Form State
  const [selectedChapter, setSelectedChapter] = useState(initialChapter);
  const [students, setStudents] = useState(initialCachedStudents);
  const [selectedStudentId, setSelectedStudentId] = useState(urlStudentId || "");
  const [startDate, setStartDate] = useState(defaultStart);
  const [endDate, setEndDate] = useState(defaultEnd);

  // Fee State for Selected Student
  const [feeInfo, setFeeInfo] = useState(null);
  const [loadingFee, setLoadingFee] = useState(false);
  const [pendingFeeInput, setPendingFeeInput] = useState("");

  // Status & Preview State
  const [generating, setGenerating] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [reportResult, setReportResult] = useState(null);

  // Derive fee year and fee month from Start Date (Requirements 1 & 6)
  const [feeYear, feeMonth] = useMemo(() => {
    if (!startDate) {
      const today = new Date();
      return [today.getFullYear(), today.getMonth() + 1];
    }
    const parts = startDate.split("-").map(Number);
    return [parts[0] || currentYear, parts[1] || currentMonth];
  }, [startDate, currentYear, currentMonth]);

  // Subscribe to students list & keep preselection active
  useEffect(() => {
    if (!currentUser?.uid) return;
    const unsub = dataService.subscribeToStudents(currentUser.uid, (freshList) => {
      const list = freshList || [];
      setStudents(list);

      if (urlStudentId) {
        const matching = list.find((s) => (s.uid || s.id) === urlStudentId);
        if (matching) {
          setSelectedStudentId(urlStudentId);
          const targetChap = normalizeChapter(matching.chapter || matching.profile?.chapter || urlChapter);
          setSelectedChapter(targetChap);
        }
      }
    });
    return () => {
      if (typeof unsub === "function") unsub();
    };
  }, [currentUser?.uid, urlStudentId, urlChapter]);

  // Filter students by selected chapter
  const chapterStudents = useMemo(() => {
    return (students || []).filter((s) => isStudentInChapter(s, selectedChapter));
  }, [students, selectedChapter]);

  // When chapter changes manually, clear studentId if not in newly selected chapter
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

  // Load fee info for the selected student based on Start Date's month and year
  useEffect(() => {
    if (!selectedStudentId || !feeYear || !feeMonth) {
      setFeeInfo(null);
      setPendingFeeInput("");
      return;
    }

    let isMounted = true;
    setLoadingFee(true);

    studentReportService
      .getFeeForMonth(selectedStudentId, feeYear, feeMonth)
      .then((info) => {
        if (!isMounted) return;
        setFeeInfo(info);
        if (info.status === "Paid") {
          setPendingFeeInput("");
        } else {
          setPendingFeeInput(info.pendingAmount > 0 ? String(info.pendingAmount) : "");
        }
      })
      .catch((err) => {
        console.warn("Failed to fetch fee status for student:", err);
        if (isMounted) setFeeInfo(null);
      })
      .finally(() => {
        if (isMounted) setLoadingFee(false);
      });

    return () => {
      isMounted = false;
    };
  }, [selectedStudentId, feeYear, feeMonth]);

  // Quick date presets
  const applyPreset = (preset) => {
    const today = new Date();
    const y = today.getFullYear();
    const m = today.getMonth() + 1;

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

    // Validate pending fee amount if entered (optional, trainer can generate report without entering it)
    if (feeInfo && feeInfo.status !== "Paid" && pendingFeeInput !== "") {
      const parsedPending = parseFloat(pendingFeeInput);
      if (isNaN(parsedPending) || parsedPending < 0) {
        setErrorMsg("Please enter a valid non-negative pending amount.");
        return;
      }
    }

    setGenerating(true);

    try {
      const result = await studentReportService.generateStudentReport({
        student: selectedStudent,
        chapter: selectedChapter,
        startDate,
        endDate,
        trainerName: currentUser?.fullName || "Trainer",
        customPendingAmount: feeInfo?.status === "Paid" ? 0 : pendingFeeInput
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
                    return (
                      <option key={sid} value={sid}>
                        {sname}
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

          {/* F. Compact Fee Details Section (Requirement 1: Placed below Start/End Date, above Generate button) */}
          {selectedStudentId && (
            <div
              style={{
                background: "#f0fdf4",
                border: "1.5px solid #bbf7d0",
                borderRadius: "14px",
                padding: "10px 14px",
                display: "flex",
                flexDirection: "column",
                gap: "8px",
                boxSizing: "border-box"
              }}
            >
              {/* Compact Fee Status Row */}
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  flexWrap: "wrap",
                  gap: "8px"
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                  <span style={{ fontSize: "0.85rem", fontWeight: 700, color: "#143e23" }}>
                    {feeInfo?.monthLabel ? `${feeInfo.monthLabel.split(" ")[0]} Fee:` : "Fee Status:"}
                  </span>
                  {loadingFee ? (
                    <span style={{ fontSize: "0.8rem", color: "#64748b" }}>Checking fee...</span>
                  ) : (
                    <span
                      style={{
                        fontSize: "0.82rem",
                        fontWeight: 800,
                        padding: "2px 8px",
                        borderRadius: "10px",
                        background:
                          feeInfo?.status === "Paid"
                            ? "#dcfce7"
                            : feeInfo?.status === "Partially Paid"
                            ? "#fef3c7"
                            : "#fee2e2",
                        color:
                          feeInfo?.status === "Paid"
                            ? "#15803d"
                            : feeInfo?.status === "Partially Paid"
                            ? "#b45309"
                            : "#b91c1c"
                      }}
                    >
                      {feeInfo?.status || "Pending"}
                    </span>
                  )}
                </div>

                {feeInfo?.status === "Paid" && feeInfo?.paidAmount > 0 && (
                  <span style={{ fontSize: "0.82rem", color: "#15803d", fontWeight: 600 }}>
                    Paid Rs. {feeInfo.paidAmount.toLocaleString()} {feeInfo.paymentDate && feeInfo.paymentDate !== "—" && feeInfo.paymentDate !== "-" ? `(${feeInfo.paymentDate})` : ""}
                  </span>
                )}
              </div>

              {/* Optional Pending Amount Input (Shown only when Pending/Partially Paid) */}
              {feeInfo && feeInfo.status !== "Paid" && (
                <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap", marginTop: "2px" }}>
                  <label style={{ fontSize: "0.8rem", fontWeight: 600, color: "#475569", whiteSpace: "nowrap" }}>
                    Pending Amount (₹) <span style={{ fontWeight: 400, color: "#64748b" }}>(optional)</span>:
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={pendingFeeInput}
                    onChange={(e) => setPendingFeeInput(e.target.value)}
                    placeholder="Optional amount"
                    style={{
                      width: "140px",
                      padding: "6px 10px",
                      borderRadius: "8px",
                      border: "1.5px solid #cbd5e1",
                      background: "#ffffff",
                      fontSize: "0.85rem",
                      fontWeight: 600,
                      color: "#0f172a",
                      boxSizing: "border-box"
                    }}
                  />
                  <span style={{ fontSize: "0.72rem", color: "#64748b" }}>
                    Type amount to add in report.
                  </span>
                </div>
              )}
            </div>
          )}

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

          {/* G. Generate Report Button */}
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
      </div>
    </div>
  );
};


import React, { useState, useEffect } from "react";
import { 
  Calendar as CalendarIcon, 
  CheckCircle2, 
  XCircle, 
  Users, 
  ChevronLeft, 
  ChevronRight, 
  Save, 
  UserCheck, 
  UserX,
  MapPin
} from "lucide-react";
import { attendanceService } from "../services/attendanceService";
import { useToast } from "../context/ToastContext";
import { useAuth } from "../context/AuthContext";
import { BackButton } from "./BackButton";

export const ClassAttendanceTab = ({ students = [], onBack }) => {
  const { currentUser } = useAuth();
  const { showToast } = useToast();

  // Chapter Selection State: "Mundela" or "Nedumangad"
  const [selectedChapter, setSelectedChapter] = useState("Mundela");

  // Date State (Defaults to local/device current date in YYYY-MM-DD format)
  const getTodayStr = () => {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, "0");
    const day = String(now.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  };

  const todayStr = getTodayStr();
  const [selectedDate, setSelectedDate] = useState(todayStr);

  // Attendance Records State
  const [presentMap, setPresentMap] = useState({});
  const [attendanceRecord, setAttendanceRecord] = useState(null);
  const [loadingAttendance, setLoadingAttendance] = useState(false);
  const [savingAttendance, setSavingAttendance] = useState(false);
  const [isEditing, setIsEditing] = useState(false);

  // Determine student's chapter
  const getStudentChapter = (student) => {
    const raw = student?.chapter || student?.profile?.chapter || student?.location || "";
    if (raw.toLowerCase().includes("mundela") || raw.toLowerCase().includes("mundel")) {
      return "Mundela";
    }
    return "Nedumangad";
  };

  // Filter students for selected chapter
  const chapterStudents = students.filter(
    (s) => getStudentChapter(s) === selectedChapter
  );

  // Subscribe to class attendance for current selectedChapter and selectedDate
  useEffect(() => {
    let isMounted = true;
    setLoadingAttendance(true);
    setIsEditing(false);
    setAttendanceRecord(null);
    setPresentMap({});

    const unsubscribe = attendanceService.subscribeToAttendance(
      selectedChapter,
      selectedDate,
      (record) => {
        if (!isMounted) return;
        setAttendanceRecord(record || null);

        if (record && record.records) {
          const map = {};
          Object.keys(record.records).forEach((sId) => {
            const r = record.records[sId];
            map[sId] = r ? (r.status === "Present" || r.isPresent === true) : false;
          });
          setPresentMap(map);
        } else {
          setPresentMap({});
        }
        setLoadingAttendance(false);
      }
    );

    return () => {
      isMounted = false;
      if (typeof unsubscribe === "function") {
        unsubscribe();
      }
    };
  }, [selectedChapter, selectedDate]);

  // Handle Date Navigation with strict Future Date Restriction
  const handlePrevDay = () => {
    const d = new Date(selectedDate);
    d.setDate(d.getDate() - 1);
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    setSelectedDate(`${year}-${month}-${day}`);
  };

  const handleNextDay = () => {
    const currentToday = getTodayStr();
    if (selectedDate >= currentToday) {
      showToast("Cannot view or mark attendance for future dates.");
      return;
    }
    const d = new Date(selectedDate);
    d.setDate(d.getDate() + 1);
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    const nextStr = `${year}-${month}-${day}`;
    if (nextStr <= currentToday) {
      setSelectedDate(nextStr);
    } else {
      setSelectedDate(currentToday);
    }
  };

  const handleDateChange = (val) => {
    const currentToday = getTodayStr();
    if (val > currentToday) {
      showToast("Attendance cannot be selected or recorded for future dates.");
      setSelectedDate(currentToday);
    } else {
      setSelectedDate(val);
    }
  };

  // Toggle student present / absent state
  const handleTogglePresent = (studentId) => {
    if (selectedDate > getTodayStr()) {
      showToast("Attendance cannot be modified for future dates.");
      return;
    }
    setPresentMap((prev) => ({
      ...prev,
      [studentId]: !prev[studentId]
    }));
  };

  // Select all as present or clear all
  const handleSelectAll = (presentState) => {
    if (selectedDate > getTodayStr()) {
      showToast("Attendance cannot be modified for future dates.");
      return;
    }
    const map = {};
    chapterStudents.forEach((s) => {
      const sId = s.uid || s.id;
      map[sId] = presentState;
    });
    setPresentMap(map);
  };

  // Save Attendance to Firebase & Local Storage
  const handleSaveAttendance = async () => {
    const currentToday = getTodayStr();
    if (selectedDate > currentToday) {
      showToast("Attendance cannot be created or saved for future dates.");
      return;
    }

    if (chapterStudents.length === 0) {
      showToast("No registered students found for this chapter.");
      return;
    }

    setSavingAttendance(true);
    try {
      const records = {};
      const presentStudentIds = [];
      const absentStudentIds = [];

      chapterStudents.forEach((student, index) => {
        const sId = String(student.uid || student.id || student.email || `student_${index}`);
        const isPresent = Boolean(presentMap[sId]);
        const status = isPresent ? "Present" : "Absent";
        const studentName = String(student.fullName || student.name || student.email || "Student");

        records[sId] = {
          studentId: sId,
          studentName: studentName,
          status: status,
          isPresent: isPresent,
          chapter: selectedChapter || "Nedumangad"
        };

        if (isPresent) {
          presentStudentIds.push(sId);
        } else {
          absentStudentIds.push(sId);
        }
      });

      const payload = {
        chapter: selectedChapter,
        date: selectedDate,
        records: records,
        presentStudentIds: presentStudentIds,
        absentStudentIds: absentStudentIds,
        totalStudents: chapterStudents.length,
        presentCount: presentStudentIds.length,
        absentCount: absentStudentIds.length,
        markedBy: currentUser?.fullName || currentUser?.email || "Trainer"
      };

      const wasEditing = isEditing;
      await attendanceService.saveAttendance(payload);

      setAttendanceRecord(payload);
      setIsEditing(false);
      showToast(wasEditing ? "Attendance updated" : "Attendance saved");
    } catch (err) {
      console.error("Attendance Firebase error:", err);
      showToast("Attendance save failed");
    } finally {
      setSavingAttendance(false);
    }
  };

  // Helper for human readable date string
  const formatDateReadable = (dateStr) => {
    if (!dateStr) return "";
    try {
      const parts = dateStr.split("-");
      if (parts.length !== 3) return dateStr;
      const year = parseInt(parts[0], 10);
      const month = parseInt(parts[1], 10) - 1;
      const day = parseInt(parts[2], 10);
      const dateObj = new Date(year, month, day);
      const months = [
        "January", "February", "March", "April", "May", "June",
        "July", "August", "September", "October", "November", "December"
      ];
      const dayFormatted = String(day).padStart(2, "0");
      return `${dayFormatted} ${months[dateObj.getMonth()]} ${dateObj.getFullYear()}`;
    } catch (e) {
      return dateStr;
    }
  };

  const isAttendanceMarked = Boolean(attendanceRecord && attendanceRecord.records);
  const totalCount = chapterStudents.length;
  const isFutureDate = selectedDate > getTodayStr();
  const isToday = selectedDate === getTodayStr();

  let presentCount = 0;
  let absentCount = 0;

  if (isAttendanceMarked && !isEditing) {
    presentCount = attendanceRecord.presentCount !== undefined ? attendanceRecord.presentCount : 0;
    absentCount = attendanceRecord.absentCount !== undefined ? attendanceRecord.absentCount : (totalCount - presentCount);
  } else {
    chapterStudents.forEach((s) => {
      const sId = s.uid || s.id;
      if (presentMap[sId]) {
        presentCount++;
      } else {
        absentCount++;
      }
    });
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "8px", width: "100%", maxWidth: "840px", margin: "0 auto", boxSizing: "border-box" }}>
      
      {/* REUSABLE COMPACT BACK BUTTON */}
      <BackButton onClick={onBack} />

      {/* PAGE HEADING & COMPACT DESCRIPTION */}
      <div style={{ marginTop: "-2px", marginBottom: "2px" }}>
        <h1
          style={{
            fontSize: "1.65rem",
            margin: 0,
            fontFamily: "'Outfit', 'Inter', system-ui, sans-serif",
            fontWeight: "800",
            color: "#0a3d25",
            lineHeight: 1.15,
            whiteSpace: "nowrap"
          }}
        >
          Class Attendance
        </h1>
        <p style={{ color: "#64748b", margin: "2px 0 0 0", fontSize: "0.85rem", lineHeight: 1.35 }}>
          Track and mark daily attendance records by chapter.
        </p>
      </div>

      {/* CARD 1: SELECT CHAPTER & DATE CONTROLS */}
      <div
        style={{
          background: "#ffffff",
          borderRadius: "20px",
          padding: "16px 18px",
          boxShadow: "0 2px 12px rgba(0, 0, 0, 0.03)",
          display: "flex",
          flexDirection: "column",
          gap: "12px",
          border: "1px solid #edf2ee"
        }}
      >
        {/* CHAPTER SELECTION HEADER & BUTTONS */}
        <div>
          <span style={{ fontSize: "0.70rem", fontWeight: 700, color: "#64748b", textTransform: "uppercase", letterSpacing: "0.6px", display: "block", marginBottom: "6px" }}>
            SELECT CHAPTER:
          </span>
          <div style={{ display: "flex", gap: "10px", width: "100%" }}>
            {["Mundela", "Nedumangad"].map((chapterName) => {
              const isSelected = selectedChapter === chapterName;
              return (
                <button
                  key={chapterName}
                  onClick={() => setSelectedChapter(chapterName)}
                  style={{
                    flex: 1,
                    padding: "9px 12px",
                    borderRadius: "14px",
                    border: isSelected ? "none" : "1px solid #e2e8f0",
                    background: isSelected ? "#0a3d25" : "#ffffff",
                    color: isSelected ? "#ffffff" : "#0a3d25",
                    fontWeight: 700,
                    fontSize: "0.88rem",
                    cursor: "pointer",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: "6px",
                    transition: "all 0.2s ease"
                  }}
                >
                  <MapPin size={15} style={{ color: isSelected ? "#ff6b6b" : "#ff5252" }} />
                  <span>{chapterName}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* DATE SELECTOR ROW WITH STRICT FUTURE DATE RESTRICTION */}
        <div style={{ display: "flex", alignItems: "center", gap: "8px", width: "100%" }}>
          <button
            onClick={handlePrevDay}
            style={{
              background: "#ffffff",
              border: "1px solid #e2e8f0",
              borderRadius: "12px",
              width: "40px",
              height: "40px",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              cursor: "pointer",
              color: "#0a3d25",
              flexShrink: 0
            }}
            aria-label="Previous Day"
          >
            <ChevronLeft size={18} />
          </button>

          <div 
            style={{
              flex: 1,
              position: "relative",
              display: "flex",
              alignItems: "center",
              background: "#ffffff",
              border: "1px solid #e2e8f0",
              borderRadius: "12px",
              height: "40px",
              padding: "0 12px"
            }}
          >
            <CalendarIcon size={16} style={{ color: "#0a3d25", marginRight: "8px", flexShrink: 0 }} />
            <input
              type="date"
              value={selectedDate}
              max={getTodayStr()}
              onChange={(e) => handleDateChange(e.target.value)}
              style={{
                width: "100%",
                border: "none",
                background: "transparent",
                fontSize: "0.88rem",
                fontWeight: 700,
                color: "#0a3d25",
                outline: "none",
                fontFamily: "inherit",
                cursor: "pointer"
              }}
            />
          </div>

          <button
            onClick={handleNextDay}
            disabled={selectedDate >= getTodayStr()}
            style={{
              background: "#ffffff",
              border: "1px solid #e2e8f0",
              borderRadius: "12px",
              width: "40px",
              height: "40px",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              cursor: selectedDate >= getTodayStr() ? "not-allowed" : "pointer",
              color: selectedDate >= getTodayStr() ? "#cbd5e1" : "#0a3d25",
              opacity: selectedDate >= getTodayStr() ? 0.4 : 1,
              flexShrink: 0
            }}
            aria-label="Next Day"
          >
            <ChevronRight size={18} />
          </button>
        </div>
      </div>

      {/* CARD 2: CHAPTER CLASS ATTENDANCE SUMMARY CARD */}
      <div 
        style={{
          background: "#ffffff",
          borderRadius: "20px",
          padding: "16px 18px",
          boxShadow: "0 2px 12px rgba(0, 0, 0, 0.03)",
          display: "flex",
          flexDirection: "column",
          gap: "12px",
          border: "1px solid #edf2ee"
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "10px" }}>
          <div>
            <h2 style={{ fontSize: "1.10rem", fontWeight: 800, color: "#0a3d25", margin: 0, fontFamily: "'Outfit', system-ui, sans-serif" }}>
              {selectedChapter} Class Attendance
            </h2>
            <div style={{ display: "flex", alignItems: "center", gap: "6px", marginTop: "2px" }}>
              <span style={{ fontSize: "0.80rem", color: "#64748b", fontWeight: 600 }}>
                📅 {formatDateReadable(selectedDate)}
              </span>
            </div>
          </div>

          {!isFutureDate && (
            <button
              onClick={() => {
                const map = {};
                if (attendanceRecord && attendanceRecord.records) {
                  Object.keys(attendanceRecord.records).forEach((sId) => {
                    map[sId] = attendanceRecord.records[sId]?.status === "Present";
                  });
                } else {
                  chapterStudents.forEach((s) => {
                    const sId = s.uid || s.id;
                    map[sId] = presentMap[sId] !== undefined ? presentMap[sId] : true;
                  });
                }
                setPresentMap(map);
                setIsEditing(true);
              }}
              style={{
                padding: "6px 14px",
                fontSize: "0.78rem",
                fontWeight: 700,
                borderRadius: "16px",
                background: "#e2f7eb",
                color: "#0a3d25",
                border: "none",
                cursor: "pointer",
                whiteSpace: "nowrap"
              }}
            >
              Edit Attendance
            </button>
          )}
        </div>

        {/* COMPACT 3 STAT CARDS IN ONE ROW */}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "12px", width: "100%" }}>
          {/* Card 1: Total */}
          <div
            style={{
              background: "#f0f4ff",
              borderRadius: "14px",
              padding: "8px 4px",
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              textAlign: "center"
            }}
          >
            <Users size={16} style={{ color: "#3b82f6", marginBottom: "2px" }} />
            <div style={{ fontSize: "1.10rem", fontWeight: 800, color: "#1e3a8a", lineHeight: 1.1 }}>
              {totalCount}
            </div>
            <span style={{ fontSize: "0.68rem", fontWeight: 600, color: "#64748b", marginTop: "2px" }}>
              Total
            </span>
          </div>

          {/* Card 2: Present */}
          <div
            style={{
              background: "#e8f8ee",
              borderRadius: "14px",
              padding: "8px 4px",
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              textAlign: "center"
            }}
          >
            <CheckCircle2 size={16} style={{ color: "#16a34a", marginBottom: "2px" }} />
            <div style={{ fontSize: "1.10rem", fontWeight: 800, color: "#15803d", lineHeight: 1.1 }}>
              {presentCount}
            </div>
            <span style={{ fontSize: "0.68rem", fontWeight: 600, color: "#166534", marginTop: "2px" }}>
              Present
            </span>
          </div>

          {/* Card 3: Absent */}
          <div
            style={{
              background: "#fdeef0",
              borderRadius: "14px",
              padding: "8px 4px",
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              textAlign: "center"
            }}
          >
            <XCircle size={16} style={{ color: "#dc2626", marginBottom: "2px" }} />
            <div style={{ fontSize: "1.10rem", fontWeight: 800, color: "#991b1b", lineHeight: 1.1 }}>
              {absentCount}
            </div>
            <span style={{ fontSize: "0.68rem", fontWeight: 600, color: "#991b1b", marginTop: "2px" }}>
              Absent
            </span>
          </div>
        </div>
      </div>

      {/* CARD 3: REGISTERED STUDENTS LIST (RESPONSIVE WITH NO BADGE OVERFLOW) */}
      <div 
        style={{
          background: "#ffffff",
          borderRadius: "20px",
          padding: "16px 18px",
          boxShadow: "0 2px 12px rgba(0, 0, 0, 0.03)",
          display: "flex",
          flexDirection: "column",
          gap: "12px",
          border: "1px solid #edf2ee"
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <h3 style={{ fontSize: "1.00rem", fontWeight: 800, color: "#0a3d25", margin: 0, fontFamily: "'Outfit', system-ui, sans-serif" }}>
            Registered Students - {selectedChapter} ({chapterStudents.length})
          </h3>

          {isEditing && !isFutureDate && (
            <div style={{ display: "flex", gap: "6px" }}>
              <button
                type="button"
                onClick={() => handleSelectAll(true)}
                style={{
                  padding: "4px 8px",
                  borderRadius: "6px",
                  border: "none",
                  background: "#e8f8ee",
                  fontSize: "0.72rem",
                  fontWeight: 700,
                  color: "#15803d",
                  cursor: "pointer"
                }}
              >
                All Present
              </button>
              <button
                type="button"
                onClick={() => handleSelectAll(false)}
                style={{
                  padding: "4px 8px",
                  borderRadius: "6px",
                  border: "none",
                  background: "#fdeef0",
                  fontSize: "0.72rem",
                  fontWeight: 700,
                  color: "#dc2626",
                  cursor: "pointer"
                }}
              >
                All Absent
              </button>
            </div>
          )}
        </div>

        {chapterStudents.length === 0 ? (
          <div style={{ padding: "24px 16px", textAlign: "center" }}>
            <Users size={28} style={{ color: "#cbd5e1", marginBottom: "6px" }} />
            <p style={{ fontSize: "0.85rem", color: "#64748b", fontWeight: 600, margin: 0 }}>
              No registered students found under {selectedChapter} chapter.
            </p>
          </div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
            {chapterStudents.map((student, idx) => {
              const sId = student.uid || student.id;

              let isPresent = false;
              if (isAttendanceMarked && !isEditing) {
                const rec = attendanceRecord.records?.[sId];
                isPresent = rec ? rec.status === "Present" : Boolean(presentMap[sId]);
              } else {
                isPresent = Boolean(presentMap[sId]);
              }

              return (
                <div
                  key={sId || idx}
                  onClick={() => {
                    if ((!isAttendanceMarked || isEditing) && !isFutureDate) {
                      handleTogglePresent(sId);
                    }
                  }}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    padding: "10px 16px",
                    borderRadius: "14px",
                    border: "1px solid #edf2ee",
                    background: "#ffffff",
                    cursor: ((!isAttendanceMarked || isEditing) && !isFutureDate) ? "pointer" : "default",
                    transition: "all 0.2s ease",
                    boxSizing: "border-box",
                    width: "100%",
                    overflow: "hidden"
                  }}
                >
                  {/* Left info: Checkbox, Name, Email, Chapter */}
                  <div style={{ display: "flex", alignItems: "center", gap: "10px", flex: "1 1 auto", minWidth: 0, paddingRight: "6px" }}>
                    <input
                      type="checkbox"
                      checked={isPresent}
                      disabled={(isAttendanceMarked && !isEditing) || isFutureDate}
                      onChange={() => handleTogglePresent(sId)}
                      onClick={(e) => e.stopPropagation()}
                      style={{
                        width: "18px",
                        height: "18px",
                        accentColor: "#0a3d25",
                        cursor: ((!isAttendanceMarked || isEditing) && !isFutureDate) ? "pointer" : "default",
                        flexShrink: 0
                      }}
                    />

                    <div style={{ minWidth: 0, flex: 1 }}>
                      <strong style={{ fontSize: "0.88rem", color: "#0a3d25", display: "block", fontWeight: 700, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                        {student.fullName || student.name || student.email || "Student"}
                      </strong>
                      <div style={{ fontSize: "0.74rem", color: "#64748b", display: "flex", alignItems: "center", gap: "4px", marginTop: "2px", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                        <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{student.email}</span>
                        <span style={{ flexShrink: 0 }}>•</span>
                        <span style={{ display: "inline-flex", alignItems: "center", gap: "2px", flexShrink: 0 }}>
                          <MapPin size={11} style={{ color: "#ff5252" }} /> {selectedChapter}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Right Status Pill Badge - ALWAYS INSIDE CARD */}
                  <div style={{ flexShrink: 0, marginLeft: "4px" }}>
                    {isPresent ? (
                      <span
                        style={{
                          background: "#e8f8ee",
                          color: "#15803d",
                          padding: "3px 8px",
                          borderRadius: "14px",
                          fontSize: "0.72rem",
                          fontWeight: 700,
                          display: "inline-flex",
                          alignItems: "center",
                          gap: "3px",
                          whiteSpace: "nowrap"
                        }}
                      >
                        <UserCheck size={12} /> Present
                      </span>
                    ) : (
                      <span
                        style={{
                          background: "#fdeef0",
                          color: "#dc2626",
                          padding: "3px 8px",
                          borderRadius: "14px",
                          fontSize: "0.72rem",
                          fontWeight: 700,
                          display: "inline-flex",
                          alignItems: "center",
                          gap: "3px",
                          whiteSpace: "nowrap"
                        }}
                      >
                        <UserX size={12} /> Absent
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* BOTTOM SAVE ATTENDANCE BUTTON */}
        {(!isAttendanceMarked || isEditing) && chapterStudents.length > 0 && !isFutureDate && (
          <div style={{ marginTop: "10px", paddingTop: "10px", borderTop: "1px solid #edf2ee", display: "flex", justifyContent: "flex-end", gap: "10px" }}>
            {isEditing && (
              <button
                type="button"
                onClick={() => setIsEditing(false)}
                style={{
                  padding: "8px 14px",
                  borderRadius: "12px",
                  border: "1px solid #e2e8f0",
                  background: "#ffffff",
                  color: "#64748b",
                  fontWeight: 700,
                  fontSize: "0.82rem",
                  cursor: "pointer"
                }}
              >
                Cancel
              </button>
            )}

            <button
              type="button"
              onClick={handleSaveAttendance}
              disabled={savingAttendance}
              style={{
                padding: "8px 20px",
                fontSize: "0.88rem",
                fontWeight: 700,
                background: "#0a3d25",
                color: "#ffffff",
                border: "none",
                borderRadius: "12px",
                display: "inline-flex",
                alignItems: "center",
                gap: "6px",
                cursor: "pointer",
                boxShadow: "0 2px 8px rgba(10, 61, 37, 0.2)"
              }}
            >
              <Save size={15} />
              <span>{savingAttendance ? "Saving..." : isEditing ? "Update Attendance" : "Mark Attendance"}</span>
            </button>
          </div>
        )}
      </div>

    </div>
  );
};

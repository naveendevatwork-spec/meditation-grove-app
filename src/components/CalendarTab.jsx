import React, { useState } from "react";
import { 
  ChevronLeft, 
  ChevronRight, 
  CheckCircle2, 
  XCircle, 
  Calendar as CalendarIcon,
  Clock,
  Dumbbell,
  AlertCircle
} from "lucide-react";

export const CalendarTab = ({ workouts = [], history = [], profile = {} }) => {
  // Dynamically default to current system date
  const now = new Date();
  const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;

  const [currentDate, setCurrentDate] = useState(now);
  const [selectedDateStr, setSelectedDateStr] = useState(todayStr);

  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();

  const monthNames = [
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December"
  ];

  // Helper values to count days in month
  const getDaysInMonth = (y, m) => new Date(y, m + 1, 0).getDate();
  const getFirstDayOfMonth = (y, m) => new Date(y, m, 1).getDay();

  const daysInMonth = getDaysInMonth(year, month);
  const firstDay = getFirstDayOfMonth(year, month);

  // Month navigation
  const prevMonth = () => {
    setCurrentDate(new Date(year, month - 1, 1));
  };
  const nextMonth = () => {
    setCurrentDate(new Date(year, month + 1, 1));
  };

  // Render Grid Cells
  const calendarCells = [];
  for (let i = 0; i < firstDay; i++) {
    calendarCells.push(null);
  }
  for (let d = 1; d <= daysInMonth; d++) {
    calendarCells.push(d);
  }

  // Determine workout status for a specific date (YYYY-MM-DD)
  const getDateStatus = (dateStr) => {
    const dailyWorkouts = workouts.filter(w => {
      const assigned = w.dateAssigned || w.startDate || (w.createdAt ? w.createdAt.split("T")[0] : null);
      const due = w.dueDate;
      const completedOn = w.dateCompleted || (w.completedAt ? w.completedAt.split("T")[0] : null);
      return assigned === dateStr || due === dateStr || completedOn === dateStr;
    });

    let hasCompleted = false;
    let hasMissed = false;

    if (dailyWorkouts.length > 0) {
      const isAnyCompleted = dailyWorkouts.some(w => w.completed || w.status === "completed");
      if (isAnyCompleted) {
        hasCompleted = true;
      } else {
        // If date has passed and workout is not completed -> Missed
        if (dateStr < todayStr) {
          hasMissed = true;
        }
      }
    }

    return { hasCompleted, hasMissed, dailyWorkouts };
  };

  // Get daily workout history entries for the selected date
  const getSelectedDateWorkouts = () => {
    return workouts.filter(w => {
      const assigned = w.dateAssigned || w.startDate || (w.createdAt ? w.createdAt.split("T")[0] : null);
      const due = w.dueDate;
      const completedOn = w.dateCompleted || (w.completedAt ? w.completedAt.split("T")[0] : null);
      return assigned === selectedDateStr || due === selectedDateStr || completedOn === selectedDateStr;
    });
  };

  const selectedWorkouts = getSelectedDateWorkouts();

  return (
    <div className="glass-card calendar-tab-card" style={{ padding: "20px" }}>
      <div className="calendar-header-row" style={headerRow}>
        <h2 style={{ fontSize: "1.3rem", display: "flex", alignItems: "center", gap: "8px", margin: 0, color: "#143e23", fontWeight: 800 }}>
          <CalendarIcon size={22} style={{ color: "#143e23" }} /> Routine Calendar
        </h2>
        <div style={navButtons}>
          <button onClick={prevMonth} style={iconBtn} aria-label="Previous Month"><ChevronLeft size={18} /></button>
          <span style={monthLabel}>{monthNames[month]} {year}</span>
          <button onClick={nextMonth} style={iconBtn} aria-label="Next Month"><ChevronRight size={18} /></button>
        </div>
      </div>

      {/* Weekdays names grid */}
      <div className="calendar-weekdays-grid" style={weekdaysGrid}>
        {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map(day => (
          <div key={day} style={weekdayHeader}>{day}</div>
        ))}
      </div>

      {/* Days grid */}
      <div className="calendar-days-grid" style={daysGrid}>
        {calendarCells.map((dayNum, cellIdx) => {
          if (dayNum === null) {
            return <div key={`empty-${cellIdx}`} className="calendar-empty-cell" style={emptyCell}></div>;
          }

          const dayStr = `${year}-${String(month + 1).padStart(2, "0")}-${String(dayNum).padStart(2, "0")}`;
          const isSelected = dayStr === selectedDateStr;
          const isToday = dayStr === todayStr;
          const status = getDateStatus(dayStr);

          return (
            <div
              key={`day-${dayNum}`}
              onClick={() => setSelectedDateStr(dayStr)}
              className={`calendar-day-cell ${isSelected ? "selected-day" : ""}`}
              style={{
                ...dayCell,
                background: isSelected ? "#143e23" : isToday ? "#f0fdf4" : "#ffffff",
                borderColor: isSelected ? "#143e23" : isToday ? "#86efac" : "#e2e8f0",
                color: isSelected ? "#ffffff" : "#0f172a"
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", width: "100%" }}>
                <span style={{ fontWeight: 700, fontSize: "0.9rem" }}>{dayNum}</span>
                {isToday && !isSelected && (
                  <span style={{ fontSize: "0.6rem", background: "#86efac", color: "#143e23", padding: "1px 4px", borderRadius: "4px", fontWeight: 700 }}>
                    Today
                  </span>
                )}
              </div>
              
              {/* Dot Indicators */}
              <div style={indicatorsRow}>
                {status.hasCompleted && (
                  <span style={{ ...completedDot, background: isSelected ? "#86efac" : "#2E7D32" }} title="Workout Completed"></span>
                )}
                {status.hasMissed && (
                  <span style={{ ...skippedDot, background: isSelected ? "#fca5a5" : "#C62828" }} title="Workout Missed"></span>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Selected day report detailed panel below - RESTRICTED TO DAILY WORKOUT HISTORY ONLY */}
      <div style={detailsBox}>
        <h3 style={{ fontSize: "1.05rem", borderBottom: "1.5px solid var(--border-color)", paddingBottom: "10px", marginBottom: "14px", color: "#143e23", fontWeight: 700, display: "flex", alignItems: "center", gap: "8px" }}>
          <Dumbbell size={18} style={{ color: "#143e23" }} /> Daily Workout History
        </h3>

        {selectedWorkouts.length === 0 ? (
          <p style={{ color: "var(--muted-text)", fontSize: "0.9rem", fontStyle: "italic", margin: "10px 0" }}>
            No assigned or completed workouts recorded for this date.
          </p>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
            {selectedWorkouts.map(w => {
              const isCompleted = w.completed || w.status === "completed";
              const isSkipped = w.skipped || w.status === "skipped";
              const isMissed = !isCompleted && !isSkipped && (w.dueDate ? w.dueDate < todayStr : selectedDateStr < todayStr);

              const totalReps = w.items?.reduce((acc, i) => acc + (parseInt(i.repetitions) || 0), 0) || w.repsPerformed || 10;
              const totalSets = w.items?.reduce((acc, i) => acc + (parseInt(i.sets) || 0), 0) || w.setsCompleted || 2;
              const totalDuration = w.items?.reduce((acc, i) => acc + (parseInt(i.duration) || 0), 0) || w.actualDuration || 15;
              const difficultyVal = w.feedback?.difficulty || w.perceivedDifficulty || w.difficulty || 3;

              return (
                <div key={w.id} style={activityRow}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "8px" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                      {isCompleted ? (
                        <CheckCircle2 size={18} style={{ color: "#2E7D32" }} />
                      ) : isMissed ? (
                        <XCircle size={18} style={{ color: "#C62828" }} />
                      ) : (
                        <Clock size={18} style={{ color: "#D97706" }} />
                      )}
                      <div>
                        <strong style={{ fontSize: "0.95rem", color: "#143e23" }}>{w.name}</strong>
                      </div>
                    </div>

                    <span style={{
                      fontSize: "0.78rem", fontWeight: 700, padding: "3px 10px", borderRadius: "12px",
                      background: isCompleted ? "#dcfce7" : isMissed ? "#fee2e2" : isSkipped ? "#f1f5f9" : "#fef3c7",
                      color: isCompleted ? "#15803d" : isMissed ? "#b91c1c" : isSkipped ? "#475569" : "#b45309"
                    }}>
                      {isCompleted ? "Completed ✔" : isMissed ? "Missed ❌" : isSkipped ? "Skipped ⏭" : "Assigned ⏳"}
                    </span>
                  </div>

                  <div style={{ marginTop: "4px", fontSize: "0.85rem", color: "#475569", display: "flex", gap: "16px", flexWrap: "wrap", alignItems: "center" }}>
                    <span>Reps: <strong>{totalReps}</strong></span>
                    <span>Sets: <strong>{totalSets}</strong></span>
                    <span>Duration: <strong>{totalDuration}m</strong></span>
                    {difficultyVal && <span>Difficulty: <strong>{difficultyVal}/5</strong></span>}
                  </div>

                  {w.notes && (
                    <div style={{ marginTop: "4px", fontSize: "0.8rem", color: "#64748b", fontStyle: "italic" }}>
                      Guidelines: {w.notes}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

// CSS Calendar styles
const headerRow = {
  display: "flex",
  justifyContent: "space-between",
  alignItems: "center",
  marginBottom: "20px"
};

const navButtons = {
  display: "flex",
  alignItems: "center",
  gap: "12px"
};

const iconBtn = {
  background: "none",
  border: "1.5px solid var(--border-color, #e2e8f0)",
  borderRadius: "50%",
  width: "36px",
  height: "36px",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  cursor: "pointer",
  color: "#143e23",
  transition: "all 0.2s ease"
};

const monthLabel = {
  fontWeight: 700,
  fontSize: "1.05rem",
  color: "#143e23",
  minWidth: "120px",
  textAlign: "center"
};

const weekdaysGrid = {
  display: "grid",
  gridTemplateColumns: "repeat(7, 1fr)",
  gap: "10px",
  marginBottom: "10px",
  textAlign: "center"
};

const weekdayHeader = {
  fontSize: "0.8rem",
  fontWeight: 700,
  textTransform: "uppercase",
  color: "#64748b"
};

const daysGrid = {
  display: "grid",
  gridTemplateColumns: "repeat(7, 1fr)",
  gap: "10px",
  marginBottom: "24px"
};

const emptyCell = {
  background: "transparent",
  border: "none",
  height: "64px"
};

const dayCell = {
  height: "64px",
  borderRadius: "12px",
  border: "1.5px solid",
  display: "flex",
  flexDirection: "column",
  justifyContent: "space-between",
  padding: "8px",
  cursor: "pointer",
  transition: "all 0.2s ease",
  position: "relative"
};

const indicatorsRow = {
  display: "flex",
  gap: "4px",
  justifyContent: "center",
  marginTop: "4px"
};

const completedDot = {
  width: "7px",
  height: "7px",
  borderRadius: "50%",
  background: "#2E7D32"
};

const skippedDot = {
  width: "7px",
  height: "7px",
  borderRadius: "50%",
  background: "#C62828"
};

const detailsBox = {
  marginTop: "24px",
  textAlign: "left"
};

const activityRow = {
  background: "#ffffff",
  padding: "16px 20px",
  borderRadius: "14px",
  border: "1.5px solid #e2e8f0",
  boxShadow: "0 2px 8px rgba(0, 0, 0, 0.03)",
  display: "flex",
  flexDirection: "column",
  gap: "10px"
};


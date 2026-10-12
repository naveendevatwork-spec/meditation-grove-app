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

  const goToToday = () => {
    setCurrentDate(new Date());
    setSelectedDateStr(todayStr);
  };

  const selectedWorkouts = getSelectedDateWorkouts();

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "20px", width: "100%" }}>
      {/* ROUTINE CALENDAR CARD */}
      <div 
        className="glass-card calendar-tab-card" 
        style={{ 
          background: "#ffffff", 
          borderRadius: "16px", 
          border: "1px solid #edf2ee", 
          padding: "12px 12px",
          boxShadow: "0 2px 10px rgba(0, 0, 0, 0.02)",
          width: "100%",
          boxSizing: "border-box"
        }}
      >
        {/* Header Row: Title on Left, Today Button on Right */}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "8px" }}>
          <h2 style={{ fontSize: "1.1rem", display: "flex", alignItems: "center", gap: "6px", margin: 0, color: "#0a3d25", fontWeight: 700, fontFamily: "'Playfair Display', serif" }}>
            <CalendarIcon size={18} style={{ color: "#0a3d25" }} /> Routine Calendar
          </h2>
          <button 
            onClick={goToToday} 
            style={{
              background: "#e8f8ee",
              color: "#0a3d25",
              border: "none",
              borderRadius: "16px",
              padding: "4px 14px",
              fontSize: "0.78rem",
              fontWeight: 700,
              cursor: "pointer",
              transition: "all 0.2s ease"
            }}
          >
            Today
          </button>
        </div>

        {/* Month Navigation Row: < Month Year > */}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "10px" }}>
          <button 
            onClick={prevMonth} 
            style={{
              background: "#ffffff",
              border: "1px solid #e2e8f0",
              borderRadius: "50%",
              width: "32px",
              height: "32px",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              cursor: "pointer",
              color: "#0a3d25"
            }}
            aria-label="Previous Month"
          >
            <ChevronLeft size={16} />
          </button>
          
          <span style={{ fontWeight: 700, fontSize: "1rem", color: "#0a3d25" }}>
            {monthNames[month]} {year}
          </span>
          
          <button 
            onClick={nextMonth} 
            style={{
              background: "#ffffff",
              border: "1px solid #e2e8f0",
              borderRadius: "50%",
              width: "32px",
              height: "32px",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              cursor: "pointer",
              color: "#0a3d25"
            }}
            aria-label="Next Month"
          >
            <ChevronRight size={16} />
          </button>
        </div>

        {/* Weekday Names Header Grid (7 equal columns) */}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(7, minmax(0, 1fr))", gap: "4px", marginBottom: "6px", textAlign: "center" }}>
          {["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"].map(day => (
            <div key={day} style={{ fontSize: "0.7rem", fontWeight: 700, textTransform: "uppercase", color: "#64748b" }}>
              {day}
            </div>
          ))}
        </div>

        {/* Days Grid (7 equal columns) */}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(7, minmax(0, 1fr))", gap: "4px" }}>
          {calendarCells.map((dayNum, cellIdx) => {
            if (dayNum === null) {
              return (
                <div 
                  key={`empty-${cellIdx}`} 
                  style={{ 
                    height: "38px", 
                    background: "#f8faf9", 
                    borderRadius: "10px", 
                    border: "1px solid #f1f5f9" 
                  }} 
                />
              );
            }

            const dayStr = `${year}-${String(month + 1).padStart(2, "0")}-${String(dayNum).padStart(2, "0")}`;
            const isSelected = dayStr === selectedDateStr;
            const isToday = dayStr === todayStr;
            const status = getDateStatus(dayStr);

            return (
              <div
                key={`day-${dayNum}`}
                onClick={() => setSelectedDateStr(dayStr)}
                style={{
                  height: "38px",
                  borderRadius: "10px",
                  border: isSelected ? "1px solid #0a3d25" : isToday ? "1.5px solid #4ade80" : "1px solid #e2e8f0",
                  background: isSelected ? "#0a3d25" : isToday ? "#f0fdf4" : "#ffffff",
                  color: isSelected ? "#ffffff" : "#0f172a",
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  justifyContent: "center",
                  cursor: "pointer",
                  fontWeight: isSelected ? 700 : 500,
                  fontSize: "0.88rem",
                  position: "relative",
                  transition: "all 0.15s ease"
                }}
              >
                <span>{dayNum}</span>

                {/* Status Dot Indicators */}
                {(status.hasCompleted || status.hasMissed) && (
                  <div style={{ display: "flex", gap: "3px", position: "absolute", bottom: "3px" }}>
                    {status.hasCompleted && (
                      <span style={{ width: "5px", height: "5px", borderRadius: "50%", background: isSelected ? "#86efac" : "#22c55e" }} />
                    )}
                    {status.hasMissed && (
                      <span style={{ width: "5px", height: "5px", borderRadius: "50%", background: isSelected ? "#fca5a5" : "#ef4444" }} />
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* DAILY WORKOUT HISTORY SECTION HEADING */}
      <div style={{ marginTop: "4px" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "10px", width: "100%" }}>
          <Dumbbell size={20} style={{ color: "#0a3d25", flexShrink: 0 }} />
          <h3 style={{ fontSize: "1.15rem", fontWeight: 700, color: "#0a3d25", margin: 0, fontFamily: "'Playfair Display', serif", whiteSpace: "nowrap" }}>
            Daily Workout History
          </h3>
          <div style={{ flex: 1, height: "1px", background: "#e2e8f0", marginLeft: "6px" }} />
        </div>

        {/* Selected date workout cards if any exist */}
        {selectedWorkouts.length > 0 && (
          <div style={{ display: "flex", flexDirection: "column", gap: "10px", marginTop: "14px" }}>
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


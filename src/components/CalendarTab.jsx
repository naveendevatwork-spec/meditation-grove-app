import React, { useState } from "react";
import { 
  ChevronLeft, 
  ChevronRight, 
  CheckCircle2, 
  XCircle, 
  Smile, 
  Calendar as CalendarIcon,
  Sparkles
} from "lucide-react";

export const CalendarTab = ({ workouts = [], history = [], profile = {} }) => {
  const [currentDate, setCurrentDate] = useState(new Date("2026-08-07")); // Keep synced to user locale time anchor
  const [selectedDateStr, setSelectedDateStr] = useState("2026-08-07");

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
  // Empty paddings
  for (let i = 0; i < firstDay; i++) {
    calendarCells.push(null);
  }
  // Days of month
  for (let d = 1; d <= daysInMonth; d++) {
    calendarCells.push(d);
  }

  // Get status tags for a specific date is "YYYY-MM-DD"
  const getDateStatus = (dateStr) => {
    const dailyWorkout = workouts.find(w => w.dateAssigned === dateStr);
    
    // Check meditation log or positive events recorded
    const rawHistoryLogs = profile?.happinessHistoryLogs || [];
    const hasMeditation = rawHistoryLogs.some(log => log.date === dateStr && log.event?.toLowerCase().includes("meditation")) ||
                          (history.find(h => h.date === dateStr)?.activeMinutes >= 8); // assume high minutes have meditation
    
    let hasCompleted = false;
    let hasSkipped = false;

    if (dailyWorkout) {
      if (dailyWorkout.completed) hasCompleted = true;
      else {
        // If it's a past date and not completed, mark as skipped
        const todayStr = new Date().toISOString().split("T")[0];
        if (dateStr < todayStr) {
          hasSkipped = true;
        }
      }
    }

    return { hasCompleted, hasSkipped, hasMeditation };
  };

  // Get details text when selecting a date
  const getSelectedDateDetails = () => {
    const dailyWorkout = workouts.find(w => w.dateAssigned === selectedDateStr);
    const dayHist = history.find(h => h.date === selectedDateStr);
    const rawHistoryLogs = (profile?.happinessHistoryLogs || []).filter(log => log.date === selectedDateStr);

    return {
      workout: dailyWorkout,
      history: dayHist,
      logs: rawHistoryLogs
    };
  };

  const details = getSelectedDateDetails();

  return (
    <div className="glass-card calendar-tab-card" style={{ padding: "20px" }}>
      <div className="calendar-header-row" style={headerRow}>
        <h2 style={{ fontSize: "1.3rem", display: "flex", alignItems: "center", gap: "8px", margin: 0, color: "#143e23" }}>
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
          const status = getDateStatus(dayStr);

          return (
            <div
              key={`day-${dayNum}`}
              onClick={() => setSelectedDateStr(dayStr)}
              className={`calendar-day-cell ${isSelected ? "selected-day" : ""}`}
              style={{
                ...dayCell,
                background: isSelected ? "#143e23" : "#ffffff",
                borderColor: isSelected ? "#143e23" : "#e2e8f0",
                color: isSelected ? "#ffffff" : "#0f172a"
              }}
            >
              <span style={{ fontWeight: 700, fontSize: "0.9rem" }}>{dayNum}</span>
              
              {/* Dot Indicators */}
              <div style={indicatorsRow}>
                {status.hasCompleted && <span style={{ ...completedDot, background: isSelected ? "#86efac" : "#2E7D32" }} title="Workout Completed"></span>}
                {status.hasSkipped && <span style={{ ...skippedDot, background: isSelected ? "#fca5a5" : "#C62828" }} title="Workout Skipped"></span>}
                {status.hasMeditation && <span style={{ ...meditationDot, background: isSelected ? "#7dd3fc" : "#0288D1" }} title="Meditation Logged"></span>}
              </div>
            </div>
          );
        })}
      </div>

      {/* Selected day report detailed panel below */}
      <div style={detailsBox}>
        <h3 style={{ fontSize: "1.1rem", borderBottom: "1.5px solid var(--border-color)", paddingBottom: "10px", marginBottom: "12px", color: "var(--primary-hover)" }}>
          Acupressure & Activity Details: {selectedDateStr}
        </h3>

        {!details.workout && !details.history && details.logs.length === 0 ? (
          <p style={{ color: "var(--muted-text)", fontSize: "0.9rem", fontStyle: "italic" }}>
            No wellness activities, biometrics or workout feedback entries found for this date.
          </p>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
            {details.workout && (
              <div style={activityRow}>
                <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                  {details.workout.completed ? (
                    <CheckCircle2 size={18} style={{ color: "#2E7D32" }} />
                  ) : (
                    <XCircle size={18} style={{ color: "#C62828" }} />
                  )}
                  <strong>Workout: {details.workout.name}</strong>
                </div>
                <div style={{ paddingLeft: "26px", fontSize: "0.85rem", color: "var(--muted-text)" }}>
                  Completion Status: {details.workout.completionPercentage}% Done | 
                  Items: {details.workout.items?.length || 0} poses
                </div>
              </div>
            )}

            {details.history && (
              <div style={activityRow}>
                <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                  <Sparkles size={18} style={{ color: "var(--accent-color)" }} />
                  <strong>Biometrics Logged: {details.history.weight} kg</strong>
                </div>
                <div style={{ paddingLeft: "26px", fontSize: "0.85rem", color: "var(--muted-text)" }}>
                  Body Weight: {details.history.weight} kg | BMI Value: {details.history.bmi} | 
                  Active Practice Mins: {details.history.activeMinutes || 0} mins
                </div>
              </div>
            )}

            {details.logs.length > 0 && (
              <div style={activityRow}>
                <strong>Score Events & Mood factors logged:</strong>
                <ul style={{ paddingLeft: "20px", marginTop: "5px", display: "flex", flexDirection: "column", gap: "4px" }}>
                  {details.logs.map((log, index) => (
                    <li key={index} style={{ fontSize: "0.86rem", color: "var(--muted-text)" }}>
                      <span style={{ fontWeight: 600, color: "var(--primary-hover)" }}>
                        {log.change >= 0 ? `+${log.change}%` : `${log.change}%`}
                      </span>
                      {": "} {log.event} (End balance: {log.newScore}%)
                    </li>
                  ))}
                </ul>
              </div>
            )}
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
  border: "1.5px solid var(--border-color)",
  borderRadius: "50%",
  width: "36px",
  height: "36px",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  cursor: "pointer",
  color: "var(--primary-color)",
  transition: "var(--transition)"
};

const monthLabel = {
  fontWeight: 700,
  fontSize: "1.05rem",
  color: "var(--primary-hover)",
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
  color: "var(--muted-text)"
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
  transition: "var(--transition)",
  position: "relative"
};

const indicatorsRow = {
  display: "flex",
  gap: "3.5px",
  justifyContent: "center",
  marginTop: "4px"
};

const completedDot = {
  width: "6px",
  height: "6px",
  borderRadius: "50%",
  background: "#2E7D32"
};

const skippedDot = {
  width: "6px",
  height: "6px",
  borderRadius: "50%",
  background: "#C62828"
};

const meditationDot = {
  width: "6px",
  height: "6px",
  borderRadius: "50%",
  background: "#0288D1"
};

const detailsBox = {
  background: "var(--accent-light)",
  borderRadius: "12px",
  border: "1.5px solid var(--border-color)",
  padding: "20px",
  textAlign: "left"
};

const activityRow = {
  background: "var(--white)",
  padding: "12px 16px",
  borderRadius: "8px",
  border: "1px solid var(--border-color)",
  display: "flex",
  flexDirection: "column",
  gap: "4px"
};

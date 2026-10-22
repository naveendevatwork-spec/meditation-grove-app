import React, { useState, useEffect, useMemo, useRef, useCallback } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { dataService } from "../services/dataService";
import { BackButton } from "../components/BackButton";
import {
  planService,
  genId,
  getLocalTodayStr,
  getDateRange,
  formatDisplayDate,
  formatShortDisplayDate,
  formatCompactRange,
  resolveTargetType,
  resolveTargetValue,
  getExerciseTargetDisplay,
  formatSetsDisplay,
  formatExerciseSummary,
  isStudentInChapter,
  getAssignedExercisesForDate,
  isExerciseEffectiveOnDate
} from "../services/workoutPlanService";
import {
  Plus,
  Trash2,
  CalendarCheck,
  ClipboardList,
  Calendar,
  User,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Check,
  Edit2,
  Search,
  X,
  Lock,
  AlertCircle,
  CheckCircle2,
  Clock
} from "lucide-react";

export { planService };

// ─── Design Tokens & Styles Matching White Application Theme ─────────────────

const S = {
  pageWrap: {
    fontFamily: "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
    background: "#f8faf9",
    minHeight: "100vh",
    color: "#1e293b",
    paddingBottom: "50px",
    boxSizing: "border-box"
  },
  topSection: {
    maxWidth: "800px",
    margin: "0 auto",
    padding: "12px 16px 0 16px",
    boxSizing: "border-box"
  },
  headerTitle: {
    fontSize: "clamp(1.4rem, 4.5vw, 1.75rem)",
    fontWeight: 800,
    color: "#143e23",
    margin: "8px 0 16px 0",
    lineHeight: 1.2,
    fontFamily: "'Outfit', 'Inter', system-ui, sans-serif"
  },
  headerSub: {
    fontSize: "0.86rem",
    color: "#64748b",
    margin: 0,
    fontWeight: 500
  },
  tabRow: {
    display: "grid",
    gridTemplateColumns: "repeat(3, 1fr)",
    gap: "8px",
    padding: "0 16px 12px 16px",
    maxWidth: "800px",
    margin: "0 auto",
    width: "100%",
    boxSizing: "border-box"
  },
  tab: (active) => ({
    padding: "10px 4px",
    borderRadius: "14px",
    border: active ? "1.5px solid #15803d" : "1.5px solid #e2e8f0",
    background: active ? "#e2f1e7" : "#ffffff",
    color: active ? "#143e23" : "#475569",
    fontWeight: 700,
    fontSize: "0.82rem",
    cursor: "pointer",
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    gap: "5px",
    transition: "all 0.15s ease",
    textAlign: "center",
    lineHeight: 1.2,
    minHeight: "62px",
    boxShadow: active ? "0 2px 8px rgba(21,128,61,0.14)" : "0 1px 3px rgba(0,0,0,0.02)"
  }),
  content: {
    padding: "4px 16px 30px 16px",
    maxWidth: "800px",
    margin: "0 auto",
    display: "flex",
    flexDirection: "column",
    gap: "14px",
    boxSizing: "border-box"
  },
  card: {
    background: "#ffffff",
    borderRadius: "16px",
    padding: "18px 16px",
    border: "1.5px solid #e2e8f0",
    boxShadow: "0 2px 8px rgba(0,0,0,0.02)",
    boxSizing: "border-box"
  },
  cardTitle: {
    fontSize: "1.25rem",
    fontWeight: 800,
    color: "#143e23",
    margin: "0 0 16px 0",
    fontFamily: "'Outfit', 'Inter', system-ui, sans-serif"
  },
  label: {
    fontSize: "0.86rem",
    color: "#475569",
    fontWeight: 600,
    marginBottom: "8px",
    display: "block"
  },
  inputWrap: {
    position: "relative",
    width: "100%"
  },
  select: {
    width: "100%",
    padding: "13px 40px 13px 18px",
    borderRadius: "32px",
    border: "1.5px solid #cbd5e1",
    background: "#ffffff",
    color: "#0f172a",
    fontSize: "0.95rem",
    outline: "none",
    appearance: "none",
    WebkitAppearance: "none",
    boxSizing: "border-box",
    cursor: "pointer",
    fontFamily: "'Inter', system-ui, sans-serif",
    transition: "border-color 0.2s"
  },
  dateInputContainer: {
    width: "100%",
    display: "flex",
    alignItems: "center",
    borderRadius: "32px",
    border: "1.5px solid #cbd5e1",
    background: "#ffffff",
    padding: "0 18px",
    boxSizing: "border-box",
    position: "relative"
  },
  dateInput: {
    width: "100%",
    padding: "13px 0 13px 12px",
    background: "transparent",
    border: "none",
    color: "#0f172a",
    fontSize: "0.95rem",
    outline: "none",
    cursor: "pointer",
    colorScheme: "light",
    fontFamily: "'Inter', system-ui, sans-serif"
  },
  exCard: {
    background: "#f8fafc",
    borderRadius: "16px",
    padding: "18px 16px",
    marginBottom: "14px",
    border: "1px solid #e2e8f0",
    position: "relative"
  },
  exHeaderRow: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: "12px"
  },
  exTitle: {
    fontSize: "0.95rem",
    fontWeight: 800,
    color: "#143e23"
  },
  exFieldLabel: {
    fontSize: "0.82rem",
    color: "#64748b",
    fontWeight: 600,
    marginBottom: "4px",
    display: "block"
  },
  exInput: {
    width: "100%",
    padding: "10px 14px",
    borderRadius: "10px",
    border: "1px solid #cbd5e1",
    background: "#ffffff",
    color: "#0f172a",
    fontSize: "0.92rem",
    outline: "none",
    boxSizing: "border-box",
    fontFamily: "'Inter', system-ui, sans-serif",
    marginBottom: "12px"
  },
  exTextarea: {
    width: "100%",
    padding: "10px 14px",
    borderRadius: "10px",
    border: "1px solid #cbd5e1",
    background: "#ffffff",
    color: "#0f172a",
    fontSize: "0.9rem",
    outline: "none",
    boxSizing: "border-box",
    fontFamily: "'Inter', system-ui, sans-serif",
    resize: "none",
    minHeight: "68px"
  },
  addBtn: {
    width: "100%",
    padding: "13px",
    borderRadius: "32px",
    border: "1.5px dashed #15803d",
    background: "#ffffff",
    color: "#15803d",
    fontSize: "0.92rem",
    fontWeight: 700,
    cursor: "pointer",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    gap: "8px",
    transition: "all 0.2s ease"
  },
  submitBtn: {
    width: "100%",
    padding: "15px",
    borderRadius: "32px",
    border: "none",
    background: "#15803d",
    color: "#ffffff",
    fontSize: "1.02rem",
    fontWeight: 800,
    cursor: "pointer",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    gap: "8px",
    transition: "all 0.2s ease",
    boxShadow: "0 2px 6px rgba(21,128,61,0.25)"
  }
};

// ─── Student Select Component with Locking (🔒) ─────────────────────────────

function StudentSelect({
  students,
  value,
  onChange,
  placeholder = "Select student",
  lockedStudentIds = new Set(),
  disabled = false
}) {
  return (
    <div style={S.inputWrap}>
      <select
        value={value}
        onChange={(e) => {
          const val = e.target.value;
          if (lockedStudentIds.has(val) && val !== value) return;
          onChange(val);
        }}
        disabled={disabled}
        style={{
          ...S.select,
          borderRadius: "14px",
          fontWeight: 600,
          opacity: disabled ? 0.75 : 1,
          cursor: disabled ? "not-allowed" : "pointer",
          backgroundColor: disabled ? "#f8fafc" : "#ffffff"
        }}
      >
        <option value="" style={{ background: "#ffffff", color: "#64748b" }}>
          {placeholder}
        </option>
        {students
          .filter(s => s && s.role !== "trainer" && !String(s.email || "").toLowerCase().includes("trainer"))
          .filter((s, i, arr) => arr.findIndex(t => (t.uid || t.id) === (s.uid || s.id)) === i)
          .map(s => {
            const sid = s.uid || s.id;
            const sname = s.fullName || s.profile?.fullName || s.name || s.email?.split("@")[0] || "Student";
            const isLocked = lockedStudentIds.has(sid) && sid !== value;
            return (
              <option
                key={sid}
                value={sid}
                disabled={isLocked}
                style={{
                  background: "#ffffff",
                  color: isLocked ? "#94a3b8" : "#0f172a"
                }}
              >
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
          color: "#64748b",
          pointerEvents: "none"
        }}
      />
    </div>
  );
}

// ─── Date Picker Pill Component ─────────────────────────────────────────────

function DatePickerPill({ value, onChange, min, max }) {
  return (
    <div style={S.dateInputContainer}>
      <Calendar size={18} style={{ color: "#15803d", flexShrink: 0 }} />
      <input
        type="date"
        value={value}
        min={min}
        max={max}
        onChange={(e) => onChange(e.target.value)}
        style={S.dateInput}
      />
      <ChevronDown size={18} style={{ color: "#64748b", flexShrink: 0, pointerEvents: "none" }} />
    </div>
  );
}

// ─── Compact Chapter Selector Component ─────────────────────────────────────

function ChapterSelector({ value, onChange, compact = false }) {
  const chapters = ["Mundela", "Nedumangad"];
  return (
    <div
      style={{
        display: "inline-flex",
        background: "#f1f5f9",
        padding: "3px",
        borderRadius: "20px",
        gap: "4px",
        alignItems: "center"
      }}
    >
      {chapters.map(ch => {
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
              fontSize: compact ? "0.8rem" : "0.85rem",
              padding: compact ? "5px 12px" : "6px 14px",
              borderRadius: "16px",
              cursor: "pointer",
              boxShadow: active ? "0 1px 3px rgba(0,0,0,0.08)" : "none",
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

function ExerciseCard({
  ex,
  index,
  onChange,
  onRemove,
  canRemove,
  isEditing = false,
  basketStartDate = "",
  basketEndDate = "",
  todayStr = ""
}) {
  const currentTargetType = resolveTargetType(ex);
  const currentTargetValue = resolveTargetValue(ex);
  const minAllowedStart = (isEditing && ex.isNew)
    ? (todayStr > basketStartDate ? todayStr : basketStartDate)
    : (basketStartDate || todayStr);
  const defaultBasketEnd = basketEndDate || todayStr;

  return (
    <div style={S.exCard}>
      <div style={S.exHeaderRow}>
        <span style={S.exTitle}>Asana {index + 1}</span>
        {canRemove && (
          <button
            type="button"
            onClick={onRemove}
            style={{ background: "none", border: "none", cursor: "pointer", color: "#ef4444", padding: "4px" }}
            aria-label={`Remove Asana ${index + 1}`}
          >
            <Trash2 size={17} />
          </button>
        )}
      </div>

      <div>
        <label style={S.exFieldLabel}>Exercise name</label>
        <input
          style={S.exInput}
          placeholder="e.g. Surya Namaskar"
          value={ex.name}
          onChange={(e) => onChange({ ...ex, name: e.target.value })}
        />
      </div>

      {/* Target Type Selector: Repetitions vs Duration */}
      <div style={{ marginBottom: "12px" }}>
        <label style={S.exFieldLabel}>Workout target</label>
        <div
          style={{
            display: "inline-flex",
            alignItems: "center",
            background: "#f1f5f9",
            borderRadius: "20px",
            padding: "3px",
            gap: "4px",
            marginBottom: "8px"
          }}
        >
          <label
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "6px",
              padding: "5px 14px",
              borderRadius: "16px",
              fontSize: "0.85rem",
              fontWeight: currentTargetType === "reps" ? 700 : 500,
              background: currentTargetType === "reps" ? "#ffffff" : "transparent",
              color: currentTargetType === "reps" ? "#143e23" : "#64748b",
              boxShadow: currentTargetType === "reps" ? "0 1px 3px rgba(0,0,0,0.08)" : "none",
              cursor: "pointer",
              userSelect: "none",
              transition: "all 0.15s ease"
            }}
          >
            <input
              type="radio"
              name={`targetType_${ex.id || index}`}
              value="reps"
              checked={currentTargetType === "reps"}
              onChange={() => {
                onChange({
                  ...ex,
                  targetType: "reps",
                  targetValue: currentTargetType === "reps" ? currentTargetValue : "",
                  repetitions: currentTargetType === "reps" ? currentTargetValue : "",
                  duration: ""
                });
              }}
              style={{
                accentColor: "#15803d",
                cursor: "pointer",
                margin: 0
              }}
            />
            Repetitions
          </label>

          <label
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "6px",
              padding: "5px 14px",
              borderRadius: "16px",
              fontSize: "0.85rem",
              fontWeight: currentTargetType === "duration" ? 700 : 500,
              background: currentTargetType === "duration" ? "#ffffff" : "transparent",
              color: currentTargetType === "duration" ? "#143e23" : "#64748b",
              boxShadow: currentTargetType === "duration" ? "0 1px 3px rgba(0,0,0,0.08)" : "none",
              cursor: "pointer",
              userSelect: "none",
              transition: "all 0.15s ease"
            }}
          >
            <input
              type="radio"
              name={`targetType_${ex.id || index}`}
              value="duration"
              checked={currentTargetType === "duration"}
              onChange={() => {
                onChange({
                  ...ex,
                  targetType: "duration",
                  targetValue: currentTargetType === "duration" ? currentTargetValue : "",
                  duration: currentTargetType === "duration" ? currentTargetValue : "",
                  repetitions: ""
                });
              }}
              style={{
                accentColor: "#15803d",
                cursor: "pointer",
                margin: 0
              }}
            />
            Duration
          </label>
        </div>

        {currentTargetType === "reps" ? (
          <div>
            <label style={S.exFieldLabel}>Number of repetitions</label>
            <input
              style={S.exInput}
              placeholder="e.g. 10 reps"
              value={currentTargetValue}
              onChange={(e) => {
                const val = e.target.value;
                onChange({
                  ...ex,
                  targetType: "reps",
                  targetValue: val,
                  repetitions: val,
                  duration: ""
                });
              }}
            />
          </div>
        ) : (
          <div>
            <label style={S.exFieldLabel}>Duration</label>
            <input
              style={S.exInput}
              placeholder="e.g. 5 minutes"
              value={currentTargetValue}
              onChange={(e) => {
                const val = e.target.value;
                onChange({
                  ...ex,
                  targetType: "duration",
                  targetValue: val,
                  duration: val,
                  repetitions: ""
                });
              }}
            />
          </div>
        )}
      </div>

      <div>
        <label style={S.exFieldLabel}>Sets</label>
        <input
          style={S.exInput}
          placeholder="e.g. 2"
          value={ex.sets}
          onChange={(e) => onChange({ ...ex, sets: e.target.value })}
        />
      </div>

      <div>
        <label style={S.exFieldLabel}>Notes / instructions</label>
        <textarea
          style={S.exTextarea}
          placeholder="Breathing, posture, precautions..."
          value={ex.notes}
          onChange={(e) => onChange({ ...ex, notes: e.target.value })}
        />
      </div>

      {/* Optional "Use Custom Schedule" Toggle */}
      <div style={{ marginTop: "12px", display: "flex", alignItems: "center", gap: "8px" }}>
        <input
          type="checkbox"
          id={`custom_schedule_${ex.id || index}`}
          checked={Boolean(ex.useCustomSchedule)}
          onChange={(e) => {
            const checked = e.target.checked;
            if (checked) {
              let defStart = todayStr;
              if (minAllowedStart && defStart < minAllowedStart) defStart = minAllowedStart;
              if (defaultBasketEnd && defStart > defaultBasketEnd) defStart = defaultBasketEnd;
              onChange({
                ...ex,
                useCustomSchedule: true,
                effectiveStartDate: defStart,
                effectiveEndDate: defaultBasketEnd
              });
            } else {
              const defStart = (isEditing && ex.isNew)
                ? (todayStr > basketStartDate ? todayStr : basketStartDate)
                : (basketStartDate || todayStr);
              onChange({
                ...ex,
                useCustomSchedule: false,
                effectiveStartDate: defStart,
                effectiveEndDate: defaultBasketEnd
              });
            }
          }}
          style={{
            width: "16px",
            height: "16px",
            accentColor: "#15803d",
            cursor: "pointer",
            margin: 0
          }}
        />
        <label
          htmlFor={`custom_schedule_${ex.id || index}`}
          style={{
            fontSize: "0.85rem",
            fontWeight: 600,
            color: "#1e3a5f",
            cursor: "pointer",
            userSelect: "none"
          }}
        >
          Use Custom Schedule
        </label>
      </div>

      {ex.useCustomSchedule && (
        <div style={{ marginTop: "10px", paddingTop: "10px", borderTop: "1.5px dashed #cbd5e1" }}>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px", width: "100%", boxSizing: "border-box" }}>
            <div style={{ minWidth: 0, overflow: "hidden" }}>
              <label style={{ ...S.exFieldLabel, fontSize: "0.80rem", marginBottom: "3px" }}>Start</label>
              <div
                style={{
                  width: "100%",
                  height: "38px",
                  display: "flex",
                  alignItems: "center",
                  borderRadius: "20px",
                  border: "1.5px solid #cbd5e1",
                  background: "#ffffff",
                  padding: "0 8px",
                  boxSizing: "border-box",
                  gap: "6px"
                }}
              >
                <Calendar size={14} style={{ color: "#15803d", flexShrink: 0 }} />
                <input
                  type="date"
                  value={ex.effectiveStartDate || minAllowedStart}
                  min={minAllowedStart}
                  max={ex.effectiveEndDate || defaultBasketEnd}
                  onChange={(e) => {
                    const val = e.target.value;
                    let nextEnd = ex.effectiveEndDate || defaultBasketEnd;
                    if (val > nextEnd) {
                      nextEnd = (defaultBasketEnd && val > defaultBasketEnd) ? defaultBasketEnd : val;
                    }
                    onChange({
                      ...ex,
                      effectiveStartDate: val,
                      effectiveEndDate: nextEnd
                    });
                  }}
                  style={{
                    width: "100%",
                    minWidth: 0,
                    padding: "4px 0",
                    background: "transparent",
                    border: "none",
                    color: "#0f172a",
                    fontSize: "0.80rem",
                    fontWeight: 600,
                    outline: "none",
                    cursor: "pointer",
                    colorScheme: "light",
                    fontFamily: "'Inter', system-ui, sans-serif"
                  }}
                />
              </div>
            </div>
            <div style={{ minWidth: 0, overflow: "hidden" }}>
              <label style={{ ...S.exFieldLabel, fontSize: "0.80rem", marginBottom: "3px" }}>End</label>
              <div
                style={{
                  width: "100%",
                  height: "38px",
                  display: "flex",
                  alignItems: "center",
                  borderRadius: "20px",
                  border: "1.5px solid #cbd5e1",
                  background: "#ffffff",
                  padding: "0 8px",
                  boxSizing: "border-box",
                  gap: "6px"
                }}
              >
                <Calendar size={14} style={{ color: "#15803d", flexShrink: 0 }} />
                <input
                  type="date"
                  value={ex.effectiveEndDate || defaultBasketEnd}
                  min={ex.effectiveStartDate || minAllowedStart}
                  max={defaultBasketEnd || undefined}
                  onChange={(e) => {
                    onChange({
                      ...ex,
                      effectiveEndDate: e.target.value
                    });
                  }}
                  style={{
                    width: "100%",
                    minWidth: 0,
                    padding: "4px 0",
                    background: "transparent",
                    border: "none",
                    color: "#0f172a",
                    fontSize: "0.80rem",
                    fontWeight: 600,
                    outline: "none",
                    cursor: "pointer",
                    colorScheme: "light",
                    fontFamily: "'Inter', system-ui, sans-serif"
                  }}
                />
              </div>
            </div>
          </div>
          <p style={{ fontSize: "0.74rem", color: "#64748b", margin: "6px 0 0 2px", lineHeight: 1.35, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
            Active from {formatShortDisplayDate(ex.effectiveStartDate || minAllowedStart)} to {formatShortDisplayDate(ex.effectiveEndDate || defaultBasketEnd)}
          </p>
        </div>
      )}
    </div>
  );
}

// ─── Tab 1: Assign Component (Create or Edit Plan) ───────────────────────────

function AssignTab({
  students,
  currentUser,
  activePlans,
  editingPlan,
  prefill,
  selectedChapter,
  onChapterChange,
  onClearEditing,
  onClearPrefill,
  onSuccess
}) {
  const { showToast } = useToast();
  const todayStr = getLocalTodayStr();

  // Filter students by selected chapter
  const chapterStudents = useMemo(() => {
    return students.filter(s => isStudentInChapter(s, selectedChapter));
  }, [students, selectedChapter]);

  // Active locked student IDs: any student who already has an active plan (excluding the one being edited)
  const lockedStudentIds = useMemo(() => {
    const locked = new Set();
    (activePlans || []).forEach(p => {
      if (p.status !== "deleted" && p.status !== "archived") {
        if (!editingPlan || p.id !== editingPlan.id) {
          locked.add(p.studentId);
        }
      }
    });
    return locked;
  }, [activePlans, editingPlan]);

  const [studentId, setStudentId] = useState(
    editingPlan?.studentId || prefill?.studentId || ""
  );

  // If chapter switches and student is not in that chapter, clear studentId
  useEffect(() => {
    if (!editingPlan && studentId) {
      const match = chapterStudents.some(s => (s.uid || s.id) === studentId);
      if (!match) setStudentId("");
    }
  }, [chapterStudents, editingPlan, studentId]);

  const [startDate, setStartDate] = useState(
    editingPlan?.startDate || prefill?.startDate || todayStr
  );
  const [endDate, setEndDate] = useState(
    editingPlan?.endDate || prefill?.endDate || todayStr
  );
  const [exercises, setExercises] = useState(() => {
    const raw = editingPlan?.exercises || prefill?.exercises;
    if (raw && raw.length > 0) return raw;
    return [{ id: genId(), name: "", targetType: "reps", targetValue: "", repetitions: "", duration: "", sets: "", notes: "", useCustomSchedule: false, isNew: false }];
  });
  const [diet, setDiet] = useState(
    editingPlan?.diet || editingPlan?.overallNotes || prefill?.diet || prefill?.overallNotes || ""
  );
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState({});

  // Sync state if editingPlan or prefill changes
  useEffect(() => {
    if (editingPlan) {
      setStudentId(editingPlan.studentId);
      setStartDate(editingPlan.startDate || todayStr);
      setEndDate(editingPlan.endDate || todayStr);
      setExercises(
        (editingPlan.exercises || []).map(e => ({
          ...e,
          id: e.exerciseId || e.id || genId(),
          targetType: resolveTargetType(e),
          targetValue: resolveTargetValue(e),
          useCustomSchedule: Boolean(e.useCustomSchedule),
          effectiveStartDate: e.effectiveStartDate || editingPlan.startDate || todayStr,
          effectiveEndDate: e.effectiveEndDate || editingPlan.endDate || todayStr
        }))
      );
      setDiet(editingPlan.diet || editingPlan.overallNotes || "");
      setErrors({});
    } else if (prefill) {
      if (prefill.studentId) setStudentId(prefill.studentId);
      if (prefill.startDate) setStartDate(prefill.startDate);
      if (prefill.endDate) setEndDate(prefill.endDate);
      if (prefill.exercises && prefill.exercises.length > 0) {
        setExercises(prefill.exercises.map(e => ({
          ...e,
          id: genId(),
          targetType: resolveTargetType(e),
          targetValue: resolveTargetValue(e),
          effectiveStartDate: prefill.startDate || todayStr,
          effectiveEndDate: prefill.endDate || todayStr
        })));
      }
      if (prefill.diet !== undefined || prefill.overallNotes !== undefined) {
        setDiet(prefill.diet || prefill.overallNotes || "");
      }
      setErrors({});
    }
  }, [editingPlan, prefill, todayStr]);

  const addExercise = () => {
    const isEdit = Boolean(editingPlan);
    const basketStart = isEdit ? (editingPlan.startDate || startDate || todayStr) : (startDate || todayStr);
    const basketEnd = isEdit ? (editingPlan.endDate || endDate || todayStr) : (endDate || todayStr);
    const defaultStart = isEdit ? (todayStr > basketStart ? todayStr : basketStart) : basketStart;
    const defaultEnd = basketEnd;

    setExercises(prev => [
      ...prev,
      {
        id: genId(),
        name: "",
        targetType: "reps",
        targetValue: "",
        repetitions: "",
        duration: "",
        sets: "",
        notes: "",
        useCustomSchedule: false,
        effectiveStartDate: defaultStart,
        effectiveEndDate: defaultEnd,
        isNew: isEdit
      }
    ]);
  };

  const updateExercise = (idx, updated) => {
    setExercises(prev => prev.map((e, i) => (i === idx ? updated : e)));
  };

  const removeExercise = (idx) => {
    if (exercises.length <= 1) return;
    setExercises(prev => prev.filter((_, i) => i !== idx));
  };

  const validate = () => {
    const e = {};
    if (!studentId) {
      e.studentId = "Please select a student.";
    } else if (!editingPlan && lockedStudentIds.has(studentId)) {
      e.studentId = "This student already has an active workout plan.";
    }
    if (!startDate) e.startDate = "Start date is required.";
    if (!endDate) e.endDate = "End date is required.";
    if (startDate && endDate && endDate < startDate) {
      e.endDate = "End date cannot be before start date.";
    }
    const validExs = exercises.filter(ex => ex.name.trim());
    if (validExs.length === 0) {
      e.exercises = "Add at least one exercise with a name.";
    } else if (editingPlan) {
      for (let i = 0; i < exercises.length; i++) {
        const ex = exercises[i];
        if (ex.isNew && ex.name.trim()) {
          const exStart = ex.effectiveStartDate;
          const exEnd = ex.effectiveEndDate;
          const basketEnd = editingPlan.endDate || endDate;
          if (!exStart) {
            e.exercises = `Asana ${i + 1}: Start date is required.`;
            break;
          } else if (exStart < todayStr) {
            e.exercises = `Asana ${i + 1}: Start date cannot be earlier than today (${formatShortDisplayDate(todayStr)}).`;
            break;
          } else if (!exEnd) {
            e.exercises = `Asana ${i + 1}: End date is required.`;
            break;
          } else if (exEnd < exStart) {
            e.exercises = `Asana ${i + 1}: End date cannot be before start date.`;
            break;
          } else if (basketEnd && exEnd > basketEnd) {
            e.exercises = `Asana ${i + 1}: End date cannot exceed basket end date (${formatShortDisplayDate(basketEnd)}).`;
            break;
          }
        }
      }
    }
    return e;
  };

  const handleSubmit = async () => {
    const errs = validate();
    if (Object.keys(errs).length > 0) {
      setErrors(errs);
      return;
    }
    if (saving) return;
    setSaving(true);
    setErrors({});

    try {
      const cleanExercises = exercises
        .filter(e => e.name.trim())
        .map(e => {
          const tType = resolveTargetType(e);
          const tVal = resolveTargetValue(e);
          const setsVal = (e.sets || "").trim();
          const isNewExercise = Boolean(e.isNew);
          const basketStart = editingPlan ? (editingPlan.startDate || startDate || todayStr) : (startDate || todayStr);
          const basketEnd = editingPlan ? (editingPlan.endDate || endDate || todayStr) : (endDate || todayStr);

          let effectiveStartDate = e.effectiveStartDate || basketStart;
          let effectiveEndDate = e.effectiveEndDate || basketEnd;

          if (editingPlan) {
            if (isNewExercise) {
              effectiveStartDate = e.effectiveStartDate || todayStr;
              effectiveEndDate = e.effectiveEndDate || basketEnd;
              if (effectiveStartDate < todayStr) effectiveStartDate = todayStr;
              if (effectiveEndDate > basketEnd) effectiveEndDate = basketEnd;
            } else {
              effectiveStartDate = e.effectiveStartDate || basketStart;
              // Self-heal: If original asana had clamped end date equal to basketStart while basket runs longer
              if (!e.effectiveEndDate || (e.effectiveEndDate === basketStart && basketEnd > basketStart)) {
                effectiveEndDate = basketEnd;
              } else {
                effectiveEndDate = e.effectiveEndDate;
              }
            }
          } else {
            // New basket: default to basket's full date range
            effectiveStartDate = e.effectiveStartDate || basketStart;
            effectiveEndDate = e.effectiveEndDate || basketEnd;
          }

          if (effectiveEndDate < effectiveStartDate) {
            effectiveEndDate = effectiveStartDate;
          }

          return {
            exerciseId: e.exerciseId || e.id || genId(),
            name: e.name.trim(),
            targetType: tVal ? tType : "",
            targetValue: tVal || "",
            repetitions: tType === "reps" && tVal ? (tVal.replace(/[^\d.]/g, "") ? `${tVal.replace(/[^\d.]/g, "")} reps` : tVal) : "",
            duration: tType === "duration" && tVal ? (tVal.replace(/[^\d.]/g, "") ? `${tVal.replace(/[^\d.]/g, "")} mins` : tVal) : "",
            sets: setsVal || "",
            notes: (e.notes || "").trim(),
            effectiveStartDate,
            effectiveEndDate
          };
        });

      const dietClean = diet.trim();

      if (editingPlan) {
        // Edit existing plan in place
        const updates = {
          startDate,
          endDate,
          exercises: cleanExercises,
          diet: dietClean,
          overallNotes: dietClean
        };
        await planService.updatePlan(editingPlan.id, updates);
        showToast("Workout plan updated successfully!");
        if (onClearEditing) onClearEditing();
      } else {
        // Create new plan
        const plan = {
          studentId,
          trainerId: currentUser.uid,
          startDate,
          endDate,
          exercises: cleanExercises,
          diet: dietClean,
          overallNotes: dietClean,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString()
        };
        await planService.savePlan(plan);
        showToast("Workout plan assigned successfully!");
        if (onClearPrefill) onClearPrefill();
      }

      // Reset form
      setStudentId("");
      setStartDate(todayStr);
      setEndDate(todayStr);
      setExercises([{ id: genId(), name: "", targetType: "reps", targetValue: "", repetitions: "", duration: "", sets: "", notes: "", useCustomSchedule: false, isNew: false }]);
      setDiet("");

      if (onSuccess) onSuccess();
    } catch (err) {
      console.error("Plan save error:", err);
      showToast(err.message || "Failed to save plan. Please try again.");
      setErrors({ submit: err.message || "Failed to save plan. Check network connection." });
    } finally {
      setSaving(false);
    }
  };

  const dayRange = getDateRange(startDate, endDate);

  const getStudentName = (sId) => {
    const s = students.find(st => (st.uid || st.id) === sId);
    return s ? (s.fullName || s.profile?.fullName || s.name || s.email?.split("@")[0] || "Student") : "Student";
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
      {/* Edit Mode Notice Banner */}
      {editingPlan && (
        <div
          style={{
            background: "#ecfdf5",
            border: "1.5px solid #10b981",
            borderRadius: "16px",
            padding: "14px 18px",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "12px"
          }}
        >
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
              <Edit2 size={16} style={{ color: "#15803d" }} />
              <strong style={{ color: "#143e23", fontSize: "0.95rem" }}>
                Editing Plan for {getStudentName(editingPlan.studentId)}
              </strong>
            </div>
            <p style={{ margin: "2px 0 0 0", fontSize: "0.82rem", color: "#065f46" }}>
              Changes will update this student's active plan directly.
            </p>
          </div>
          <button
            type="button"
            onClick={onClearEditing}
            style={{
              background: "#ffffff",
              border: "1px solid #a7f3d0",
              color: "#047857",
              borderRadius: "20px",
              padding: "6px 14px",
              fontSize: "0.82rem",
              fontWeight: 700,
              cursor: "pointer",
              whiteSpace: "nowrap"
            }}
          >
            Cancel Edit
          </button>
        </div>
      )}

      {/* Student & Schedule Card */}
      <div style={S.card}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "10px", marginBottom: "14px" }}>
          <label style={{ ...S.label, margin: 0, fontWeight: 700 }}>Select student</label>
          <ChapterSelector value={selectedChapter} onChange={onChapterChange} compact />
        </div>

        <div style={{ marginBottom: "16px" }}>
          <StudentSelect
            students={chapterStudents}
            value={studentId}
            lockedStudentIds={lockedStudentIds}
            disabled={!!editingPlan}
            onChange={(v) => {
              setStudentId(v);
              setErrors(p => ({ ...p, studentId: undefined }));
            }}
          />
          {errors.studentId && (
            <p style={{ color: "#dc2626", fontSize: "0.82rem", margin: "6px 0 0 12px", fontWeight: 600 }}>
              {errors.studentId}
            </p>
          )}
        </div>

        <div style={{ marginBottom: "16px" }}>
          <label style={S.label}>Workout start date</label>
          <DatePickerPill
            value={startDate}
            min={todayStr}
            onChange={(v) => {
              setStartDate(v);
              setErrors(p => ({ ...p, startDate: undefined, endDate: undefined }));
              setExercises(prev => prev.map(ex => {
                if (!ex.useCustomSchedule) {
                  return { ...ex, effectiveStartDate: v };
                }
                return ex;
              }));
            }}
          />
          {errors.startDate && (
            <p style={{ color: "#dc2626", fontSize: "0.82rem", margin: "6px 0 0 12px", fontWeight: 600 }}>
              {errors.startDate}
            </p>
          )}
        </div>

        <div>
          <label style={S.label}>Workout end date</label>
          <DatePickerPill
            value={endDate}
            min={startDate}
            onChange={(v) => {
              setEndDate(v);
              setErrors(p => ({ ...p, endDate: undefined }));
              setExercises(prev => prev.map(ex => {
                if (!ex.useCustomSchedule) {
                  return { ...ex, effectiveEndDate: v };
                }
                return ex;
              }));
            }}
          />
          {errors.endDate && (
            <p style={{ color: "#dc2626", fontSize: "0.82rem", margin: "6px 0 0 12px", fontWeight: 600 }}>
              {errors.endDate}
            </p>
          )}
        </div>

        {startDate && endDate && endDate >= startDate && (
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "8px",
              background: "#ecfdf5",
              color: "#15803d",
              padding: "10px 16px",
              borderRadius: "14px",
              marginTop: "14px",
              border: "1px solid #d1fae5"
            }}
          >
            <div
              style={{
                width: "20px",
                height: "20px",
                borderRadius: "50%",
                background: "#15803d",
                color: "#ffffff",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: "12px",
                fontWeight: "bold",
                flexShrink: 0
              }}
            >
              ✓
            </div>
            <span style={{ fontSize: "0.88rem", fontWeight: 700 }}>
              {dayRange.length} calendar {dayRange.length === 1 ? "date" : "dates"} in this range
            </span>
          </div>
        )}
      </div>

      {/* Exercises / Asanas Card */}
      <div style={S.card}>
        <h3 style={S.cardTitle}>Exercises / asanas</h3>
        {errors.exercises && (
          <p style={{ color: "#dc2626", fontSize: "0.82rem", margin: "-6px 0 14px 4px", fontWeight: 600 }}>
            {errors.exercises}
          </p>
        )}

        {exercises.map((ex, idx) => (
          <ExerciseCard
            key={ex.id || idx}
            ex={ex}
            index={idx}
            onChange={(updated) => updateExercise(idx, updated)}
            onRemove={() => removeExercise(idx)}
            canRemove={exercises.length > 1}
            isEditing={Boolean(editingPlan)}
            basketStartDate={editingPlan ? (editingPlan.startDate || startDate) : startDate}
            basketEndDate={editingPlan ? (editingPlan.endDate || endDate) : endDate}
            todayStr={todayStr}
          />
        ))}

        <button type="button" style={S.addBtn} onClick={addExercise}>
          <Plus size={18} /> Add another asana
        </button>
      </div>

      {/* Diet Card */}
      <div style={S.card}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "8px" }}>
          <h3 style={{ ...S.cardTitle, margin: 0 }}>Diet</h3>
          <span style={{ fontSize: "0.78rem", color: "#64748b", fontWeight: 600 }}>Optional</span>
        </div>
        <textarea
          style={{
            ...S.select,
            borderRadius: "16px",
            resize: "none",
            minHeight: "90px",
            padding: "14px 18px",
            lineHeight: 1.45
          }}
          placeholder="Diet plan, meal recommendations, or nutritional guidance for the student"
          value={diet}
          onChange={(e) => setDiet(e.target.value)}
        />
      </div>

      {/* Submit / Save Changes Button */}
      {errors.submit && (
        <p style={{ color: "#dc2626", fontSize: "0.88rem", textAlign: "center", margin: 0, fontWeight: 600 }}>
          {errors.submit}
        </p>
      )}

      <button
        type="button"
        style={{ ...S.submitBtn, opacity: saving ? 0.7 : 1 }}
        onClick={handleSubmit}
        disabled={saving}
      >
        {saving ? (
          "Saving..."
        ) : (
          <>
            <span>{editingPlan ? "Save Changes" : "Submit Assignment"}</span>
            <Check size={20} strokeWidth={2.5} />
          </>
        )}
      </button>
    </div>
  );
}

// ─── Tab 2: Assignments Component (One Basket Per Student, Search, Edit, Delete) ─

function AssignmentsTab({
  students,
  currentUser,
  plans,
  loading,
  targetStudentId,
  selectedChapter,
  onChapterChange,
  onEditPlan,
  onCreateSimilar
}) {
  const { showToast } = useToast();
  const [searchQuery, setSearchQuery] = useState("");
  const [planToDelete, setPlanToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const getStudentName = (sId) => {
    const s = students.find(st => (st.uid || st.id) === sId);
    return s ? (s.fullName || s.profile?.fullName || s.name || s.email?.split("@")[0] || "Student") : "Student";
  };

  // Group plans so there is STRICTLY ONE active basket per student
  const uniqueStudentPlans = useMemo(() => {
    const map = new Map();
    // Sort plans latest first
    const sorted = [...(plans || [])].sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
    for (const p of sorted) {
      if (p.status === "deleted" || p.status === "archived") continue;
      if (!map.has(p.studentId)) {
        map.set(p.studentId, p);
      }
    }
    const list = Array.from(map.values());
    if (targetStudentId) {
      list.sort((a, b) => {
        if (a.studentId === targetStudentId) return -1;
        if (b.studentId === targetStudentId) return 1;
        return 0;
      });
    }
    return list;
  }, [plans, targetStudentId]);

  // Filter plans according to selected chapter
  const chapterPlans = useMemo(() => {
    return uniqueStudentPlans.filter(p => {
      const s = students.find(st => (st.uid || st.id) === p.studentId);
      return isStudentInChapter(s, selectedChapter);
    });
  }, [uniqueStudentPlans, students, selectedChapter]);

  // Filter plans live by student name or exercise name
  const filteredPlans = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return chapterPlans;
    return chapterPlans.filter(p => {
      const sName = getStudentName(p.studentId).toLowerCase();
      if (sName.includes(q)) return true;
      const hasExMatch = (p.exercises || []).some(ex =>
        (ex.name || "").toLowerCase().includes(q)
      );
      return hasExMatch;
    });
  }, [chapterPlans, searchQuery, students]);

  const confirmDelete = async () => {
    if (!planToDelete || deleting) return;
    setDeleting(true);
    try {
      await planService.deletePlan(planToDelete.id);
      showToast("Workout plan deleted successfully.");
      setPlanToDelete(null);
    } catch (err) {
      console.error("Failed to delete plan:", err);
      showToast("Failed to delete plan. Please try again.");
    } finally {
      setDeleting(false);
    }
  };

  if (loading) {
    return (
      <div style={{ textAlign: "center", padding: "50px 20px", color: "#64748b" }}>
        <p>Loading assigned plans...</p>
      </div>
    );
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
      {/* Top Search Field & Chapter Selector */}
      <div style={{ display: "flex", gap: "10px", alignItems: "center", width: "100%", flexWrap: "wrap" }}>
        <div style={{ position: "relative", flex: "1 1 200px", minWidth: 0 }}>
          <Search
            size={18}
            style={{
              position: "absolute",
              left: "18px",
              top: "50%",
              transform: "translateY(-50%)",
              color: "#64748b"
            }}
          />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search student..."
            style={{
              width: "100%",
              padding: "12px 40px 12px 46px",
              borderRadius: "32px",
              border: "1.5px solid #cbd5e1",
              background: "#ffffff",
              color: "#0f172a",
              fontSize: "0.92rem",
              outline: "none",
              boxSizing: "border-box",
              fontFamily: "'Inter', system-ui, sans-serif"
            }}
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery("")}
              style={{
                position: "absolute",
                right: "14px",
                top: "50%",
                transform: "translateY(-50%)",
                background: "none",
                border: "none",
                color: "#94a3b8",
                cursor: "pointer",
                padding: "4px"
              }}
              aria-label="Clear search"
            >
              <X size={18} />
            </button>
          )}
        </div>
        <ChapterSelector value={selectedChapter} onChange={onChapterChange} compact />
      </div>

      {/* Empty State */}
      {uniqueStudentPlans.length === 0 ? (
        <div style={S.card}>
          <p style={{ color: "#64748b", textAlign: "center", fontSize: "0.95rem", margin: 0, padding: "30px 10px" }}>
            No workout plans assigned yet.<br />
            <span style={{ fontSize: "0.84rem", color: "#94a3b8" }}>
              Use the Assign tab to create your first date-range plan.
            </span>
          </p>
        </div>
      ) : filteredPlans.length === 0 ? (
        <div style={S.card}>
          <p style={{ color: "#64748b", textAlign: "center", fontSize: "0.95rem", margin: 0, padding: "30px 10px" }}>
            No matching workout plans found.
          </p>
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
          {filteredPlans.map(plan => (
            <BasketCard
              key={plan.id}
              plan={plan}
              studentName={getStudentName(plan.studentId)}
              isTargetStudent={targetStudentId === plan.studentId}
              onEdit={() => onEditPlan(plan)}
              onDelete={() => setPlanToDelete(plan)}
              onCreateSimilar={() => onCreateSimilar(plan)}
            />
          ))}
        </div>
      )}

      {/* Delete Confirmation Modal (Section 9) */}
      {planToDelete && (
        <div
          style={{
            position: "fixed",
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            background: "rgba(15, 23, 42, 0.55)",
            backdropFilter: "blur(2px)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "20px",
            zIndex: 1000
          }}
          onClick={() => !deleting && setPlanToDelete(null)}
        >
          <div
            style={{
              background: "#ffffff",
              borderRadius: "20px",
              padding: "24px 22px",
              maxWidth: "460px",
              width: "100%",
              boxShadow: "0 20px 25px -5px rgba(0, 0, 0, 0.2)",
              boxSizing: "border-box"
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <h3
              style={{
                fontSize: "1.25rem",
                fontWeight: 800,
                color: "#143e23",
                margin: "0 0 10px 0",
                fontFamily: "'Outfit', 'Inter', system-ui, sans-serif"
              }}
            >
              Delete Workout Plan?
            </h3>
            <p style={{ fontSize: "0.92rem", color: "#334155", lineHeight: 1.5, margin: "0 0 10px 0" }}>
              Are you sure you want to delete the workout plan for{" "}
              <strong>{getStudentName(planToDelete.studentId)}</strong>?
            </p>
            <p style={{ fontSize: "0.85rem", color: "#64748b", lineHeight: 1.45, margin: "0 0 20px 0" }}>
              The active exercises in this plan will be removed from the student's assigned workouts.
              Historical completion records will be preserved.
            </p>

            <div style={{ display: "flex", justifyContent: "flex-end", gap: "10px" }}>
              <button
                type="button"
                onClick={() => setPlanToDelete(null)}
                disabled={deleting}
                style={{
                  background: "#ffffff",
                  border: "1.5px solid #cbd5e1",
                  color: "#475569",
                  borderRadius: "24px",
                  padding: "10px 20px",
                  fontSize: "0.9rem",
                  fontWeight: 700,
                  cursor: "pointer"
                }}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmDelete}
                disabled={deleting}
                style={{
                  background: "#dc2626",
                  border: "none",
                  color: "#ffffff",
                  borderRadius: "24px",
                  padding: "10px 20px",
                  fontSize: "0.9rem",
                  fontWeight: 800,
                  cursor: "pointer",
                  opacity: deleting ? 0.7 : 1
                }}
              >
                {deleting ? "Deleting..." : "Delete Plan"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Compact Workout Basket Component (Section 6) ───────────────────────────

function BasketCard({ plan, studentName, onEdit, onDelete, onCreateSimilar, isTargetStudent = false }) {
  const exercises = plan.exercises || [];
  const exCount = exercises.length;

  return (
    <div
      style={{
        background: "#ffffff",
        borderRadius: "18px",
        padding: "18px 16px",
        border: isTargetStudent ? "2.5px solid #15803d" : "2.5px solid #A8E6C5",
        boxShadow: isTargetStudent ? "0 4px 14px rgba(21,128,61,0.12)" : "0 2px 6px rgba(0,0,0,0.02)",
        display: "flex",
        flexDirection: "column",
        gap: "12px",
        boxSizing: "border-box"
      }}
    >
      {/* Header Row: Student Name + Exercise Count */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
          <strong style={{ fontSize: "1.1rem", color: "#143e23", fontWeight: 800 }}>
            {studentName}
          </strong>
          {isTargetStudent && (
            <span
              style={{
                background: "#dcfce7",
                color: "#15803d",
                fontSize: "0.72rem",
                fontWeight: 800,
                padding: "2px 8px",
                borderRadius: "12px"
              }}
            >
              Active Plan
            </span>
          )}
        </div>
        <span
          style={{
            background: "#dcfce7",
            color: "#15803d",
            fontSize: "0.78rem",
            fontWeight: 800,
            padding: "3px 12px",
            borderRadius: "20px",
            whiteSpace: "nowrap"
          }}
        >
          {exCount} Exercise{exCount !== 1 ? "s" : ""}
        </span>
      </div>

      {/* Date Range */}
      <p style={{ fontSize: "0.86rem", color: "#64748b", margin: "-4px 0 0 0", fontWeight: 600 }}>
        {formatDisplayDate(plan.startDate)} – {formatDisplayDate(plan.endDate)}
      </p>

      {/* Exercises List as Compact Rows */}
      <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
        {exercises.map((ex, idx) => (
          <div
            key={ex.exerciseId || idx}
            style={{
              background: "#f8fafc",
              border: "1px solid #e2e8f0",
              borderRadius: "12px",
              padding: "10px 14px",
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              gap: "10px"
            }}
          >
            <div style={{ minWidth: 0, flex: 1 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "8px" }}>
                <strong style={{ fontSize: "0.92rem", color: "#0f172a" }}>
                  {ex.name}
                </strong>
                {formatExerciseSummary(ex) && (
                  <div
                    style={{
                      fontSize: "0.82rem",
                      color: "#475569",
                      fontWeight: 600,
                      whiteSpace: "nowrap",
                      textAlign: "right"
                    }}
                  >
                    {formatExerciseSummary(ex)}
                  </div>
                )}
              </div>
              {(() => {
                const effStart = (ex.useCustomSchedule && ex.effectiveStartDate && ex.effectiveStartDate >= plan.startDate)
                  ? ex.effectiveStartDate
                  : (!ex.useCustomSchedule ? plan.startDate : (ex.effectiveStartDate || plan.startDate));
                let effEnd = (ex.useCustomSchedule && ex.effectiveEndDate && ex.effectiveEndDate <= plan.endDate)
                  ? ex.effectiveEndDate
                  : (!ex.useCustomSchedule ? plan.endDate : (ex.effectiveEndDate || plan.endDate));
                if (effEnd === plan.startDate && plan.endDate > plan.startDate && !ex.isNew && !ex.useCustomSchedule) {
                  effEnd = plan.endDate;
                }
                const rangeLabel = formatCompactRange(effStart, effEnd);
                if (!rangeLabel) return null;
                return (
                  <div style={{ marginTop: "4px" }}>
                    <span
                      style={{
                        fontSize: "0.72rem",
                        color: "#166534",
                        background: "#e2f1e7",
                        padding: "2px 8px",
                        borderRadius: "8px",
                        fontWeight: 700,
                        display: "inline-block",
                        whiteSpace: "nowrap",
                        letterSpacing: "0.02em"
                      }}
                    >
                      {rangeLabel}
                    </span>
                  </div>
                );
              })()}
              {ex.notes && (
                <span style={{ fontSize: "0.76rem", color: "#64748b", fontStyle: "italic", display: "block", marginTop: "3px" }}>
                  {ex.notes}
                </span>
              )}
            </div>
          </div>
        ))}
      </div>

      {(plan.diet || plan.overallNotes) && (
        <div
          style={{
            marginTop: "12px",
            padding: "12px 14px",
            background: "#f8fafc",
            borderRadius: "12px",
            border: "1px solid #e2e8f0"
          }}
        >
          <h4
            style={{
              fontSize: "0.82rem",
              fontWeight: 800,
              color: "#143e23",
              margin: "0 0 6px 0",
              textTransform: "uppercase",
              letterSpacing: "0.04em"
            }}
          >
            Diet
          </h4>
          <p
            style={{
              fontSize: "0.88rem",
              color: "#334155",
              margin: 0,
              lineHeight: 1.5,
              whiteSpace: "pre-line"
            }}
          >
            {plan.diet || plan.overallNotes}
          </p>
        </div>
      )}

      {/* Action Buttons Row: [Create Similar Plan] [Edit Icon] [Delete Icon] */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: "8px",
          marginTop: "6px",
          paddingTop: "10px",
          borderTop: "1px solid #f1f5f9"
        }}
      >
        <button
          type="button"
          onClick={onCreateSimilar}
          style={{
            background: "#ffffff",
            border: "1.5px solid #15803d",
            color: "#15803d",
            borderRadius: "32px",
            padding: "8px 18px",
            fontSize: "0.84rem",
            fontWeight: 700,
            cursor: "pointer",
            transition: "all 0.2s"
          }}
        >
          Create similar plan
        </button>

        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
          <button
            type="button"
            onClick={onEdit}
            title="Edit workout plan"
            aria-label="Edit workout plan"
            style={{
              background: "#ffffff",
              border: "1.5px solid #cbd5e1",
              color: "#15803d",
              borderRadius: "10px",
              padding: "7px 10px",
              cursor: "pointer",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              transition: "all 0.2s"
            }}
          >
            <Edit2 size={16} />
          </button>

          <button
            type="button"
            onClick={onDelete}
            title="Delete workout plan"
            aria-label="Delete workout plan"
            style={{
              background: "#ffffff",
              border: "1.5px solid #fee2e2",
              color: "#dc2626",
              borderRadius: "10px",
              padding: "7px 10px",
              cursor: "pointer",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              transition: "all 0.2s"
            }}
          >
            <Trash2 size={16} />
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Tab 3: Completion Component (Synchronized with Firebase & Student Portal) ─

function CompletionTab({
  students,
  currentUser,
  initialStudentId = "",
  selectedChapter,
  onChapterChange
}) {
  const { showToast } = useToast();
  const [selectedStudentId, setSelectedStudentId] = useState(initialStudentId);
  const [plans, setPlans] = useState([]);
  const [completions, setCompletions] = useState([]);
  const [calYear, setCalYear] = useState(() => new Date().getFullYear());
  const [calMonth, setCalMonth] = useState(() => new Date().getMonth());
  const [selectedDates, setSelectedDates] = useState(new Set());
  const [uncheckDates, setUncheckDates] = useState(new Set());
  const [submitting, setSubmitting] = useState(false);



  const MONTH_NAMES = [
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December"
  ];

  const todayStr = getLocalTodayStr();

  // Filter students for Completion tab by selected chapter
  const chapterStudents = useMemo(() => {
    return students.filter(s => isStudentInChapter(s, selectedChapter));
  }, [students, selectedChapter]);

  // If chapter switches and current student is not in this chapter, reset selection
  useEffect(() => {
    if (selectedStudentId && chapterStudents.length > 0) {
      const match = chapterStudents.some(s => (s.uid || s.id) === selectedStudentId);
      if (!match) {
        setSelectedStudentId("");
        setSelectedDates(new Set());
        setUncheckDates(new Set());
      }
    }
  }, [chapterStudents, selectedStudentId]);

  useEffect(() => {
    if (initialStudentId) setSelectedStudentId(initialStudentId);
  }, [initialStudentId]);

  useEffect(() => {
    if (!selectedStudentId) {
      setPlans([]);
      setCompletions([]);
      setSelectedDates(new Set());
      setUncheckDates(new Set());
      return;
    }
    const unsub1 = planService.subscribeToStudentPlans(selectedStudentId, setPlans);
    const unsub2 = planService.subscribeToStudentCompletions(selectedStudentId, setCompletions);
    return () => {
      if (typeof unsub1 === "function") unsub1();
      if (typeof unsub2 === "function") unsub2();
    };
  }, [selectedStudentId]);

  // Set of all assigned calendar dates covered by this student's active plans
  const assignedDates = useMemo(() => {
    const s = new Set();
    plans.forEach(plan => {
      if (plan.status === "deleted" || plan.status === "archived" || plan.active === false) return;
      if (!plan.startDate || !plan.endDate) return;
      getDateRange(plan.startDate, plan.endDate).forEach(d => {
        s.add(d);
      });
    });
    return s;
  }, [plans]);

  // Set of dates where all assigned exercises for that date are completed in database
  const completedDates = useMemo(() => {
    const s = new Set();
    plans.forEach(plan => {
      if (plan.status === "deleted" || plan.status === "archived" || plan.active === false) return;
      const dates = getDateRange(plan.startDate, plan.endDate);
      dates.forEach(d => {
        const assignedExs = getAssignedExercisesForDate(plan, d);
        if (assignedExs.length === 0) return;
        const allDone = assignedExs.every(ex => {
          const exId = ex.exerciseId || ex.id;
          const docId = planService.completionDocId(plan.id, exId, d);
          return completions.some(c => 
            (c.id === docId || (c.exerciseId === exId && c.date === d) || (c.planId === plan.id && c.date === d && (c.exerciseId === exId || c.exerciseName === ex.name)))
            && c.completed !== false 
            && c.status !== "pending"
          );
        });
        if (allDone) s.add(d);
      });
    });
    return s;
  }, [plans, completions]);

  const firstDay = new Date(calYear, calMonth, 1).getDay(); // 0 = Sun
  const daysInMonth = new Date(calYear, calMonth + 1, 0).getDate();

  const prevMonth = () => {
    if (calMonth === 0) {
      setCalMonth(11);
      setCalYear(y => y - 1);
    } else {
      setCalMonth(m => m - 1);
    }
  };

  const nextMonth = () => {
    if (calMonth === 11) {
      setCalMonth(0);
      setCalYear(y => y + 1);
    } else {
      setCalMonth(m => m + 1);
    }
  };

  const formatCalDate = (day) => {
    const m = String(calMonth + 1).padStart(2, "0");
    const d = String(day).padStart(2, "0");
    return `${calYear}-${m}-${d}`;
  };

  const longPressTimerRef = useRef(null);
  const touchStartPosRef = useRef({ x: 0, y: 0 });
  const didTriggerLongPressRef = useRef(false);

  const startLongPress = (dateStr) => {
    didTriggerLongPressRef.current = false;
    if (longPressTimerRef.current) {
      clearTimeout(longPressTimerRef.current);
    }
    longPressTimerRef.current = setTimeout(() => {
      didTriggerLongPressRef.current = true;
      try {
        if (typeof window !== "undefined" && window.navigator && typeof window.navigator.vibrate === "function") {
          window.navigator.vibrate(50);
        }
      } catch (e) {}
      setUncheckDates(prev => {
        const next = new Set(prev);
        next.add(dateStr);
        return next;
      });
      setSelectedDates(prev => {
        if (prev.has(dateStr)) {
          const next = new Set(prev);
          next.delete(dateStr);
          return next;
        }
        return prev;
      });
      // Do not display any toast or snackbar notification when the date enters pending state
    }, 1500);
  };

  const cancelLongPress = () => {
    if (longPressTimerRef.current) {
      clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
  };

  const handleDateClick = (dateStr) => {
    if (didTriggerLongPressRef.current) {
      didTriggerLongPressRef.current = false;
      return;
    }

    if (!assignedDates.has(dateStr)) return; // Only assigned dates are selectable
    if (dateStr > todayStr) {
      return;
    }

    const isOriginalDone = completedDates.has(dateStr);
    const isUnchecked = uncheckDates.has(dateStr);
    const isSelected = selectedDates.has(dateStr);

    if (isSelected) {
      // Newly selected pending date -> unselect it
      setSelectedDates(prev => {
        const next = new Set(prev);
        next.delete(dateStr);
        return next;
      });
    } else if (isOriginalDone && !isUnchecked) {
      // Normal tap on completed date must NOT change its status
      return;
    } else {
      // Available pending date -> select to mark completed
      setSelectedDates(prev => {
        const next = new Set(prev);
        next.add(dateStr);
        return next;
      });
    }
  };

  const toggleDate = (day) => {
    const dateStr = formatCalDate(day);
    handleDateClick(dateStr);
  };

  const handleSubmitCompletions = async () => {
    if (!selectedStudentId) {
      showToast("Please select a student.");
      return;
    }
    const totalChanges = selectedDates.size + uncheckDates.size;
    if (totalChanges === 0) {
      showToast("Please select or edit at least one date.");
      return;
    }
    if (submitting) return;
    setSubmitting(true);

    try {
      // 1. Save new completions for selected pending dates with decoupled metadata
      const addRecords = [];
      for (const dateStr of selectedDates) {
        if (dateStr > todayStr) continue; // Future dates protection
        plans.forEach(plan => {
          const assignedExs = getAssignedExercisesForDate(plan, dateStr);
          assignedExs.forEach(ex => {
            const exId = ex.exerciseId || ex.id;
            addRecords.push({
              planId: plan.id,
              exerciseId: exId,
              exerciseName: (ex.name || "").trim(),
              targetSummary: formatExerciseSummary(ex) || "",
              planStartDate: plan.startDate || "",
              planEndDate: plan.endDate || "",
              date: dateStr,
              studentId: selectedStudentId,
              completedBy: "trainer",
              trainerId: currentUser.uid
            });
          });
        });
      }

      // 2. Remove completions for intentionally unchecked previously completed dates
      const removeRecords = [];
      const uncheckedDateSet = new Set();
      for (const dateStr of uncheckDates) {
        if (!selectedDates.has(dateStr)) {
          uncheckedDateSet.add(dateStr);
          // Root level record ensures removal targets all student completion logs on this date
          removeRecords.push({
            date: dateStr,
            studentId: selectedStudentId
          });

          // A. Target all loaded completions for this student on this specific date
          const existingForDate = (completions || []).filter(c => c.date === dateStr && (c.studentId === selectedStudentId || !c.studentId));
          existingForDate.forEach(c => {
            removeRecords.push({
              id: c.id,
              planId: c.planId,
              exerciseId: c.exerciseId,
              date: c.date,
              studentId: selectedStudentId
            });
          });

          // B. Also target assigned exercises across all active plans for this student on this date
          plans.forEach(plan => {
            const assignedExs = getAssignedExercisesForDate(plan, dateStr);
            assignedExs.forEach(ex => {
              const exId = ex.exerciseId || ex.id;
              const docId = planService.completionDocId(plan.id, exId, dateStr);
              removeRecords.push({
                id: docId,
                planId: plan.id,
                exerciseId: exId,
                date: dateStr,
                studentId: selectedStudentId
              });
            });
          });
        }
      }

      if (addRecords.length > 0) {
        await planService.markCompletions(addRecords);
      }
      if (removeRecords.length > 0) {
        await planService.removeCompletions(removeRecords);
      }

      // Optimistically update local completions state so the UI updates instantly without any flicker
      const removedIds = new Set(removeRecords.map(r => r.id).filter(Boolean));
      setCompletions(prev => {
        let next = prev.filter(c => {
          if (c.id && removedIds.has(c.id)) return false;
          if (c.date && uncheckedDateSet.has(c.date) && (!c.studentId || c.studentId === selectedStudentId)) return false;
          return true;
        });
        if (addRecords.length > 0) {
          const nowIso = new Date().toISOString();
          const added = addRecords.map(r => ({
            id: planService.completionDocId(r.planId, r.exerciseId, r.date),
            ...r,
            type: "date_range_completion",
            completed: true,
            status: "completed",
            completedAt: nowIso,
            updatedAt: nowIso
          }));
          next = [...next, ...added];
        }
        return next;
      });

      setSelectedDates(new Set());
      setUncheckDates(new Set());
      showToast("Workout completion updated successfully!");
    } catch (err) {
      console.error("Completion write error:", err);
      showToast("Failed to record completions. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const totalChanges = selectedDates.size + uncheckDates.size;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
      {/* Chapter Selection Bar */}
      <div style={{ display: "flex", justifyContent: "flex-end", alignItems: "center", padding: "0 2px", marginBottom: "2px" }}>
        <ChapterSelector value={selectedChapter} onChange={onChapterChange} compact />
      </div>

      <div
        style={{
          background: "#ffffff",
          borderRadius: "20px",
          padding: "16px 14px 18px 14px",
          border: "1px solid #e2e8f0",
          boxShadow: "0 4px 20px rgba(0, 0, 0, 0.04)",
          boxSizing: "border-box"
        }}
      >
        {/* Student Select filtered by chapter */}
        <div style={{ marginBottom: "12px" }}>
          <label style={{ fontSize: "0.92rem", fontWeight: 700, color: "#334155", marginBottom: "6px", display: "block" }}>
            Select student
          </label>
          <StudentSelect
            students={chapterStudents}
            value={selectedStudentId}
            onChange={(v) => {
              setSelectedStudentId(v);
              setSelectedDates(new Set());
              setUncheckDates(new Set());
            }}
          />
        </div>

        {/* Calendar Section Matching Reference Image */}
        <div>
          {/* Month Header: centered between arrows */}
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", margin: "10px 2px 12px 2px" }}>
            <button
              type="button"
              onClick={prevMonth}
              style={{ background: "none", border: "none", color: "#1e3a5f", cursor: "pointer", padding: "4px 6px", display: "flex", alignItems: "center" }}
              aria-label="Previous month"
            >
              <ChevronLeft size={22} strokeWidth={2.5} />
            </button>
            <strong style={{ color: "#0f172a", fontSize: "1.2rem", fontFamily: "'Outfit', 'Inter', system-ui, sans-serif", fontWeight: 800 }}>
              {MONTH_NAMES[calMonth]} {calYear}
            </strong>
            <button
              type="button"
              onClick={nextMonth}
              style={{ background: "none", border: "none", color: "#1e3a5f", cursor: "pointer", padding: "4px 6px", display: "flex", alignItems: "center" }}
              aria-label="Next month"
            >
              <ChevronRight size={22} strokeWidth={2.5} />
            </button>
          </div>

          {/* Weekday headers: S M T W T F S */}
          <div style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", gap: "6px", marginBottom: "8px" }}>
            {["S", "M", "T", "W", "T", "F", "S"].map((d, i) => (
              <div
                key={i}
                style={{
                  textAlign: "center",
                  fontSize: "0.88rem",
                  color: "#334155",
                  fontWeight: 800,
                  padding: "2px 0"
                }}
              >
                {d}
              </div>
            ))}
          </div>

          {/* Calendar Grid: Consistently sized rounded-square cells via aspect-ratio 1 / 1 */}
          <div style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", gap: "6px", rowGap: "9px" }}>
            {Array.from({ length: firstDay }).map((_, i) => (
              <div key={`empty-${i}`} />
            ))}

            {Array.from({ length: daysInMonth }).map((_, i) => {
              const day = i + 1;
              const dateStr = formatCalDate(day);
              const isAssigned = assignedDates.has(dateStr);
              const isUpcoming = dateStr > todayStr;
              const isToday = dateStr === todayStr;
              const isOriginalCompleted = completedDates.has(dateStr);
              const isUnchecked = uncheckDates.has(dateStr);
              const isSelected = selectedDates.has(dateStr);
              const isEffectiveCompleted = (isOriginalCompleted && !isUnchecked) || isSelected;

              let bg = "#f1f5f9";
              let color = "#94a3b8";
              let border = "none";
              let cursor = "default";
              let disabled = true;
              let isScheduled = false;

              if (isEffectiveCompleted) {
                // Completed dates: Solid dark-green background, White bold date text
                bg = "#0d7a3e";
                color = "#ffffff";
                border = "none";
                cursor = "pointer";
                disabled = false;
              } else if (isAssigned && isUpcoming) {
                // Scheduled future dates: Very pale-green background, Thin light-green border, Dark-green date text, Diagonal light-green corner accent
                bg = "#ecfdf5";
                color = "#143e23";
                border = "1px solid #86efac";
                cursor = "not-allowed";
                disabled = true;
                isScheduled = true;
              } else if (isAssigned) {
                // Current date / Available to mark: White background, Prominent bright-green outline, Dark date text
                bg = "#ffffff";
                color = "#0f172a";
                border = "2px solid #16a34a";
                cursor = "pointer";
                disabled = false;
              } else {
                // Other unavailable dates: Very light-gray background with muted gray text
                bg = "#f1f5f9";
                color = "#94a3b8";
                border = "none";
                cursor = "default";
                disabled = true;
              }

              return (
                <button
                  key={day}
                  type="button"
                  disabled={disabled}
                  onClick={() => handleDateClick(dateStr)}
                  onPointerDown={(e) => {
                    if (isOriginalCompleted && !isUnchecked && !isUpcoming) {
                      touchStartPosRef.current = { x: e.clientX, y: e.clientY };
                      startLongPress(dateStr);
                    }
                  }}
                  onPointerMove={(e) => {
                    if (longPressTimerRef.current) {
                      const dx = Math.abs(e.clientX - touchStartPosRef.current.x);
                      const dy = Math.abs(e.clientY - touchStartPosRef.current.y);
                      if (dx > 8 || dy > 8) cancelLongPress();
                    }
                  }}
                  onPointerUp={cancelLongPress}
                  onPointerCancel={cancelLongPress}
                  onContextMenu={(e) => {
                    if (isOriginalCompleted && !isUnchecked) e.preventDefault();
                  }}
                  style={{
                    background: bg,
                    color,
                    border,
                    borderRadius: "11px",
                    padding: "0",
                    fontSize: "0.92rem",
                    fontWeight: isEffectiveCompleted ? 800 : isAssigned ? 800 : 600,
                    cursor,
                    textAlign: "center",
                    width: "100%",
                    aspectRatio: "1 / 1",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    position: "relative",
                    overflow: isScheduled ? "hidden" : "visible",
                    userSelect: "none",
                    WebkitUserSelect: "none",
                    transition: "all 0.15s ease",
                    boxSizing: "border-box"
                  }}
                  aria-label={`${dateStr}${isAssigned ? " - assigned" : ""}${isEffectiveCompleted ? " - completed" : ""}${isUpcoming ? " - upcoming" : ""}`}
                >
                  {/* Diagonal light-green corner accent for scheduled future dates */}
                  {isScheduled && (
                    <div
                      style={{
                        position: "absolute",
                        top: 0,
                        left: 0,
                        width: "14px",
                        height: "14px",
                        background: "#86efac",
                        clipPath: "polygon(0 0, 100% 0, 0 100%)",
                        WebkitClipPath: "polygon(0 0, 100% 0, 0 100%)",
                        pointerEvents: "none"
                      }}
                    />
                  )}

                  {/* Small red inverted triangle directly above today's cell */}
                  {isToday && (
                    <div
                      style={{
                        position: "absolute",
                        top: "-6.5px",
                        left: "50%",
                        transform: "translateX(-50%)",
                        width: 0,
                        height: 0,
                        borderLeft: "4.5px solid transparent",
                        borderRight: "4.5px solid transparent",
                        borderTop: "5.5px solid #dc2626",
                        pointerEvents: "none",
                        zIndex: 5
                      }}
                    />
                  )}

                  {day}
                </button>
              );
            })}
          </div>

          {/* Legend: Exactly 3 items in one single horizontal row */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              flexWrap: "nowrap",
              width: "100%",
              marginTop: "14px",
              paddingTop: "4px",
              boxSizing: "border-box"
            }}
          >
            {/* 1. Available to mark */}
            <div style={{ display: "flex", alignItems: "center", gap: "6px", fontSize: "0.76rem", color: "#334155", fontWeight: 600, whiteSpace: "nowrap" }}>
              <div
                style={{
                  width: "15px",
                  height: "15px",
                  borderRadius: "50%",
                  background: "#ffffff",
                  border: "2px solid #16a34a",
                  flexShrink: 0
                }}
              />
              <span>Available to mark</span>
            </div>

            {/* 2. Completed */}
            <div style={{ display: "flex", alignItems: "center", gap: "6px", fontSize: "0.76rem", color: "#334155", fontWeight: 600, whiteSpace: "nowrap" }}>
              <div
                style={{
                  width: "15px",
                  height: "15px",
                  borderRadius: "50%",
                  background: "#0d7a3e",
                  flexShrink: 0
                }}
              />
              <span>Completed</span>
            </div>

            {/* 3. Scheduled */}
            <div style={{ display: "flex", alignItems: "center", gap: "6px", fontSize: "0.76rem", color: "#334155", fontWeight: 600, whiteSpace: "nowrap" }}>
              <div
                style={{
                  width: "15px",
                  height: "15px",
                  borderRadius: "3.5px",
                  background: "#ecfdf5",
                  border: "1px solid #86efac",
                  position: "relative",
                  overflow: "hidden",
                  flexShrink: 0
                }}
              >
                <div
                  style={{
                    position: "absolute",
                    top: 0,
                    left: 0,
                    width: "7.5px",
                    height: "7.5px",
                    background: "#86efac",
                    clipPath: "polygon(0 0, 100% 0, 0 100%)",
                    WebkitClipPath: "polygon(0 0, 100% 0, 0 100%)"
                  }}
                />
              </div>
              <span>Scheduled</span>
            </div>
          </div>
        </div>

        {/* Assigned Workout Schedule Section */}
        {selectedStudentId && (
          <div style={{ marginTop: "22px", borderTop: "1.5px solid #e2e8f0", paddingTop: "18px" }}>
            <h3 style={{ color: "#143e23", fontSize: "1.1rem", fontWeight: 800, margin: "0 0 4px 0", fontFamily: "'Outfit', 'Inter', system-ui, sans-serif" }}>
              Assigned Workout Schedule
            </h3>
            <p style={{ color: "#64748b", fontSize: "0.84rem", margin: "0 0 14px 0", lineHeight: 1.4 }}>
              Tap pending dates to select. Press and hold completed dates to edit them.
            </p>

            {plans.length === 0 ? (
              <div style={{ background: "#f8fafc", borderRadius: "12px", padding: "16px", border: "1px solid #e2e8f0", textAlign: "center" }}>
                <p style={{ color: "#64748b", fontSize: "0.88rem", margin: 0 }}>
                  No active workout plan assigned for this student.<br />
                  <span style={{ fontSize: "0.8rem", color: "#94a3b8" }}>
                    Create a plan in the Assign tab first.
                  </span>
                </p>
              </div>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
                {plans.map(plan => {
                  const scheduleDates = getDateRange(plan.startDate, plan.endDate);
                  const planExs = plan.exercises || [];

                  return (
                    <div
                      key={plan.id}
                      style={{
                        background: "#ffffff",
                        border: "1.5px solid #e2e8f0",
                        borderRadius: "14px",
                        padding: "16px",
                        boxSizing: "border-box"
                      }}
                    >
                      {/* Plan Header: "18 October 2026 – 25 October 2026" */}
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "8px", marginBottom: "12px", borderBottom: "1px solid #f1f5f9", paddingBottom: "10px" }}>
                        <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                          <Calendar size={16} style={{ color: "#15803d" }} />
                          <strong style={{ color: "#143e23", fontSize: "0.95rem", fontWeight: 800 }}>
                            {formatDisplayDate(plan.startDate)} – {formatDisplayDate(plan.endDate)}
                          </strong>
                        </div>
                        <span
                          style={{
                            background: "#e2f1e7",
                            color: "#143e23",
                            fontSize: "0.78rem",
                            fontWeight: 800,
                            padding: "3px 12px",
                            borderRadius: "16px"
                          }}
                        >
                          {planExs.length} Asana{planExs.length !== 1 ? "s" : ""}
                        </span>
                      </div>

                      {/* Actual Assigned Schedule Dates */}
                      <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                        {scheduleDates.map(dateStr => {
                          const isFuture = dateStr > todayStr;
                          const isOriginalCompleted = completedDates.has(dateStr);
                          const isUnchecked = uncheckDates.has(dateStr);
                          const isSel = selectedDates.has(dateStr);
                          const isEffectiveCompleted = (isOriginalCompleted && !isUnchecked) || isSel;

                          let rowBg = "#ffffff";
                          let rowBorder = "1.5px solid #86efac";
                          let rowShadow = "none";

                          if (isFuture) {
                            rowBg = "#f8fafc";
                            rowBorder = "1px dashed #cbd5e1";
                          } else if (isEffectiveCompleted) {
                            rowBg = "#f0fdf4";
                            rowBorder = "1.5px solid #86efac";
                            rowShadow = "0 1px 4px rgba(21,128,61,0.08)";
                          } else {
                            // Pending state: white background, light-green border
                            rowBg = "#ffffff";
                            rowBorder = "1.5px solid #86efac";
                          }

                          return (
                            <div
                              key={dateStr}
                              onClick={isFuture ? undefined : () => handleDateClick(dateStr)}
                              onPointerDown={(e) => {
                                if (isOriginalCompleted && !isUnchecked && !isFuture) {
                                  touchStartPosRef.current = { x: e.clientX, y: e.clientY };
                                  startLongPress(dateStr);
                                }
                              }}
                              onPointerMove={(e) => {
                                if (longPressTimerRef.current) {
                                  const dx = Math.abs(e.clientX - touchStartPosRef.current.x);
                                  const dy = Math.abs(e.clientY - touchStartPosRef.current.y);
                                  if (dx > 8 || dy > 8) cancelLongPress();
                                }
                              }}
                              onPointerUp={cancelLongPress}
                              onPointerCancel={cancelLongPress}
                              onContextMenu={(e) => {
                                if (isOriginalCompleted && !isUnchecked) e.preventDefault();
                              }}
                              style={{
                                display: "flex",
                                justifyContent: "space-between",
                                alignItems: "center",
                                background: rowBg,
                                border: rowBorder,
                                borderRadius: "12px",
                                padding: "10px 14px",
                                cursor: isFuture ? "not-allowed" : "pointer",
                                boxShadow: rowShadow,
                                userSelect: "none",
                                WebkitUserSelect: "none",
                                transition: "all 0.15s ease",
                                opacity: isFuture ? 0.65 : 1
                              }}
                            >
                              <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                                <div
                                  style={{
                                    width: "22px",
                                    height: "22px",
                                    borderRadius: "6px",
                                    border: isEffectiveCompleted ? "none" : "1.5px solid #94a3b8",
                                    background: isEffectiveCompleted ? "#15803d" : "#ffffff",
                                    display: "flex",
                                    alignItems: "center",
                                    justifyContent: "center",
                                    color: "#ffffff"
                                  }}
                                >
                                  {isEffectiveCompleted && <Check size={14} strokeWidth={3} />}
                                </div>
                                <span style={{ fontSize: "0.92rem", fontWeight: 700, color: isFuture ? "#94a3b8" : "#0f172a" }}>
                                  {formatDisplayDate(dateStr)}
                                </span>
                              </div>

                              <div>
                                {isFuture ? (
                                  <span
                                    style={{
                                      display: "inline-flex",
                                      alignItems: "center",
                                      gap: "4px",
                                      background: "#f1f5f9",
                                      color: "#94a3b8",
                                      fontSize: "0.78rem",
                                      fontWeight: 700,
                                      padding: "4px 10px",
                                      borderRadius: "14px"
                                    }}
                                  >
                                    Upcoming
                                  </span>
                                ) : isEffectiveCompleted ? (
                                  <span
                                    style={{
                                      display: "inline-flex",
                                      alignItems: "center",
                                      gap: "4px",
                                      background: isSel ? "#143e23" : "#dcfce7",
                                      color: isSel ? "#ffffff" : "#166534",
                                      fontSize: "0.78rem",
                                      fontWeight: 800,
                                      padding: "4px 10px",
                                      borderRadius: "14px"
                                    }}
                                  >
                                    {isSel ? <Check size={13} /> : <CheckCircle2 size={13} />}
                                    {isSel ? "Selected to Mark" : "Completed"}
                                  </span>
                                ) : (
                                  <span
                                    style={{
                                      display: "inline-flex",
                                      alignItems: "center",
                                      gap: "4px",
                                      background: "#f1f5f9",
                                      color: "#64748b",
                                      fontSize: "0.78rem",
                                      fontWeight: 700,
                                      padding: "4px 10px",
                                      borderRadius: "14px"
                                    }}
                                  >
                                    <Clock size={13} />
                                    Pending
                                  </span>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Submit Completion Button (Clean label without counts per Requirement 3) */}
        <button
          type="button"
          style={{ ...S.submitBtn, marginTop: "24px", opacity: (submitting || totalChanges === 0) ? 0.7 : 1 }}
          onClick={handleSubmitCompletions}
          disabled={submitting || totalChanges === 0}
        >
          {submitting ? "Saving..." : "Submit completion"}
        </button>

        {/* Bottom Note */}
        <p style={{ fontSize: "0.82rem", color: "#64748b", margin: "16px 0 0 0", lineHeight: 1.45 }}>
          Submitting marks every assigned asana on each selected calendar date as completed for this student.
        </p>
      </div>
    </div>
  );
}

// ─── Main AssignWorkout Page Component ───────────────────────────────────────

export const AssignWorkout = ({ initialStudentId = null }) => {
  const { currentUser } = useAuth();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  // Read query params: ?assignTab=assign|assignments|completion & ?studentId=XYZ
  const urlTab = searchParams.get("assignTab");
  const urlStudentId = searchParams.get("studentId");
  const targetStudentId = initialStudentId || urlStudentId || "";

  const [internalTab, setInternalTab] = useState(() => {
    if (urlTab && ["assign", "assignments", "completion"].includes(urlTab)) {
      return urlTab;
    }
    return "assign";
  });

  const [students, setStudents] = useState(() => dataService.getCachedStudents(currentUser?.uid) || []);
  const [plans, setPlans] = useState([]);
  const [loadingPlans, setLoadingPlans] = useState(true);

  const [selectedChapter, setSelectedChapter] = useState(() => {
    if (targetStudentId) {
      const st = (dataService.getCachedStudents(currentUser?.uid) || []).find(s => (s.uid || s.id) === targetStudentId);
      if (st && isStudentInChapter(st, "Nedumangad")) return "Nedumangad";
    }
    return "Mundela";
  });

  // Edit / Prefill state
  const [editingPlan, setEditingPlan] = useState(null);
  const [prefill, setPrefill] = useState(targetStudentId ? { studentId: targetStudentId } : null);

  useEffect(() => {
    if (urlTab && ["assign", "assignments", "completion"].includes(urlTab)) {
      setInternalTab(urlTab);
    }
  }, [urlTab]);

  useEffect(() => {
    if (targetStudentId) {
      setPrefill(prev => ({ ...(prev || {}), studentId: targetStudentId }));
    }
  }, [targetStudentId]);

  // Load students for this trainer
  useEffect(() => {
    if (!currentUser?.uid) return;
    const unsub = dataService.subscribeToStudents(currentUser.uid, (studs) => {
      if (Array.isArray(studs)) {
        setStudents(studs);
      }
    });
    return () => {
      if (typeof unsub === "function") unsub();
    };
  }, [currentUser?.uid]);

  // Subscribe to real-time plans for this trainer
  useEffect(() => {
    if (!currentUser?.uid) return;
    setLoadingPlans(true);
    const unsub = planService.subscribeToTrainerPlans(currentUser.uid, (fetched) => {
      setPlans(fetched || []);
      setLoadingPlans(false);
    });
    return () => {
      if (typeof unsub === "function") unsub();
    };
  }, [currentUser?.uid]);

  // Active locked student IDs: any student who already has an active plan
  const lockedStudentIds = useMemo(() => {
    const locked = new Set();
    (plans || []).forEach(p => {
      if (p.status !== "deleted" && p.status !== "archived") {
        if (!editingPlan || p.id !== editingPlan.id) {
          locked.add(p.studentId);
        }
      }
    });
    return locked;
  }, [plans, editingPlan]);

  // Validate active-plan status for targetStudentId via Firebase
  useEffect(() => {
    if (!targetStudentId || editingPlan) return;
    let isCancelled = false;
    planService.getActivePlanForStudent(targetStudentId).then(activePlan => {
      if (isCancelled) return;
      if (activePlan) {
        // Student has an active workout plan -> navigate directly to Workout Assignments tab
        setInternalTab("assignments");
        setSearchParams(prev => {
          const next = new URLSearchParams(prev);
          next.set("assignTab", "assignments");
          next.set("studentId", targetStudentId);
          return next;
        }, { replace: true });
      }
    }).catch(err => console.warn("Error checking active plan in AssignWorkout:", err));
    return () => { isCancelled = true; };
  }, [targetStudentId, editingPlan]);

  // Manage prefill for targetStudentId
  useEffect(() => {
    if (targetStudentId && !lockedStudentIds.has(targetStudentId) && !editingPlan) {
      setPrefill(prev => ({ ...(prev || {}), studentId: targetStudentId }));
    }
  }, [targetStudentId, lockedStudentIds, editingPlan]);

  const switchTab = (tab) => {
    setInternalTab(tab);
    try {
      const q = targetStudentId ? `&studentId=${targetStudentId}` : "";
      navigate(`/trainer/assign-workout?assignTab=${tab}${q}`, { replace: true });
    } catch (e) {}
  };

  const handleEditPlan = (plan) => {
    setEditingPlan({
      id: plan.id,
      studentId: plan.studentId,
      startDate: plan.startDate,
      endDate: plan.endDate,
      exercises: (plan.exercises || []).map(e => {
        const hasCustom = e.useCustomSchedule !== undefined
          ? Boolean(e.useCustomSchedule)
          : Boolean(e.effectiveStartDate && e.effectiveEndDate && (e.effectiveStartDate !== plan.startDate || e.effectiveEndDate !== plan.endDate));
        let effStart = e.effectiveStartDate || plan.startDate;
        let effEnd = (e.effectiveEndDate && (e.effectiveEndDate > plan.startDate || e.isNew || hasCustom)) ? e.effectiveEndDate : plan.endDate;
        if (!hasCustom) {
          effStart = plan.startDate;
          effEnd = plan.endDate;
        }
        return {
          id: e.exerciseId || e.id || genId(),
          exerciseId: e.exerciseId || e.id,
          name: e.name || "",
          targetType: resolveTargetType(e),
          targetValue: resolveTargetValue(e),
          repetitions: e.repetitions || "",
          duration: e.duration || "",
          sets: e.sets || "",
          notes: e.notes || "",
          useCustomSchedule: hasCustom,
          effectiveStartDate: effStart,
          effectiveEndDate: effEnd,
          isNew: false
        };
      }),
      diet: plan.diet || plan.overallNotes || "",
      overallNotes: plan.diet || plan.overallNotes || ""
    });
    setPrefill(null);
    switchTab("assign");
  };

  const handleCreateSimilar = (plan) => {
    // Copy plan: Prefill Assign tab with dates/exercises, but leave student selectable
    setPrefill({
      startDate: plan.startDate,
      endDate: plan.endDate,
      exercises: (plan.exercises || []).map(e => ({
        id: genId(),
        name: e.name || "",
        targetType: resolveTargetType(e),
        targetValue: resolveTargetValue(e),
        repetitions: e.repetitions || "",
        duration: e.duration || "",
        sets: e.sets || "",
        notes: e.notes || "",
        effectiveStartDate: plan.startDate,
        effectiveEndDate: plan.endDate
      })),
      diet: plan.diet || plan.overallNotes || "",
      overallNotes: plan.diet || plan.overallNotes || ""
    });
    setEditingPlan(null);
    switchTab("assign");
  };

  const handleClearEditing = () => {
    setEditingPlan(null);
    switchTab("assignments");
  };

  const tabs = [
    { id: "assign", label: "1. Assign", icon: <CalendarCheck size={20} /> },
    { id: "assignments", label: "2. Assignments", icon: <ClipboardList size={20} /> },
    { id: "completion", label: "3. Completion", icon: <CalendarCheck size={20} /> }
  ];

  const getHeaderTitle = () => {
    if (internalTab === "completion") return "Workout Completion";
    if (internalTab === "assignments") return "Workout Assignments";
    return "Assign Workout";
  };

  const handleBack = () => {
    if (targetStudentId) {
      navigate(`/trainer/students/${targetStudentId}`);
    } else {
      navigate("/trainer?tab=students");
    }
  };

  return (
    <div style={S.pageWrap}>
      {/* Top Header Section (Clean white header, subtitle removed) */}
      <div style={S.topSection}>
        <BackButton onClick={handleBack} />
        <h1 style={S.headerTitle}>{getHeaderTitle()}</h1>
      </div>

      {/* Three Workflow Tabs Row moved upward */}
      <div style={S.tabRow}>
        {tabs.map(t => (
          <button
            key={t.id}
            id={`tab-${t.id}`}
            data-tab={t.id}
            type="button"
            style={S.tab(internalTab === t.id)}
            onClick={() => switchTab(t.id)}
          >
            {t.icon}
            <span>{t.label}</span>
          </button>
        ))}
      </div>

      {/* Tab Content */}
      <div style={S.content}>
        {internalTab === "assign" && (
          <AssignTab
            students={students}
            currentUser={currentUser}
            activePlans={plans}
            editingPlan={editingPlan}
            prefill={prefill}
            selectedChapter={selectedChapter}
            onChapterChange={setSelectedChapter}
            onClearEditing={handleClearEditing}
            onClearPrefill={() => setPrefill(null)}
            onSuccess={() => {
              setEditingPlan(null);
              switchTab("assignments");
            }}
          />
        )}
        {internalTab === "assignments" && (
          <AssignmentsTab
            students={students}
            currentUser={currentUser}
            plans={plans}
            loading={loadingPlans}
            targetStudentId={targetStudentId}
            selectedChapter={selectedChapter}
            onChapterChange={setSelectedChapter}
            onEditPlan={handleEditPlan}
            onCreateSimilar={handleCreateSimilar}
          />
        )}
        {internalTab === "completion" && (
          <CompletionTab
            students={students}
            currentUser={currentUser}
            initialStudentId={editingPlan?.studentId || prefill?.studentId || targetStudentId}
            selectedChapter={selectedChapter}
            onChapterChange={setSelectedChapter}
          />
        )}
      </div>
    </div>
  );
};

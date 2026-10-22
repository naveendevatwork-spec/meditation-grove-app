import {
  collection,
  query,
  where,
  getDocs,
  doc,
  setDoc,
  onSnapshot,
  writeBatch
} from "firebase/firestore";
import { db, isFirebaseConfigured } from "./firebase";

export const genId = () => `id_${Date.now()}_${Math.random().toString(36).substr(2, 8)}`;

export const getLocalTodayStr = (d = new Date()) => {
  const dateObj = d instanceof Date ? d : new Date(d);
  if (isNaN(dateObj.getTime())) return "";
  const year = dateObj.getFullYear();
  const month = String(dateObj.getMonth() + 1).padStart(2, "0");
  const day = String(dateObj.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

export const toLocalDateStr = (d) => getLocalTodayStr(d);

// Returns array of YYYY-MM-DD strings for inclusive range [start, end]
export const getDateRange = (startStr, endStr) => {
  const result = [];
  if (!startStr || !endStr) return result;
  const [sy, sm, sd] = startStr.split("-").map(Number);
  const [ey, em, ed] = endStr.split("-").map(Number);
  if (isNaN(sy) || isNaN(sm) || isNaN(sd) || isNaN(ey) || isNaN(em) || isNaN(ed)) return result;
  let cur = new Date(sy, sm - 1, sd);
  const end = new Date(ey, em - 1, ed);
  while (cur <= end) {
    const y = cur.getFullYear();
    const mo = String(cur.getMonth() + 1).padStart(2, "0");
    const d = String(cur.getDate()).padStart(2, "0");
    result.push(`${y}-${mo}-${d}`);
    cur = new Date(cur.getFullYear(), cur.getMonth(), cur.getDate() + 1);
  }
  return result;
};

export const formatDisplayDate = (str) => {
  if (!str) return "";
  const parts = str.split("-").map(Number);
  if (parts.length < 3 || isNaN(parts[0])) return str;
  const [y, m, d] = parts;
  const months = ["January","February","March","April","May","June","July","August","September","October","November","December"];
  return `${d} ${months[m - 1]} ${y}`;
};

export const formatShortDisplayDate = (str) => {
  if (!str) return "";
  const parts = str.split("-").map(Number);
  if (parts.length < 3 || isNaN(parts[0])) return str;
  const [y, m, d] = parts;
  const months = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
  return `${d} ${months[m - 1]} ${y}`;
};

export const formatCompactRange = (startStr, endStr) => {
  if (!startStr || !endStr) return "";
  const partsS = String(startStr).split("-").map(Number);
  const partsE = String(endStr).split("-").map(Number);
  if (partsS.length < 3 || partsE.length < 3 || isNaN(partsS[0]) || isNaN(partsE[0])) return "";
  const months = ["JAN","FEB","MAR","APR","MAY","JUN","JUL","AUG","SEP","OCT","NOV","DEC"];
  const sDay = partsS[2];
  const sMon = months[partsS[1] - 1] || "";
  const eDay = partsE[2];
  const eMon = months[partsE[1] - 1] || "";
  return `${sDay} ${sMon} – ${eDay} ${eMon}`;
};

export const isStudentInChapter = (student, chapter) => {
  if (!student) return false;
  const sChapter = String(student.chapter || student.profile?.chapter || "").toLowerCase().trim();
  const target = String(chapter || "Mundela").toLowerCase().trim();

  if (target === "nedumangad") {
    return sChapter.includes("nedu");
  }
  // Mundela
  return sChapter.includes("mun") || sChapter.includes("man") || (!sChapter.includes("nedu") && !sChapter);
};

export const resolveTargetType = (ex) => {
  if (!ex) return "reps";
  if (ex.targetType === "duration") return "duration";
  if (ex.targetType === "reps" || ex.targetType === "repetitions") return "reps";
  if (ex.duration && !ex.repetitions) return "duration";
  if (ex.repetitions) {
    const s = String(ex.repetitions).toLowerCase();
    if (s.includes("min") || s.includes("sec") || s.includes("hour")) {
      return "duration";
    }
  }
  return "reps";
};

export const resolveTargetValue = (ex) => {
  if (!ex) return "";
  if (ex.targetValue !== undefined && ex.targetValue !== null && String(ex.targetValue).trim() !== "") {
    return String(ex.targetValue).trim();
  }
  const type = resolveTargetType(ex);
  if (type === "duration") {
    const val = ex.duration || (typeof ex.repetitions === "string" && ex.repetitions.toLowerCase().includes("min") ? ex.repetitions : "");
    if (!val) return "";
    const match = String(val).match(/^(\d+(?:\.\d+)?)/);
    return match ? match[1] : String(val).trim();
  } else {
    const val = ex.repetitions || "";
    if (!val) return "";
    const match = String(val).match(/^(\d+)/);
    return match ? match[1] : String(val).trim();
  }
};

export const getExerciseTargetDisplay = (ex) => {
  if (!ex) return "";
  const tType = resolveTargetType(ex);
  const tVal = resolveTargetValue(ex);
  if (!tVal) return ""; // NEVER auto-default if empty!

  if (tType === "duration") {
    const match = String(tVal).match(/^(\d+(?:\.\d+)?)/);
    const num = match ? match[1] : String(tVal).replace(/[^\d.]/g, "");
    if (num) {
      const n = parseFloat(num);
      return `${num} ${n === 1 ? "minute" : "minutes"}`;
    }
    const str = String(tVal).trim();
    if (str) {
      return /min(ute)?s?/i.test(str) ? str : `${str} minutes`;
    }
    return "";
  } else {
    const match = String(tVal).match(/^(\d+)/);
    const num = match ? match[1] : String(tVal).replace(/[^\d]/g, "");
    if (num) {
      return `${num} reps`;
    }
    const str = String(tVal).trim();
    if (str) {
      return str.toLowerCase().includes("rep") ? str : `${str} reps`;
    }
    return "";
  }
};

export const formatSetsDisplay = (sets) => {
  if (!sets && sets !== 0) return "";
  const sStr = String(sets).trim();
  if (!sStr) return "";
  const num = parseInt(sStr, 10);
  if (!isNaN(num)) {
    return num === 1 ? "1 set" : `${num} sets`;
  }
  return sStr.toLowerCase().includes("set") ? sStr : `${sStr} sets`;
};

export const formatExerciseSummary = (ex) => {
  if (!ex) return "";
  const targetStr = getExerciseTargetDisplay(ex);
  const setsStr = formatSetsDisplay(ex.sets);

  if (targetStr && setsStr) {
    return `${targetStr} · ${setsStr}`;
  }
  if (targetStr) {
    return targetStr;
  }
  if (setsStr) {
    return setsStr;
  }
  return "";
};

export const isExerciseEffectiveOnDate = (exercise, dateStr, plan) => {
  if (!exercise || !dateStr) return false;
  const basketStart = plan?.startDate || "";
  const basketEnd = plan?.endDate || "";

  let effStart = basketStart;
  let effEnd = basketEnd;

  if (exercise.useCustomSchedule) {
    effStart = exercise.effectiveStartDate || basketStart;
    effEnd = exercise.effectiveEndDate || basketEnd;
  } else {
    // If useCustomSchedule is undefined, check if an existing saved asana had custom range
    if (exercise.useCustomSchedule === undefined && exercise.effectiveStartDate && exercise.effectiveEndDate) {
      if (exercise.effectiveStartDate !== basketStart || (exercise.effectiveEndDate !== basketStart && exercise.effectiveEndDate !== basketEnd)) {
        effStart = exercise.effectiveStartDate;
        effEnd = exercise.effectiveEndDate;
      }
    }
  }

  // Start date cannot be earlier than plan.startDate
  if (basketStart && effStart && effStart < basketStart) {
    effStart = basketStart;
  }

  // End date cannot be later than plan.endDate
  if (basketEnd && effEnd && effEnd > basketEnd) {
    effEnd = basketEnd;
  }

  if (effStart && dateStr < effStart) return false;
  if (effEnd && dateStr > effEnd) return false;
  return true;
};

export const getAssignedExercisesForDate = (plan, dateStr) => {
  if (!plan || !plan.startDate || !plan.endDate) return [];
  if (dateStr < plan.startDate || dateStr > plan.endDate) return [];
  if (plan.status === "deleted" || plan.status === "archived" || plan.active === false) return [];
  const exercises = Array.isArray(plan.exercises) ? plan.exercises : [];
  return exercises.filter(ex => isExerciseEffectiveOnDate(ex, dateStr, plan));
};

export const getHappinessMoodDetails = (val) => {
  if (val <= 20) return { text: "Extreme Sad", emoji: "😭", img: "extreme_sad.png", phrase: "Keep breathing. Your trainers are here to guide you." };
  if (val <= 40) return { text: "Sad & Tired", emoji: "😢", img: "sad.png", phrase: "A few subtle stretches can clear somatic blockages." };
  if (val <= 60) return { text: "Neutral & Stable", emoji: "😐", img: "neutral.png", phrase: "Consistent checkins keep your routine balanced." };
  if (val <= 80) return { text: "Happy & Balanced", emoji: "😊", img: "happy.png", phrase: "Great job! You're doing awesome." };
  return { text: "Extreme Happy", emoji: "🤩", img: "extreme_happy.png", phrase: "Outstanding energy! Your mind and body are in sync." };
};

const PLANS_COL = "workouts";
const COMPLETIONS_COL = "workout_logs";

export const planService = {
  // Deterministic id: planId_exerciseId_date ensures duplicate prevention
  completionDocId(planId, exerciseId, date) {
    return `${planId}_${exerciseId}_${date}`;
  },

  async savePlan(plan) {
    const id = plan.id || genId();
    // Check if another active plan already exists for this student (server-level validation)
    if (!plan.isEdit && plan.studentId) {
      const existing = await this.getActivePlanForStudent(plan.studentId);
      if (existing && existing.id !== id) {
        throw new Error("This student already has an active workout plan. Edit or delete their current plan before assigning a new one.");
      }
    }

    const todayStr = getLocalTodayStr();
    const startDate = plan.startDate || todayStr;
    const endDate = plan.endDate || todayStr;
    const dietText = (plan.diet !== undefined ? plan.diet : (plan.overallNotes || "")).trim();

    const rawExercises = Array.isArray(plan.exercises) ? plan.exercises : [];
    const normalizedExercises = rawExercises.map(e => {
      const exId = e.exerciseId || e.id || genId();
      const isCustom = Boolean(e.useCustomSchedule);
      let effStart = isCustom ? (e.effectiveStartDate || startDate) : startDate;
      let effEnd = isCustom ? (e.effectiveEndDate || endDate) : endDate;
      if (!isCustom && effEnd === startDate && endDate > startDate && !e.isNew) {
        effEnd = endDate;
      }
      return {
        ...e,
        id: exId,
        exerciseId: exId,
        name: (e.name || "").trim(),
        useCustomSchedule: isCustom,
        effectiveStartDate: effStart,
        effectiveEndDate: effEnd
      };
    });

    const finalPlan = {
      ...plan,
      id,
      startDate,
      endDate,
      diet: dietText,
      overallNotes: dietText,
      exercises: normalizedExercises,
      type: "date_range_plan",
      isPlan: true,
      status: plan.status || "active",
      name: plan.name || "Assigned Workout Plan",
      createdAt: plan.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    // AUTHORITATIVE WRITE: Must succeed on Firebase Firestore first
    if (isFirebaseConfigured && db) {
      const ref = doc(db, PLANS_COL, id);
      await setDoc(ref, finalPlan, { merge: true });
    }

    // Only update local storage cache AFTER successful server persistence
    try {
      const stored = JSON.parse(localStorage.getItem("mg_workout_plans") || "[]");
      const idx = stored.findIndex(p => p.id === id);
      if (idx >= 0) stored[idx] = finalPlan;
      else stored.push(finalPlan);
      localStorage.setItem("mg_workout_plans", JSON.stringify(stored));
    } catch (e) {
      console.warn("Local storage plan save error:", e);
    }

    return finalPlan;
  },

  async updatePlan(planId, updates) {
    if (!planId) throw new Error("Plan ID is required to update plan");
    const nowIso = new Date().toISOString();
    const todayStr = getLocalTodayStr();

    let cleanUpdates = { ...updates };
    if (updates.diet !== undefined || updates.overallNotes !== undefined) {
      const d = (updates.diet !== undefined ? updates.diet : updates.overallNotes || "").trim();
      cleanUpdates.diet = d;
      cleanUpdates.overallNotes = d;
    }

    if (Array.isArray(updates.exercises)) {
      cleanUpdates.exercises = updates.exercises.map(e => {
        const exId = e.exerciseId || e.id || genId();
        const baseStart = updates.startDate || todayStr;
        const baseEnd = updates.endDate || todayStr;
        const isCustom = Boolean(e.useCustomSchedule);
        let effStart = isCustom ? (e.effectiveStartDate || baseStart) : baseStart;
        let effEnd = isCustom ? (e.effectiveEndDate || baseEnd) : baseEnd;
        if (!isCustom && effEnd === baseStart && baseEnd > baseStart && !e.isNew) {
          effEnd = baseEnd;
        }
        return {
          ...e,
          id: exId,
          exerciseId: exId,
          name: (e.name || "").trim(),
          useCustomSchedule: isCustom,
          effectiveStartDate: effStart,
          effectiveEndDate: effEnd
        };
      });
    }

    const finalUpdates = {
      ...cleanUpdates,
      id: planId,
      type: "date_range_plan",
      isPlan: true,
      updatedAt: nowIso
    };

    // AUTHORITATIVE WRITE: Must update Firestore first
    if (isFirebaseConfigured && db) {
      const ref = doc(db, PLANS_COL, planId);
      await setDoc(ref, finalUpdates, { merge: true });
    }

    try {
      const stored = JSON.parse(localStorage.getItem("mg_workout_plans") || "[]");
      const idx = stored.findIndex(p => p.id === planId);
      if (idx >= 0) {
        stored[idx] = { ...stored[idx], ...finalUpdates };
      } else {
        stored.push(finalUpdates);
      }
      localStorage.setItem("mg_workout_plans", JSON.stringify(stored));
    } catch (e) {
      console.warn("Local storage updatePlan error:", e);
    }

    return finalUpdates;
  },

  async deletePlan(planId) {
    if (!planId) return;
    const nowIso = new Date().toISOString();

    // Soft-delete in Firestore so historical completion records remain safely intact
    if (isFirebaseConfigured && db) {
      const ref = doc(db, PLANS_COL, planId);
      await setDoc(ref, { status: "deleted", active: false, updatedAt: nowIso }, { merge: true });
    }

    try {
      const stored = JSON.parse(localStorage.getItem("mg_workout_plans") || "[]");
      const idx = stored.findIndex(p => p.id === planId);
      if (idx >= 0) {
        stored[idx] = { ...stored[idx], status: "deleted", active: false, updatedAt: nowIso };
        localStorage.setItem("mg_workout_plans", JSON.stringify(stored));
      }
    } catch (e) {
      console.warn("Local storage deletePlan error:", e);
    }
  },

  async getAllPlansForStudent(studentId) {
    let plans = [];
    if (isFirebaseConfigured && db) {
      try {
        const q = query(collection(db, PLANS_COL), where("studentId", "==", studentId));
        const snap = await getDocs(q);
        plans = snap.docs
          .map(d => ({ id: d.id, ...d.data() }))
          .filter(d => d.isPlan === true || d.type === "date_range_plan" || (d.startDate && d.endDate));
      } catch (err) {
        console.warn("Firestore getAllPlansForStudent warning:", err);
      }
    }
    if (plans.length === 0) {
      const stored = JSON.parse(localStorage.getItem("mg_workout_plans") || "[]");
      plans = stored.filter(p => p.studentId === studentId);
    }
    return plans;
  },

  async getActivePlanForStudent(studentId) {
    if (!studentId) return null;
    if (isFirebaseConfigured && db) {
      try {
        const q = query(collection(db, PLANS_COL), where("studentId", "==", studentId));
        const snap = await getDocs(q);
        const active = snap.docs
          .map(d => ({ id: d.id, ...d.data() }))
          .find(d => {
            const isPlanDoc = d.isPlan === true || d.type === "date_range_plan" || (d.startDate && d.endDate && Array.isArray(d.exercises));
            const isNotDeleted = d.status !== "deleted" && d.status !== "archived" && d.active !== false;
            return isPlanDoc && isNotDeleted;
          });
        if (active) return active;
        // If Firestore had documents for this student and none was active, return null
        if (snap.docs.length > 0) return null;
      } catch (e) {
        console.warn("getActivePlanForStudent query warning:", e);
      }
    }
    const stored = JSON.parse(localStorage.getItem("mg_workout_plans") || "[]");
    return stored.find(p => {
      const isPlanDoc = p.isPlan === true || p.type === "date_range_plan" || (p.startDate && p.endDate && Array.isArray(p.exercises));
      const isNotDeleted = p.status !== "deleted" && p.status !== "archived" && p.active !== false;
      return p.studentId === studentId && isPlanDoc && isNotDeleted;
    }) || null;
  },

  async getPlansForTrainer(trainerId) {
    let plans = [];
    if (isFirebaseConfigured && db) {
      try {
        const q = query(collection(db, PLANS_COL), where("trainerId", "==", trainerId));
        const snap = await getDocs(q);
        plans = snap.docs
          .map(d => ({ id: d.id, ...d.data() }))
          .filter(d => (d.isPlan === true || d.type === "date_range_plan") && d.status !== "deleted" && d.status !== "archived");
      } catch (err) {
        console.warn("Firestore getPlansForTrainer warning:", err);
      }
    }
    if (plans.length === 0) {
      const stored = JSON.parse(localStorage.getItem("mg_workout_plans") || "[]");
      plans = stored.filter(p => (!trainerId || p.trainerId === trainerId) && p.status !== "deleted" && p.status !== "archived");
    } else {
      try {
        const stored = JSON.parse(localStorage.getItem("mg_workout_plans") || "[]");
        const others = stored.filter(p => p.trainerId !== trainerId);
        localStorage.setItem("mg_workout_plans", JSON.stringify([...others, ...plans]));
      } catch (e) {}
    }
    return plans;
  },

  async getPlansForStudent(studentId) {
    let plans = [];
    if (isFirebaseConfigured && db) {
      try {
        const q = query(collection(db, PLANS_COL), where("studentId", "==", studentId));
        const snap = await getDocs(q);
        plans = snap.docs
          .map(d => ({ id: d.id, ...d.data() }))
          .filter(d => (d.isPlan === true || d.type === "date_range_plan") && d.status !== "deleted" && d.status !== "archived");
      } catch (err) {
        console.warn("Firestore getPlansForStudent warning:", err);
      }
    }
    if (plans.length === 0) {
      const stored = JSON.parse(localStorage.getItem("mg_workout_plans") || "[]");
      plans = stored.filter(p => p.studentId === studentId && p.status !== "deleted" && p.status !== "archived");
    } else {
      try {
        const stored = JSON.parse(localStorage.getItem("mg_workout_plans") || "[]");
        const others = stored.filter(p => p.studentId !== studentId);
        localStorage.setItem("mg_workout_plans", JSON.stringify([...others, ...plans]));
      } catch (e) {}
    }
    return plans;
  },

  subscribeToTrainerPlans(trainerId, callback) {
    if (!callback) return () => {};

    // Initial cache return for 0ms instant display
    try {
      const stored = JSON.parse(localStorage.getItem("mg_workout_plans") || "[]");
      const filtered = stored.filter(p => (!trainerId || p.trainerId === trainerId) && p.status !== "deleted" && p.status !== "archived");
      callback(filtered);
    } catch (e) {}

    if (!isFirebaseConfigured || !db) return () => {};

    try {
      const q = query(collection(db, PLANS_COL), where("trainerId", "==", trainerId));
      const unsub = onSnapshot(
        q,
        (snap) => {
          const fresh = snap.docs
            .map(d => ({ id: d.id, ...d.data() }))
            .filter(d => (d.isPlan === true || d.type === "date_range_plan" || (d.startDate && d.endDate && Array.isArray(d.exercises))) && d.status !== "deleted" && d.status !== "archived");
          try {
            const stored = JSON.parse(localStorage.getItem("mg_workout_plans") || "[]");
            const others = stored.filter(p => p.trainerId !== trainerId);
            localStorage.setItem("mg_workout_plans", JSON.stringify([...others, ...fresh]));
          } catch (e) {}
          callback(fresh);
        },
        (err) => console.warn("subscribeToTrainerPlans onSnapshot warning:", err)
      );
      return unsub;
    } catch (err) {
      console.warn("subscribeToTrainerPlans error:", err);
      return () => {};
    }
  },

  subscribeToStudentPlans(studentId, callback) {
    if (!studentId || !callback) return () => {};

    // Initial cache return
    try {
      const stored = JSON.parse(localStorage.getItem("mg_workout_plans") || "[]");
      const filtered = stored.filter(p => p.studentId === studentId && p.status !== "deleted" && p.status !== "archived");
      callback(filtered);
    } catch (e) {}

    if (!isFirebaseConfigured || !db) return () => {};

    try {
      const q = query(collection(db, PLANS_COL), where("studentId", "==", studentId));
      const unsub = onSnapshot(
        q,
        (snap) => {
          const fresh = snap.docs
            .map(d => ({ id: d.id, ...d.data() }))
            .filter(d => (d.isPlan === true || d.type === "date_range_plan" || (d.startDate && d.endDate && Array.isArray(d.exercises))) && d.status !== "deleted" && d.status !== "archived");
          try {
            const stored = JSON.parse(localStorage.getItem("mg_workout_plans") || "[]");
            const others = stored.filter(p => p.studentId !== studentId);
            localStorage.setItem("mg_workout_plans", JSON.stringify([...others, ...fresh]));
          } catch (e) {}
          callback(fresh);
        },
        (err) => console.warn("subscribeToStudentPlans onSnapshot warning:", err)
      );
      return unsub;
    } catch (err) {
      console.warn("subscribeToStudentPlans error:", err);
      return () => {};
    }
  },

  async markCompletions(records) {
    // records: [{ planId, exerciseId, date, studentId, completedBy, trainerId }]
    if (!Array.isArray(records) || records.length === 0) return;

    const nowIso = new Date().toISOString();
    const finalRecords = records.map(r => {
      const id = this.completionDocId(r.planId, r.exerciseId, r.date);
      return {
        id,
        ...r,
        type: "date_range_completion",
        completed: true,
        status: "completed",
        unmarkedAt: null,
        completedAt: r.completedAt || nowIso,
        updatedAt: nowIso
      };
    });

    // AUTHORITATIVE WRITE: Must commit to Firestore batch first
    if (isFirebaseConfigured && db) {
      const batch = writeBatch(db);
      for (const rec of finalRecords) {
        const ref = doc(db, COMPLETIONS_COL, rec.id);
        batch.set(ref, rec, { merge: true });
      }
      await batch.commit();
    }

    // Dual-write local storage cache only AFTER server confirmation
    try {
      const stored = JSON.parse(localStorage.getItem("mg_workout_completions") || "[]");
      finalRecords.forEach(rec => {
        const idx = stored.findIndex(c => c.id === rec.id || (c.studentId === rec.studentId && c.date === rec.date && c.exerciseId === rec.exerciseId));
        if (idx >= 0) stored[idx] = { ...stored[idx], ...rec };
        else stored.push(rec);
      });
      localStorage.setItem("mg_workout_completions", JSON.stringify(stored));
    } catch (e) {
      console.warn("Local storage markCompletions error:", e);
    }
  },

  async removeCompletions(records) {
    // records: [{ id?, planId, exerciseId, date, studentId }] or array of docId strings
    if (!Array.isArray(records) || records.length === 0) return;

    const nowIso = new Date().toISOString();
    const docIds = new Set();
    const studentDatePairs = new Set();

    records.forEach(r => {
      if (typeof r === "string") {
        docIds.add(r);
      } else {
        const id = r.id || this.completionDocId(r.planId, r.exerciseId, r.date);
        if (id) docIds.add(id);
        if (r.studentId && r.date) {
          studentDatePairs.add(`${r.studentId}___${r.date}`);
        }
      }
    });

    // Authoritative update in Firestore:
    // Mark as completed: false and status: "pending" via setDoc with merge: true
    // (guaranteed to succeed under production create/update security rules without breaking the sync stream)
    if (isFirebaseConfigured && db) {
      const updateBatch = writeBatch(db);

      // 1. Target all explicit doc IDs
      docIds.forEach(id => {
        const ref = doc(db, COMPLETIONS_COL, id);
        updateBatch.set(ref, {
          completed: false,
          status: "pending",
          unmarkedAt: nowIso,
          updatedAt: nowIso
        }, { merge: true });
      });

      // 2. Query any other completion logs for these student+date pairs in Firestore (e.g. created with auto IDs)
      for (const pair of studentDatePairs) {
        const [studentId, date] = pair.split("___");
        try {
          const q = query(
            collection(db, COMPLETIONS_COL),
            where("studentId", "==", studentId),
            where("date", "==", date)
          );
          const snap = await getDocs(q);
          snap.forEach(dSnap => {
            docIds.add(dSnap.id);
            updateBatch.set(dSnap.ref, {
              completed: false,
              status: "pending",
              unmarkedAt: nowIso,
              updatedAt: nowIso
            }, { merge: true });
          });
        } catch (e) {
          console.warn("Firestore removeCompletions date query warning:", e);
        }
      }

      await updateBatch.commit();
    }

    // Dual-write local storage cache: purge all matching records completely
    try {
      const stored = JSON.parse(localStorage.getItem("mg_workout_completions") || "[]");
      const filtered = stored.filter(c => {
        if (docIds.has(c.id)) return false;
        if (c.studentId && c.date && studentDatePairs.has(`${c.studentId}___${c.date}`)) return false;
        return true;
      });
      localStorage.setItem("mg_workout_completions", JSON.stringify(filtered));

      // Also clean old legacy log store if any
      const legacyLogs = JSON.parse(localStorage.getItem("mg_workouts_completed_logs") || "[]");
      const filteredLegacy = legacyLogs.filter(l => {
        if (docIds.has(l.id)) return false;
        if (l.studentId && (l.date || l.dateCompleted) && studentDatePairs.has(`${l.studentId}___${l.date || l.dateCompleted}`)) return false;
        return true;
      });
      localStorage.setItem("mg_workouts_completed_logs", JSON.stringify(filteredLegacy));
    } catch (e) {
      console.warn("Local storage removeCompletions error:", e);
    }
  },

  async getCompletionsForStudent(studentId) {
    let completions = [];
    if (isFirebaseConfigured && db) {
      try {
        const q = query(collection(db, COMPLETIONS_COL), where("studentId", "==", studentId));
        const snap = await getDocs(q);
        completions = snap.docs
          .map(d => ({ id: d.id, ...d.data() }))
          .filter(d => (d.type === "date_range_completion" || d.planId || d.exerciseId || d.workoutId) && d.completed !== false && d.status !== "pending" && d.status !== "deleted");
      } catch (err) {
        console.warn("Firestore getCompletionsForStudent warning:", err);
      }
    }
    if (completions.length === 0) {
      const stored = JSON.parse(localStorage.getItem("mg_workout_completions") || "[]");
      completions = stored.filter(c => c.studentId === studentId && c.completed !== false && c.status !== "pending");
    } else {
      try {
        const stored = JSON.parse(localStorage.getItem("mg_workout_completions") || "[]");
        const others = stored.filter(c => c.studentId !== studentId);
        localStorage.setItem("mg_workout_completions", JSON.stringify([...others, ...completions]));
      } catch (e) {}
    }
    return completions;
  },

  subscribeToStudentCompletions(studentId, callback) {
    if (!studentId || !callback) return () => {};

    // Initial cache return
    try {
      const stored = JSON.parse(localStorage.getItem("mg_workout_completions") || "[]");
      callback(stored.filter(c => c.studentId === studentId && c.completed !== false && c.status !== "pending"));
    } catch (e) {}

    if (!isFirebaseConfigured || !db) return () => {};

    try {
      const q = query(collection(db, COMPLETIONS_COL), where("studentId", "==", studentId));
      const unsub = onSnapshot(
        q,
        (snap) => {
          const fresh = snap.docs
            .map(d => ({ id: d.id, ...d.data() }))
            .filter(d => (d.type === "date_range_completion" || d.planId || d.exerciseId || d.workoutId) && d.completed !== false && d.status !== "pending" && d.status !== "deleted");
          try {
            const stored = JSON.parse(localStorage.getItem("mg_workout_completions") || "[]");
            const others = stored.filter(c => c.studentId !== studentId);
            localStorage.setItem("mg_workout_completions", JSON.stringify([...others, ...fresh]));
          } catch (e) {}
          callback(fresh);
        },
        (err) => console.warn("subscribeToStudentCompletions onSnapshot warning:", err)
      );
      return unsub;
    } catch (err) {
      console.warn("subscribeToStudentCompletions error:", err);
      return () => {};
    }
  }
};

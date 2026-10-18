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

    const finalPlan = {
      ...plan,
      id,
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
    const finalUpdates = {
      ...updates,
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
      const filtered = stored.filter(p => p.id !== planId);
      localStorage.setItem("mg_workout_plans", JSON.stringify(filtered));
    } catch (e) {
      console.warn("Local storage deletePlan error:", e);
    }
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
            .filter(d => (d.isPlan === true || d.type === "date_range_plan") && d.status !== "deleted" && d.status !== "archived");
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
            .filter(d => (d.isPlan === true || d.type === "date_range_plan") && d.status !== "deleted" && d.status !== "archived");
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
        const idx = stored.findIndex(c => c.id === rec.id);
        if (idx >= 0) stored[idx] = rec;
        else stored.push(rec);
      });
      localStorage.setItem("mg_workout_completions", JSON.stringify(stored));
    } catch (e) {
      console.warn("Local storage markCompletions error:", e);
    }
  },

  async removeCompletions(records) {
    // records: [{ planId, exerciseId, date }] or array of docId strings
    if (!Array.isArray(records) || records.length === 0) return;

    const docIds = records.map(r => (typeof r === "string" ? r : this.completionDocId(r.planId, r.exerciseId, r.date)));

    // AUTHORITATIVE DELETE: Remove from Firestore batch first
    if (isFirebaseConfigured && db) {
      const batch = writeBatch(db);
      for (const id of docIds) {
        const ref = doc(db, COMPLETIONS_COL, id);
        batch.delete(ref);
      }
      await batch.commit();
    }

    // Dual-write local storage cache
    try {
      const stored = JSON.parse(localStorage.getItem("mg_workout_completions") || "[]");
      const filtered = stored.filter(c => !docIds.includes(c.id));
      localStorage.setItem("mg_workout_completions", JSON.stringify(filtered));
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
          .filter(d => d.type === "date_range_completion" || d.planId);
      } catch (err) {
        console.warn("Firestore getCompletionsForStudent warning:", err);
      }
    }
    if (completions.length === 0) {
      const stored = JSON.parse(localStorage.getItem("mg_workout_completions") || "[]");
      completions = stored.filter(c => c.studentId === studentId);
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
      callback(stored.filter(c => c.studentId === studentId));
    } catch (e) {}

    if (!isFirebaseConfigured || !db) return () => {};

    try {
      const q = query(collection(db, COMPLETIONS_COL), where("studentId", "==", studentId));
      const unsub = onSnapshot(
        q,
        (snap) => {
          const fresh = snap.docs
            .map(d => ({ id: d.id, ...d.data() }))
            .filter(d => d.type === "date_range_completion" || d.planId);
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

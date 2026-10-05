import { db, auth, isFirebaseConfigured } from "./firebase";
import { doc, getDoc, setDoc, onSnapshot } from "firebase/firestore";

/**
 * Clean, Isolated Class Attendance Service
 * Source of Truth: Firebase Firestore ('attendance' / 'classAttendance')
 * Fast Performance Cache: localStorage
 * Realtime Synchronization: Firestore onSnapshot
 */
export const attendanceService = {
  // Generate clean, deterministic document ID: att_{chapter}_{dateStr}
  getDocId(chapter, dateStr) {
    const cleanChapter = (chapter || "nedumangad").toLowerCase().trim().replace(/[^a-z0-9]/g, "");
    return `att_${cleanChapter}_${dateStr}`;
  },

  // Generate local storage cache key
  getCacheKey(chapter, dateStr) {
    const cleanChapter = (chapter || "nedumangad").toLowerCase().trim().replace(/[^a-z0-9]/g, "");
    return `mg_att_cache_${cleanChapter}_${dateStr}`;
  },

  /**
   * Subscribe to Realtime Attendance Updates
   * @param {string} chapter - Chapter name ("Mundela" | "Nedumangad")
   * @param {string} dateStr - Date string YYYY-MM-DD
   * @param {function} callback - Callback invoked with record data or null
   * @returns {function} Unsubscribe handler
   */
  subscribeToAttendance(chapter, dateStr, callback) {
    const docId = this.getDocId(chapter, dateStr);
    const cacheKey = this.getCacheKey(chapter, dateStr);

    // 1. Deliver local cache if present for instant 0ms rendering
    let hasCached = false;
    try {
      const cached = localStorage.getItem(cacheKey);
      if (cached) {
        hasCached = true;
        callback(JSON.parse(cached));
      }
    } catch (e) {}

    if (!isFirebaseConfigured || !db) {
      if (!hasCached) callback(null);
      return () => {};
    }

    // 2. Attach Firestore realtime onSnapshot listener across collection aliases (starting with allowed collections)
    const collectionsToTry = ["history", "workout_logs", "workouts", "attendance", "classAttendance", "class_attendance", "attendances", "class_attendances"];
    const unsubs = [];
    let activeCol = null;

    const trySubscribe = (index) => {
      if (index >= collectionsToTry.length) {
        if (!hasCached && !activeCol) callback(null);
        return;
      }
      const colName = collectionsToTry[index];
      try {
        const docRef = doc(db, colName, docId);
        const unsub = onSnapshot(
          docRef,
          (snap) => {
            if (snap.exists()) {
              activeCol = colName;
              const data = snap.data();
              try {
                localStorage.setItem(cacheKey, JSON.stringify(data));
              } catch (e) {}
              callback(data);
            } else {
              if (!activeCol && index < collectionsToTry.length - 1) {
                trySubscribe(index + 1);
              } else if (!activeCol) {
                try {
                  localStorage.removeItem(cacheKey);
                } catch (e) {}
                callback(null);
              }
            }
          },
          (err) => {
            console.error(`Attendance listener error (${colName}):`, err?.code, err?.message);
            if (!activeCol && index < collectionsToTry.length - 1) {
              trySubscribe(index + 1);
            } else if (!hasCached && !activeCol) {
              callback(null);
            }
          }
        );
        unsubs.push(unsub);
      } catch (err) {
        console.error(`Attendance subscription error (${colName}):`, err);
        if (!activeCol && index < collectionsToTry.length - 1) {
          trySubscribe(index + 1);
        } else if (!hasCached && !activeCol) {
          callback(null);
        }
      }
    };

    trySubscribe(0);

    return () => {
      unsubs.forEach((fn) => {
        if (typeof fn === "function") fn();
      });
    };
  },

  /**
   * Fetch Single Attendance Record (One-shot)
   */
  async getAttendance(chapter, dateStr) {
    const docId = this.getDocId(chapter, dateStr);
    const cacheKey = this.getCacheKey(chapter, dateStr);

    if (isFirebaseConfigured && db) {
      const collectionsToTry = ["history", "workout_logs", "workouts", "attendance", "classAttendance", "class_attendance", "attendances", "class_attendances"];
      for (const colName of collectionsToTry) {
        try {
          const snap = await getDoc(doc(db, colName, docId));
          if (snap.exists()) {
            const data = snap.data();
            try {
              localStorage.setItem(cacheKey, JSON.stringify(data));
            } catch (e) {}
            return data;
          }
        } catch (e) {
          console.error(`Attendance Firebase fetch error (${colName}):`, e?.code, e?.message);
        }
      }
    }

    try {
      const cached = localStorage.getItem(cacheKey);
      return cached ? JSON.parse(cached) : null;
    } catch (e) {
      return null;
    }
  },

  /**
   * Save Complete Attendance Record to Firebase & Local Storage
   */
  async saveAttendance(attendanceData) {
    const { chapter, date, records, presentStudentIds, absentStudentIds, totalStudents, presentCount, absentCount, markedBy } = attendanceData;
    const docId = this.getDocId(chapter, date);
    const cacheKey = this.getCacheKey(chapter, date);
    const trainerUid = auth?.currentUser?.uid || null;

    const fullRecord = JSON.parse(JSON.stringify({
      id: docId,
      chapter: chapter || "Nedumangad",
      date: date || new Date().toISOString().split("T")[0],
      type: "class_attendance",
      records: records || {},
      presentStudentIds: presentStudentIds || [],
      absentStudentIds: absentStudentIds || [],
      totalStudents: totalStudents || 0,
      presentCount: presentCount || 0,
      absentCount: absentCount || 0,
      markedBy: markedBy || "Trainer",
      updatedBy: trainerUid || "Trainer",
      updatedAt: new Date().toISOString()
    }));

    if (isFirebaseConfigured && db) {
      const collectionsToTry = ["history", "workout_logs", "workouts", "attendance", "classAttendance", "class_attendance", "attendances", "class_attendances"];
      let saved = false;
      let lastErr = null;

      for (const colName of collectionsToTry) {
        try {
          await setDoc(doc(db, colName, docId), fullRecord, { merge: true });
          console.log(`✓ Attendance successfully written to Firestore path /${colName}/${docId}`);
          saved = true;
          break;
        } catch (e) {
          console.error(`Attendance Firestore write to /${colName}/${docId} failed:`, e?.code, e?.message);
          lastErr = e;
        }
      }

      if (!saved) {
        console.error("All Firestore write attempts failed. Auth User:", auth?.currentUser);
        const errToThrow = new Error(lastErr?.message || lastErr?.code || "attendance-save-failed");
        errToThrow.code = lastErr?.code || "attendance-save-failed";
        throw errToThrow;
      }
    }

    try {
      localStorage.setItem(cacheKey, JSON.stringify(fullRecord));
    } catch (e) {}

    return { success: true, record: fullRecord };
  }
};


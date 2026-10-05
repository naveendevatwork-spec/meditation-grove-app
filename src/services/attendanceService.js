import { db, auth, isFirebaseConfigured } from "./firebase";
import { doc, getDoc, setDoc, onSnapshot } from "firebase/firestore";

/**
 * Clean, Isolated Class Attendance Service
 * Source of Truth: Firebase Firestore ('classAttendance' collection ONLY)
 * Fast Performance Cache: localStorage
 * Realtime Synchronization: Firestore onSnapshot
 */
export const attendanceService = {
  // Generate clean, deterministic document ID: class_attendance_<chapter>_<YYYY-MM-DD>
  getDocId(chapter, dateStr) {
    const cleanChapter = (chapter || "Nedumangad").trim().replace(/[^a-zA-Z0-9]/g, "");
    return `class_attendance_${cleanChapter}_${dateStr}`;
  },

  // Generate local storage cache key
  getCacheKey(chapter, dateStr) {
    const cleanChapter = (chapter || "Nedumangad").trim().replace(/[^a-zA-Z0-9]/g, "");
    return `mg_att_cache_${cleanChapter}_${dateStr}`;
  },

  /**
   * Subscribe to Realtime Class Attendance Updates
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

    // 2. Attach SINGLE Firestore realtime onSnapshot listener on /classAttendance ONLY
    try {
      const docRef = doc(db, "classAttendance", docId);
      const unsub = onSnapshot(
        docRef,
        (snap) => {
          if (snap.exists()) {
            const data = snap.data();
            try {
              localStorage.setItem(cacheKey, JSON.stringify(data));
            } catch (e) {}
            callback(data);
          } else {
            try {
              localStorage.removeItem(cacheKey);
            } catch (e) {}
            callback(null);
          }
        },
        (err) => {
          console.error(`Class attendance listener error (/classAttendance/${docId}):`, err?.code, err?.message);
          if (!hasCached) callback(null);
        }
      );

      return unsub;
    } catch (err) {
      console.error(`Class attendance subscription error (/classAttendance/${docId}):`, err);
      if (!hasCached) callback(null);
      return () => {};
    }
  },

  /**
   * Fetch Single Class Attendance Record (One-shot fallback)
   */
  async getAttendance(chapter, dateStr) {
    const docId = this.getDocId(chapter, dateStr);
    const cacheKey = this.getCacheKey(chapter, dateStr);

    if (isFirebaseConfigured && db) {
      try {
        const snap = await getDoc(doc(db, "classAttendance", docId));
        if (snap.exists()) {
          const data = snap.data();
          try {
            localStorage.setItem(cacheKey, JSON.stringify(data));
          } catch (e) {}
          return data;
        }
      } catch (e) {
        console.error(`Class attendance fetch error (/classAttendance/${docId}):`, e?.code, e?.message);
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
   * Save Complete Class Attendance Record to Firebase & Local Storage
   */
  async saveAttendance(attendanceData) {
    const { chapter, date, records, presentStudentIds, absentStudentIds, totalStudents, presentCount, absentCount, markedBy } = attendanceData;
    const cleanChapter = chapter || "Nedumangad";
    const dateStr = date || new Date().toISOString().split("T")[0];
    const docId = this.getDocId(cleanChapter, dateStr);
    const cacheKey = this.getCacheKey(cleanChapter, dateStr);
    const trainerUid = auth?.currentUser?.uid || null;

    const fullRecord = JSON.parse(JSON.stringify({
      id: docId,
      chapter: cleanChapter,
      date: dateStr,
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
      try {
        await setDoc(doc(db, "classAttendance", docId), fullRecord, { merge: true });
        console.log(`✓ Class attendance written to Firestore path /classAttendance/${docId}`);
      } catch (e) {
        console.error(`Class attendance write to /classAttendance/${docId} failed:`, e?.code, e?.message);
        throw e;
      }
    }

    try {
      localStorage.setItem(cacheKey, JSON.stringify(fullRecord));
    } catch (e) {}

    return { success: true, record: fullRecord };
  }
};

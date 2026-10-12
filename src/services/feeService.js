import { db, auth, isFirebaseConfigured } from "./firebase";
import { 
  doc, 
  getDoc, 
  setDoc, 
  deleteDoc,
  onSnapshot, 
  collection, 
  query, 
  where, 
  getDocs 
} from "firebase/firestore";

/**
 * Isolated Real-time Monthly Fees Tracking Service
 * Source of Truth: Firebase Firestore ('feeRecords' collection ONLY)
 * Cache: localStorage (updated strictly by Firebase data)
 * Realtime Sync: Single Firestore onSnapshot listener per month
 */
export const feeService = {
  getDocId(studentId, year, month) {
    const monthStr = String(month).padStart(2, "0");
    return `fee_${studentId}_${year}_${monthStr}`;
  },

  getCacheKey(year, month) {
    const monthStr = String(month).padStart(2, "0");
    return `mg_fee_records_${year}_${monthStr}`;
  },

  /**
   * Clear all local storage cache keys related to fee records
   */
  clearLocalFeeCache() {
    try {
      for (let i = localStorage.length - 1; i >= 0; i--) {
        const key = localStorage.key(i);
        if (key && key.startsWith("mg_fee_records_")) {
          localStorage.removeItem(key);
        }
      }
    } catch (e) {}
  },

  /**
   * One-time Cleanup of test/corrupted fee records from Firestore
   */
  async resetAndCleanupTestFeeRecords() {
    this.clearLocalFeeCache();
    if (!isFirebaseConfigured || !db) return { success: true };

    const collectionsToClean = ["feeRecords", "history", "workout_logs", "workouts", "fee_records", "fees"];
    for (const colName of collectionsToClean) {
      try {
        const snapshot = await getDocs(collection(db, colName));
        for (const docSnap of snapshot.docs) {
          const docId = docSnap.id;
          const data = docSnap.data();
          const isFeeDoc = docId.startsWith("fee_") || 
                           docId.startsWith("fee_monthly_") || 
                           data?.type === "fee_record" || 
                           data?.type === "monthly_fee_summary";
          if (isFeeDoc) {
            try {
              await deleteDoc(doc(db, colName, docId));
              console.log(`✓ Deleted test fee document /${colName}/${docId}`);
            } catch (err) {
              console.warn(`Failed to delete /${colName}/${docId}:`, err);
            }
          }
        }
      } catch (e) {
        console.warn(`Collection cleanup check warning for /${colName}:`, e);
      }
    }
    return { success: true };
  },

  /**
   * Subscribe to Realtime Monthly Fee Updates across devices
   */
  subscribeToFeeRecords(year, month, callback) {
    if (typeof callback !== "function") return () => {};

    const numYear = Number(year);
    const numMonth = Number(month);
    const monthStr = String(numMonth).padStart(2, "0");
    const cacheKey = this.getCacheKey(numYear, numMonth);

    // 1. Deliver local cache if present for instant 0ms startup
    let hasCached = false;
    try {
      const cached = localStorage.getItem(cacheKey);
      if (cached) {
        hasCached = true;
        callback(JSON.parse(cached));
      }
    } catch (e) {}

    if (!isFirebaseConfigured || !db) {
      if (!hasCached) callback({});
      return () => {};
    }

    // 2. Attach SINGLE Firestore realtime onSnapshot query on /feeRecords ONLY
    try {
      const q = query(
        collection(db, "feeRecords"),
        where("year", "==", numYear),
        where("month", "==", numMonth)
      );

      const unsub = onSnapshot(
        q,
        (snap) => {
          const records = {};
          snap.forEach((docSnap) => {
            const data = docSnap.data();
            if (data && data.studentId) {
              records[data.studentId] = data;
            }
          });
          // Firebase is master: Always update localStorage cache with fresh server data
          try {
            localStorage.setItem(cacheKey, JSON.stringify(records));
          } catch (e) {}
          callback(records);
        },
        (err) => {
          console.warn(`Fee records onSnapshot warning (/feeRecords):`, err?.code, err?.message);
          if (!hasCached) {
            callback({});
          }
        }
      );

      return unsub;
    } catch (err) {
      console.warn("Failed to subscribe to /feeRecords:", err);
      if (!hasCached) callback({});
      return () => {};
    }
  },

  /**
   * Fetch Fee Records (One-shot fallback)
   */
  async getFeeRecords(year, month) {
    const numYear = Number(year);
    const numMonth = Number(month);
    const cacheKey = this.getCacheKey(numYear, numMonth);

    if (isFirebaseConfigured && db) {
      try {
        const q = query(
          collection(db, "feeRecords"),
          where("year", "==", numYear),
          where("month", "==", numMonth)
        );
        const qSnap = await getDocs(q);
        const records = {};
        qSnap.forEach(docSnap => {
          const d = docSnap.data();
          if (d && d.studentId) {
            records[d.studentId] = d;
          }
        });
        try {
          localStorage.setItem(cacheKey, JSON.stringify(records));
        } catch (e) {}
        return records;
      } catch (e) {
        console.warn(`Fee records fetch warning (/feeRecords):`, e?.code, e?.message);
      }
    }

    try {
      const cached = localStorage.getItem(cacheKey);
      return cached ? JSON.parse(cached) : {};
    } catch (e) {
      return {};
    }
  },

  /**
   * Save Fee Record to Firebase & Local Storage
   */
  async saveFeeRecord(record) {
    const { studentId, year, month } = record;
    const numYear = Number(year);
    const numMonth = Number(month);
    const docId = this.getDocId(studentId, numYear, numMonth);
    const cacheKey = this.getCacheKey(numYear, numMonth);
    const trainerUid = auth?.currentUser?.uid || null;

    const fullRecord = JSON.parse(JSON.stringify({
      id: docId,
      studentId,
      studentName: record.studentName || "Student",
      chapter: record.chapter || "Nedumangad",
      year: numYear,
      month: numMonth,
      status: record.status || "Pending",
      amount: record.status === "Paid" ? (parseFloat(record.amount) || 0) : 0,
      paymentMethod: record.status === "Paid" ? (record.paymentMethod || "UPI") : "Other",
      paymentDate: record.status === "Paid" ? (record.paymentDate || new Date().toISOString().split("T")[0]) : "-",
      note: record.note || "",
      updatedBy: trainerUid || "Trainer",
      updatedAt: new Date().toISOString()
    }));

    // Update Local Storage Cache for instant UI feedback
    const localMap = JSON.parse(localStorage.getItem(cacheKey) || "{}");
    localMap[studentId] = fullRecord;
    try {
      localStorage.setItem(cacheKey, JSON.stringify(localMap));
    } catch (e) {}

    // Save to /feeRecords ONLY
    if (isFirebaseConfigured && db) {
      try {
        await setDoc(doc(db, "feeRecords", docId), fullRecord, { merge: true });
        console.log(`✓ Fee record written to Firestore path /feeRecords/${docId}`);
      } catch (e) {
        console.error(`Fee record write to /feeRecords/${docId} failed:`, e?.code, e?.message);
        throw e;
      }
    }

    return { success: true, record: fullRecord };
  }
};

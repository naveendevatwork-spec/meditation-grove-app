import { db, auth, isFirebaseConfigured } from "./firebase";
import { doc, getDoc, setDoc, onSnapshot, collection, query, where, getDocs } from "firebase/firestore";

/**
 * Isolated Real-time Monthly Fees Tracking Service
 * Source of Truth: Firebase Firestore (using permitted collections fallback: history -> workout_logs -> workouts -> feeRecords)
 * Performance Cache: localStorage
 * Realtime Synchronization: Firestore onSnapshot
 */
export const feeService = {
  getDocId(year, month) {
    const monthStr = String(month).padStart(2, "0");
    return `fee_monthly_${year}_${monthStr}`;
  },

  getCacheKey(year, month) {
    const monthStr = String(month).padStart(2, "0");
    return `mg_fee_records_${year}_${monthStr}`;
  },

  /**
   * Subscribe to Realtime Monthly Fee Updates across devices
   */
  subscribeToFeeRecords(year, month, callback) {
    if (typeof callback !== "function") return () => {};

    const numYear = Number(year);
    const numMonth = Number(month);
    const docId = this.getDocId(numYear, numMonth);
    const cacheKey = this.getCacheKey(numYear, numMonth);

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
      if (!hasCached) callback({});
      return () => {};
    }

    // 2. Attach Firestore realtime onSnapshot listener across permitted collections
    const collectionsToTry = ["history", "workout_logs", "workouts", "feeRecords", "fee_records", "fees"];
    const unsubs = [];
    let activeCol = null;

    const trySubscribe = (index) => {
      if (index >= collectionsToTry.length) {
        if (!hasCached && !activeCol) callback({});
        return;
      }
      const colName = collectionsToTry[index];
      try {
        // A. Listen to monthly consolidated fee document (primary real-time source)
        const docRef = doc(db, colName, docId);
        const unsubDoc = onSnapshot(
          docRef,
          (snap) => {
            if (snap.exists()) {
              activeCol = colName;
              const data = snap.data();
              const records = data?.records || {};
              try {
                localStorage.setItem(cacheKey, JSON.stringify(records));
              } catch (e) {}
              callback(records);
            } else if (!activeCol && index < collectionsToTry.length - 1) {
              trySubscribe(index + 1);
            }
          },
          (err) => {
            console.warn(`Fee listener error (${colName}/${docId}):`, err?.code, err?.message);
            if (!activeCol && index < collectionsToTry.length - 1) {
              trySubscribe(index + 1);
            }
          }
        );
        unsubs.push(unsubDoc);

        // B. Query collection where year and month match as secondary listener
        try {
          const q = query(
            collection(db, colName),
            where("year", "==", numYear),
            where("month", "==", numMonth)
          );
          const unsubQuery = onSnapshot(
            q,
            (snap) => {
              if (!snap.empty) {
                const queryRecords = {};
                snap.forEach((docSnap) => {
                  const d = docSnap.data();
                  if (d && d.studentId) {
                    queryRecords[d.studentId] = d;
                  } else if (d && d.records) {
                    Object.assign(queryRecords, d.records);
                  }
                });
                if (Object.keys(queryRecords).length > 0) {
                  activeCol = colName;
                  try {
                    const existingCache = JSON.parse(localStorage.getItem(cacheKey) || "{}");
                    const merged = { ...existingCache, ...queryRecords };
                    localStorage.setItem(cacheKey, JSON.stringify(merged));
                    callback(merged);
                  } catch (e) {
                    callback(queryRecords);
                  }
                }
              }
            },
            () => {}
          );
          unsubs.push(unsubQuery);
        } catch (qErr) {}

      } catch (err) {
        console.warn(`Fee subscription error (${colName}):`, err);
        if (!activeCol && index < collectionsToTry.length - 1) {
          trySubscribe(index + 1);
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
   * Fetch Fee Records (One-shot fallback)
   */
  async getFeeRecords(year, month) {
    const numYear = Number(year);
    const numMonth = Number(month);
    const docId = this.getDocId(numYear, numMonth);
    const cacheKey = this.getCacheKey(numYear, numMonth);

    if (isFirebaseConfigured && db) {
      const collectionsToTry = ["history", "workout_logs", "workouts", "feeRecords", "fee_records", "fees"];
      for (const colName of collectionsToTry) {
        try {
          // 1. Try single monthly doc
          const snap = await getDoc(doc(db, colName, docId));
          if (snap.exists()) {
            const data = snap.data();
            const records = data?.records || {};
            try {
              localStorage.setItem(cacheKey, JSON.stringify(records));
            } catch (e) {}
            return records;
          }

          // 2. Try collection query
          const q = query(
            collection(db, colName),
            where("year", "==", numYear),
            where("month", "==", numMonth)
          );
          const qSnap = await getDocs(q);
          if (!qSnap.empty) {
            const records = {};
            qSnap.forEach(docSnap => {
              const d = docSnap.data();
              if (d && d.studentId) {
                records[d.studentId] = d;
              } else if (d && d.records) {
                Object.assign(records, d.records);
              }
            });
            try {
              localStorage.setItem(cacheKey, JSON.stringify(records));
            } catch (e) {}
            return records;
          }
        } catch (e) {
          console.warn(`Fee records fetch warning (${colName}):`, e?.code, e?.message);
        }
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
    const monthStr = String(numMonth).padStart(2, "0");
    const singleDocId = `fee_${studentId}_${numYear}_${monthStr}`;
    const monthlyDocId = this.getDocId(numYear, numMonth);
    const cacheKey = this.getCacheKey(numYear, numMonth);
    const trainerUid = auth?.currentUser?.uid || null;

    const fullRecord = JSON.parse(JSON.stringify({
      ...record,
      id: singleDocId,
      studentId,
      year: numYear,
      month: numMonth,
      type: "fee_record",
      updatedBy: trainerUid || "Trainer",
      updatedAt: new Date().toISOString()
    }));

    // Update Local Storage Cache immediately for 0ms UI responsiveness
    const localMap = JSON.parse(localStorage.getItem(cacheKey) || "{}");
    localMap[studentId] = fullRecord;
    try {
      localStorage.setItem(cacheKey, JSON.stringify(localMap));
    } catch (e) {}

    if (isFirebaseConfigured && db) {
      const collectionsToTry = ["history", "workout_logs", "workouts", "feeRecords", "fee_records", "fees"];
      let saved = false;
      let lastErr = null;

      for (const colName of collectionsToTry) {
        try {
          // A. Write individual student record
          await setDoc(doc(db, colName, singleDocId), fullRecord, { merge: true });

          // B. Write to monthly aggregated doc so listeners on all other devices update real-time
          const monthlyPayload = {
            id: monthlyDocId,
            year: numYear,
            month: numMonth,
            type: "monthly_fee_summary",
            records: {
              [studentId]: fullRecord
            },
            updatedAt: new Date().toISOString()
          };
          await setDoc(doc(db, colName, monthlyDocId), monthlyPayload, { merge: true });

          console.log(`✓ Fee record successfully written to Firestore path /${colName}/${monthlyDocId}`);
          saved = true;
          break;
        } catch (e) {
          console.error(`Fee record write to /${colName} failed:`, e?.code, e?.message);
          lastErr = e;
        }
      }

      if (!saved) {
        console.error("All Firestore write attempts for fee record failed:", lastErr);
        const errToThrow = new Error(lastErr?.message || lastErr?.code || "fee-save-failed");
        errToThrow.code = lastErr?.code || "fee-save-failed";
        throw errToThrow;
      }
    }

    return { success: true, record: fullRecord };
  }
};

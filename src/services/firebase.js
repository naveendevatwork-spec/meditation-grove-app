import { initializeApp, getApps } from "firebase/app";
import { getAuth, setPersistence, browserLocalPersistence, indexedDBLocalPersistence } from "firebase/auth";
import { initializeFirestore, getFirestore, persistentLocalCache } from "firebase/firestore";

// Firebase Config initialized from Vite environment variables
const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID
};

export const activeProjectId = firebaseConfig.projectId || "local_default";

/**
 * Clean Project Isolation Engine:
 * When switching between different Firebase projects via .env, ensure that stale
 * cached sessions, users, workouts, attendance, and fee data from the previous
 * project are cleanly isolated and never cross-contaminate the new project environment.
 */
export const isolateProjectCache = () => {
  try {
    const storedProjectId = localStorage.getItem("mg_active_project_id");
    if (storedProjectId && storedProjectId !== activeProjectId) {
      console.log(`[Firebase Isolation] Project switch detected: "${storedProjectId}" -> "${activeProjectId}". Flushing project-specific cache.`);
      
      const exactKeysToPurge = [
        "mg_session",
        "mg_users",
        "mg_auth_passwords",
        "mg_workouts",
        "mg_trainer_students_all"
      ];
      exactKeysToPurge.forEach(k => localStorage.removeItem(k));

      // Purge dynamic prefixed keys belonging to previous project
      for (let i = localStorage.length - 1; i >= 0; i--) {
        const key = localStorage.key(i);
        if (key && (
          key.startsWith("mg_workouts_") ||
          key.startsWith("mg_trainer_students_") ||
          key.startsWith("mg_profile_") ||
          key.startsWith("mg_assessment_") ||
          key.startsWith("mg_history_") ||
          key.startsWith("mg_streak_") ||
          key.startsWith("mg_att_cache_") ||
          key.startsWith("mg_fee_records_")
        )) {
          localStorage.removeItem(key);
        }
      }
    }
    // Update active project ID
    localStorage.setItem("mg_active_project_id", activeProjectId);
  } catch (e) {
    console.warn("[Firebase Isolation] Cache isolation warning:", e);
  }
};

// Run cache isolation immediately upon module load
isolateProjectCache();

let isFirebaseConfigured = Boolean(
  firebaseConfig.apiKey && 
  firebaseConfig.apiKey !== "your_api_key_here" && 
  firebaseConfig.projectId
);

let app = null;
let auth = null;
let db = null;

if (isFirebaseConfigured) {
  try {
    if (getApps().length === 0) {
      app = initializeApp(firebaseConfig);
    } else {
      app = getApps()[0];
    }
    
    auth = getAuth(app);

    try {
      const activePersistence = indexedDBLocalPersistence || browserLocalPersistence;
      setPersistence(auth, activePersistence).catch(() => {});
    } catch (e) {
      console.warn("Auth persistence error:", e);
    }

    try {
      db = initializeFirestore(app, {
        localCache: persistentLocalCache()
      });
    } catch (e) {
      console.warn("Firestore persistent cache not supported in Webview, falling back to standard Firestore:", e);
      try {
        db = getFirestore(app);
      } catch (fe) {
        console.error("Standard Firestore initialization failed:", fe);
      }
    }
  } catch (error) {
    console.error("⚠️ Failed to initialize Firebase:", error);
  }
} else {
  console.log("ℹ️ No Firebase API credentials detected. Smile running in LOCAL-PERSISTENCE mode.");
}

export { auth, db, isFirebaseConfigured };


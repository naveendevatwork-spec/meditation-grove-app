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

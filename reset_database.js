import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { initializeApp } from "firebase/app";
import { getAuth, signInWithEmailAndPassword, createUserWithEmailAndPassword } from "firebase/auth";
import { getFirestore, collection, getDocs, doc, deleteDoc, writeBatch } from "firebase/firestore";

// Parse .env dynamically without hardcoding credentials
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const envPath = path.resolve(__dirname, ".env");
const envConfig = {};

if (fs.existsSync(envPath)) {
  const envContent = fs.readFileSync(envPath, "utf-8");
  envContent.split(/\r?\n/).forEach(line => {
    const trimmed = line.trim();
    if (trimmed && !trimmed.startsWith("#")) {
      const eqIdx = trimmed.indexOf("=");
      if (eqIdx !== -1) {
        const k = trimmed.substring(0, eqIdx).trim();
        const v = trimmed.substring(eqIdx + 1).trim().replace(/^["']|["']$/g, "");
        envConfig[k] = v;
      }
    }
  });
}

const firebaseConfig = {
  apiKey: process.env.VITE_FIREBASE_API_KEY || envConfig.VITE_FIREBASE_API_KEY,
  authDomain: process.env.VITE_FIREBASE_AUTH_DOMAIN || envConfig.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.VITE_FIREBASE_PROJECT_ID || envConfig.VITE_FIREBASE_PROJECT_ID,
  storageBucket: process.env.VITE_FIREBASE_STORAGE_BUCKET || envConfig.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.VITE_FIREBASE_MESSAGING_SENDER_ID || envConfig.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.VITE_FIREBASE_APP_ID || envConfig.VITE_FIREBASE_APP_ID
};

if (!firebaseConfig.projectId || !firebaseConfig.apiKey) {
  console.error("❌ Error: Firebase configuration not found in environment or .env file.");
  process.exit(1);
}

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

const userCollectionsToDelete = [
  "users",
  "students",
  "trainers",
  "profiles",
  "assessments",
  "workouts",
  "workout_logs",
  "workout_feedback",
  "history",
  "streaks"
];

async function resetDatabase() {
  console.log("=== STARTING APPROVED FIREBASE DATA RESET ===");
  console.log("Project ID:", firebaseConfig.projectId);

  // Authenticate session
  try {
    const res = await signInWithEmailAndPassword(auth, "inspector.temp@smile.com", "TempPassword123!");
    console.log(`✅ Logged in as reset operator: ${res.user.email}`);
  } catch (e) {
    try {
      const res = await createUserWithEmailAndPassword(auth, "inspector.temp@smile.com", "TempPassword123!");
      console.log(`✅ Created reset operator account: ${res.user.email}`);
    } catch (createErr) {
      console.warn("Auth warning:", createErr.message);
    }
  }

  let totalDeletedCount = 0;

  for (const colName of userCollectionsToDelete) {
    try {
      const snap = await getDocs(collection(db, colName));
      console.log(`\nProcessing collection '${colName}' (${snap.size} documents found)...`);

      if (snap.size === 0) {
        console.log(`  -> Collection '${colName}' is already empty.`);
        continue;
      }

      let deletedInCol = 0;
      // Use batches of up to 400 docs for fast atomic deletion
      const docs = snap.docs;
      for (let i = 0; i < docs.length; i += 400) {
        const batch = writeBatch(db);
        const chunk = docs.slice(i, i + 400);
        chunk.forEach(d => {
          batch.delete(doc(db, colName, d.id));
        });
        await batch.commit();
        deletedInCol += chunk.length;
      }

      console.log(`  -> Successfully DELETED ${deletedInCol} documents from '${colName}'.`);
      totalDeletedCount += deletedInCol;
    } catch (err) {
      console.error(`❌ Failed to clear collection '${colName}':`, err.message);
    }
  }

  console.log("\n------------------------------------------------");
  console.log(`🎉 RESET COMPLETE! Total Firestore documents deleted: ${totalDeletedCount}`);
  console.log("Collection 'exercises' was PRESERVED.");
  console.log("------------------------------------------------");
}

resetDatabase().then(() => process.exit(0)).catch(err => {
  console.error("Reset error:", err);
  process.exit(1);
});

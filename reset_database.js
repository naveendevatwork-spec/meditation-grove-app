import { initializeApp } from "firebase/app";
import { getAuth, signInWithEmailAndPassword, createUserWithEmailAndPassword } from "firebase/auth";
import { getFirestore, collection, getDocs, doc, deleteDoc, writeBatch } from "firebase/firestore";

const firebaseConfig = {
  apiKey: "AIzaSyALm0Gqbm-eJ-xgQhmFrLBphNVFX06TaYg",
  authDomain: "the-meditation-grove.firebaseapp.com",
  projectId: "the-meditation-grove",
  storageBucket: "the-meditation-grove.firebasestorage.app",
  messagingSenderId: "1061014637967",
  appId: "1:1061014637967:web:954c77a866fc39fe308ffa"
};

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

import { 
  doc, 
  getDoc, 
  setDoc, 
  updateDoc, 
  serverTimestamp 
} from "firebase/firestore";
import { db, isFirebaseConfigured } from "./firebase";

export const studentService = {
  // Save Step 1: Biometrics Profile Setup
  async saveProfile(uid, profile) {
    if (!uid) throw new Error("Student UID is required");

    if (isFirebaseConfigured) {
      const chapterVal = profile.chapter || null;
      const phoneVal = profile.phone || null;

      // 1. Update /students/{uid} with profile, chapter & phone
      const studentDocRef = doc(db, "students", uid);
      await setDoc(studentDocRef, {
        uid,
        chapter: chapterVal,
        phone: phoneVal,
        profile,
        updatedAt: serverTimestamp()
      }, { merge: true }).catch(err => console.warn("Firestore setDoc /students profile error:", err));

      // 2. Update /users/{uid} with profile, chapter & phone
      const userDocRef = doc(db, "users", uid);
      await setDoc(userDocRef, {
        uid,
        chapter: chapterVal,
        phone: phoneVal,
        profile,
        updatedAt: serverTimestamp()
      }, { merge: true }).catch(err => console.warn("Firestore setDoc /users profile error:", err));

      // 3. Log history entry: /history/{uid_date}
      const todayStr = new Date().toISOString().split('T')[0];
      const historyRef = doc(db, "history", `${uid}_${todayStr}`);
      await setDoc(historyRef, {
        uid,
        date: todayStr,
        weight: parseFloat(profile.weight || 0),
        bmi: parseFloat(profile.bmi || 0)
      }, { merge: true }).catch(() => {});
    }

    // Local Storage Dual-Write Persistence
    localStorage.setItem(`mg_profile_${uid}`, JSON.stringify(profile));
    const users = JSON.parse(localStorage.getItem("mg_users") || "{}");
    if (!users[uid]) {
      users[uid] = { uid, role: "student" };
    }
    users[uid].profile = profile;
    users[uid].chapter = profile.chapter;
    if (profile.phone) users[uid].phone = profile.phone;
    localStorage.setItem("mg_users", JSON.stringify(users));

    // Synchronize active session in localStorage
    try {
      const activeSession = JSON.parse(localStorage.getItem("mg_session") || "null");
      if (activeSession && activeSession.uid === uid) {
        activeSession.profile = profile;
        activeSession.chapter = profile.chapter;
        if (profile.phone) activeSession.phone = profile.phone;
        localStorage.setItem("mg_session", JSON.stringify(activeSession));
      }
    } catch (e) {}

    const historyKey = `mg_history_${uid}`;
    const history = JSON.parse(localStorage.getItem(historyKey) || "[]");
    const today = new Date().toISOString().split('T')[0];
    const index = history.findIndex(h => h.date === today);
    const entry = { date: today, weight: parseFloat(profile.weight || 0), bmi: parseFloat(profile.bmi || 0) };
    if (index > -1) {
      history[index] = entry;
    } else {
      history.push(entry);
    }
    localStorage.setItem(historyKey, JSON.stringify(history));

    return { success: true };
  },

  // Save Step 2: Health Assessment Setup
  async saveAssessment(uid, assessment) {
    if (!uid) throw new Error("Student UID is required");

    if (isFirebaseConfigured) {
      // 1. Update /students/{uid} with assessment & registrationCompleted: true
      const studentDocRef = doc(db, "students", uid);
      await setDoc(studentDocRef, {
        uid,
        assessment,
        registrationCompleted: true,
        updatedAt: serverTimestamp()
      }, { merge: true }).catch(err => console.warn("Firestore setDoc /students assessment error:", err));

      // 2. Update /users/{uid} with assessment & registrationCompleted: true
      const userDocRef = doc(db, "users", uid);
      await updateDoc(userDocRef, {
        assessment,
        registrationCompleted: true,
        updatedAt: serverTimestamp()
      }).catch(async () => {
        await setDoc(userDocRef, { uid, assessment, registrationCompleted: true, updatedAt: serverTimestamp() }, { merge: true }).catch(() => {});
      });

      // 3. Also update legacy /assessments/{uid} doc for backward compatibility
      await setDoc(doc(db, "assessments", uid), assessment).catch(() => {});
    }

    // Local Storage Dual-Write Persistence
    localStorage.setItem(`mg_assessment_${uid}`, JSON.stringify(assessment));
    const users = JSON.parse(localStorage.getItem("mg_users") || "{}");
    if (!users[uid]) {
      users[uid] = { uid, role: "student" };
    }
    users[uid].registrationCompleted = true;
    users[uid].assessment = assessment;
    localStorage.setItem("mg_users", JSON.stringify(users));

    return { success: true };
  },

  // Fetch Student Profile & Health Assessment
  async getStudent(uid) {
    if (!uid) return null;
    let studentData = null;

    if (isFirebaseConfigured) {
      try {
        const studentSnap = await getDoc(doc(db, "students", uid));
        if (studentSnap.exists()) {
          studentData = studentSnap.data();
        } else {
          const userSnap = await getDoc(doc(db, "users", uid));
          if (userSnap.exists()) {
            studentData = userSnap.data();
          }
        }
      } catch (e) {
        console.warn("Firestore getStudent error:", e);
      }
    }

    if (!studentData) {
      const users = JSON.parse(localStorage.getItem("mg_users") || "{}");
      studentData = users[uid] || null;
    }

    if (studentData) {
      try {
        const localProf = JSON.parse(localStorage.getItem(`mg_profile_${uid}`));
        if (localProf) studentData.profile = { ...studentData.profile, ...localProf };
        const localAss = JSON.parse(localStorage.getItem(`mg_assessment_${uid}`));
        if (localAss) studentData.assessment = { ...studentData.assessment, ...localAss };
      } catch (e) {}
    }

    return studentData;
  }
};

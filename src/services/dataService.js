import { auth, db, isFirebaseConfigured } from "./firebase";
import { attendanceService } from "./attendanceService";
import { planService } from "./workoutPlanService";
import { 
  createUserWithEmailAndPassword, 
  signInWithEmailAndPassword, 
  signOut,
  onAuthStateChanged,
  sendEmailVerification
} from "firebase/auth";
import { 
  doc, 
  setDoc, 
  getDoc, 
  collection, 
  query, 
  where, 
  getDocs, 
  getDocsFromServer,
  updateDoc, 
  addDoc, 
  deleteDoc,
  serverTimestamp,
  writeBatch,
  onSnapshot
} from "firebase/firestore";
import { DEFAULT_EXERCISES } from "../db/exercises";

// Helper to get reliable YYYY-MM-DD in local timezone
export const getLocalTodayStr = (d = new Date()) => {
  const dateObj = typeof d === 'string' || typeof d === 'number' ? new Date(d) : (d?.toDate ? d.toDate() : d);
  if (!dateObj || isNaN(dateObj.getTime())) {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }
  const year = dateObj.getFullYear();
  const month = String(dateObj.getMonth() + 1).padStart(2, '0');
  const day = String(dateObj.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

// Fallback Local DB initializer with Fresh Test Credentials
const initLocalDb = () => {
  if (!localStorage.getItem("mg_users")) {
    const defaultUsers = {
      "trainer_test": {
        uid: "trainer_test",
        email: "trainer.test@smile.com",
        fullName: "Test Trainer",
        phone: "+1 555-0100",
        role: "trainer",
        registrationCompleted: true
      },
      "student_test_alex_rivera": {
        uid: "student_test_alex_rivera",
        email: "student.test@smile.com",
        fullName: "Alex Rivera",
        phone: "+1 555-0199",
        role: "student",
        chapter: "Nedumangad",
        registrationCompleted: true
      },
      "student_test_five": {
        uid: "student_test_five",
        email: "test5@gmail.com",
        fullName: "Test Five",
        phone: "+91 9876543210",
        role: "student",
        chapter: "Nedumangad",
        registrationCompleted: true,
        profile: {
          dob: "1997-04-15",
          age: 29,
          gender: "Male",
          height: 172,
          weight: 68,
          bmi: 23.0,
          bmiCategory: "Normal Weight",
          bloodGroup: "O+",
          occupation: "Student",
          chapter: "Nedumangad"
        },
        assessment: {
          conditions: { diabetes: false, bpHigh: false, stress: true },
          medications: "None",
          injuries: "None",
          allergies: "None",
          goals: "Improve posture and stamina"
        }
      }
    };
    localStorage.setItem("mg_users", JSON.stringify(defaultUsers));
    
    // Seed trainer & student auth passwords
    localStorage.setItem("mg_auth_passwords", JSON.stringify({
      "trainer.test@smile.com": "Password123",
      "student.test@smile.com": "Password123"
    }));

    // Seed profile for Alex Rivera
    localStorage.setItem("mg_profile_student_test_alex_rivera", JSON.stringify({
      dob: "1998-05-12",
      age: 28,
      gender: "Male",
      height: 175,
      weight: 70,
      bmi: 22.8,
      bmiCategory: "Normal Weight",
      bloodGroup: "O+",
      occupation: "Engineer",
      phone: "+1 555-0199"
    }));

    // Seed health assessment for Alex Rivera
    localStorage.setItem("mg_assessment_student_test_alex_rivera", JSON.stringify({
      conditions: {
        backPain: true,
        asthma: true
      },
      medications: "Albuterol inhaler",
      injuries: "Lower Back Herniation (L5-S1)",
      allergies: "None",
      goals: "Prefers low-impact cardio, core stability, and relieving back pain"
    }));
  } else {
    // Ensure Test Five is present in existing mg_users cache if missing
    try {
      const users = JSON.parse(localStorage.getItem("mg_users") || "{}");
      const hasTestFive = Object.values(users).some(u => (u.email || "").toLowerCase() === "test5@gmail.com");
      if (!hasTestFive) {
        users["student_test_five"] = {
          uid: "student_test_five",
          email: "test5@gmail.com",
          fullName: "Test Five",
          phone: "+91 9876543210",
          role: "student",
          chapter: "Nedumangad",
          registrationCompleted: true,
          profile: {
            dob: "1997-04-15",
            age: 29,
            gender: "Male",
            height: 172,
            weight: 68,
            bmi: 23.0,
            bmiCategory: "Normal Weight",
            bloodGroup: "O+",
            occupation: "Student",
            chapter: "Nedumangad"
          },
          assessment: {
            conditions: { diabetes: false, bpHigh: false, stress: true },
            medications: "None",
            injuries: "None",
            allergies: "None",
            goals: "Improve posture and stamina"
          }
        };
        localStorage.setItem("mg_users", JSON.stringify(users));
      }
    } catch (e) {}
  }

    // Seed sample initial workout for Alex Rivera
    const sampleWorkouts = [
      {
        id: "w_fresh_1",
        studentId: "student_test_alex_rivera",
        name: "Low-Impact Core & Spine Recovery",
        description: "Gentle therapeutic session focusing on lower back herniation stabilization and diaphragmatic breathing.",
        dateAssigned: new Date().toISOString().split('T')[0],
        completed: false,
        completionPercentage: 0,
        items: [
          {
            exerciseId: "ex_cat_cow",
            name: "Marjaryasana-Bitilasana (Cat-Cow Stretch)",
            category: "Therapy",
            repetitions: 10,
            sets: 3,
            duration: 5,
            restTime: 30,
            safetyTips: "Move smoothly without arching the lower back past comfortable range."
          },
          {
            exerciseId: "ex_anulom_vilom",
            name: "Anulom Vilom (Alternate Nostril Breathing)",
            category: "Pranayama",
            repetitions: 10,
            sets: 2,
            duration: 5,
            restTime: 30,
            safetyTips: "Keep neck relaxed and breathe evenly to manage asthma."
          }
        ]
      }
    ];
    localStorage.setItem("mg_workouts", JSON.stringify(sampleWorkouts));

    // Seed progress history for Alex Rivera
    const history = [
      { date: "2026-08-28", weight: 71.0, bmi: 23.1 },
      { date: "2026-09-01", weight: 70.5, bmi: 23.0 },
      { date: "2026-09-04", weight: 70.0, bmi: 22.8 }
    ];
    localStorage.setItem("mg_history_student_test_alex_rivera", JSON.stringify(history));

    // Seed Streaks data for Alex Rivera
    const streaks = {
      uid: "student_test_alex_rivera",
      currentStreak: 3,
      longestStreak: 5,
      lastWorkoutDate: new Date().toISOString().split('T')[0]
    };
    localStorage.setItem("mg_streak_student_test_alex_rivera", JSON.stringify(streaks));

  const storedExs = localStorage.getItem("mg_exercises");
  if (!storedExs || JSON.parse(storedExs).length < 30) {
    localStorage.setItem("mg_exercises", JSON.stringify(DEFAULT_EXERCISES));
  }
};

// Execute local DB configuration check only when running offline without Firebase
if (!isFirebaseConfigured) {
  initLocalDb();
} else {
  // Purge any stale mock seed keys from local storage so UI never shows mock students
  try {
    localStorage.removeItem("mg_users");
    localStorage.removeItem("mg_auth_passwords");
    for (let i = localStorage.length - 1; i >= 0; i--) {
      const key = localStorage.key(i);
      if (key && (key.includes("student_test") || key.includes("alex_rivera"))) {
        localStorage.removeItem(key);
      }
    }
  } catch (e) {}

  const storedExs = localStorage.getItem("mg_exercises");
  if (!storedExs || JSON.parse(storedExs).length < 30) {
    try {
      localStorage.setItem("mg_exercises", JSON.stringify(DEFAULT_EXERCISES));
    } catch (e) {}
  }
}

import { authService } from "./authService";
import { studentService } from "./studentService";
import { trainerService } from "./trainerService";
import { feeService } from "./feeService";

export const dataService = {
  // Authentication Delegation
  async register(email, password, fullName, phone, role) {
    return authService.register(email, password, fullName, phone, role);
  },

  async login(email, password) {
    return authService.login(email, password);
  },

  async logout() {
    return authService.logout();
  },

  subscribeToAuth(onChange) {
    return authService.subscribeToAuth(onChange);
  },

  // Student Profile & Onboarding Delegation
  async saveStudentProfile(uid, profile) {
    return studentService.saveProfile(uid, profile);
  },

  async getStudentProfile(uid) {
    const student = await studentService.getStudent(uid);
    return student?.profile || null;
  },

  async saveHealthAssessment(uid, assessment) {
    return studentService.saveAssessment(uid, assessment);
  },

  async getHealthAssessment(uid) {
    const student = await studentService.getStudent(uid);
    return student?.assessment || null;
  },

  // Trainer Directory Delegation
  getCachedStudents(trainerId = null) {
    return trainerService.getCachedStudents(trainerId);
  },

  async getStudentsForTrainer(trainerId = null, forceServer = false) {
    return trainerService.getStudentsForTrainer(trainerId, forceServer);
  },

  async getAllStudents(forceServer = false) {
    return trainerService.getStudentsForTrainer(null, forceServer);
  },

  subscribeToStudents(trainerId, callback) {
    if (typeof trainerId === "function") {
      return trainerService.subscribeToStudents(null, trainerId);
    }
    return trainerService.subscribeToStudents(trainerId, callback);
  },

  async addStudentByEmail(email, trainerId) {
    return trainerService.addStudentByEmail(email, trainerId);
  },

  async removeStudentFromTrainer(studentId, trainerId) {
    return trainerService.removeStudentFromTrainer(studentId, trainerId);
  },

  // Workout Systems
  async getStudentWorkouts(studentId, forceServer = false) {
    let remoteWorkouts = [];
    if (isFirebaseConfigured) {
      try {
        const q = query(collection(db, "workouts"), where("studentId", "==", studentId));
        const querySnapshot = forceServer 
          ? await getDocsFromServer(q).catch(() => getDocs(q))
          : await getDocs(q);
        remoteWorkouts = querySnapshot.docs
          .map(doc => ({ id: doc.id, ...doc.data() }))
          .filter(w => !w.isPlan && w.type !== "date_range_plan");
      } catch (err) {
        console.warn("Firestore getDocs /workouts warning:", err);
      }
    }

    const localWorkouts = JSON.parse(localStorage.getItem("mg_workouts") || "[]").filter(w => w && w.studentId === studentId);
    
    // Merge remote and local workouts by unique workout ID
    const mergedMap = new Map();
    
    // 1. Load local workouts first
    localWorkouts.forEach(w => {
      if (!w || !w.id) return;
      mergedMap.set(w.id, w);
    });

    // 2. Overlay remote Firestore workouts (source of truth)
    remoteWorkouts.forEach(rw => {
      if (!rw || !rw.id) return;
      const existing = mergedMap.get(rw.id) || {};
      mergedMap.set(rw.id, { ...existing, ...rw, id: rw.id });
    });

    const result = Array.from(mergedMap.values());
    
    // Sync back merged results to localStorage cache so offline cache stays updated
    try {
      const allLocal = JSON.parse(localStorage.getItem("mg_workouts") || "[]");
      const otherWorkouts = allLocal.filter(w => w && w.studentId !== studentId);
      localStorage.setItem("mg_workouts", JSON.stringify([...otherWorkouts, ...result]));
      localStorage.setItem(`mg_workouts_${studentId}`, JSON.stringify(result));
    } catch (e) {}

    return result;
  },

  getCachedStudentWorkouts(studentId) {
    if (!studentId) return [];
    try {
      const specific = localStorage.getItem(`mg_workouts_${studentId}`);
      if (specific) {
        const parsed = JSON.parse(specific);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
      const all = JSON.parse(localStorage.getItem("mg_workouts") || "[]");
      return all.filter(w => w && (w.studentId === studentId));
    } catch (e) {
      return [];
    }
  },

  // Real-time listener for student workouts across devices
  subscribeToStudentWorkouts(studentId, callback) {
    if (!studentId || typeof callback !== "function") return () => {};

    // 1. Deliver local cache for 0ms instant display
    try {
      const cached = this.getCachedStudentWorkouts(studentId);
      if (Array.isArray(cached) && cached.length > 0) {
        callback(cached);
      }
    } catch (e) {}

    // 2. Perform initial background fetch
    this.getStudentWorkouts(studentId)
      .then(workouts => {
        if (Array.isArray(workouts) && workouts.length > 0) {
          callback(workouts);
        }
      })
      .catch(() => {});

    if (!isFirebaseConfigured || !db) return () => {};

    // 3. Attach real-time listener on /workouts collection for studentId
    try {
      const q = query(collection(db, "workouts"), where("studentId", "==", studentId));
      const unsubscribe = onSnapshot(
        q,
        (snapshot) => {
          const freshWorkouts = snapshot.docs
            .map(doc => ({ id: doc.id, ...doc.data() }))
            .filter(w => !w.isPlan && w.type !== "date_range_plan");
          // Merge with local storage cache so offline or newly updated workouts are preserved
          const localWorkouts = JSON.parse(localStorage.getItem("mg_workouts") || "[]").filter(w => w && w.studentId === studentId);
          const mergedMap = new Map();
          localWorkouts.forEach(w => { if (w && w.id) mergedMap.set(w.id, w); });
          freshWorkouts.forEach(rw => { if (rw && rw.id) mergedMap.set(rw.id, { ...(mergedMap.get(rw.id) || {}), ...rw, id: rw.id }); });
          const result = Array.from(mergedMap.values());

          try {
            localStorage.setItem(`mg_workouts_${studentId}`, JSON.stringify(result));
            const allLocal = JSON.parse(localStorage.getItem("mg_workouts") || "[]");
            const others = allLocal.filter(w => w && w.studentId !== studentId);
            localStorage.setItem("mg_workouts", JSON.stringify([...others, ...result]));
          } catch (e) {}

          callback(result);
        },
        (err) => {
          console.warn("Student workouts onSnapshot warning:", err?.message || err);
        }
      );
      return unsubscribe;
    } catch (err) {
      console.warn("Failed to subscribe to student workouts:", err);
      return () => {};
    }
  },

  async assignWorkout(studentId, workoutName, description, exercisesList, metadata = {}, trainerId = null) {
    const todayStr = new Date().toISOString().split('T')[0];
    const nowIso = new Date().toISOString();
    const newWorkout = {
      studentId,
      trainerId: trainerId || metadata.trainerId || null,
      createdBy: trainerId || metadata.trainerId || null,
      createdAt: nowIso,
      updatedAt: nowIso,
      name: workoutName,
      description,
      dateAssigned: metadata.assignmentDate || todayStr,
      startDate: metadata.startDate || todayStr,
      dueDate: metadata.dueDate || todayStr,
      notes: metadata.notes || "",
      category: metadata.category || (exercisesList[0]?.category || "General"),
      completed: false,
      completionPercentage: 0,
      items: exercisesList.map(item => ({
        exerciseId: item.id || item.exerciseId,
        name: item.name,
        category: item.category,
        measurementType: item.measurementType || "reps",
        repetitions: parseInt(item.repetitions || item.defaultReps || 10),
        sets: parseInt(item.sets || item.defaultSets || 2),
        duration: parseInt(item.duration || item.defaultDuration || 5),
        holdTime: parseInt(item.holdTime || item.defaultTarget?.holdTime || 30),
        rounds: parseInt(item.rounds || item.defaultTarget?.rounds || 3),
        cycles: parseInt(item.cycles || item.defaultTarget?.cycles || 0),
        restTime: parseInt(item.restTime || item.defaultRest || 30),
        safetyTips: item.safetyTips || "",
        // Trackers
        completedReps: 0,
        completedSets: 0,
        completedDuration: 0,
        completedRounds: 0,
        difficulty: "",
        energyLevel: 0,
        painLevel: 0,
        comments: ""
      }))
    };

    let docId = "w_" + Date.now();
    if (isFirebaseConfigured) {
      try {
        const docRef = await addDoc(collection(db, "workouts"), newWorkout);
        docId = docRef.id;
      } catch (err) {
        console.warn("Firestore addDoc /workouts warning, using local dual write:", err);
      }
    }

    const finalWorkout = { id: docId, ...newWorkout };
    const workouts = JSON.parse(localStorage.getItem("mg_workouts") || "[]");
    workouts.push(finalWorkout);
    localStorage.setItem("mg_workouts", JSON.stringify(workouts));

    return finalWorkout;
  },

  async updateWorkoutAssign(workoutId, exercisesList) {
    if (isFirebaseConfigured) {
      await updateDoc(doc(db, "workouts", workoutId), { items: exercisesList });
    } else {
      const workouts = JSON.parse(localStorage.getItem("mg_workouts") || "[]");
      const index = workouts.findIndex(w => w.id === workoutId);
      if (index > -1) {
        workouts[index].items = exercisesList;
        localStorage.setItem("mg_workouts", JSON.stringify(workouts));
      }
    }
  },

  async logWorkoutCompletion(workoutId, itemLogs = [], overallFeedback = null) {
    let workout = null;
    let updates = {};

    if (isFirebaseConfigured && workoutId) {
      try {
        const docRef = doc(db, "workouts", workoutId);
        const snap = await getDoc(docRef);
        if (snap.exists()) {
          workout = snap.data();
        }
      } catch (e) {
        console.warn("Firestore getDoc workout error:", e);
      }
    }

    if (!workout) {
      const localW = JSON.parse(localStorage.getItem("mg_workouts") || "[]");
      workout = localW.find(w => w.id === workoutId);
    }

    const items = workout?.items || [];
    let completedCount = 0;
    const updatedItems = items.map(item => {
      const log = itemLogs.find(l => (l.exerciseId || l.id) === (item.exerciseId || item.id));
      if (log) {
        completedCount++;
        return { ...item, ...log };
      }
      return item;
    });

    const percent = items.length > 0 ? Math.min(100, Math.round((completedCount / items.length) * 100)) : 100;

    const nowIso = new Date().toISOString();
    const todayStr = getLocalTodayStr();

    updates = {
      items: updatedItems,
      completed: true,
      status: "completed",
      skipped: false,
      completionPercentage: percent > 0 ? percent : 100,
      completedAt: nowIso,
      dateCompleted: todayStr,
      completedBy: overallFeedback?.completedBy || workout?.completedBy || "student",
      updatedAt: nowIso
    };

    if (overallFeedback) {
      updates.feedback = overallFeedback;
    }

    if (isFirebaseConfigured && workoutId) {
      try {
        const docRef = doc(db, "workouts", workoutId);
        await setDoc(docRef, updates, { merge: true });
      } catch (err) {
        console.warn("Firestore logWorkoutCompletion setDoc warning:", err);
      }
    }

    // Always dual-write to local storage cache
    const localW = JSON.parse(localStorage.getItem("mg_workouts") || "[]");
    const idx = localW.findIndex(w => w.id === workoutId);
    if (idx !== -1) {
      localW[idx] = { ...localW[idx], ...updates };
      localStorage.setItem("mg_workouts", JSON.stringify(localW));
    }
    const studentId = workout?.studentId;
    if (studentId) {
      const sKey = `mg_workouts_${studentId}`;
      const sList = JSON.parse(localStorage.getItem(sKey) || "[]");
      const sIdx = sList.findIndex(w => w.id === workoutId);
      if (sIdx !== -1) {
        sList[sIdx] = { ...sList[sIdx], ...updates };
        localStorage.setItem(sKey, JSON.stringify(sList));
      }
      await this.incrementStreak(studentId).catch(() => {});
      const activeMins = updatedItems.reduce((acc, curr) => acc + (parseInt(curr.completedDuration || curr.duration) || 0), 0);
      await this.logFitnessActivity(studentId, activeMins, 1).catch(() => {});
    }

    return { success: true, workout: { ...workout, ...updates } };
  },

  // Streaks Management
  async getStreak(uid) {
    if (isFirebaseConfigured) {
      const snap = await getDoc(doc(db, "streaks", uid));
      return snap.exists() ? snap.data() : { currentStreak: 0, longestStreak: 0, lastWorkoutDate: "" };
    } else {
      return JSON.parse(localStorage.getItem(`mg_streak_${uid}`)) || { currentStreak: 0, longestStreak: 0, lastWorkoutDate: "" };
    }
  },

  async incrementStreak(uid) {
    const today = new Date().toISOString().split('T')[0];
    let streakState = { currentStreak: 0, longestStreak: 0, lastWorkoutDate: "" };

    if (isFirebaseConfigured) {
      const docRef = doc(db, "streaks", uid);
      const snap = await getDoc(docRef);
      if (snap.exists()) streakState = snap.data();

      if (streakState.lastWorkoutDate !== today) {
        const yesterday = new Date(Date.now() - 86400000).toISOString().split('T')[0];
        if (streakState.lastWorkoutDate === yesterday) {
          streakState.currentStreak += 1;
        } else {
          streakState.currentStreak = 1;
        }
        if (streakState.currentStreak > streakState.longestStreak) {
          streakState.longestStreak = streakState.currentStreak;
        }
        streakState.lastWorkoutDate = today;
        await setDoc(docRef, streakState);
      }
    } else {
      const key = `mg_streak_${uid}`;
      const saved = JSON.parse(localStorage.getItem(key));
      if (saved) streakState = saved;

      if (streakState.lastWorkoutDate !== today) {
        const yesterday = new Date(Date.now() - 86400000).toISOString().split('T')[0];
        if (streakState.lastWorkoutDate === yesterday) {
          streakState.currentStreak += 1;
        } else {
          streakState.currentStreak = 1;
        }
        if (streakState.currentStreak > streakState.longestStreak) {
          streakState.longestStreak = streakState.currentStreak;
        }
        streakState.lastWorkoutDate = today;
        localStorage.setItem(key, JSON.stringify(streakState));
      }
    }
    return streakState;
  },

  // Fitness History logger
  async getFitnessHistory(uid) {
    if (isFirebaseConfigured) {
      const q = query(collection(db, "history"), where("uid", "==", uid));
      const snaps = await getDocs(q);
      const list = snaps.docs.map(d => d.data());
      return list.sort((a, b) => new Date(a.date) - new Date(b.date));
    } else {
      const list = JSON.parse(localStorage.getItem(`mg_history_${uid}`)) || [];
      return list.sort((a, b) => new Date(a.date) - new Date(b.date));
    }
  },

  async logFitnessActivity(uid, activeMins, completedCountCount) {
    const today = new Date().toISOString().split('T')[0];
    
    if (isFirebaseConfigured) {
      const keyRef = doc(db, "history", `${uid}_${today}`);
      const snap = await getDoc(keyRef);
      
      let base = { uid, date: today, weight: 0, bmi: 0, activeMinutes: 0, completedWorkouts: 0 };
      if (snap.exists()) {
        base = snap.data();
      } else {
        // Carry over last biometrics if available
        const profileSnap = await getDoc(doc(db, "profiles", uid));
        if (profileSnap.exists()) {
          const profile = profileSnap.data();
          base.weight = parseFloat(profile.weight) || 0;
          base.bmi = parseFloat(profile.bmi) || 0;
        }
      }
      
      base.activeMinutes += activeMins;
      base.completedWorkouts += completedCountCount;
      await setDoc(keyRef, base);
    } else {
      const key = `mg_history_${uid}`;
      const history = JSON.parse(localStorage.getItem(key)) || [];
      const index = history.findIndex(h => h.date === today);

      let record = { date: today, weight: 0, bmi: 0, activeMinutes: 0, completedWorkouts: 0 };
      
      if (index > -1) {
        record = history[index];
      } else {
        // Carry over last weight
        const profile = JSON.parse(localStorage.getItem(`mg_profile_${uid}`));
        if (profile) {
          record.weight = parseFloat(profile.weight) || 0;
          record.bmi = parseFloat(profile.bmi) || 0;
        }
      }

      record.activeMinutes = (record.activeMinutes || 0) + activeMins;
      record.completedWorkouts = (record.completedWorkouts || 0) + completedCountCount;

      if (index > -1) {
        history[index] = record;
      } else {
        history.push(record);
      }
      localStorage.setItem(key, JSON.stringify(history));
    }
  },

  // Trainer Portal Actions
  async getAllStudents(forceServer = false) {
    return trainerService.getStudentsForTrainer(null, forceServer);
  },

  async removeStudentFromTrainer(studentId, trainerId) {
    return trainerService.removeStudentFromTrainer(studentId, trainerId);
  },

  // Active Real-Time Listener for Students Directory
  subscribeToStudents(trainerId, callback) {
    if (typeof trainerId === "function") {
      return trainerService.subscribeToStudents(null, trainerId);
    }
    return trainerService.subscribeToStudents(trainerId, callback);
  },

  async addStudentByEmail(email, trainerId) {
    return trainerService.addStudentByEmail(email, trainerId);
  },

  // Exercise Library Management
  getCachedExercises() {
    try {
      const cached = localStorage.getItem("mg_exercises");
      if (cached) {
        const parsed = JSON.parse(cached);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch (e) {}
    return DEFAULT_EXERCISES;
  },

  async getExercises() {
    let exercises = [];
    if (isFirebaseConfigured) {
      try {
        const snapshot = await getDocs(collection(db, "exercises"));
        exercises = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
        if (exercises.length > 0) {
          try {
            localStorage.setItem("mg_exercises", JSON.stringify(exercises));
          } catch (e) {}
        }
      } catch (err) {
        console.warn("Firestore fetch exercises error:", err);
      }
    }

    if (exercises.length === 0) {
      try {
        exercises = JSON.parse(localStorage.getItem("mg_exercises") || "[]");
      } catch (e) {
        console.warn("Local storage exercises read error:", e);
      }
    }

    // Fallback to DEFAULT_EXERCISES if empty
    if (exercises.length === 0) {
      exercises = DEFAULT_EXERCISES;
      try {
        localStorage.setItem("mg_exercises", JSON.stringify(DEFAULT_EXERCISES));
      } catch (e) {}
    }

    return exercises;
  },

  async createExercise(exerciseData) {
    const record = {
      ...exerciseData,
      createdAt: new Date().toISOString()
    };

    if (isFirebaseConfigured) {
      const docRef = await addDoc(collection(db, "exercises"), record);
      // Also cache locally so UI updates immediately
      try {
        const existing = JSON.parse(localStorage.getItem("mg_exercises") || "[]");
        existing.push({ id: docRef.id, ...record });
        localStorage.setItem("mg_exercises", JSON.stringify(existing));
      } catch (e) {}
      return { id: docRef.id, ...record };
    } else {
      const existing = await this.getExercises();
      const id = "ex_custom_" + Date.now();
      const newRecord = { id, ...record };
      existing.push(newRecord);
      localStorage.setItem("mg_exercises", JSON.stringify(existing));
      return newRecord;
    }
  },

  // Seed default exercise library to Firestore if empty
  async seedExercisesToFirestore() {
    if (!isFirebaseConfigured || !db) return { success: false, message: "Firebase not configured" };
    try {
      const snap = await getDocs(collection(db, "exercises"));
      if (snap.size > 0) {
        return { success: true, count: snap.size, message: "Exercises collection already populated" };
      }
      let count = 0;
      for (let i = 0; i < DEFAULT_EXERCISES.length; i += 400) {
        const batch = writeBatch(db);
        const chunk = DEFAULT_EXERCISES.slice(i, i + 400);
        chunk.forEach(ex => {
          const docRef = doc(db, "exercises", ex.id);
          batch.set(docRef, ex);
        });
        await batch.commit();
        count += chunk.length;
      }
      return { success: true, count, message: `Successfully seeded ${count} default exercises to Firestore` };
    } catch (e) {
      console.error("Failed to seed exercises to Firestore:", e);
      return { success: false, error: e.message };
    }
  },

  // Alias so both addExercise and createExercise work
  async addExercise(exerciseData) {
    return this.createExercise(exerciseData);
  },

  async deleteExercise(exerciseId) {
    if (isFirebaseConfigured) {
      try {
        await deleteDoc(doc(db, "exercises", exerciseId));
      } catch (err) {
        console.warn("Firestore deleteDoc /exercises warning:", err);
        throw err;
      }
    }

    // Always remove from local cache
    try {
      const existing = JSON.parse(localStorage.getItem("mg_exercises") || "[]");
      const filtered = existing.filter(ex => ex.id !== exerciseId);
      localStorage.setItem("mg_exercises", JSON.stringify(filtered));
    } catch (e) {}

    return { success: true };
  },

  // Batch assign multiple workouts in one action
  async assignMultipleWorkouts(studentId, workoutsStaged, trainerId = null) {
    const todayStr = new Date().toISOString().split('T')[0];
    const nowIso = new Date().toISOString();
    
    // Prepare all workout objects
    const workoutsToSave = workoutsStaged.map(w => {
      const metadata = w.metadata || {};
      return {
        studentId,
        trainerId: trainerId || metadata.trainerId || null,
        createdBy: trainerId || metadata.trainerId || null,
        createdAt: nowIso,
        updatedAt: nowIso,
        name: w.name,
        description: w.description || "",
        dateAssigned: metadata.assignmentDate || todayStr,
        startDate: metadata.startDate || todayStr,
        dueDate: metadata.dueDate || todayStr,
        notes: metadata.notes || "",
        category: w.category || (w.items?.[0]?.category || "General"),
        completed: false,
        completionPercentage: 0,
        items: w.items.map(item => ({
          exerciseId: item.id || item.exerciseId,
          name: item.name,
          category: item.category,
          measurementType: item.measurementType || "reps",
          repetitions: parseInt(item.repetitions || item.defaultReps || 10),
          sets: parseInt(item.sets || item.defaultSets || 2),
          duration: parseInt(item.duration || item.defaultDuration || 5),
          holdTime: parseInt(item.holdTime || item.defaultTarget?.holdTime || 30),
          rounds: parseInt(item.rounds || item.defaultTarget?.rounds || 3),
          cycles: parseInt(item.cycles || item.defaultTarget?.cycles || 0),
          restTime: parseInt(item.restTime || item.defaultRest || 30),
          safetyTips: item.safetyTips || "",
          // Trackers
          completedReps: 0,
          completedSets: 0,
          completedDuration: 0,
          completedRounds: 0,
          difficulty: "",
          energyLevel: 0,
          painLevel: 0,
          comments: ""
        }))
      };
    });

    const savedWorkouts = [];
    const now = Date.now();

    if (isFirebaseConfigured) {
      try {
        const batch = writeBatch(db);
        for (const w of workoutsToSave) {
          const docRef = doc(collection(db, "workouts"));
          const finalItem = { id: docRef.id, ...w };
          batch.set(docRef, finalItem);
          savedWorkouts.push(finalItem);
        }
        await batch.commit();
      } catch (err) {
        console.warn("Firestore batch write workouts warning, using dual local persistence:", err);
      }
    }

    const localWorkouts = JSON.parse(localStorage.getItem("mg_workouts") || "[]");
    workoutsToSave.forEach((w, idx) => {
      const id = savedWorkouts[idx]?.id || `w_${now}_${idx}`;
      const finalWorkout = { id, ...w };
      if (!localWorkouts.some(existing => existing.id === id)) {
        localWorkouts.push(finalWorkout);
      }
      if (!savedWorkouts[idx]) {
        savedWorkouts.push(finalWorkout);
      }
    });

    localStorage.setItem("mg_workouts", JSON.stringify(localWorkouts));
    try {
      const studentLocal = JSON.parse(localStorage.getItem(`mg_workouts_${studentId}`) || "[]");
      const sMap = new Map();
      studentLocal.forEach(w => { if (w && w.id) sMap.set(w.id, w); });
      savedWorkouts.forEach(w => { if (w && w.id) sMap.set(w.id, { ...(sMap.get(w.id) || {}), ...w }); });
      localStorage.setItem(`mg_workouts_${studentId}`, JSON.stringify(Array.from(sMap.values())));
    } catch (e) {}
    return savedWorkouts;
  },

  // Completion Logs
  async saveWorkoutLog(logRecord) {
    const record = {
      ...logRecord,
      timestamp: new Date().toISOString()
    };
    if (isFirebaseConfigured) {
      const docRef = await addDoc(collection(db, "workout_logs"), record);
      return { id: docRef.id, ...record };
    } else {
      const logs = JSON.parse(localStorage.getItem("mg_workouts_completed_logs") || "[]");
      const id = "log_" + Date.now() + "_" + Math.floor(Math.random() * 1000);
      const newRecord = { id, ...record };
      logs.push(newRecord);
      localStorage.setItem("mg_workouts_completed_logs", JSON.stringify(logs));
      return newRecord;
    }
  },

  async getStudentWorkoutLogs(studentId) {
    if (isFirebaseConfigured) {
      try {
        const q = query(
          collection(db, "workout_logs"),
          where("studentId", "==", studentId)
        );
        const snapshot = await getDocs(q);
        const logs = [];
        snapshot.forEach(doc => {
          logs.push({ id: doc.id, ...doc.data() });
        });
        return logs.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
      } catch (err) {
        console.warn("Firestore workout logs fetch warning:", err);
      }
    }
    const logs = JSON.parse(localStorage.getItem("mg_workouts_completed_logs") || "[]");
    return logs
      .filter(l => l.studentId === studentId)
      .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
  },

  // Workout Feedback / Difficulty Logs
  async saveWorkoutFeedback(feedbackRecord) {
    const record = {
      ...feedbackRecord,
      timestamp: new Date().toISOString()
    };
    if (isFirebaseConfigured) {
      const docRef = await addDoc(collection(db, "workout_feedback"), record);
      return { id: docRef.id, ...record };
    } else {
      const feedbacks = JSON.parse(localStorage.getItem("mg_workouts_feedback_logs") || "[]");
      const id = "feed_" + Date.now() + "_" + Math.floor(Math.random() * 1000);
      const newRecord = { id, ...record };
      feedbacks.push(newRecord);
      localStorage.setItem("mg_workouts_feedback_logs", JSON.stringify(feedbacks));
      return newRecord;
    }
  },

  async getStudentWorkoutFeedback(studentId) {
    if (isFirebaseConfigured) {
      try {
        const q = query(
          collection(db, "workout_feedback"),
          where("studentId", "==", studentId)
        );
        const snapshot = await getDocs(q);
        const feedbacks = [];
        snapshot.forEach(doc => {
          feedbacks.push({ id: doc.id, ...doc.data() });
        });
        return feedbacks.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
      } catch (err) {
        console.warn("Firestore feedback fetch warning:", err);
      }
    }
    const feedbacks = JSON.parse(localStorage.getItem("mg_workouts_feedback_logs") || "[]");
    return feedbacks
      .filter(f => f.studentId === studentId)
      .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
  },

  async updateWorkout(workoutId, updatedFields) {
    if (isFirebaseConfigured) {
      const docRef = doc(db, "workouts", workoutId);
      await updateDoc(docRef, updatedFields).catch(async (err) => {
        console.warn("Firestore updateDoc /workouts error, trying setDoc merge:", err);
        await setDoc(docRef, updatedFields, { merge: true }).catch(() => {});
      });
    }

    // Always update Local Storage Cache
    const workouts = JSON.parse(localStorage.getItem("mg_workouts") || "[]");
    const idx = workouts.findIndex(w => w.id === workoutId);
    if (idx !== -1) {
      workouts[idx] = { ...workouts[idx], ...updatedFields };
      localStorage.setItem("mg_workouts", JSON.stringify(workouts));
    }

    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key && key.startsWith("mg_workouts_")) {
        try {
          const list = JSON.parse(localStorage.getItem(key) || "[]");
          const sIdx = list.findIndex(w => w.id === workoutId);
          if (sIdx !== -1) {
            list[sIdx] = { ...list[sIdx], ...updatedFields };
            localStorage.setItem(key, JSON.stringify(list));
          }
        } catch (e) {}
      }
    }

    return { id: workoutId, ...updatedFields };
  },

  async updateWorkoutLog(logId, updatedFields) {
    if (isFirebaseConfigured) {
      const docRef = doc(db, "workout_logs", logId);
      await updateDoc(docRef, updatedFields);
      return { id: logId, ...updatedFields };
    } else {
      const logs = JSON.parse(localStorage.getItem("mg_workouts_completed_logs") || "[]");
      const idx = logs.findIndex(l => l.id === logId);
      if (idx !== -1) {
        logs[idx] = { ...logs[idx], ...updatedFields };
        localStorage.setItem("mg_workouts_completed_logs", JSON.stringify(logs));
        return logs[idx];
      }
      throw new Error("Workout log not found");
    }
  },

  // Fees Tracking Management (Delegates to isolated feeService)
  async getFeeRecords(year, month) {
    return feeService.getFeeRecords(year, month);
  },

  subscribeToFeeRecords(year, month, callback) {
    return feeService.subscribeToFeeRecords(year, month, callback);
  },

  async saveFeeRecord(record) {
    return feeService.saveFeeRecord(record);
  },

  async resetAndCleanupTestFeeRecords() {
    return feeService.resetAndCleanupTestFeeRecords();
  },

  // Class Attendance Management (Delegates to clean attendanceService)
  async getClassAttendance(chapter, dateStr) {
    return attendanceService.getAttendance(chapter, dateStr);
  },

  subscribeToClassAttendance(chapter, dateStr, callback) {
    return attendanceService.subscribeToAttendance(chapter, dateStr, callback);
  },

  async saveClassAttendance(attendanceData) {
    return attendanceService.saveAttendance(attendanceData);
  },

  // Date-Range Workout Plan System (Delegates to unified planService)
  planService,
  async saveWorkoutPlan(plan) {
    return planService.savePlan(plan);
  },
  async getWorkoutPlansForTrainer(trainerId) {
    return planService.getPlansForTrainer(trainerId);
  },
  async getWorkoutPlansForStudent(studentId) {
    return planService.getPlansForStudent(studentId);
  },
  subscribeToWorkoutPlansForTrainer(trainerId, callback) {
    return planService.subscribeToTrainerPlans(trainerId, callback);
  },
  subscribeToWorkoutPlansForStudent(studentId, callback) {
    return planService.subscribeToStudentPlans(studentId, callback);
  },
  async markWorkoutCompletions(records) {
    return planService.markCompletions(records);
  },
  async getWorkoutCompletionsForStudent(studentId) {
    return planService.getCompletionsForStudent(studentId);
  },
  subscribeToWorkoutCompletionsForStudent(studentId, callback) {
    return planService.subscribeToStudentCompletions(studentId, callback);
  }
};

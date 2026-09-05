import { auth, db, isFirebaseConfigured } from "./firebase";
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
        registrationCompleted: true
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
  }

  const storedExs = localStorage.getItem("mg_exercises");
  if (!storedExs || JSON.parse(storedExs).length < 30) {
    localStorage.setItem("mg_exercises", JSON.stringify(DEFAULT_EXERCISES));
  }
};

// Execute local DB configuration check
initLocalDb();

import { authService } from "./authService";
import { studentService } from "./studentService";
import { trainerService } from "./trainerService";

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
  async getAllStudents(forceServer = false) {
    return trainerService.getStudentsForTrainer(null, forceServer);
  },

  subscribeToStudents(callback) {
    return trainerService.subscribeToStudents(null, callback);
  },

  async addStudentByEmail(email, trainerId) {
    return trainerService.addStudentByEmail(email, trainerId);
  },

  async removeStudentFromTrainer(studentId, trainerId) {
    return trainerService.removeStudentFromTrainer(studentId, trainerId);
  },

  // Workout Systems
  async getStudentWorkouts(studentId) {
    if (isFirebaseConfigured) {
      const q = query(collection(db, "workouts"), where("studentId", "==", studentId));
      const querySnapshot = await getDocs(q);
      return querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
    } else {
      const workouts = JSON.parse(localStorage.getItem("mg_workouts") || "[]");
      return workouts.filter(w => w.studentId === studentId);
    }
  },

  async assignWorkout(studentId, workoutName, description, exercisesList, metadata = {}) {
    const todayStr = new Date().toISOString().split('T')[0];
    const newWorkout = {
      studentId,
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

    if (isFirebaseConfigured) {
      const docRef = await addDoc(collection(db, "workouts"), newWorkout);
      return { id: docRef.id, ...newWorkout };
    } else {
      const workouts = JSON.parse(localStorage.getItem("mg_workouts") || "[]");
      const id = "w_" + Date.now();
      const finalWorkout = { id, ...newWorkout };
      workouts.push(finalWorkout);
      localStorage.setItem("mg_workouts", JSON.stringify(workouts));
      return finalWorkout;
    }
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

  async logWorkoutCompletion(workoutId, itemLogs, overallFeedback = null) {
    // itemLogs is array of { exerciseId, completedReps, completedSets, completedDuration, difficulty, energyLevel, painLevel, comments }
    if (isFirebaseConfigured) {
      const docRef = doc(db, "workouts", workoutId);
      const snap = await getDoc(docRef);
      if (snap.exists()) {
        const workout = snap.data();
        
        let completedCount = 0;
        const updatedItems = workout.items.map(item => {
          const log = itemLogs.find(l => l.exerciseId === item.exerciseId);
          if (log) {
            const isCompleted = log.completedSets >= (item.sets || 1) || log.completedDuration >= (item.duration || 1) || log.completedRounds >= (item.rounds || 1);
            if (isCompleted) completedCount++;
            return { ...item, ...log };
          }
          return item;
        });

        const percent = Math.min(100, Math.round((completedCount / workout.items.length) * 100));
        
        const updates = {
          items: updatedItems,
          completed: percent >= 80, // count as active completion if overall percent is high
          completionPercentage: percent,
          completedAt: new Date().toISOString()
        };

        if (overallFeedback) {
          updates.feedback = overallFeedback;
          if (overallFeedback.completed !== undefined) {
            updates.completed = overallFeedback.completed;
          }
          if (overallFeedback.completionPercentage !== undefined) {
            updates.completionPercentage = overallFeedback.completionPercentage;
          }
        }
        await updateDoc(docRef, updates);

        // Update streak details on active completion
        if (updates.completed) {
          await this.incrementStreak(workout.studentId);
          // Log to progress logs history
          const activeMins = updatedItems.reduce((acc, curr) => acc + (parseInt(curr.completedDuration) || 0), 0);
          await this.logFitnessActivity(workout.studentId, activeMins, 1);
        }
        return { success: true };
      }
      throw new Error("Workout not found");
    } else {
      const workouts = JSON.parse(localStorage.getItem("mg_workouts") || "[]");
      const index = workouts.findIndex(w => w.id === workoutId);
      if (index > -1) {
        const workout = workouts[index];
        let completedCount = 0;

        const updatedItems = workout.items.map(item => {
          const log = itemLogs.find(l => l.exerciseId === item.exerciseId);
          if (log) {
            // Check completed repetitions or sets compared to plan targets
            const targetSets = item.sets || 1;
            const progressRatio = log.completedSets / targetSets;
            if (progressRatio >= 0.8 || log.completedRounds >= (item.rounds || 1) || log.completedDuration >= (item.duration || 1)) completedCount++; // mark completed if sets meet 80%
            return { ...item, ...log };
          }
          return item;
        });

        const percent = Math.min(100, Math.round((completedCount / workout.items.length) * 100));
        workout.items = updatedItems;
        workout.completed = percent >= 80;
        workout.completionPercentage = percent;
        workout.completedAt = new Date().toISOString();

        if (overallFeedback) {
          workout.feedback = overallFeedback;
          if (overallFeedback.completed !== undefined) {
            workout.completed = overallFeedback.completed;
          }
          if (overallFeedback.completionPercentage !== undefined) {
            workout.completionPercentage = overallFeedback.completionPercentage;
          }
        }
        
        localStorage.setItem("mg_workouts", JSON.stringify(workouts));

        if (workout.completed) {
          this.incrementStreak(workout.studentId);
          const activeMins = updatedItems.reduce((acc, curr) => acc + (parseInt(curr.completedDuration) || 0), 0);
          this.logFitnessActivity(workout.studentId, activeMins, 1);
        }
        return { success: true, workout };
      }
      throw new Error("Workout not found");
    }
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
  subscribeToStudents(callback) {
    return trainerService.subscribeToStudents(callback);
  },

  async addStudentByEmail(email, trainerId) {
    return trainerService.addStudentByEmail(email, trainerId);
  },

  // Exercise Library Management
  async getExercises() {
    let exercises = [];
    if (isFirebaseConfigured) {
      try {
        const snapshot = await getDocs(collection(db, "exercises"));
        exercises = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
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

  // Batch assign multiple workouts in one action
  async assignMultipleWorkouts(studentId, workoutsStaged) {
    const todayStr = new Date().toISOString().split('T')[0];
    
    // Prepare all workout objects
    const workoutsToSave = workoutsStaged.map(w => {
      const metadata = w.metadata || {};
      return {
        studentId,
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

    if (isFirebaseConfigured) {
      const batch = writeBatch(db);
      const savedWorkouts = [];

      for (const w of workoutsToSave) {
        const docRef = doc(collection(db, "workouts"));
        batch.set(docRef, w);
        savedWorkouts.push({ id: docRef.id, ...w });
      }

      await batch.commit();
      return savedWorkouts;
    } else {
      const workouts = JSON.parse(localStorage.getItem("mg_workouts") || "[]");
      const savedWorkouts = [];
      const now = Date.now();

      workoutsToSave.forEach((w, idx) => {
        const id = `w_${now}_${idx}`;
        const finalWorkout = { id, ...w };
        workouts.push(finalWorkout);
        savedWorkouts.push(finalWorkout);
      });

      localStorage.setItem("mg_workouts", JSON.stringify(workouts));
      return savedWorkouts;
    }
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
      await updateDoc(docRef, updatedFields);
      return { id: workoutId, ...updatedFields };
    } else {
      const workouts = JSON.parse(localStorage.getItem("mg_workouts") || "[]");
      const idx = workouts.findIndex(w => w.id === workoutId);
      if (idx !== -1) {
        workouts[idx] = { ...workouts[idx], ...updatedFields };
        localStorage.setItem("mg_workouts", JSON.stringify(workouts));
        return workouts[idx];
      }
      throw new Error("Workout not found");
    }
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
  }
};

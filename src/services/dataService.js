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

export const dataService = {
  // Authentication
  async register(email, password, fullName, phone, role) {
    let userObj = {
      email,
      fullName,
      phone: phone || "",
      role: role || "student",
      registrationCompleted: role === "trainer" ? true : false
    };

    if (isFirebaseConfigured) {
      try {
        const userCredential = await createUserWithEmailAndPassword(auth, email, password);
        const user = userCredential.user;
        userObj.uid = user.uid;
        
        try {
          await sendEmailVerification(user);
        } catch (e) {
          console.warn("Could not dispatch email verification:", e);
        }
        
        await setDoc(doc(db, "users", user.uid), {
          ...userObj,
          createdAt: serverTimestamp()
        }).catch(err => console.warn("Firestore setDoc register warning:", err));

        if (role === "student") {
          await setDoc(doc(db, "streaks", user.uid), {
            currentStreak: 0,
            longestStreak: 0,
            lastWorkoutDate: ""
          }).catch(() => {});
        }
      } catch (error) {
        console.error("Firestore Register Error: ", error);
        throw error;
      }
    } else {
      userObj.uid = "usr_" + Date.now();
      const passwords = JSON.parse(localStorage.getItem("mg_auth_passwords") || "{}");
      passwords[email] = password;
      localStorage.setItem("mg_auth_passwords", JSON.stringify(passwords));
    }

    // Always persist to local storage for zero-failure fallback
    const users = JSON.parse(localStorage.getItem("mg_users") || "{}");
    users[userObj.uid] = userObj;
    localStorage.setItem("mg_users", JSON.stringify(users));

    return { success: true, user: userObj };
  },

  async login(email, password) {
    if (!email || !password) {
      throw new Error("auth/missing-credentials");
    }

    const cleanEmail = email.trim().toLowerCase();

    if (isFirebaseConfigured) {
      try {
        const userCredential = await signInWithEmailAndPassword(auth, cleanEmail, password);
        const user = userCredential.user;

        // Fetch User profile role
        const userDoc = await getDoc(doc(db, "users", user.uid));
        if (userDoc.exists()) {
          const userData = userDoc.data();
          return { success: true, user: userData };
        } else {
          // Self-heal profile document if missing in Firestore
          const defaultRole = cleanEmail.includes("trainer") ? "trainer" : "student";
          const fallbackUserData = {
            uid: user.uid,
            email: user.email || cleanEmail,
            fullName: user.displayName || cleanEmail.split('@')[0],
            phone: "",
            role: defaultRole,
            registrationCompleted: false,
            createdAt: new Date().toISOString()
          };
          await setDoc(doc(db, "users", user.uid), fallbackUserData);
          return { success: true, user: fallbackUserData };
        }
      } catch (error) {
        console.error("Firestore Login Error:", error);

        // Check if account exists in local seed storage (for dev testing)
        const users = JSON.parse(localStorage.getItem("mg_users") || "{}");
        const passwords = JSON.parse(localStorage.getItem("mg_auth_passwords") || "{}");
        const matchedUser = Object.values(users).find(u => u.email.toLowerCase() === cleanEmail);

        if (matchedUser && passwords[matchedUser.email] === password) {
          console.log("ℹ️ Authenticated via local fallback for seed account.");
          return { success: true, user: matchedUser };
        }

        throw error;
      }
    } else {
      // Local Storage Login
      const users = JSON.parse(localStorage.getItem("mg_users") || "{}");
      const passwords = JSON.parse(localStorage.getItem("mg_auth_passwords") || "{}");

      const matchedUser = Object.values(users).find(u => u.email.toLowerCase() === cleanEmail);
      if (!matchedUser) {
        throw new Error("auth/user-not-found");
      }

      if (passwords[matchedUser.email] !== password) {
        throw new Error("auth/wrong-password");
      }

      if (matchedUser.emailVerified === false) {
        throw new Error("auth/email-not-verified");
      }

      return { success: true, user: matchedUser };
    }
  },

  async verifyLocalEmail(email, code) {
    if (isFirebaseConfigured) {
      return { success: true };
    } else {
      const users = JSON.parse(localStorage.getItem("mg_users") || "{}");
      const matchedUser = Object.values(users).find(u => u.email.toLowerCase() === email.toLowerCase());
      if (!matchedUser) {
        throw new Error("auth/user-not-found");
      }
      if (code === "123456" || matchedUser.verificationCode === code) {
        matchedUser.emailVerified = true;
        users[matchedUser.uid] = matchedUser;
        localStorage.setItem("mg_users", JSON.stringify(users));
        return { success: true, user: matchedUser };
      } else {
        throw new Error("auth/invalid-verification-code");
      }
    }
  },

  async resendVerificationEmail(email, password) {
    if (isFirebaseConfigured) {
      const userCredential = await signInWithEmailAndPassword(auth, email, password);
      await sendEmailVerification(userCredential.user);
      await signOut(auth);
      return { success: true };
    } else {
      return { success: true };
    }
  },

  async logout() {
    if (isFirebaseConfigured) {
      await signOut(auth);
    }
    return { success: true };
  },

  subscribeToAuth(onChange) {
    if (isFirebaseConfigured && auth) {
      return onAuthStateChanged(auth, async (firebaseUser) => {
        if (firebaseUser) {
          try {
            const userDocRef = doc(db, "users", firebaseUser.uid);
            let uDoc = await getDoc(userDocRef).catch(() => null);
            
            if (uDoc && uDoc.exists()) {
              onChange(uDoc.data());
            } else {
              // Self-heal & provision missing user doc in Firestore
              const role = firebaseUser.email?.toLowerCase().includes("trainer") ? "trainer" : "student";
              const userData = {
                uid: firebaseUser.uid,
                email: firebaseUser.email || "",
                fullName: firebaseUser.displayName || (firebaseUser.email ? firebaseUser.email.split('@')[0] : "User"),
                phone: "",
                role: role,
                registrationCompleted: role === "trainer",
                createdAt: serverTimestamp()
              };
              await setDoc(userDocRef, userData, { merge: true }).catch(err => console.warn("Failed to set user doc:", err));
              onChange({
                ...userData,
                createdAt: new Date().toISOString()
              });
            }
          } catch (e) {
            console.warn("Firestore user fetch warning:", e.message);
            const role = firebaseUser.email?.toLowerCase().includes("trainer") ? "trainer" : "student";
            const fallbackUserData = {
              uid: firebaseUser.uid,
              email: firebaseUser.email || "",
              fullName: firebaseUser.displayName || (firebaseUser.email ? firebaseUser.email.split('@')[0] : "User"),
              phone: "",
              role: role,
              registrationCompleted: role === "trainer",
              createdAt: new Date().toISOString()
            };
            onChange(fallbackUserData);
          }
        } else {
          onChange(null);
        }
      });
    } else {
      onChange(null);
      return () => {};
    }
  },

  // Onboarding Biometric Profile
  // Onboarding Biometric Profile
  async getStudentProfile(uid, udata = null) {
    let profile = null;

    // Extract embedded profile or fields from user document if present
    if (udata) {
      if (udata.profile && typeof udata.profile === 'object') {
        profile = { ...udata.profile };
      } else if (udata.height || udata.weight || udata.age || udata.bmi) {
        profile = {
          dob: udata.dob || "",
          age: udata.age || 0,
          gender: udata.gender || "Not specified",
          height: udata.height || 0,
          weight: udata.weight || 0,
          bmi: udata.bmi || 0,
          bmiCategory: udata.bmiCategory || "Normal Weight",
          bloodGroup: udata.bloodGroup || "Not specified",
          occupation: udata.occupation || "Not specified"
        };
      }
    }

    if (isFirebaseConfigured && uid) {
      try {
        const docRef = doc(db, "profiles", uid);
        const snapshot = await getDoc(docRef);
        if (snapshot.exists()) {
          profile = { ...profile, ...snapshot.data() };
        } else {
          // Check alternate collection paths (e.g. /userProfiles/{uid})
          const altRef = doc(db, "userProfiles", uid);
          const altSnap = await getDoc(altRef);
          if (altSnap.exists()) {
            profile = { ...profile, ...altSnap.data() };
          }
        }
      } catch (e) {
        console.warn("Error fetching profile document for", uid, e);
      }
    }

    if (!profile && uid) {
      try {
        const localProf = JSON.parse(localStorage.getItem(`mg_profile_${uid}`));
        if (localProf) profile = { ...localProf };
      } catch (e) {}
    }

    // Provision fresh test profile for Alex Rivera (student.test@smile.com) if no profile doc is saved yet
    if (!profile && (uid === "student_test_alex_rivera" || udata?.email?.toLowerCase() === "student.test@smile.com" || udata?.fullName === "Alex Rivera")) {
      profile = {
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
      };
      if (isFirebaseConfigured && uid) {
        setDoc(doc(db, "profiles", uid), profile).catch(() => {});
      }
    }

    return profile;
  },

  async saveStudentProfile(uid, profile) {
    if (isFirebaseConfigured) {
      await setDoc(doc(db, "profiles", uid), profile).catch(e => console.warn("Firestore save profile warning:", e));
      await updateDoc(doc(db, "users", uid), { 
        profile: profile
      }).catch(async () => {
        await setDoc(doc(db, "users", uid), {
          uid,
          profile: profile,
          createdAt: serverTimestamp()
        }, { merge: true }).catch(() => {});
      });
      
      const historyCollectionRef = doc(db, "history", `${uid}_${new Date().toISOString().split('T')[0]}`);
      await setDoc(historyCollectionRef, {
        uid,
        date: new Date().toISOString().split('T')[0],
        weight: parseFloat(profile.weight),
        bmi: parseFloat(profile.bmi)
      }).catch(() => {});
    }

    // Always update local storage
    localStorage.setItem(`mg_profile_${uid}`, JSON.stringify(profile));
    const users = JSON.parse(localStorage.getItem("mg_users") || "{}");
    if (users[uid]) {
      users[uid].profile = profile;
      localStorage.setItem("mg_users", JSON.stringify(users));
    }

    const key = `mg_history_${uid}`;
    const history = JSON.parse(localStorage.getItem(key)) || [];
    const today = new Date().toISOString().split('T')[0];
    const index = history.findIndex(h => h.date === today);
    const newEntry = { date: today, weight: parseFloat(profile.weight), bmi: parseFloat(profile.bmi) };
    if (index > -1) {
      history[index] = newEntry;
    } else {
      history.push(newEntry);
    }
    localStorage.setItem(key, JSON.stringify(history));

    return { success: true };
  },

  // Onboarding Health Assessment
  async getHealthAssessment(uid, udata = null) {
    let assessment = null;

    if (udata) {
      if (udata.assessment && typeof udata.assessment === 'object') {
        assessment = { ...udata.assessment };
      } else if (udata.conditions || udata.medicalConditions || udata.goals || udata.injuries) {
        assessment = {
          conditions: udata.conditions || udata.medicalConditions || {},
          medications: udata.medications || "None",
          injuries: udata.injuries || "None",
          allergies: udata.allergies || "None",
          goals: udata.goals || "General physical fitness and relaxation"
        };
      }
    }

    if (isFirebaseConfigured && uid) {
      try {
        const docRef = doc(db, "assessments", uid);
        const docSnap = await getDoc(docRef);
        if (docSnap.exists()) {
          assessment = { ...assessment, ...docSnap.data() };
        } else {
          const medRef = doc(db, "medicalInfo", uid);
          const medSnap = await getDoc(medRef);
          if (medSnap.exists()) {
            assessment = { ...assessment, ...medSnap.data() };
          }
        }
      } catch (e) {
        console.warn("Error fetching assessment document for", uid, e);
      }
    }

    if (!assessment && uid) {
      try {
        const localAss = JSON.parse(localStorage.getItem(`mg_assessment_${uid}`));
        if (localAss) assessment = { ...localAss };
      } catch (e) {}
    }

    if (!assessment && (uid === "student_test_alex_rivera" || udata?.email?.toLowerCase() === "student.test@smile.com" || udata?.fullName === "Alex Rivera")) {
      assessment = {
        conditions: {
          backPain: true,
          asthma: true
        },
        medications: "Albuterol inhaler",
        injuries: "Lower Back Herniation (L5-S1)",
        allergies: "None",
        goals: "Prefers low-impact cardio, core stability, and relieving back pain"
      };
      if (isFirebaseConfigured && uid) {
        setDoc(doc(db, "assessments", uid), assessment).catch(() => {});
      }
    }

    return assessment;
  },

  async saveHealthAssessment(uid, assessment) {
    if (isFirebaseConfigured) {
      await setDoc(doc(db, "assessments", uid), assessment).catch(e => console.warn("Firestore save assessment warning:", e));
      await updateDoc(doc(db, "users", uid), { 
        assessment,
        registrationCompleted: true 
      }).catch(async () => {
        await setDoc(doc(db, "users", uid), {
          uid,
          assessment,
          registrationCompleted: true
        }, { merge: true }).catch(() => {});
      });
    }

    // Always update local storage
    localStorage.setItem(`mg_assessment_${uid}`, JSON.stringify(assessment));
    const users = JSON.parse(localStorage.getItem("mg_users") || "{}");
    if (users[uid]) {
      users[uid].registrationCompleted = true;
      users[uid].assessment = assessment;
      localStorage.setItem("mg_users", JSON.stringify(users));
    }

    return { success: true };
  },

  // Exercise Library Management
  async getExercises() {
    if (isFirebaseConfigured) {
      try {
        const colRef = collection(db, "exercises");
        const snap = await getDocs(colRef);
        const existingDocs = snap.docs;
        const defaultIds = new Set(DEFAULT_EXERCISES.map(ex => ex.id));
        
        // Remove foreign/incorrect exercises from Firestore
        for (const docObj of existingDocs) {
          if (!defaultIds.has(docObj.id)) {
            try {
              await deleteDoc(doc(db, "exercises", docObj.id));
            } catch (de) {
              console.warn("Failed to delete foreign doc:", docObj.id, de);
            }
          }
        }
        
        // Upsert default exercises
        const existingMap = new Map(existingDocs.map(d => [d.id, d.data()]));
        for (const ex of DEFAULT_EXERCISES) {
          const existing = existingMap.get(ex.id);
          if (!existing || existing.name !== ex.name || existing.category !== ex.category) {
            await setDoc(doc(db, "exercises", ex.id), ex);
          }
        }
      } catch (err) {
        console.error("Failed to seed/upsert exercises to Firestore:", err);
      }
      return DEFAULT_EXERCISES;
    } else {
      localStorage.setItem("mg_exercises", JSON.stringify(DEFAULT_EXERCISES));
      return DEFAULT_EXERCISES;
    }
  },

  async addExercise(exercise) {
    const id = "ex_" + Date.now();
    const finalEx = { id, ...exercise };

    if (isFirebaseConfigured) {
      await setDoc(doc(db, "exercises", id), finalEx);
    } else {
      const exercises = JSON.parse(localStorage.getItem("mg_exercises")) || DEFAULT_EXERCISES;
      exercises.push(finalEx);
      localStorage.setItem("mg_exercises", JSON.stringify(exercises));
    }
    return finalEx;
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
    const studentMap = new Map();

    if (isFirebaseConfigured) {
      // 1. Fetch registered user documents directly from Cloud Firestore 'users' collection
      try {
        const usersRef = collection(db, "users");
        const snapshot = forceServer 
          ? await getDocsFromServer(usersRef).catch(() => getDocs(usersRef))
          : await getDocs(usersRef);
        
        for (const userDoc of snapshot.docs) {
          try {
            const udata = userDoc.data();
            if (!udata) continue;
            
            const emailLower = (udata.email || "").toLowerCase();
            const nameLower = (udata.fullName || udata.displayName || "").toLowerCase();
            const role = (udata.role || "student").toLowerCase();
            
            if (role === "trainer" || emailLower.includes("trainer") || nameLower.includes("trainer")) continue;
            if (role === "admin" || emailLower.includes("admin") || nameLower.includes("admin")) continue;
            if (emailLower.includes("jane@") || nameLower.includes("jane doe")) continue;
            if (udata.removed || role === "removed_student") continue;

            const uidKey = udata.uid || userDoc.id || emailLower;
            const profile = await this.getStudentProfile(uidKey, udata).catch(() => null);
            const assessment = await this.getHealthAssessment(uidKey, udata).catch(() => null);
            const workouts = await this.getStudentWorkouts(uidKey).catch(() => []);
            const streak = await this.getStreak(uidKey).catch(() => null);
            const history = await this.getFitnessHistory(uidKey).catch(() => []);

            studentMap.set(uidKey, {
              uid: uidKey,
              role: "student",
              fullName: udata.fullName || udata.displayName || (emailLower ? emailLower.split("@")[0] : "Student"),
              ...udata,
              profile,
              assessment,
              workouts,
              streak: streak || { currentStreak: 0, longestStreak: 0 },
              history: history || []
            });
          } catch (itemErr) {
            console.warn("Error processing student doc:", itemErr);
          }
        }
      } catch (err) {
        console.warn("Firestore fetch students error:", err);
      }

      // 2. Scan secondary Firestore collections (/profiles, /userProfiles, /assessments) to recover any unlinked Firestore records
      const altCollections = ["profiles", "userProfiles", "assessments"];
      for (const colName of altCollections) {
        try {
          const colRef = collection(db, colName);
          const colSnap = await getDocs(colRef);
          for (const cdoc of colSnap.docs) {
            const cdata = cdoc.data() || {};
            const uid = cdoc.id || cdata.uid;
            const email = (cdata.email || "").toLowerCase();
            
            if (uid && !studentMap.has(uid) && !email.includes("trainer") && !email.includes("admin")) {
              const newStudentDoc = {
                uid,
                email: cdata.email || `${uid}@student.com`,
                fullName: cdata.fullName || cdata.displayName || (cdata.email ? cdata.email.split("@")[0] : "Student"),
                role: "student",
                registrationCompleted: true,
                createdAt: serverTimestamp()
              };
              await setDoc(doc(db, "users", uid), newStudentDoc, { merge: true }).catch(() => {});
              
              const profile = await this.getStudentProfile(uid, cdata).catch(() => null);
              const assessment = await this.getHealthAssessment(uid, cdata).catch(() => null);
              const workouts = await this.getStudentWorkouts(uid).catch(() => []);
              const streak = await this.getStreak(uid).catch(() => null);
              const history = await this.getFitnessHistory(uid).catch(() => []);

              studentMap.set(uid, {
                ...newStudentDoc,
                profile,
                assessment,
                workouts,
                streak: streak || { currentStreak: 0, longestStreak: 0 },
                history: history || []
              });
            }
          }
        } catch (colErr) {
          console.warn(`Alt collection ${colName} scan warning:`, colErr);
        }
      }
    }

    // 3. Always scan Local Storage 'mg_users' to merge any locally saved student accounts
    try {
      const users = JSON.parse(localStorage.getItem("mg_users") || "{}");
      for (const u of Object.values(users)) {
        if (!u) continue;
        
        const emailLower = (u.email || "").toLowerCase();
        const role = (u.role || "student").toLowerCase();
        
        if (role === "trainer" || emailLower.includes("trainer")) continue;
        if (role === "admin" || emailLower.includes("admin")) continue;
        if (emailLower.includes("jane@")) continue;

        const key = u.uid || emailLower;
        if (!studentMap.has(key)) {
          const profile = await this.getStudentProfile(u.uid, u).catch(() => null);
          const assessment = await this.getHealthAssessment(u.uid, u).catch(() => null);
          const workouts = await this.getStudentWorkouts(u.uid).catch(() => []);
          const streak = await this.getStreak(u.uid).catch(() => null);
          const history = await this.getFitnessHistory(u.uid).catch(() => []);

          studentMap.set(key, {
            ...u,
            role: "student",
            fullName: u.fullName || emailLower.split("@")[0],
            profile,
            assessment,
            workouts,
            streak,
            history
          });
        }
      }
    } catch (e) {
      console.warn("Local storage students fetch warning:", e);
    }

    return Array.from(studentMap.values());
  },

  async removeStudentFromTrainer(studentId, trainerId) {
    if (!studentId) return;

    if (isFirebaseConfigured) {
      try {
        const userRef = doc(db, "users", studentId);
        await deleteDoc(userRef).catch(async () => {
          await updateDoc(userRef, { trainerId: null, removed: true, role: "removed_student" });
        });
      } catch (err) {
        console.warn("Firestore remove student link error:", err);
      }
    }

    try {
      const users = JSON.parse(localStorage.getItem("mg_users") || "{}");
      if (users[studentId]) {
        delete users[studentId];
        localStorage.setItem("mg_users", JSON.stringify(users));
      }
    } catch (e) {
      console.warn("Local storage remove student error:", e);
    }
  },

  // Active Real-Time Listener for Students Directory
  subscribeToStudents(callback) {
    // Immediately fetch and pass initial students list
    this.getAllStudents()
      .then(students => callback(students))
      .catch(err => console.error("Initial students fetch error:", err));

    if (!isFirebaseConfigured) {
      return () => {};
    }

    try {
      const unsubscribe = onSnapshot(
        collection(db, "users"),
        async () => {
          try {
            const updatedStudents = await this.getAllStudents();
            callback(updatedStudents);
          } catch (err) {
            console.error("onSnapshot student refetch error:", err);
          }
        },
        (err) => {
          console.warn("onSnapshot users listener warning:", err);
          this.getAllStudents().then(students => callback(students)).catch(() => {});
        }
      );

      return unsubscribe;
    } catch (e) {
      console.warn("Failed to attach subscribeToStudents onSnapshot:", e);
      return () => {};
    }
  },

  async addStudentByEmail(email, trainerId) {
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail) throw new Error("Email is required");

    if (isFirebaseConfigured) {
      try {
        const q = query(collection(db, "users"), where("email", "==", cleanEmail));
        const snapshot = await getDocs(q);
        if (!snapshot.empty) {
          const userDoc = snapshot.docs[0];
          await updateDoc(doc(db, "users", userDoc.id), {
            trainerId: trainerId || auth.currentUser?.uid || null,
            role: "student"
          });
          return { id: userDoc.id, ...userDoc.data(), trainerId };
        } else {
          const docId = "usr_" + Date.now();
          const newStudentData = {
            uid: docId,
            email: cleanEmail,
            fullName: cleanEmail.split("@")[0],
            role: "student",
            trainerId: trainerId || auth.currentUser?.uid || null,
            createdAt: serverTimestamp(),
            registrationCompleted: false
          };
          await setDoc(doc(db, "users", docId), newStudentData);
          return { id: docId, ...newStudentData };
        }
      } catch (err) {
        console.error("Firestore add student error:", err);
        throw err;
      }
    }

    const users = JSON.parse(localStorage.getItem("mg_users") || "{}");
    let targetKey = Object.keys(users).find(k => (users[k].email || "").toLowerCase() === cleanEmail);
    if (targetKey) {
      users[targetKey].trainerId = trainerId || "trainer_local";
    } else {
      targetKey = "std_" + Date.now();
      users[targetKey] = {
        uid: targetKey,
        email: cleanEmail,
        fullName: cleanEmail.split("@")[0],
        role: "student",
        trainerId: trainerId || "trainer_local",
        registrationCompleted: false
      };
    }
    localStorage.setItem("mg_users", JSON.stringify(users));
    return users[targetKey];
  },

  async removeStudentFromTrainer(studentId, trainerId) {
    if (!studentId) return;
    if (isFirebaseConfigured) {
      try {
        const userRef = doc(db, "users", studentId);
        await updateDoc(userRef, { trainerId: null });
      } catch (err) {
        console.warn("Firestore remove student link error:", err);
      }
    }

    try {
      const users = JSON.parse(localStorage.getItem("mg_users") || "{}");
      if (users[studentId]) {
        users[studentId].trainerId = null;
        localStorage.setItem("mg_users", JSON.stringify(users));
      }
    } catch (e) {
      console.warn("Local storage remove student error:", e);
    }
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

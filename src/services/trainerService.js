import { 
  collection, 
  getDocs, 
  getDocsFromServer, 
  doc, 
  setDoc, 
  deleteDoc,
  updateDoc, 
  query, 
  where, 
  onSnapshot, 
  serverTimestamp 
} from "firebase/firestore";
import { db, isFirebaseConfigured } from "./firebase";
import { studentService } from "./studentService";

export const trainerService = {
  // Synchronous cache retrieval for instant 0ms Trainer Portal rendering
  getCachedStudents(trainerId = null) {
    try {
      const key = `mg_trainer_students_${trainerId || "all"}`;
      let cached = localStorage.getItem(key);
      if (!cached) {
        cached = localStorage.getItem("mg_trainer_students_all");
      }
      if (cached) {
        const parsed = JSON.parse(cached);
        if (Array.isArray(parsed) && parsed.length > 0) {
          // Strictly filter out any trainer records from local cache
          return parsed.filter(s => {
            const role = (s.role || "").toLowerCase().trim();
            if (role === "trainer" || role === "admin" || s.removed || role === "removed_student") return false;
            if (trainerId && (s.uid === trainerId || s.id === trainerId)) return false;
            return true;
          });
        }
      }
    } catch (e) {
      console.warn("Local storage getCachedStudents warning:", e);
    }
    return [];
  },

  // Fetch all students belonging to a trainer or general student list
  async getStudentsForTrainer(trainerId = null, forceServer = false) {
    const studentMap = new Map();
    const trainerUids = new Set();
    const trainerEmails = new Set();

    if (trainerId) {
      trainerUids.add(trainerId);
    }

    // Step 0: Authoritative query on /trainers collection to build a strict trainer exclusion list
    if (isFirebaseConfigured) {
      try {
        const trainersRef = collection(db, "trainers");
        const trainersSnap = forceServer
          ? await getDocsFromServer(trainersRef).catch(() => getDocs(trainersRef))
          : await getDocs(trainersRef);

        for (const tdoc of trainersSnap.docs) {
          trainerUids.add(tdoc.id);
          const tdata = tdoc.data();
          if (tdata?.uid) trainerUids.add(tdata.uid);
          if (tdata?.email) trainerEmails.add(tdata.email.toLowerCase().trim());
        }
      } catch (e) {
        console.warn("Firestore query /trainers error:", e);
      }
    }

    const addOrMergeStudent = (uid, data) => {
      if (!uid || !data) return;
      const emailLower = (data.email || "").toLowerCase().trim();
      const role = (data.role || "student").toLowerCase().trim();

      // Strictly exclude any trainer UID, trainer email, or explicit trainer/admin role
      if (
        trainerUids.has(uid) ||
        (emailLower && trainerEmails.has(emailLower)) ||
        (trainerId && (uid === trainerId)) ||
        role === "trainer" ||
        role === "admin" ||
        data.removed ||
        role === "removed_student"
      ) {
        // If this trainer was previously inserted in studentMap, purge them immediately
        studentMap.delete(uid);
        if (emailLower) {
          for (const [k, v] of studentMap.entries()) {
            if ((v.email || "").toLowerCase().trim() === emailLower) {
              studentMap.delete(k);
            }
          }
        }
        return;
      }

      // Find if we already have this student by UID or email
      let existingKey = uid;
      if (!studentMap.has(uid) && emailLower) {
        for (const [k, v] of studentMap.entries()) {
          if ((v.email || "").toLowerCase().trim() === emailLower) {
            existingKey = k;
            break;
          }
        }
      }

      const existing = studentMap.get(existingKey) || {};
      const mergedChapter = data.chapter || data.profile?.chapter || existing.chapter || existing.profile?.chapter || null;

      const merged = {
        ...existing,
        ...data,
        id: existingKey || uid,
        uid: existingKey || uid,
        role: "student",
        fullName: data.fullName || existing.fullName || (emailLower ? emailLower.split("@")[0] : "Student"),
        email: data.email || existing.email || "",
        phone: data.phone || existing.phone || data.profile?.phone || "",
        chapter: mergedChapter,
        profile: { ...(existing.profile || {}), ...(data.profile || {}), chapter: mergedChapter },
        assessment: { ...(existing.assessment || {}), ...(data.assessment || {}) }
      };

      studentMap.set(existingKey || uid, merged);
    };

    if (isFirebaseConfigured) {
      // 1. Query /students collection
      try {
        const studentsRef = collection(db, "students");
        const snapshot = forceServer 
          ? await getDocsFromServer(studentsRef).catch(() => getDocs(studentsRef))
          : await getDocs(studentsRef);

        for (const sdoc of snapshot.docs) {
          const sdata = sdoc.data();
          const docId = sdoc.id;
          const sUid = sdata?.uid || docId;
          const sEmail = (sdata?.email || "").toLowerCase().trim();

          // Exclude any document that belongs to a verified trainer without deleting from database
          if (trainerUids.has(sUid) || trainerUids.has(docId) || (sEmail && trainerEmails.has(sEmail))) {
            continue;
          }

          if (sdata) {
            addOrMergeStudent(sUid, sdata);
          }
        }
      } catch (e) {
        console.warn("Firestore query /students error:", e);
      }

      // 2. Query /users collection to catch any students not yet in /students
      try {
        const usersRef = collection(db, "users");
        const userSnap = forceServer 
          ? await getDocsFromServer(usersRef).catch(() => getDocs(usersRef))
          : await getDocs(usersRef);

        for (const udoc of userSnap.docs) {
          const udata = udoc.data();
          const uId = udoc.id;
          const uRole = (udata?.role || "").toLowerCase().trim();
          const uEmail = (udata?.email || "").toLowerCase().trim();

          // If the user document indicates a trainer, ensure they are registered in trainer set and skipped
          if (uRole === "trainer" || uRole === "admin" || trainerUids.has(uId) || (uEmail && trainerEmails.has(uEmail))) {
            trainerUids.add(uId);
            if (uEmail) trainerEmails.add(uEmail);
            studentMap.delete(uId);
            continue;
          }

          if (udata) {
            addOrMergeStudent(udata.uid || uId, udata);
          }
        }
      } catch (e) {
        console.warn("Firestore query /users error:", e);
      }
    }

    // 3. Merge Local Storage 'mg_users' only when Firebase is not configured
    if (!isFirebaseConfigured) {
      try {
        const users = JSON.parse(localStorage.getItem("mg_users") || "{}");
        for (const [key, u] of Object.entries(users)) {
          if (u) {
            addOrMergeStudent(u.uid || key, u);
          }
        }
      } catch (e) {
        console.warn("Local storage merge students warning:", e);
      }
    }

    // Final authoritative filter to guarantee NO trainer is in the output list
    const studentList = Array.from(studentMap.values()).filter(student => {
      const sid = student.uid || student.id;
      const semail = (student.email || "").toLowerCase().trim();
      const srole = (student.role || "").toLowerCase().trim();
      if (trainerUids.has(sid)) return false;
      if (semail && trainerEmails.has(semail)) return false;
      if (trainerId && sid === trainerId) return false;
      if (srole === "trainer" || srole === "admin" || student.removed || srole === "removed_student") return false;
      return true;
    });
    
    // Parallelize student workout fetching for high performance background updates
    await Promise.all(
      studentList.map(async (student) => {
        const sid = student.uid || student.id;
        if (sid) {
          try {
            const workouts = await dataService.getStudentWorkouts(sid, forceServer).catch(() => null);
            if (workouts !== null) {
              if (Array.isArray(workouts) && workouts.length > 0) {
                student.workouts = workouts;
              } else if (!student.workouts || student.workouts.length === 0) {
                student.workouts = workouts || [];
              }
            }
          } catch (e) {}
        }
      })
    );

    // Save clean student list to local storage cache
    try {
      const key = `mg_trainer_students_${trainerId || "all"}`;
      localStorage.setItem(key, JSON.stringify(studentList));
      localStorage.setItem("mg_trainer_students_all", JSON.stringify(studentList));
    } catch (e) {}

    return studentList;
  },

  async getAllStudents(forceServer = false) {
    return this.getStudentsForTrainer(null, forceServer);
  },

  // Active listener for trainer students with debounced execution
  subscribeToStudents(trainerId, callback) {
    let cb = callback;
    let tId = trainerId;

    // Support single parameter call signature: subscribeToStudents(callback)
    if (typeof trainerId === "function") {
      cb = trainerId;
      tId = null;
    }

    if (typeof cb !== "function") return () => {};

    // Deliver cached students synchronously if present
    const cached = this.getCachedStudents(tId);
    if (cached && cached.length > 0) {
      cb(cached);
    }

    // Initial background fetch
    this.getStudentsForTrainer(tId)
      .then(students => cb(students))
      .catch(err => console.error("Initial students fetch error:", err));

    if (!isFirebaseConfigured) return () => {};

    try {
      let debounceTimer = null;
      const debouncedRefresh = (force = false) => {
        if (debounceTimer) clearTimeout(debounceTimer);
        debounceTimer = setTimeout(async () => {
          const updated = await this.getStudentsForTrainer(tId, force).catch(() => []);
          cb(updated);
        }, 250);
      };

      const unsubUsers = onSnapshot(
        collection(db, "users"),
        () => debouncedRefresh(true),
        (err) => console.warn("onSnapshot users warning:", err?.message || err)
      );

      const unsubStudents = onSnapshot(
        collection(db, "students"),
        () => debouncedRefresh(true),
        (err) => console.warn("onSnapshot students warning:", err?.message || err)
      );

      const unsubTrainers = onSnapshot(
        collection(db, "trainers"),
        () => debouncedRefresh(true),
        (err) => console.warn("onSnapshot trainers warning:", err?.message || err)
      );

      const unsubWorkouts = onSnapshot(
        collection(db, "workouts"),
        () => debouncedRefresh(false),
        (err) => console.warn("onSnapshot workouts warning:", err?.message || err)
      );

      return () => {
        if (debounceTimer) clearTimeout(debounceTimer);
        unsubUsers();
        unsubStudents();
        unsubTrainers();
        unsubWorkouts();
      };
    } catch (e) {
      console.warn("Failed to subscribeToStudents onSnapshot:", e);
      return () => {};
    }
  },

  // Link student account by email
  async addStudentByEmail(email, trainerId) {
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail) throw new Error("Email is required");

    if (isFirebaseConfigured) {
      try {
        const q = query(collection(db, "users"), where("email", "==", cleanEmail));
        const snapshot = await getDocs(q);

        if (!snapshot.empty) {
          const userDoc = snapshot.docs[0];
          const uid = userDoc.id;
          await updateDoc(doc(db, "users", uid), {
            trainerId,
            removed: false,
            updatedAt: serverTimestamp()
          }).catch(() => {});
          await setDoc(doc(db, "students", uid), {
            trainerId,
            removed: false,
            updatedAt: serverTimestamp()
          }, { merge: true }).catch(() => {});
          return { id: uid, ...userDoc.data(), trainerId };
        } else {
          const docId = "usr_" + Date.now();
          const newStudentData = {
            uid: docId,
            email: cleanEmail,
            fullName: cleanEmail.split("@")[0],
            role: "student",
            trainerId,
            removed: false,
            registrationCompleted: false,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp()
          };
          await setDoc(doc(db, "users", docId), newStudentData).catch(() => {});
          await setDoc(doc(db, "students", docId), newStudentData).catch(() => {});
          return { id: docId, ...newStudentData };
        }
      } catch (err) {
        console.error("Firestore addStudentByEmail error:", err);
        throw err;
      }
    }

    const users = JSON.parse(localStorage.getItem("mg_users") || "{}");
    let targetKey = Object.keys(users).find(k => (users[k].email || "").toLowerCase() === cleanEmail);
    if (targetKey) {
      users[targetKey].trainerId = trainerId || "trainer_local";
      users[targetKey].removed = false;
    } else {
      targetKey = "std_" + Date.now();
      users[targetKey] = {
        uid: targetKey,
        email: cleanEmail,
        fullName: cleanEmail.split("@")[0],
        role: "student",
        trainerId: trainerId || "trainer_local",
        removed: false,
        registrationCompleted: false
      };
    }
    localStorage.setItem("mg_users", JSON.stringify(users));
    return users[targetKey];
  },

  // Remove student link (Unlink / hide student from trainer dashboard without deleting account)
  async removeStudentFromTrainer(studentId, trainerId) {
    if (!studentId) return;

    if (isFirebaseConfigured) {
      await updateDoc(doc(db, "users", studentId), { removed: true, updatedAt: serverTimestamp() }).catch(() => {});
      await setDoc(doc(db, "students", studentId), { removed: true, updatedAt: serverTimestamp() }, { merge: true }).catch(() => {});
    }

    const users = JSON.parse(localStorage.getItem("mg_users") || "{}");
    if (users[studentId]) {
      users[studentId].removed = true;
      localStorage.setItem("mg_users", JSON.stringify(users));
    }
  }
};

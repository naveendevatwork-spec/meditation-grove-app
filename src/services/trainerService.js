import { 
  collection, 
  getDocs, 
  getDocsFromServer, 
  doc, 
  setDoc, 
  updateDoc, 
  query, 
  where, 
  onSnapshot, 
  serverTimestamp 
} from "firebase/firestore";
import { db, isFirebaseConfigured } from "./firebase";
import { studentService } from "./studentService";

export const trainerService = {
  // Fetch all students belonging to a trainer or general student list
  async getStudentsForTrainer(trainerId = null, forceServer = false) {
    const studentMap = new Map();

    if (isFirebaseConfigured) {
      // 1. Query /students collection
      try {
        const studentsRef = collection(db, "students");
        const snapshot = forceServer 
          ? await getDocsFromServer(studentsRef).catch(() => getDocs(studentsRef))
          : await getDocs(studentsRef);

        for (const sdoc of snapshot.docs) {
          const sdata = sdoc.data();
          if (!sdata) continue;

          const emailLower = (sdata.email || "").toLowerCase();
          const role = (sdata.role || "student").toLowerCase();
          if (role === "trainer" || emailLower.includes("trainer")) continue;
          if (sdata.removed || role === "removed_student") continue;

          const uid = sdata.uid || sdoc.id;
          const fullStudent = await studentService.getStudent(uid).catch(() => null);

          studentMap.set(uid, {
            uid,
            role: "student",
            fullName: sdata.fullName || (emailLower ? emailLower.split("@")[0] : "Student"),
            ...sdata,
            ...(fullStudent || {})
          });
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
          if (!udata) continue;

          const emailLower = (udata.email || "").toLowerCase();
          const role = (udata.role || "student").toLowerCase();

          if (role === "trainer" || emailLower.includes("trainer") || emailLower.includes("admin")) continue;
          if (udata.removed || role === "removed_student") continue;

          const uid = udata.uid || udoc.id;
          if (!studentMap.has(uid)) {
            const fullStudent = await studentService.getStudent(uid).catch(() => null);
            studentMap.set(uid, {
              uid,
              role: "student",
              fullName: udata.fullName || (emailLower ? emailLower.split("@")[0] : "Student"),
              ...udata,
              ...(fullStudent || {})
            });
          }
        }
      } catch (e) {
        console.warn("Firestore query /users error:", e);
      }
    }

    // 3. Merge Local Storage 'mg_users'
    try {
      const users = JSON.parse(localStorage.getItem("mg_users") || "{}");
      for (const u of Object.values(users)) {
        if (!u) continue;
        const emailLower = (u.email || "").toLowerCase();
        const role = (u.role || "student").toLowerCase();

        if (role === "trainer" || emailLower.includes("trainer") || emailLower.includes("admin")) continue;
        if (u.removed || role === "removed_student") continue;

        const uid = u.uid || emailLower;
        if (!studentMap.has(uid)) {
          const fullStudent = await studentService.getStudent(uid).catch(() => null);
          studentMap.set(uid, {
            ...u,
            role: "student",
            fullName: u.fullName || emailLower.split("@")[0],
            ...(fullStudent || {})
          });
        }
      }
    } catch (e) {
      console.warn("Local storage merge students warning:", e);
    }

    return Array.from(studentMap.values());
  },

  async getAllStudents(forceServer = false) {
    return this.getStudentsForTrainer(null, forceServer);
  },

  // Active listener for trainer students
  subscribeToStudents(trainerId, callback) {
    // Immediate initial fetch
    this.getStudentsForTrainer(trainerId)
      .then(students => callback(students))
      .catch(err => console.error("Initial students fetch error:", err));

    if (!isFirebaseConfigured) return () => {};

    try {
      const unsubUsers = onSnapshot(
        collection(db, "users"),
        async () => {
          const updated = await this.getStudentsForTrainer(trainerId).catch(() => []);
          callback(updated);
        },
        (err) => {
          console.warn("onSnapshot users warning:", err);
          this.getStudentsForTrainer(trainerId).then(students => callback(students)).catch(() => {});
        }
      );

      const unsubStudents = onSnapshot(
        collection(db, "students"),
        async () => {
          const updated = await this.getStudentsForTrainer(trainerId).catch(() => []);
          callback(updated);
        },
        () => {}
      );

      return () => {
        unsubUsers();
        unsubStudents();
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
            updatedAt: serverTimestamp()
          }).catch(() => {});
          await setDoc(doc(db, "students", uid), {
            trainerId,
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

  // Remove student link (Unlink student from trainer without deleting user account)
  async removeStudentFromTrainer(studentId, trainerId) {
    if (!studentId) return;

    if (isFirebaseConfigured) {
      await updateDoc(doc(db, "users", studentId), { trainerId: null }).catch(() => {});
      await updateDoc(doc(db, "students", studentId), { trainerId: null }).catch(() => {});
    }

    const users = JSON.parse(localStorage.getItem("mg_users") || "{}");
    if (users[studentId]) {
      users[studentId].trainerId = null;
      localStorage.setItem("mg_users", JSON.stringify(users));
    }
  }
};

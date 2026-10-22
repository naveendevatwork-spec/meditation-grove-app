import { 
  createUserWithEmailAndPassword, 
  signInWithEmailAndPassword, 
  signOut, 
  sendEmailVerification, 
  onAuthStateChanged 
} from "firebase/auth";
import { 
  doc, 
  getDoc, 
  setDoc, 
  deleteDoc,
  collection,
  query,
  where,
  getDocs,
  updateDoc,
  serverTimestamp 
} from "firebase/firestore";
import { auth, db, isFirebaseConfigured } from "./firebase";

export const authService = {
  // Register a new user and provision Firestore profile
  async register(email, password, fullName, phone = "", role = "student") {
    const cleanEmail = email.trim().toLowerCase();
    const userRole = role === "trainer" ? "trainer" : "student";
    const initialCompleted = userRole === "trainer";

    const userObj = {
      email: cleanEmail,
      fullName: fullName.trim(),
      phone: phone.trim(),
      role: userRole,
      registrationCompleted: initialCompleted,
      createdAt: new Date().toISOString()
    };

    if (isFirebaseConfigured && auth) {
      try {
        const credential = await createUserWithEmailAndPassword(auth, cleanEmail, password);
        const firebaseUser = credential.user;
        userObj.uid = firebaseUser.uid;

        // Master User Document: /users/{uid}
        const userDocRef = doc(db, "users", firebaseUser.uid);
        const setMasterDoc = setDoc(userDocRef, {
          uid: firebaseUser.uid,
          email: cleanEmail,
          fullName: fullName.trim(),
          phone: phone.trim(),
          role: userRole,
          registrationCompleted: initialCompleted,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp()
        });

        // Specialized Document based on Role
        let setRoleDoc;
        if (userRole === "trainer") {
          const trainerDocRef = doc(db, "trainers", firebaseUser.uid);
          setRoleDoc = setDoc(trainerDocRef, {
            uid: firebaseUser.uid,
            email: cleanEmail,
            fullName: fullName.trim(),
            phone: phone.trim(),
            role: "trainer",
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp()
          });
        } else {
          // Check if trainer had pre-invited or assigned workouts to this email prior to registration
          let inheritedTrainerId = null;
          try {
            const preQuery = query(collection(db, "students"), where("email", "==", cleanEmail));
            const preSnap = await getDocs(preQuery);
            for (const pDoc of preSnap.docs) {
              if (pDoc.id !== firebaseUser.uid) {
                const pData = pDoc.data();
                if (pData.trainerId) inheritedTrainerId = pData.trainerId;
                
                // Migrate any workouts assigned to the pre-invite synthetic ID to real UID
                try {
                  const wQuery = query(collection(db, "workouts"), where("studentId", "==", pDoc.id));
                  const wSnap = await getDocs(wQuery);
                  for (const wDoc of wSnap.docs) {
                    await updateDoc(doc(db, "workouts", wDoc.id), {
                      studentId: firebaseUser.uid,
                      updatedAt: serverTimestamp()
                    }).catch(() => {});
                  }
                } catch (we) {
                  console.warn("Pre-assigned workouts migration warning:", we);
                }

                // Delete obsolete pre-invite placeholder
                await deleteDoc(doc(db, "students", pDoc.id)).catch(() => {});
                await deleteDoc(doc(db, "users", pDoc.id)).catch(() => {});
              }
            }
          } catch (pe) {
            console.warn("Pre-invite check warning:", pe);
          }

          const studentDocRef = doc(db, "students", firebaseUser.uid);
          setRoleDoc = setDoc(studentDocRef, {
            uid: firebaseUser.uid,
            email: cleanEmail,
            fullName: fullName.trim(),
            phone: phone.trim(),
            role: "student",
            trainerId: inheritedTrainerId || null,
            registrationCompleted: false,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp()
          }, { merge: true });
        }

        // Establish core documents before auth state listeners or async actions proceed
        await Promise.all([setMasterDoc, setRoleDoc]);

        // Non-blocking verification link dispatch
        sendEmailVerification(firebaseUser).catch(e => {
          console.warn("Email verification link dispatch warning:", e);
        });
      } catch (error) {
        console.error("AuthService Register Error:", error);
        throw error;
      }
    } else {
      userObj.uid = "usr_" + Date.now();
      const passwords = JSON.parse(localStorage.getItem("mg_auth_passwords") || "{}");
      passwords[cleanEmail] = password;
      localStorage.setItem("mg_auth_passwords", JSON.stringify(passwords));
    }

    // Save to Local Storage fallback
    const users = JSON.parse(localStorage.getItem("mg_users") || "{}");
    users[userObj.uid] = userObj;
    localStorage.setItem("mg_users", JSON.stringify(users));

    return { success: true, user: userObj };
  },

  // Authoritative role resolution from Firestore records
  async resolveUserRole(uid) {
    if (!uid || !isFirebaseConfigured || !db) return { role: "student", isTrainer: false, userData: null };
    try {
      const [trainerSnap, studentSnap, userSnap] = await Promise.all([
        getDoc(doc(db, "trainers", uid)).catch(() => null),
        getDoc(doc(db, "students", uid)).catch(() => null),
        getDoc(doc(db, "users", uid)).catch(() => null)
      ]);

      const trainerData = trainerSnap && trainerSnap.exists() ? trainerSnap.data() : null;
      const studentData = studentSnap && studentSnap.exists() ? studentSnap.data() : null;
      const userData = userSnap && userSnap.exists() ? userSnap.data() : null;

      // 1. Trainer check (verified trainer document or user role == 'trainer')
      if (trainerData || userData?.role === "trainer") {
        const mergedTrainer = {
          ...(userData || {}),
          ...(trainerData || {}),
          role: "trainer",
          isTrainer: true,
          registrationCompleted: true
        };
        return { role: "trainer", isTrainer: true, userData: mergedTrainer };
      }

      // 2. Student check
      if (studentData || userData) {
        const mergedStudent = {
          ...(userData || {}),
          ...(studentData || {}),
          role: "student",
          isTrainer: false
        };
        // Genuine profile completion check: registrationCompleted flag OR profile/chapter data exists
        const isComplete = Boolean(
          mergedStudent.registrationCompleted ||
          studentData?.registrationCompleted ||
          userData?.registrationCompleted ||
          mergedStudent.profile?.chapter ||
          mergedStudent.chapter ||
          studentData?.profile?.chapter ||
          studentData?.chapter ||
          mergedStudent.assessment ||
          studentData?.assessment
        );
        mergedStudent.registrationCompleted = isComplete;
        return { role: "student", isTrainer: false, userData: mergedStudent };
      }
    } catch (e) {
      console.warn("Role resolution warning:", e);
    }
    return { role: "student", isTrainer: false, userData: null };
  },

  // Login existing user
  async login(email, password) {
    if (!email || !password) throw new Error("auth/missing-credentials");
    const cleanEmail = email.trim().toLowerCase();

    if (isFirebaseConfigured && auth) {
      try {
        const credential = await signInWithEmailAndPassword(auth, cleanEmail, password);
        const firebaseUser = credential.user;

        // Authoritatively resolve role from records
        const { role, isTrainer, userData } = await this.resolveUserRole(firebaseUser.uid);
        const userDocRef = doc(db, "users", firebaseUser.uid);

        if (userData) {
          const finalUser = {
            ...userData,
            role,
            registrationCompleted: isTrainer ? true : Boolean(userData.registrationCompleted)
          };
          if (userData.role !== role) {
            await setDoc(userDocRef, { role, updatedAt: serverTimestamp() }, { merge: true }).catch(() => {});
          }
          return { success: true, user: finalUser };
        } else {
          // Self-heal user document with verified role
          const fallbackUserData = {
            uid: firebaseUser.uid,
            email: cleanEmail,
            fullName: firebaseUser.displayName || cleanEmail.split("@")[0],
            phone: "",
            role: role,
            registrationCompleted: isTrainer,
            createdAt: new Date().toISOString()
          };
          await setDoc(userDocRef, fallbackUserData, { merge: true }).catch(() => {});
          return { success: true, user: fallbackUserData };
        }
      } catch (error) {
        console.error("AuthService Login Error:", error);
        throw error;
      }
    } else {
      const users = JSON.parse(localStorage.getItem("mg_users") || "{}");
      const passwords = JSON.parse(localStorage.getItem("mg_auth_passwords") || "{}");
      const matchedUser = Object.values(users).find(u => u.email.toLowerCase() === cleanEmail);

      if (!matchedUser) throw new Error("auth/user-not-found");
      if (passwords[matchedUser.email] !== password) throw new Error("auth/wrong-password");

      return { success: true, user: matchedUser };
    }
  },

  // Logout
  async logout() {
    if (isFirebaseConfigured && auth) {
      await signOut(auth).catch(() => {});
    }
    return { success: true };
  },

  // Auth State Listener with reliable, authoritative role resolution
  subscribeToAuth(onChange) {
    if (isFirebaseConfigured && auth) {
      return onAuthStateChanged(auth, async (firebaseUser) => {
        if (firebaseUser) {
          try {
            let { role, isTrainer, userData } = await this.resolveUserRole(firebaseUser.uid);

            if (!userData) {
              // Wait briefly if registration write is in-flight
              await new Promise(r => setTimeout(r, 350));
              const retry = await this.resolveUserRole(firebaseUser.uid);
              role = retry.role;
              isTrainer = retry.isTrainer;
              userData = retry.userData;
            }

            if (userData) {
              onChange({
                ...userData,
                role,
                registrationCompleted: isTrainer ? true : Boolean(userData.registrationCompleted)
              });
            } else {
              const fallback = {
                uid: firebaseUser.uid,
                email: firebaseUser.email || "",
                fullName: firebaseUser.displayName || (firebaseUser.email ? firebaseUser.email.split('@')[0] : "User"),
                phone: "",
                role,
                registrationCompleted: isTrainer,
                createdAt: new Date().toISOString()
              };
              const userDocRef = doc(db, "users", firebaseUser.uid);
              await setDoc(userDocRef, fallback, { merge: true }).catch(() => {});
              onChange(fallback);
            }
          } catch (e) {
            console.warn("Auth listener role check error:", e);
            const cached = JSON.parse(localStorage.getItem("mg_session") || "null");
            if (cached && cached.uid === firebaseUser.uid) {
              onChange(cached);
            } else {
              onChange({
                uid: firebaseUser.uid,
                email: firebaseUser.email || "",
                fullName: firebaseUser.displayName || "User",
                phone: "",
                role: "student",
                registrationCompleted: true,
                createdAt: new Date().toISOString()
              });
            }
          }
        } else {
          onChange(null);
        }
      });
    } else {
      onChange(null);
      return () => {};
    }
  }
};


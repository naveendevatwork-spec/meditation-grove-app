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

        try {
          await sendEmailVerification(firebaseUser);
        } catch (e) {
          console.warn("Email verification link dispatch warning:", e);
        }

        // Master User Document: /users/{uid}
        const userDocRef = doc(db, "users", firebaseUser.uid);
        await setDoc(userDocRef, {
          uid: firebaseUser.uid,
          email: cleanEmail,
          fullName: fullName.trim(),
          phone: phone.trim(),
          role: userRole,
          registrationCompleted: initialCompleted,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp()
        }).catch(err => console.warn("Firestore setDoc /users error:", err));

        // Specialized Document based on Role
        if (userRole === "student") {
          const studentDocRef = doc(db, "students", firebaseUser.uid);
          await setDoc(studentDocRef, {
            uid: firebaseUser.uid,
            email: cleanEmail,
            fullName: fullName.trim(),
            phone: phone.trim(),
            trainerId: null,
            registrationCompleted: false,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp()
          }).catch(err => console.warn("Firestore setDoc /students error:", err));
        } else {
          const trainerDocRef = doc(db, "trainers", firebaseUser.uid);
          await setDoc(trainerDocRef, {
            uid: firebaseUser.uid,
            email: cleanEmail,
            fullName: fullName.trim(),
            phone: phone.trim(),
            role: "trainer",
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp()
          }).catch(err => console.warn("Firestore setDoc /trainers error:", err));
        }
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

  // Login existing user
  async login(email, password) {
    if (!email || !password) throw new Error("auth/missing-credentials");
    const cleanEmail = email.trim().toLowerCase();

    if (isFirebaseConfigured && auth) {
      try {
        const credential = await signInWithEmailAndPassword(auth, cleanEmail, password);
        const firebaseUser = credential.user;

        // Retrieve master user document
        const userDocRef = doc(db, "users", firebaseUser.uid);
        const userSnap = await getDoc(userDocRef);

        if (userSnap.exists()) {
          const userData = userSnap.data();
          return { success: true, user: userData };
        } else {
          // Self-heal missing document
          const defaultRole = cleanEmail.includes("trainer") ? "trainer" : "student";
          const fallbackUserData = {
            uid: firebaseUser.uid,
            email: cleanEmail,
            fullName: firebaseUser.displayName || cleanEmail.split("@")[0],
            phone: "",
            role: defaultRole,
            registrationCompleted: defaultRole === "trainer",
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

  // Auth State Listener with automatic user document provisioning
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
              const trainerSnap = await getDoc(doc(db, "trainers", firebaseUser.uid)).catch(() => null);
              const isTrainer = (trainerSnap && trainerSnap.exists()) || firebaseUser.email?.toLowerCase().includes("trainer") || firebaseUser.email?.toLowerCase().includes("admin");
              const role = isTrainer ? "trainer" : "student";
              const userData = {
                uid: firebaseUser.uid,
                email: firebaseUser.email || "",
                fullName: firebaseUser.displayName || (firebaseUser.email ? firebaseUser.email.split('@')[0] : "User"),
                phone: "",
                role: role,
                registrationCompleted: isTrainer,
                createdAt: new Date().toISOString()
              };
              await setDoc(userDocRef, userData, { merge: true }).catch(() => {});
              onChange(userData);
            }
          } catch (e) {
            const isTrainer = firebaseUser.email?.toLowerCase().includes("trainer") || firebaseUser.email?.toLowerCase().includes("admin");
            const role = isTrainer ? "trainer" : "student";
            onChange({
              uid: firebaseUser.uid,
              email: firebaseUser.email || "",
              fullName: firebaseUser.displayName || "User",
              phone: "",
              role: role,
              registrationCompleted: isTrainer,
              createdAt: new Date().toISOString()
            });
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

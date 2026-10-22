import React, { createContext, useContext, useState, useEffect } from "react";
import { dataService } from "../services/dataService";
import { isFirebaseConfigured, activeProjectId } from "../services/firebase";

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  // Synchronous session initialization for instant 0ms app start
  const getInitialUser = () => {
    try {
      const storedProject = localStorage.getItem("mg_active_project_id");
      if (storedProject && storedProject !== activeProjectId) {
        return null;
      }
      const savedSession = localStorage.getItem("mg_session");
      if (savedSession) {
        const sUser = JSON.parse(savedSession);
        const users = JSON.parse(localStorage.getItem("mg_users") || "{}");
        return users[sUser.uid] || sUser;
      }
    } catch (e) {
      localStorage.removeItem("mg_session");
    }
    return null;
  };

  const [currentUser, setCurrentUser] = useState(getInitialUser);
  const [loading, setLoading] = useState(false);
  const [isFirebase] = useState(isFirebaseConfigured);

  useEffect(() => {
    let unsubscribe = () => {};

    if (isFirebaseConfigured && dataService.subscribeToAuth) {
      try {
        unsubscribe = dataService.subscribeToAuth((user) => {
          if (user) {
            setCurrentUser(user);
            localStorage.setItem("mg_session", JSON.stringify(user));
            try {
              const users = JSON.parse(localStorage.getItem("mg_users") || "{}");
              users[user.uid] = { ...(users[user.uid] || {}), ...user };
              localStorage.setItem("mg_users", JSON.stringify(users));
            } catch (e) {}
          } else {
            // Firebase Authentication is the sole authority:
            // When Firebase reports no authenticated user, immediately clear React state & cache
            setCurrentUser(null);
            localStorage.removeItem("mg_session");
          }
        });
      } catch (e) {
        console.warn("Auth subscription error:", e);
      }
    }

    return () => unsubscribe();
  }, []);

  const login = async (email, password) => {
    try {
      const res = await dataService.login(email, password);
      if (res.success && res.user) {
        setCurrentUser(res.user);
        localStorage.setItem("mg_session", JSON.stringify(res.user));
      }
      return res.user;
    } catch (err) {
      throw err;
    }
  };

  const register = async (email, password, fullName, phone, role) => {
    try {
      const res = await dataService.register(email, password, fullName, phone, role);
      if (res.success && res.user) {
        if (isFirebaseConfigured || res.user.emailVerified !== false) {
          setCurrentUser(res.user);
          localStorage.setItem("mg_session", JSON.stringify(res.user));
        }
      }
      return res.user;
    } catch (err) {
      throw err;
    }
  };

  const logout = async () => {
    setLoading(true);
    try {
      const prevUid = currentUser?.uid;
      localStorage.removeItem("mg_session");
      if (prevUid) {
        localStorage.removeItem(`mg_profile_${prevUid}`);
        localStorage.removeItem(`mg_streak_${prevUid}`);
        localStorage.removeItem(`mg_workouts_${prevUid}`);
        localStorage.removeItem(`mg_history_${prevUid}`);
        localStorage.removeItem(`mg_assessment_${prevUid}`);
      }
      setCurrentUser(null);
      await dataService.logout();
    } finally {
      setLoading(false);
    }
  };

  const syncLocalSession = (userData) => {
    setCurrentUser(userData);
    localStorage.setItem("mg_session", JSON.stringify(userData));
  };

  const value = {
    currentUser,
    loading,
    isFirebase,
    login,
    register,
    logout,
    syncLocalSession
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = () => {
  return useContext(AuthContext);
};

import React, { useState, useEffect } from "react";
import { useSearchParams, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { Mail, Lock, User, Users, AlertCircle, CheckCircle2, ChevronLeft, Eye, EyeOff } from "lucide-react";
import { auth, isFirebaseConfigured } from "../services/firebase";
import { dataService } from "../services/dataService";

import { scrollToTop } from "../App";

export const Auth = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { login, register, currentUser } = useAuth();

  // Mode: signup vs login
  const [isLogin, setIsLogin] = useState(true);

  // Form Fields
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [role, setRole] = useState("student"); // 'student' or 'trainer'
  const [rememberMe, setRememberMe] = useState(false);

  // UI States
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showForgotModal, setShowForgotModal] = useState(false);
  const [forgotEmail, setForgotEmail] = useState("");

  // Verification flow states
  const [pendingVerification, setPendingVerification] = useState(false);
  const [verificationCode, setVerificationCode] = useState("");

  useEffect(() => {
    const m = searchParams.get("mode");
    if (m === "signup") {
      setIsLogin(false);
    } else {
      setIsLogin(true);
    }
    setErrorMsg("");
    setSuccessMsg("");
    setPendingVerification(false);
    scrollToTop();
  }, [searchParams]);

  useEffect(() => {
    scrollToTop();
  }, [isLogin, pendingVerification]);

  // If user is authenticated and verified, redirect automatically
  useEffect(() => {
    if (currentUser) {
      if (currentUser.role === "trainer" || currentUser.isTrainer) {
        navigate("/trainer");
      } else {
        const isProfileComplete = Boolean(
          currentUser.registrationCompleted ||
          currentUser.profile?.chapter ||
          currentUser.chapter ||
          currentUser.assessment
        );
        if (isProfileComplete) {
          navigate("/dashboard");
        } else {
          navigate("/onboarding");
        }
      }
    }
  }, [currentUser, navigate]);

  const validateEmail = (emailStr) => {
    return /\S+@\S+\.\S+/.test(emailStr);
  };

  const handleAuthError = (err) => {
    console.error("Auth Error:", err);
    const code = err?.code || "";
    const msg = err?.message || (typeof err === "string" ? err : "");

    if (code === "auth/invalid-credential" || msg.includes("invalid-credential")) {
      setErrorMsg("Invalid email or password.");
    } else if (code === "auth/user-not-found" || msg === "auth/user-not-found" || msg.includes("user-not-found")) {
      setErrorMsg("User account not found. Please check your email or sign up.");
    } else if (code === "auth/wrong-password" || msg === "auth/wrong-password" || msg.includes("wrong-password")) {
      setErrorMsg("Incorrect password. Please try again.");
    } else if (code === "auth/invalid-email" || msg === "auth/invalid-email" || msg.includes("invalid-email")) {
      setErrorMsg("Invalid email address format.");
    } else if (code === "auth/email-already-in-use" || msg === "auth/email-already-in-use" || msg.includes("email-already-in-use")) {
      setErrorMsg("This email is already registered. Please sign in instead.");
    } else if (code === "auth/network-request-failed" || msg.includes("network-request-failed") || msg.includes("NetworkError")) {
      setErrorMsg("Network error — please check your internet connection.");
    } else if (code === "auth/too-many-requests" || msg.includes("too-many-requests")) {
      setErrorMsg("Too many failed attempts. Please try again later.");
    } else if (code === "auth/user-disabled" || msg.includes("user-disabled")) {
      setErrorMsg("This user account has been disabled.");
    } else if (code === "auth/email-not-verified" || msg === "auth/email-not-verified") {
      setErrorMsg("Your email address is not verified yet. Please check your inbox.");
    } else if (code === "auth/invalid-verification-code" || msg === "auth/invalid-verification-code") {
      setErrorMsg("Incorrect verification code. Please check and try again.");
    } else if (code === "auth/missing-credentials" || msg === "auth/missing-credentials") {
      setErrorMsg("Please fill in email and password credentials.");
    } else if (code === "auth/internal-error" || msg.includes("internal-error")) {
      setErrorMsg("Server error — please try again later.");
    } else {
      setErrorMsg(msg && !msg.startsWith("Firebase:") ? msg : "Authentication failed. Please check your credentials.");
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isSubmitting) return; // Prevent duplicate rapid submit requests

    setErrorMsg("");
    setSuccessMsg("");

    if (isLogin) {
      // Email Login
      if (!email || !password) {
        setErrorMsg("Please fill in email and password credentials.");
        return;
      }
      if (!validateEmail(email)) {
        setErrorMsg("Please provide a valid email address.");
        return;
      }

      setIsSubmitting(true);
      try {
        await login(email, password);
        setSuccessMsg("Success! Accessing platform...");
      } catch (err) {
        handleAuthError(err);
      } finally {
        setIsSubmitting(false);
      }
    } else {
      // Email Sign Up
      if (!email || !password || !fullName) {
        setErrorMsg("Please fill in all details.");
        return;
      }
      if (!validateEmail(email)) {
        setErrorMsg("Please list a valid email address.");
        return;
      }
      if (password.length < 6) {
        setErrorMsg("Password must be at least 6 characters.");
        return;
      }
      if (password !== confirmPassword) {
        setErrorMsg("Passwords do not match. Please verify.");
        return;
      }

      setIsSubmitting(true);
      try {
        await register(email, password, fullName, "", role);
        if (isFirebaseConfigured) {
          setSuccessMsg("Account created successfully! Aligning wellness portal...");
        } else {
          setPendingVerification(true);
          setSuccessMsg("Simulated verification context initialized. Complete mock verification below.");
        }
      } catch (err) {
        handleAuthError(err);
      } finally {
        setIsSubmitting(false);
      }
    }
  };

  const handleVerifyMock = async (e) => {
    e.preventDefault();
    if (isSubmitting) return;
    setErrorMsg("");
    setSuccessMsg("");

    if (!verificationCode || verificationCode.length !== 6) {
      setErrorMsg("Please enter a valid 6-digit confirmation code.");
      return;
    }

    setIsSubmitting(true);
    try {
      await dataService.verifyLocalEmail(email, verificationCode);
      setSuccessMsg("Email successfully verified! Accessing dashboard...");
      
      // Slick auto login!
      await login(email, password);
      setPendingVerification(false);
    } catch (err) {
      handleAuthError(err);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResend = async () => {
    if (isSubmitting) return;
    setErrorMsg("");
    setSuccessMsg("");
    setIsSubmitting(true);
    try {
      if (isFirebaseConfigured) {
        await dataService.resendVerificationEmail(email, password);
      }
      setSuccessMsg("A new verification email has been dispatched. Please review your inbox.");
    } catch (err) {
      handleAuthError(err);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleForgotSubmit = async (e) => {
    e.preventDefault();
    if (isSubmitting) return;
    setErrorMsg("");
    setSuccessMsg("");
    setIsSubmitting(true);
    try {
      if (isFirebaseConfigured) {
        const { sendPasswordResetEmail } = await import("firebase/auth");
        await sendPasswordResetEmail(auth, forgotEmail);
        setSuccessMsg("A password reset link has been dispatched to your email.");
      } else {
        setSuccessMsg("SIMULATED: Password reset link dispatched to " + forgotEmail);
      }
      setTimeout(() => setShowForgotModal(false), 3000);
    } catch (err) {
      handleAuthError(err);
    } finally {
      setIsSubmitting(false);
    }
  };

  // Premium transition loader overlay once user is authenticated
  if (currentUser && !pendingVerification) {
    return (
      <div className="auth-loading-overlay">
        <div className="auth-loading-card">
          <div className="auth-spinner"></div>
          <h3 style={{ fontSize: "1.45rem", fontWeight: "700", color: "var(--dark-text)", marginTop: "10px", marginBottom: "8px" }}>
            Aligning Wellness Portal...
          </h3>
          <p style={{ color: "var(--muted-text)", fontSize: "0.92rem", lineHeight: "1.4" }}>
            Aligning secure credentials and database instances...
          </p>
        </div>
      </div>
    );
  }

  // Rendering screen states
  if (pendingVerification) {
    return (
      <div style={containerStyle}>
        <div className="glass-card" style={cardStyle}>
          <div style={{ textAlign: "center", marginBottom: "25px" }}>
            <h2 style={{ fontSize: "1.75rem", marginBottom: "10px" }}>Verify Your Email</h2>
            <p style={{ color: "var(--muted-text)", fontSize: "0.95rem", lineHeight: "1.5" }}>
              We have sent a verification message to <strong>{email}</strong>. Please check your inbox and click the verification link to proceed.
            </p>
          </div>

          {!isFirebaseConfigured ? (
            <form onSubmit={handleVerifyMock} style={{ marginTop: "20px" }}>
              <div style={{ padding: "16px", border: "1.5px dashed var(--primary-color)", borderRadius: "8px", background: "rgba(46, 125, 50, 0.03)" }}>
                <label className="form-label" style={{ textAlign: "center", display: "block", marginBottom: "8px", fontWeight: "bold" }}>
                  SIMULATED MOCK MODE
                </label>
                <p style={{ fontSize: "0.8rem", color: "var(--muted-text)", textAlign: "center", marginBottom: "12px" }}>
                  Please enter simulated code <strong>123456</strong> to activate test user credentials.
                </p>
                <div style={{ position: "relative", maxWidth: "160px", margin: "0 auto" }}>
                  <input
                    type="text"
                    required
                    maxLength={6}
                    value={verificationCode}
                    onChange={(e) => setVerificationCode(e.target.value.replace(/\D/g, ""))}
                    placeholder="123456"
                    className="form-input"
                    style={{
                      textAlign: "center",
                      letterSpacing: "6px",
                      fontSize: "1.2rem",
                      fontWeight: "bold"
                    }}
                  />
                </div>
              </div>

              {errorMsg && (
                <div className="banner error" style={{ padding: "12px", borderLeftWidth: "3px", marginTop: "15px" }}>
                  <AlertCircle size={18} style={{ flexShrink: 0 }} />
                  <span style={{ fontSize: "0.85rem", fontWeight: 500 }}>{errorMsg}</span>
                </div>
              )}

              {successMsg && (
                <div className="banner" style={{ padding: "12px", borderLeftWidth: "3px", marginTop: "15px", color: "var(--primary-color)" }}>
                  <CheckCircle2 size={18} style={{ flexShrink: 0, color: "var(--primary-color)" }} />
                  <span style={{ fontSize: "0.85rem", fontWeight: 500 }}>{successMsg}</span>
                </div>
              )}

              <button
                type="submit"
                className="btn-primary"
                disabled={isSubmitting}
                style={{ width: "100%", padding: "14px", marginTop: "20px" }}
              >
                {isSubmitting ? "Verifying..." : "Verify simulated user"}
              </button>
            </form>
          ) : (
            <div style={{ marginTop: "20px" }}>
              {errorMsg && (
                <div className="banner error" style={{ padding: "12px", borderLeftWidth: "3px", marginTop: "15px" }}>
                  <AlertCircle size={18} style={{ flexShrink: 0 }} />
                  <span style={{ fontSize: "0.85rem", fontWeight: 500 }}>{errorMsg}</span>
                </div>
              )}

              {successMsg && (
                <div className="banner" style={{ padding: "12px", borderLeftWidth: "3px", marginTop: "15px", color: "var(--primary-color)" }}>
                  <CheckCircle2 size={18} style={{ flexShrink: 0, color: "var(--primary-color)" }} />
                  <span style={{ fontSize: "0.85rem", fontWeight: 500 }}>{successMsg}</span>
                </div>
              )}

              <button
                onClick={handleResend}
                className="btn-secondary"
                disabled={isSubmitting}
                style={{ width: "100%", padding: "12px", marginTop: "10px" }}
              >
                Resend Verification Link
              </button>
            </div>
          )}

          <button
            onClick={() => {
              setPendingVerification(false);
              setIsLogin(true);
              setErrorMsg("");
              setSuccessMsg("");
            }}
            className="btn-secondary"
            style={{ width: "100%", padding: "12px", marginTop: "12px", display: "flex", alignItems: "center", justifyContent: "center", gap: "6px" }}
          >
            <ChevronLeft size={16} /> Back to Sign In
          </button>
        </div>
      </div>
    );
  }

  return (
    <div style={containerStyle}>
      <div className="glass-card" style={cardStyle}>
        <div style={{ textAlign: "center", marginBottom: "30px" }}>
          {isLogin ? (
            <>
              {/* Clean, logo-free heading */}
              <h2 style={{ fontSize: "1.85rem", marginTop: "5px", marginBottom: "5px" }}>
                Welcome Back
              </h2>
              <p style={{ color: "var(--muted-text)", fontSize: "0.9rem" }}>
                Restore your wellness records
              </p>
            </>
          ) : (
            <>
              <h2 style={{ fontSize: "1.85rem", marginBottom: "8px" }}>
                Create Account
              </h2>
              <p style={{ color: "var(--muted-text)", fontSize: "0.95rem", lineHeight: "1.4", margin: "0 auto", maxWidth: "340px" }}>
                Your personalized wellness & yoga companion, powered by The Meditation Grove.
              </p>
            </>
          )}
        </div>

        <form onSubmit={handleSubmit}>
          {!isLogin && (
            <>
              {/* Full Name */}
              <div className="form-group">
                <label className="form-label">Full Name</label>
                <div style={{ position: "relative" }}>
                  <User size={18} style={iconStyle} />
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="E.g. Jane Doe"
                    className="form-input"
                    style={{ paddingLeft: "42px" }}
                  />
                </div>
              </div>

              {/* Role Selection */}
              <div className="form-group">
                <label className="form-label">Sign Up As</label>
                <div style={{ display: "flex", gap: "12px", marginTop: "5px" }}>
                  <label
                    className={`checkbox-tile ${role === "student" ? "checked" : ""}`}
                    style={{ flex: 1, justifyContent: "center", gap: "8px", margin: 0, padding: "12px 16px" }}
                  >
                    <input
                      type="radio"
                      name="role"
                      value="student"
                      checked={role === "student"}
                      onChange={(e) => setRole(e.target.value)}
                    />
                    <Users size={16} /> Student
                  </label>
                  <label
                    className={`checkbox-tile ${role === "trainer" ? "checked" : ""}`}
                    style={{ flex: 1, justifyContent: "center", gap: "8px", margin: 0, padding: "12px 16px" }}
                  >
                    <input
                      type="radio"
                      name="role"
                      value="trainer"
                      checked={role === "trainer"}
                      onChange={(e) => setRole(e.target.value)}
                    />
                    <User size={16} /> Trainer
                  </label>
                </div>
              </div>
            </>
          )}

          {/* Email Address */}
          <div className="form-group">
            <label className="form-label">Email Address</label>
            <div style={{ position: "relative" }}>
              <Mail size={18} style={iconStyle} />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="E.g. user@domain.com"
                className="form-input"
                style={{ paddingLeft: "42px" }}
              />
            </div>
          </div>

          {/* Password */}
          <div className="form-group">
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <label className="form-label">Password</label>
              {isLogin && (
                <button
                  type="button"
                  onClick={() => setShowForgotModal(true)}
                  style={{ background: "none", border: "none", fontSize: "0.8rem", color: "var(--accent-color)", fontWeight: 600, cursor: "pointer", margin: 0, padding: 0 }}
                >
                  Forgot Password?
                </button>
              )}
            </div>
            <div style={{ position: "relative" }}>
              <Lock size={18} style={iconStyle} />
              <input
                type={showPassword ? "text" : "password"}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter password (min 6 chars)"
                className="form-input"
                style={{ paddingLeft: "42px", paddingRight: "40px" }}
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                style={eyeBtnStyle}
              >
                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          </div>

          {/* Confirm Password (Signup only) */}
          {!isLogin && (
            <div className="form-group">
              <label className="form-label">Confirm Password</label>
              <div style={{ position: "relative" }}>
                <Lock size={18} style={iconStyle} />
                <input
                  type={showPassword ? "text" : "password"}
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter password"
                  className="form-input"
                  style={{ paddingLeft: "42px" }}
                />
              </div>
            </div>
          )}

          {/* Remember Me selection (Login only) */}
          {isLogin && (
            <div style={{ display: "flex", alignItems: "center", gap: "8px", margin: "15px 0 20px" }}>
              <input
                type="checkbox"
                id="remember"
                checked={rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)}
                style={{ width: "auto", margin: 0, cursor: "pointer" }}
              />
              <label htmlFor="remember" style={{ fontSize: "0.85rem", color: "var(--muted-text)", userSelect: "none", cursor: "pointer" }}>
                Remember my login credentials
              </label>
            </div>
          )}

          {/* Error & Success Messages Placed Directly Above Action Button */}
          {errorMsg && (
            <div className="banner error" style={{ padding: "12px", borderLeftWidth: "3px", marginTop: "15px", marginBottom: "15px" }}>
              <AlertCircle size={18} style={{ flexShrink: 0 }} />
              <span style={{ fontSize: "0.85rem", fontWeight: 500 }}>{errorMsg}</span>
            </div>
          )}

          {successMsg && (
            <div className="banner" style={{ padding: "12px", borderLeftWidth: "3px", marginTop: "15px", marginBottom: "15px", color: "var(--primary-color)" }}>
              <CheckCircle2 size={18} style={{ flexShrink: 0, color: "var(--primary-color)" }} />
              <span style={{ fontSize: "0.85rem", fontWeight: 500 }}>{successMsg}</span>
            </div>
          )}

          <button
            type="submit"
            className="btn-primary"
            disabled={isSubmitting}
            style={{ width: "100%", padding: "14px", marginTop: "10px" }}
          >
            {isSubmitting ? "Processing..." : isLogin ? "Sign In" : "Create Account"}
          </button>
        </form>

        <div style={{ textAlign: "center", marginTop: "24px", fontSize: "0.9rem", color: "var(--muted-text)" }}>
          {isLogin ? (
            <>
              New to Smile?{" "}
              <button
                onClick={() => navigate("/auth?mode=signup")}
                style={{ background: "none", border: "none", color: "var(--primary-color)", fontWeight: 700, cursor: "pointer", padding: 0 }}
              >
                Create Account
              </button>
            </>
          ) : (
            <>
              Already have an account?{" "}
              <button
                onClick={() => navigate("/auth?mode=login")}
                style={{ background: "none", border: "none", color: "var(--primary-color)", fontWeight: 700, cursor: "pointer", padding: 0 }}
              >
                Sign In
              </button>
            </>
          )}
        </div>
      </div>

      {/* Forgot Password Modal */}
      {showForgotModal && (
        <div className="modal-overlay">
          <div className="modal-content" style={{ maxWidth: "400px" }}>
            <h3 style={{ fontSize: "1.4rem", marginBottom: "10px", fontFamily: "'Playfair Display', serif" }}>Reset Password</h3>
            <p style={{ color: "var(--muted-text)", fontSize: "0.9rem", marginBottom: "20px" }}>
              Provide your email credentials below, and we'll dispatch a link to recreate your password.
            </p>
            <form onSubmit={handleForgotSubmit}>
              <div className="form-group">
                <label className="form-label">Email Address</label>
                <input
                  type="email"
                  required
                  value={forgotEmail}
                  onChange={(e) => setForgotEmail(e.target.value)}
                  placeholder="E.g. student@gmail.com"
                  className="form-input"
                />
              </div>
              <div style={{ display: "flex", gap: "10px", marginTop: "20px" }}>
                <button
                  type="button"
                  onClick={() => setShowForgotModal(false)}
                  className="btn-secondary"
                  style={{ flex: 1, padding: "10px" }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn-primary"
                  style={{ flex: 1, padding: "10px" }}
                  disabled={isSubmitting}
                >
                  Send Link
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

// Layout Sizing Styles
const containerStyle = {
  minHeight: "85vh",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  padding: "40px 20px"
};

const cardStyle = {
  maxWidth: "480px",
  width: "100%",
  padding: "40px"
};

const iconStyle = {
  position: "absolute",
  left: "14px",
  top: "50%",
  transform: "translateY(-50%)",
  color: "var(--muted-text)",
  pointerEvents: "none"
};

const eyeBtnStyle = {
  position: "absolute",
  right: "0px",
  top: "50%",
  transform: "translateY(-50%)",
  color: "var(--muted-text)",
  background: "none",
  border: "none",
  cursor: "pointer",
  padding: "10px",
  margin: 0
};

import React, { createContext, useContext, useState, useCallback } from "react";
import { CheckCircle2 } from "lucide-react";

const ToastContext = createContext(null);

export const ToastProvider = ({ children }) => {
  const [toast, setToast] = useState(null); // { message: string, pts: number | null, id: number }

  const showToast = useCallback((message, pts = null) => {
    const id = Date.now();
    setToast({ message, pts, id });
    setTimeout(() => {
      setToast((prev) => (prev && prev.id === id ? null : prev));
    }, 2000);
  }, []);

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      {toast && (
        <div style={toastOverlayStyle} className="animate-fade-in">
          <div style={toastCapsuleStyle}>
            <div style={checkIconCircle}>
              <CheckCircle2 size={16} color="#ffffff" strokeWidth={2.8} />
            </div>
            <span style={toastTextStyle}>
              {toast.message}
            </span>
            {toast.pts !== null && toast.pts !== undefined && (
              <span style={ptsBadgeStyle}>
                +{toast.pts} pts
              </span>
            )}
          </div>
        </div>
      )}
    </ToastContext.Provider>
  );
};

export const useToast = () => {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    return { showToast: (msg, pts) => console.log("Toast:", msg, pts) };
  }
  return ctx;
};

// Styling definitions matching Screenshot 5 (media__1789321615968)
const toastOverlayStyle = {
  position: "fixed",
  bottom: "32px",
  left: "50%",
  transform: "translateX(-50%)",
  zIndex: 99999,
  pointerEvents: "none",
  display: "flex",
  justifyContent: "center",
  alignItems: "center",
  width: "auto",
  maxWidth: "92vw"
};

const toastCapsuleStyle = {
  background: "rgba(22, 28, 24, 0.94)",
  backdropFilter: "blur(14px)",
  WebkitBackdropFilter: "blur(14px)",
  border: "1px solid rgba(255, 255, 255, 0.14)",
  borderRadius: "30px",
  padding: "10px 20px",
  display: "flex",
  alignItems: "center",
  gap: "10px",
  boxShadow: "0 10px 30px rgba(0, 0, 0, 0.35)",
  color: "#ffffff",
  whiteSpace: "nowrap"
};

const checkIconCircle = {
  width: "24px",
  height: "24px",
  borderRadius: "50%",
  background: "#22c55e",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  flexShrink: 0
};

const toastTextStyle = {
  fontSize: "0.9rem",
  fontWeight: 600,
  fontFamily: "'Inter', system-ui, -apple-system, sans-serif",
  color: "#f8fafc",
  letterSpacing: "0.2px"
};

const ptsBadgeStyle = {
  fontSize: "0.82rem",
  fontWeight: 700,
  color: "#86efac",
  background: "rgba(34, 197, 94, 0.15)",
  padding: "2px 8px",
  borderRadius: "12px",
  marginLeft: "4px"
};

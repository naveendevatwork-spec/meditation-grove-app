import React from "react";
import { ArrowLeft } from "lucide-react";
import { useNavigate } from "react-router-dom";

export const BackButton = ({ onClick, style = {} }) => {
  const navigate = useNavigate();

  const handleClick = (e) => {
    e.stopPropagation();
    if (onClick) {
      onClick();
    } else {
      navigate("/trainer?tab=students", { replace: true });
    }
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: "6px",
        padding: "6px 16px",
        borderRadius: "30px",
        background: "#e2f1e7",
        color: "#0a3d25",
        border: "none",
        fontWeight: 700,
        fontSize: "0.86rem",
        cursor: "pointer",
        transition: "all 0.2s ease",
        margin: "0 0 4px 0",
        alignSelf: "flex-start",
        boxShadow: "0 1px 3px rgba(0,0,0,0.04)",
        ...style
      }}
      aria-label="Navigate back"
    >
      <ArrowLeft size={16} strokeWidth={2.5} style={{ color: "#0a3d25" }} />
      <span>Back</span>
    </button>
  );
};

import React from "react";

export const SvgLogo = ({ size = 60, showText = true, className = "" }) => {
  return (
    <div 
      className={`flex-logo ${className}`} 
      style={{ 
        display: "inline-flex", 
        alignItems: "center", 
        gap: "var(--logo-gap, 10px)", 
        marginLeft: "var(--logo-margin-left, 0px)",
        transition: "all 0.4s cubic-bezier(0.16, 1, 0.3, 1)"
      }}
    >
      <img
        src="/logo.jpg"
        alt="The Meditation Grove Logo"
        width={size}
        height={size}
        style={{
          borderRadius: "50%",
          objectFit: "cover",
          filter: "drop-shadow(0 4px 10px rgba(12, 11, 11, 0.12))",
          border: "2px solid var(--border-color, #E2ECE3)",
          width: "var(--logo-img-size, clamp(44px, 10vw, 64px))",
          height: "var(--logo-img-size, clamp(44px, 10vw, 64px))",
          transition: "all 0.4s cubic-bezier(0.16, 1, 0.3, 1)"
        }}
      />
      {showText && (
        <div style={{ display: "flex", flexDirection: "column", justifyContent: "center" }}>
          <h2
            className="logo-text"
            style={{
              fontSize: "var(--logo-title-size, clamp(1.65rem, 5.5vw, 2.2rem))",
              lineHeight: "var(--logo-line-height, 1.15)",
              margin: 0,
              fontWeight: 805,
              letterSpacing: "-0.5px",
              color: "rgba(15, 122, 38, 1)",
              whiteSpace: "nowrap",
              paddingRight: "10px",
              transition: "all 0.4s cubic-bezier(0.16, 1, 0.3, 1)"
            }}
          >
            Smile
          </h2>
          <span 
            className="logo-sub"
            style={{ 
              fontSize: "var(--logo-sub-size, clamp(0.825rem, 2.75vw, 1.05rem))", 
              color: "rgba(234, 148, 10, 0.94)", 
              letterSpacing: "1.2px", 
              marginTop: "3px", 
              fontWeight: 600, 
              whiteSpace: "nowrap",
              transition: "all 0.4s cubic-bezier(0.16, 1, 0.3, 1)",
              display: "inline-block"
            }}
          >
            By The Meditation Grove
          </span>
        </div>
      )}
    </div>
  );
};

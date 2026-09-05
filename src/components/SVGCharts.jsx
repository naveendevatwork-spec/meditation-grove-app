import React from "react";

// 1. Sleek Radial Circular Progress Indicator
export const RadialProgress = ({ percentage = 0, size = 120, strokeWidth = 10, title = "" }) => {
  const radius = (size - strokeWidth) / 2;
  const circumference = radius * 2 * Math.PI;
  const offset = circumference - (Math.min(100, Math.max(0, percentage)) / 100) * circumference;

  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: "10px" }}>
      <div style={{ position: "relative", width: size, height: size }}>
        <svg width={size} height={size} style={{ transform: "rotate(-90deg)" }}>
          {/* Track Circle */}
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="transparent"
            stroke="var(--accent-light)"
            strokeWidth={strokeWidth}
          />
          {/* Animated Progress Circle */}
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="transparent"
            stroke="url(#progress-grad)"
            strokeWidth={strokeWidth}
            strokeDasharray={circumference}
            strokeDashoffset={offset}
            strokeLinecap="round"
            style={{ transition: "stroke-dashoffset 0.8s ease-in-out" }}
          />
          <defs>
            <linearGradient id="progress-grad" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="var(--accent-color)" />
              <stop offset="100%" stopColor="var(--primary-color)" />
            </linearGradient>
          </defs>
        </svg>
        {/* Core Center Text */}
        <div style={{
          position: "absolute",
          top: 0,
          left: 0,
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          flexDirection: "column"
        }}>
          <span style={{ fontSize: "1.5rem", fontWeight: 800, color: "var(--primary-hover)" }}>
            {percentage}%
          </span>
          {title && <span style={{ fontSize: "0.68rem", color: "var(--muted-text)", fontWeight: 500 }}>{title}</span>}
        </div>
      </div>
    </div>
  );
};

// 2. Custom Line Chart for biometrics (Weight & BMI logs)
export const LineChart = ({ data = [], width = 500, height = 220, yLabel = "" }) => {
  if (data.length === 0) {
    return (
      <div style={{ height, display: "flex", alignItems: "center", justifyContent: "center", color: "var(--muted-text)" }}>
        No progress logs recorded.
      </div>
    );
  }

  const padding = 40;
  const chartWidth = width - padding * 2;
  const chartHeight = height - padding * 2;

  // Extract values
  const yValues = data.map((d) => d.value);
  const minVal = Math.min(...yValues) * 0.98; // Pad range
  const maxVal = Math.max(...yValues) * 1.02;
  const valRange = maxVal - minVal || 1;

  // Compute scale coordinates mapping
  const points = data.map((d, index) => {
    const x = padding + (index / (data.length - 1 || 1)) * chartWidth;
    const y = padding + chartHeight - ((d.value - minVal) / valRange) * chartHeight;
    return { x, y, raw: d };
  });

  // SVG path definitions
  const pathD = points.length > 1
    ? points.reduce((acc, curr, idx) => {
        return idx === 0 ? `M ${curr.x} ${curr.y}` : `${acc} L ${curr.x} ${curr.y}`;
      }, "")
    : "";

  // Background Gradient Area path
  const areaD = points.length > 1
    ? `${pathD} L ${points[points.length - 1].x} ${height - padding} L ${points[0].x} ${height - padding} Z`
    : "";

  return (
    <div style={{ width: "100%", overflowX: "auto" }}>
      <svg width={width} height={height} style={{ overflow: "visible" }}>
        <defs>
          <linearGradient id="chart-area-grad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--accent-color)" stopOpacity="0.25" />
            <stop offset="90%" stopColor="var(--accent-light)" stopOpacity="0.0" />
          </linearGradient>
        </defs>

        {/* Horizontal gridlines */}
        {[0, 0.25, 0.5, 0.75, 1].map((ratio, idx) => {
          const y = padding + ratio * chartHeight;
          const val = (maxVal - ratio * valRange).toFixed(1);
          return (
            <g key={idx}>
              <line x1={padding} y1={y} x2={width - padding} y2={y} stroke="var(--border-color)" strokeWidth="1" strokeDasharray="3 3" />
              <text x={padding - 8} y={y + 4} textAnchor="end" fontSize="0.75rem" fill="var(--muted-text)" fontWeight="500">
                {val}
              </text>
            </g>
          );
        })}

        {/* Date labels on horizontal axis */}
        {points.map((p, idx) => {
          // Format Date label cleanly using our helper
          const formatDateLabel = (str) => {
            if (!str) return "";
            if (str.includes("-")) {
              const parts = str.split("-");
              if (parts.length === 3) {
                const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
                const mIdx = parseInt(parts[1], 10) - 1;
                const dVal = parseInt(parts[2], 10);
                return `${monthNames[mIdx]} ${dVal}`;
              }
            }
            return str;
          };
          
          return (
            <text key={idx} x={p.x} y={height - padding + 18} textAnchor="middle" fontSize="0.70rem" fill="var(--muted-text)" fontWeight="500">
              {formatDateLabel(p.raw.date)}
            </text>
          );
        })}

        {/* Highlight area fill */}
        {points.length > 1 && (
          <path d={areaD} fill="url(#chart-area-grad)" />
        )}

        {/* Line Curve */}
        {points.length > 1 && (
          <path
            d={pathD}
            fill="none"
            stroke="var(--primary-color)"
            strokeWidth="3.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}

        {/* Circles on scatter point entries */}
        {points.map((p, idx) => (
          <g key={idx} className="chart-node" style={{ cursor: "pointer" }}>
            <circle cx={p.x} cy={p.y} r="5" fill="var(--white)" stroke="var(--primary-hover)" strokeWidth="2.5" />
            
            {/* Always visible node value label matching screenshots */}
            <text x={p.x} y={p.y - 12} textAnchor="middle" fontSize="0.75rem" fontWeight="700" fill="var(--primary-hover)">
              {p.raw.value}{yLabel}
            </text>
          </g>
        ))}
      </svg>
      <style>{`
        .chart-node:hover circle {
          r: 7;
          fill: var(--primary-color);
        }
      `}</style>
    </div>
  );
};

// 3. Area/Bar Chart for Weekly Active Minutes Activity logs
export const BarChart = ({ data = [], width = 500, height = 220 }) => {
  if (data.length === 0) {
    return (
      <div style={{ height, display: "flex", alignItems: "center", justifyContent: "center", color: "var(--muted-text)" }}>
        No activity logs recorded.
      </div>
    );
  }

  const padding = 40;
  const chartWidth = width - padding * 2;
  const chartHeight = height - padding * 2;

  const yValues = data.map((d) => d.value);
  const maxVal = Math.max(...yValues, 20) * 1.15; // Set base upper boundary
  const barWidth = Math.max(12, Math.min(30, (chartWidth / data.length) * 0.4));

  return (
    <div style={{ width: "100%", overflowX: "auto" }}>
      <svg width={width} height={height} style={{ overflow: "visible" }}>
        <defs>
          <linearGradient id="bar-grad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--accent-color)" />
            <stop offset="100%" stopColor="var(--primary-color)" />
          </linearGradient>
        </defs>

        {/* Horizontal grids */}
        {[0, 0.25, 0.5, 0.75, 1].map((ratio, idx) => {
          const y = padding + ratio * chartHeight;
          const val = Math.round(maxVal - ratio * maxVal);
          return (
            <g key={idx}>
              <line x1={padding} y1={y} x2={width - padding} y2={y} stroke="var(--border-color)" strokeWidth="1" strokeDasharray="3 3" />
              <text x={padding - 8} y={y + 4} textAnchor="end" fontSize="0.75rem" fill="var(--muted-text)" fontWeight="500">
                {val}m
              </text>
            </g>
          );
        })}

        {/* Draw Bars */}
        {data.map((d, index) => {
          const x = padding + (index / (data.length || 1)) * chartWidth + (chartWidth / data.length - barWidth) / 2;
          const barHeight = (d.value / maxVal) * chartHeight;
          const y = padding + chartHeight - barHeight;
          
          return (
            <g key={index} style={{ cursor: "pointer" }} className="chart-bar">
              {/* Rounded columns */}
              <rect
                x={x}
                y={y}
                width={barWidth}
                height={Math.max(barHeight, 3)}
                rx={barWidth / 2}
                fill="url(#bar-grad)"
                opacity="0.85"
                style={{ transition: "all 0.3s ease" }}
              />
              {/* Value display */}
              <text x={x + barWidth / 2} y={y - 8} textAnchor="middle" fontSize="0.75rem" fontWeight="700" fill="var(--primary-hover)" className="bar-val">
                {d.value}
              </text>
              {/* Date label */}
              <text x={x + barWidth / 2} y={height - padding + 18} textAnchor="middle" fontSize="0.70rem" fill="var(--muted-text)" fontWeight="500">
                {d.date.substring(5)}
              </text>
            </g>
          );
        })}
      </svg>
      <style>{`
        .chart-bar .bar-val {
          opacity: 0;
          transition: opacity 0.2s ease;
        }
        .chart-bar:hover .bar-val {
          opacity: 1;
        }
        .chart-bar:hover rect {
          opacity: 1;
          filter: brightness(1.1);
        }
      `}</style>
    </div>
  );
};

import React, { useState } from "react";
import { 
  Compass, 
  Trophy, 
  ShieldAlert, 
  HelpCircle, 
  Search, 
  BookOpen, 
  X
} from "lucide-react";
import { DEFAULT_EXERCISES } from "../db/exercises";

export const WorkoutsTab = ({ onSelectWorkout }) => {
  const [selectedCategory, setSelectedCategory] = useState("All");
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedEx, setSelectedEx] = useState(null);

  React.useEffect(() => {
    const handleHwBack = (e) => {
      if (selectedEx) {
        e.preventDefault();
        setSelectedEx(null);
      }
    };

    window.addEventListener("hardware-back", handleHwBack);
    return () => window.removeEventListener("hardware-back", handleHwBack);
  }, [selectedEx]);

  // Category clean groupings
  const categories = ["All", "Yoga", "Meditation", "Breathing", "Stretching", "Mobility", "Relaxation"];

  // Helper matching the backend default category definitions to standard layout options
  const matchesFilter = (exCategory, filter) => {
    if (filter === "All") return true;
    const cat = exCategory.toLowerCase();
    const filt = filter.toLowerCase();
    
    if (filt === "yoga") {
      return cat.includes("asana") || cat.includes("sports");
    }
    if (filt === "meditation") {
      return cat.includes("meditation");
    }
    if (filt === "breathing") {
      return cat.includes("pranayama");
    }
    if (filt === "stretching") {
      return cat.includes("stretch") || cat.includes("rotation") || cat.includes("twisting");
    }
    if (filt === "mobility") {
      return cat.includes("sookshma") || cat.includes("activation") || cat.includes("flexing");
    }
    if (filt === "relaxation") {
      return cat.includes("therapy");
    }
    return false;
  };

  const filteredExercises = DEFAULT_EXERCISES.filter(ex => {
    const matchesCat = matchesFilter(ex.category, selectedCategory);
    const matchesSearch = ex.name.toLowerCase().includes(searchTerm.toLowerCase()) || 
                          ex.description.toLowerCase().includes(searchTerm.toLowerCase());
    return matchesCat && matchesSearch;
  });

  return (
    <div>
      {/* Search and Category Filter Headers */}
      <div style={filterHeader}>
        <div style={searchContainer}>
          <Search size={18} style={{ color: "var(--muted-text)" }} />
          <input
            type="text"
            placeholder="Search exercises (e.g., Tree Pose, breathing)..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            style={searchInput}
          />
        </div>

        <div style={pillsContainer}>
          {categories.map(cat => (
            <button
              key={cat}
              onClick={() => setSelectedCategory(cat)}
              style={{
                ...pillButton,
                background: selectedCategory === cat ? "var(--primary-color)" : "var(--accent-light)",
                color: selectedCategory === cat ? "var(--white)" : "var(--primary-color)",
                borderColor: selectedCategory === cat ? "var(--primary-color)" : "var(--border-color)"
              }}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Grid of Workouts cards */}
      <div style={workoutsGrid}>
        {filteredExercises.map(ex => (
          <div key={ex.id} style={workoutCard} onClick={() => setSelectedEx(ex)}>
            <div style={cardHeaderRow}>
              <span style={categoryLabel}>{ex.category.split(" (")[0]}</span>
              <span style={{
                ...diffBadge,
                background: ex.difficulty === "Beginner" || ex.difficulty === "Easy" ? "#E8F5E9" : ex.difficulty === "Medium" ? "#FFF3E0" : "#FFEBEE",
                color: ex.difficulty === "Beginner" || ex.difficulty === "Easy" ? "#2E7D32" : ex.difficulty === "Medium" ? "#E65100" : "#C62828"
              }}>
                {ex.difficulty || "Easy"}
              </span>
            </div>

            <h3 style={cardTitle}>{ex.name}</h3>
            <p style={cardDesc}>{ex.description}</p>

            <div style={cardFooterMetrics}>
              <span>⏱ {ex.defaultDuration || 5} Mins</span>
              <span>🎯 {ex.targetBodyPart || "Full Body"}</span>
            </div>
            
            <button style={exploreBtn}>
              Read Guide <BookOpen size={14} />
            </button>
          </div>
        ))}
      </div>

      {filteredExercises.length === 0 && (
        <div style={{ padding: "40px", textAlign: "center", color: "var(--muted-text)" }}>
          No workouts or exercises found matching the criteria.
        </div>
      )}

      {/* Encyclopedic detailed view modal */}
      {selectedEx && (
        <div className="modal-overlay" onClick={() => setSelectedEx(null)}>
          <div className="modal-content" style={modalWrapper} onClick={e => e.stopPropagation()}>
            <div style={modalHeader}>
              <div>
                <span className="text-overline">{selectedEx.category}</span>
                <h2 style={{ fontSize: "1.7rem", margin: "2px 0 0" }}>{selectedEx.name}</h2>
              </div>
              <button onClick={() => setSelectedEx(null)} style={closeBtn}>
                <X size={20} />
              </button>
            </div>

            <div style={modalBody}>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "16px", marginBottom: "20px" }}>
                <div style={metricBox}>
                  <small style={metricLabel}>Recommended Session</small>
                  <strong style={metricVal}>{selectedEx.defaultDuration || 5} Mins</strong>
                </div>
                <div style={metricBox}>
                  <small style={metricLabel}>Target Focus</small>
                  <strong style={metricVal}>{selectedEx.targetBodyPart || "Spine & Core"}</strong>
                </div>
              </div>

              <div style={sectionBlock}>
                <h4 style={subhead}><Compass size={18} /> Detailed Description</h4>
                <p style={paragraphText}>{selectedEx.detailedDescription || selectedEx.description}</p>
              </div>

              {selectedEx.benefits && (
                <div style={sectionBlock}>
                  <h4 style={subhead}><Trophy size={18} /> Key Benefits</h4>
                  <p style={paragraphText}>{selectedEx.benefits}</p>
                </div>
              )}

              {selectedEx.breathingInstructions && (
                <div style={sectionBlock}>
                  <h4 style={subhead}><Compass size={18} /> Breathing Instructions</h4>
                  <p style={paragraphText}>{selectedEx.breathingInstructions}</p>
                </div>
              )}

              {selectedEx.safetyTips && (
                <div style={safetyCallout}>
                  <h4 style={{ ...subhead, color: "#E65100" }}><ShieldAlert size={18} /> Safety Tips & Caution</h4>
                  <p style={{ color: "#B71C1C", fontSize: "0.9rem", marginTop: "4px" }}>{selectedEx.safetyTips}</p>
                </div>
              )}

              {selectedEx.precautions && (
                <div style={safetyCallout}>
                  <h4 style={{ ...subhead, color: "#C62828" }}><ShieldAlert size={18} /> Precautions</h4>
                  <p style={{ color: "#B71C1C", fontSize: "0.9rem", marginTop: "4px" }}>{selectedEx.precautions}</p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

// Styling structures
const filterHeader = {
  display: "flex",
  flexDirection: "column",
  gap: "16px",
  marginBottom: "24px"
};

const searchContainer = {
  display: "flex",
  alignItems: "center",
  gap: "10px",
  background: "var(--white)",
  border: "1.5px solid var(--border-color)",
  borderRadius: "30px",
  padding: "10px 20px",
  width: "100%",
  boxShadow: "var(--shadow-sm)"
};

const searchInput = {
  border: "none",
  outline: "none",
  width: "100%",
  fontSize: "0.95rem",
  color: "var(--dark-text)"
};

const pillsContainer = {
  display: "flex",
  gap: "8px",
  flexWrap: "wrap"
};

const pillButton = {
  padding: "8px 16px",
  borderRadius: "20px",
  fontSize: "0.85rem",
  fontWeight: 600,
  cursor: "pointer",
  border: "1.5px solid",
  outline: "none",
  transition: "var(--transition)"
};

const workoutsGrid = {
  display: "grid",
  gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))",
  gap: "20px"
};

const workoutCard = {
  background: "rgba(255, 255, 255, 0.8)",
  borderRadius: "var(--radius-md)",
  border: "1.5px solid var(--border-color)",
  padding: "20px",
  cursor: "pointer",
  transition: "var(--transition)",
  boxShadow: "var(--shadow-sm)",
  display: "flex",
  flexDirection: "column",
  justifyContent: "space-between",
  minHeight: "220px"
};

const cardHeaderRow = {
  display: "flex",
  justifyContent: "space-between",
  alignItems: "center"
};

const categoryLabel = {
  fontSize: "0.72rem",
  color: "var(--accent-color)",
  fontWeight: 700,
  textTransform: "uppercase"
};

const diffBadge = {
  padding: "2px 8px",
  borderRadius: "12px",
  fontSize: "0.72rem",
  fontWeight: 600
};

const cardTitle = {
  fontSize: "1.1rem",
  margin: "10px 0 6px",
  color: "var(--primary-hover)"
};

const cardDesc = {
  fontSize: "0.82rem",
  color: "var(--muted-text)",
  lineHeight: "1.4",
  flexGrow: 1,
  overflow: "hidden",
  display: "-webkit-box",
  WebkitLineClamp: 3,
  WebkitBoxOrient: "vertical",
  marginBottom: "12px"
};

const cardFooterMetrics = {
  display: "flex",
  justifyContent: "space-between",
  fontSize: "0.78rem",
  color: "var(--muted-text)",
  borderTop: "1px dashed var(--border-color)",
  paddingTop: "10px",
  marginBottom: "12px"
};

const exploreBtn = {
  background: "transparent",
  border: "1.5px solid var(--border-color)",
  borderRadius: "20px",
  color: "var(--primary-color)",
  padding: "6px 12px",
  fontSize: "0.8rem",
  fontWeight: 700,
  cursor: "pointer",
  display: "inline-flex",
  alignItems: "center",
  gap: "6px",
  alignSelf: "flex-end",
  transition: "var(--transition)"
};

const modalWrapper = {
  maxWidth: "550px",
  width: "90%",
  padding: "28px"
};

const modalHeader = {
  display: "flex",
  justifyContent: "space-between",
  alignItems: "flex-start",
  borderBottom: "1.5px solid var(--border-color)",
  paddingBottom: "15px",
  marginBottom: "20px"
};

const closeBtn = {
  background: "none",
  border: "none",
  cursor: "pointer",
  color: "var(--muted-text)"
};

const modalBody = {
  display: "flex",
  flexDirection: "column",
  gap: "16px"
};

const metricBox = {
  background: "var(--accent-light)",
  border: "1px solid var(--border-color)",
  padding: "10px 14px",
  borderRadius: "10px",
  textAlign: "center"
};

const metricLabel = {
  fontSize: "0.7rem",
  color: "var(--muted-text)",
  display: "block",
  textTransform: "uppercase"
};

const metricVal = {
  fontSize: "1rem",
  color: "var(--primary-color)"
};

const sectionBlock = {
  display: "flex",
  flexDirection: "column",
  gap: "4px"
};

const subhead = {
  fontSize: "0.95rem",
  color: "var(--primary-hover)",
  fontWeight: 700,
  display: "flex",
  alignItems: "center",
  gap: "6px"
};

const paragraphText = {
  fontSize: "0.88rem",
  color: "var(--muted-text)",
  lineHeight: "1.5"
};

const safetyCallout = {
  background: "#FFF3E0",
  padding: "12px 16px",
  borderRadius: "8px",
  borderLeft: "4px solid #E65100",
  display: "flex",
  flexDirection: "column"
};

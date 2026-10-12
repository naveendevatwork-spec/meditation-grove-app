import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { dataService } from "../services/dataService";
import { HeartPulse, Notebook, Save } from "lucide-react";

export const HealthAssessment = () => {
  const { currentUser, syncLocalSession } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  // Redirect if user logs out or is of incorrect type
  useEffect(() => {
    if (!currentUser) {
      navigate("/auth?mode=login");
    } else if (currentUser.role !== "student") {
      navigate("/trainer");
    }
  }, [currentUser, navigate]);

  // Current Step state (1 or 2)
  const [currentStep, setCurrentStep] = useState(1);

  // Always reset scroll to absolute top when step changes
  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: "instant" });
    if (document.documentElement) document.documentElement.scrollTop = 0;
    if (document.body) document.body.scrollTop = 0;
    const containers = document.querySelectorAll(".app-main-content, .dashboard-main-container, .dashboard-root-layout, .standard-root-layout, main, section");
    containers.forEach(el => { if (el) el.scrollTop = 0; });
  }, [currentStep]);

  // Checkboxes state
  const [conditions, setConditions] = useState({
    diabetes: false,
    bpHigh: false,
    bpLow: false,
    thyroid: false,
    asthma: false,
    arthritis: false,
    kneePain: false,
    backPain: false,
    neckPain: false,
    stress: false,
    anxiety: false,
    depression: false
  });

  // Text fields state
  const [medications, setMedications] = useState("");
  const [injuries, setInjuries] = useState("");
  const [allergies, setAllergies] = useState("");
  const [goals, setGoals] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const conditionLabels = {
    diabetes: "Diabetes (Sugar)",
    bpHigh: "High Blood Pressure",
    bpLow: "Low Blood Pressure",
    thyroid: "Thyroid Disorders",
    asthma: "Asthma / Breathing issues",
    arthritis: "Arthritis / Rheumatism",
    kneePain: "Chronic Knee Pain",
    backPain: "Lower / Upper Back Pain",
    neckPain: "Neck Stiffness / Cervical",
    stress: "High Daily Stress",
    anxiety: "Anxiety Disorders",
    depression: "Depression / Low Mood"
  };

  const handleCheckboxToggle = (key) => {
    setConditions(prev => ({
      ...prev,
      [key]: !prev[key]
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsSubmitting(true);

    const assessmentData = {
      conditions,
      medications: medications.trim() || "None",
      injuries: injuries.trim() || "None",
      allergies: allergies.trim() || "None",
      goals: goals.trim() || "General physical fitness and relaxation"
    };

    try {
      await dataService.saveHealthAssessment(currentUser.uid, assessmentData);
      if (syncLocalSession) {
        syncLocalSession({
          ...currentUser,
          registrationCompleted: true
        });
      }
      showToast("Health assessment saved");
      navigate("/dashboard");
    } catch (error) {
      console.error("Save health data error:", error);
      alert("Failed to save health indicators. Please verify connection and retry.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="assessment-page-container" style={{ maxWidth: "840px", margin: "16px auto", padding: "0 10px" }}>
      <div style={{ textAlign: "center", marginBottom: "18px" }}>
        <span className="text-overline" style={{ fontSize: "0.85rem", letterSpacing: "1px", fontWeight: "bold" }}>
          Step {currentStep} of 2
        </span>
        <h1 style={{ fontSize: "clamp(1.5rem, 5.2vw, 2.2rem)", fontFamily: "'Playfair Display', serif", whiteSpace: "nowrap", margin: "6px 0 4px 0", lineHeight: "1.2" }}>
          Wellness Assessment
        </h1>
        <p style={{ color: "var(--muted-text)", fontSize: "0.95rem", margin: 0 }}>
          Provide wellness details so your trainer can customize appropriate modifications for your profile.
        </p>
      </div>

      <div style={{ overflow: "hidden", width: "100%", position: "relative" }}>
        <form onSubmit={handleSubmit}>
          <div style={{
            display: "flex",
            width: "200%",
            transform: currentStep === 1 ? "translateX(0%)" : "translateX(-50%)",
            transition: "transform 0.5s cubic-bezier(0.2, 0.8, 0.2, 1)"
          }}>
            {/* Step 1: Conditions */}
            <div style={{ width: "50%", paddingRight: "8px", flexShrink: 0, boxSizing: "border-box" }}>
              {/* Conditions checklist */}
              <div className="glass-card" style={{ padding: "24px 20px" }}>
                <h3 style={{ fontSize: "clamp(1.25rem, 4.8vw, 1.45rem)", whiteSpace: "nowrap", borderBottom: "1.5px solid var(--border-color)", paddingBottom: "10px", marginBottom: "20px", display: "flex", alignItems: "center", gap: "8.5px", fontWeight: 700 }}>
                  <HeartPulse size={22} style={{ color: "var(--primary-color)" }} /> Health & Wellness
                </h3>

                <p style={{ fontSize: "1.05rem", color: "var(--muted-text)", marginBottom: "20px" }}>
                  Please check any health indicators that apply to you currently:
                </p>

                <div className="checkbox-grid">
                  {Object.keys(conditions).map((key) => (
                    <label 
                      key={key} 
                      className={`checkbox-tile ${conditions[key] ? "checked" : ""}`}
                      style={{ position: "relative", padding: "16px", cursor: "pointer" }}
                    >
                      <input 
                        type="checkbox" 
                        checked={conditions[key]} 
                        onChange={() => handleCheckboxToggle(key)} 
                      />
                      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", width: "100%" }}>
                        <span style={{ fontSize: "1.05rem", fontWeight: 500 }}>
                          {conditionLabels[key]}
                        </span>
                        {conditions[key] && (
                          <span style={{ color: "var(--primary-color)", fontWeight: "bold", fontSize: "1.1rem" }}>✔</span>
                        )}
                      </div>
                    </label>
                  ))}
                </div>

                <div style={{ marginTop: "30px", display: "flex", justifyContent: "flex-end" }}>
                  <button 
                    type="button"
                    onClick={() => setCurrentStep(2)}
                    className="btn-primary"
                    style={{ padding: "14px 28px", borderRadius: "var(--radius-md)", fontSize: "1.05rem" }}
                  >
                    Next: Medications & Goals ➔
                  </button>
                </div>
              </div>
            </div>

            {/* Step 2: Medications, Injuries, Allergies, Goals */}
            <div style={{ width: "50%", paddingLeft: "8px", flexShrink: 0, boxSizing: "border-box" }}>
              <div className="glass-card" style={{ padding: "24px 20px", display: "flex", flexDirection: "column", gap: "24px" }}>
                <h3 style={{ fontSize: "clamp(1.25rem, 4.8vw, 1.45rem)", whiteSpace: "nowrap", borderBottom: "1.5px solid var(--border-color)", paddingBottom: "10px", display: "flex", alignItems: "center", gap: "8.5px", fontWeight: 700 }}>
                  <Notebook size={22} style={{ color: "var(--primary-color)" }} /> Medical History
                </h3>

                {/* Current Medications */}
                <div className="form-group" style={{ margin: 0 }}>
                  <label className="form-label" style={{ fontSize: "1.05rem", marginBottom: "6px" }}>Current Medications</label>
                  <textarea 
                    rows="3" 
                    value={medications} 
                    onChange={(e) => setMedications(e.target.value)} 
                    placeholder="List medications, daily pills, dosages or therapy details. Type 'None' if not applicable."
                    className="form-input"
                    style={{ resize: "vertical", fontSize: "1.05rem", padding: "12px" }}
                  ></textarea>
                </div>

                {/* Injuries */}
                <div className="form-group" style={{ margin: 0 }}>
                  <label className="form-label" style={{ fontSize: "1.05rem", marginBottom: "6px" }}>Previous Injuries or Surgeries</label>
                  <textarea 
                    rows="3" 
                    value={injuries} 
                    onChange={(e) => setInjuries(e.target.value)} 
                    placeholder="Specify previous fractures, strains, surgeries or chronic joint pain. Type 'None' if not applicable."
                    className="form-input"
                    style={{ resize: "vertical", fontSize: "1.05rem", padding: "12px" }}
                  ></textarea>
                </div>

                {/* Allergies */}
                <div className="form-group" style={{ margin: 0 }}>
                  <label className="form-label" style={{ fontSize: "1.05rem", marginBottom: "6px" }}>Allergies</label>
                  <textarea 
                    rows="2" 
                    value={allergies} 
                    onChange={(e) => setAllergies(e.target.value)} 
                    placeholder="Specify substance, food or environmental allergies. Type 'None' if not applicable."
                    className="form-input"
                    style={{ resize: "vertical", fontSize: "1.05rem", padding: "12px" }}
                  ></textarea>
                </div>

                {/* Goals */}
                <div className="form-group" style={{ margin: 0 }}>
                  <label className="form-label" style={{ fontSize: "1.05rem", marginBottom: "6px" }}>Personal Health & Wellness Goals</label>
                  <textarea 
                    rows="3" 
                    value={goals} 
                    onChange={(e) => setGoals(e.target.value)} 
                    placeholder="What goals do you hope to achieve through yoga? (e.g. Relieve stress, improve back flexibility, learn breath control)."
                    required
                    className="form-input"
                    style={{ resize: "vertical", fontSize: "1.05rem", padding: "12px" }}
                  ></textarea>
                </div>

                {/* Navigation actions */}
                <div style={{ display: "flex", gap: "16px", marginTop: "10px" }}>
                  <button 
                    type="button" 
                    onClick={() => setCurrentStep(1)} 
                    className="btn-secondary"
                    style={{ flex: 1, padding: "14px", fontSize: "1.05rem", borderRadius: "var(--radius-md)" }}
                  >
                    ↞ Back
                  </button>
                  <button 
                    type="submit" 
                    className="btn-primary" 
                    disabled={isSubmitting}
                    style={{ flex: 2, padding: "14px", fontSize: "1.05rem", borderRadius: "var(--radius-md)", display: "flex", alignItems: "center", justifyContent: "center", gap: "8px" }}
                  >
                    {isSubmitting ? "Saving Assessment..." : "Complete Setup & Access Dashboard"} <Save size={18} />
                  </button>
                </div>
              </div>
            </div>
          </div>
        </form>
      </div>

      <style>{`
        @media (max-width: 600px) {
          .assessment-page-container {
            padding: 0 8px !important;
            margin: 10px auto !important;
          }
          form .glass-card {
            padding: 16px 12px !important;
          }
          .checkbox-grid {
            grid-template-columns: 1fr !important;
            gap: 10px !important;
          }
        }
      `}</style>
    </div>
  );
};

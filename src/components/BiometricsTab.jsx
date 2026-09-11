import React, { useState } from "react";
import { Activity, Scale, Eye, HelpCircle } from "lucide-react";

export const BiometricsTab = ({ profile, onSave }) => {
  const [height, setHeight] = useState(profile?.height || "");
  const [weight, setWeight] = useState(profile?.weight || "");
  const [bloodGroup, setBloodGroup] = useState(profile?.bloodGroup || "O+");
  const [age, setAge] = useState(profile?.age || "");
  const [gender, setGender] = useState(profile?.gender || "Male");
  const [chapter, setChapter] = useState(profile?.chapter || "");
  const [goals, setGoals] = useState(profile?.goals || "");
  const [injuries, setInjuries] = useState(profile?.injuries || "");
  const [allergies, setAllergies] = useState(profile?.allergies || "");
  const [medicalConditions, setMedicalConditions] = useState(profile?.medicalConditions || "");
  const [emergencyContactName, setEmergencyContactName] = useState(profile?.emergencyContactName || "");
  const [emergencyContactPhone, setEmergencyContactPhone] = useState(profile?.emergencyContactPhone || "");

  // Trainer notes is read-only
  const trainerNotes = profile?.trainerNotes || "No specific comments logged by trainer.";

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!height || !weight || parseFloat(height) <= 0 || parseFloat(weight) <= 0) {
      alert("Please enter valid height and weight values.");
      return;
    }

    const h = parseFloat(height);
    const w = parseFloat(weight);
    const heightInMeters = h / 100;
    const computedBmi = (w / (heightInMeters * heightInMeters)).toFixed(1);

    let category = "Normal Weight";
    let recommendation = "";
    const val = parseFloat(computedBmi);

    if (val < 18.5) {
      category = "Underweight";
      recommendation = "Focus on muscle-building poses and nutritional diets.";
    } else if (val >= 18.5 && val < 25) {
      category = "Normal Weight";
      recommendation = "Excellent! Maintain your steady practice workflow.";
    } else if (val >= 25 && val < 30) {
      category = "Overweight";
      recommendation = "Expand active cardiorespiratory flows and dynamic asanas.";
    } else {
      category = "Obese";
      recommendation = "Incorporate low-impact joints movements, guidelines and daily logs.";
    }

    const updated = {
      ...profile,
      height: h,
      weight: w,
      bmi: parseFloat(computedBmi),
      bmiCategory: category,
      recommendation,
      bloodGroup,
      age: parseInt(age) || 0,
      gender,
      chapter,
      goals,
      injuries,
      allergies,
      medicalConditions,
      emergencyContactName,
      emergencyContactPhone,
      updatedAt: new Date().toISOString()
    };

    onSave(updated);
  };

  return (
    <div className="glass-card" style={{ padding: "30px" }}>
      <h2 style={{ fontSize: "1.5rem", marginBottom: "10px", display: "flex", alignItems: "center", gap: "10px" }}>
        <Activity size={24} style={{ color: "var(--primary-color)" }} /> My Biometrics & Medical Intake
      </h2>
      <p style={{ color: "var(--muted-text)", fontSize: "0.9rem", marginBottom: "25px" }}>
        Log key metabolic readings, injuries, allergies and goals here to updates your BMI recommendations.
      </p>

      <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: "20px" }}>
          <div className="form-group" style={{ margin: 0 }}>
            <label className="form-label">Height (cm)</label>
            <input
              type="number"
              required
              min="50"
              max="250"
              value={height}
              onChange={(e) => setHeight(e.target.value)}
              className="form-input"
              placeholder="e.g. 172"
            />
          </div>

          <div className="form-group" style={{ margin: 0 }}>
            <label className="form-label">Weight (kg)</label>
            <input
              type="number"
              required
              min="20"
              max="300"
              step="0.1"
              value={weight}
              onChange={(e) => setWeight(e.target.value)}
              className="form-input"
              placeholder="e.g. 68.5"
            />
          </div>

          <div className="form-group" style={{ margin: 0 }}>
            <label className="form-label">Age</label>
            <input
              type="number"
              required
              min="5"
              max="120"
              value={age}
              onChange={(e) => setAge(e.target.value)}
              className="form-input"
              placeholder="e.g. 28"
            />
          </div>

          <div className="form-group" style={{ margin: 0 }}>
            <label className="form-label">Blood Group</label>
            <select
              value={bloodGroup}
              onChange={(e) => setBloodGroup(e.target.value)}
              className="form-input"
            >
              {["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"].map((bg) => (
                <option key={bg} value={bg}>{bg}</option>
              ))}
            </select>
          </div>

          <div className="form-group" style={{ margin: 0 }}>
            <label className="form-label">Chapter</label>
            <select
              value={chapter}
              onChange={(e) => setChapter(e.target.value)}
              className="form-input"
            >
              <option value="">Select Chapter</option>
              <option value="Nedumangad">Nedumangad</option>
              <option value="Mundela">Mundela</option>
            </select>
          </div>

          <div className="form-group" style={{ margin: 0 }}>
            <label className="form-label">Gender</label>
            <select
              value={gender}
              onChange={(e) => setGender(e.target.value)}
              className="form-input"
            >
              <option value="Male">Male</option>
              <option value="Female">Female</option>
              <option value="Nonbinary">Non-binary</option>
              <option value="Other">Other</option>
            </select>
          </div>
        </div>

        <div style={{ borderTop: "1.5px solid var(--border-color)", paddingTop: "20px" }}>
          <h3 style={{ fontSize: "1.1rem", marginBottom: "15px", color: "#143e23", fontWeight: 700 }}>Health Records & Fitness Intake</h3>
          <div className="health-records-grid">
            <div className="form-group" style={{ margin: 0 }}>
              <label className="form-label" style={{ fontWeight: 600, color: "#334155" }}>Medical Conditions</label>
              <textarea
                value={medicalConditions}
                onChange={(e) => setMedicalConditions(e.target.value)}
                className="form-input"
                rows="3"
                placeholder="e.g. Spine stiffness, mild high blood pressure"
                style={{ resize: "vertical", width: "100%" }}
              />
            </div>
            
            <div className="form-group" style={{ margin: 0 }}>
              <label className="form-label" style={{ fontWeight: 600, color: "#334155" }}>Injuries</label>
              <textarea
                value={injuries}
                onChange={(e) => setInjuries(e.target.value)}
                className="form-input"
                rows="3"
                placeholder="e.g. Right shoulder dislocation in 2023"
                style={{ resize: "vertical", width: "100%" }}
              />
            </div>

            <div className="form-group" style={{ margin: 0 }}>
              <label className="form-label" style={{ fontWeight: 600, color: "#334155" }}>Allergies</label>
              <textarea
                value={allergies}
                onChange={(e) => setAllergies(e.target.value)}
                className="form-input"
                rows="3"
                placeholder="e.g. Gluten intolerance, pollen allergy"
                style={{ resize: "vertical", width: "100%" }}
              />
            </div>

            <div className="form-group" style={{ margin: 0 }}>
              <label className="form-label" style={{ fontWeight: 600, color: "#334155" }}>Wellness / Fitness Goals</label>
              <textarea
                value={goals}
                onChange={(e) => setGoals(e.target.value)}
                className="form-input"
                rows="3"
                placeholder="e.g. Improve physical postures, flexibility, lower anxiety"
                style={{ resize: "vertical", width: "100%" }}
              />
            </div>
          </div>
        </div>

        <div style={{ borderTop: "1.5px solid var(--border-color)", paddingTop: "20px" }}>
          <h3 style={{ fontSize: "1.1rem", marginBottom: "15px", color: "#143e23", fontWeight: 700 }}>Emergency & Trainer Contact</h3>
          <div className="emergency-contact-grid">
            <div className="form-group" style={{ margin: 0 }}>
              <label className="form-label" style={{ fontWeight: 600, color: "#334155" }}>Emergency Contact Name</label>
              <input
                type="text"
                value={emergencyContactName}
                onChange={(e) => setEmergencyContactName(e.target.value)}
                className="form-input"
                placeholder="e.g. Ritesh Raj"
                style={{ width: "100%" }}
              />
            </div>

            <div className="form-group" style={{ margin: 0 }}>
              <label className="form-label" style={{ fontWeight: 600, color: "#334155" }}>Emergency Contact Phone</label>
              <input
                type="tel"
                value={emergencyContactPhone}
                onChange={(e) => setEmergencyContactPhone(e.target.value)}
                className="form-input"
                placeholder="e.g. +91 98765 43210"
                style={{ width: "100%" }}
              />
            </div>
          </div>
        </div>

        <div style={trainerNotesBox}>
          <div style={{ display: "flex", alignItems: "center", gap: "8px", fontWeight: "bold", color: "var(--primary-color)", fontSize: "0.95rem" }}>
            <Eye size={18} /> Assigned Trainer Notes & Prescriptions (Read Only)
          </div>
          <p style={{ fontSize: "0.9rem", color: "var(--dark-text)", marginTop: "6px", fontStyle: "italic" }}>
            "{trainerNotes}"
          </p>
        </div>

        <button type="submit" className="btn-primary" style={{ alignSelf: "flex-start", marginTop: "10px" }}>
          Save Biometric updates
        </button>
      </form>
    </div>
  );
};

const trainerNotesBox = {
  background: "rgba(79, 70, 229, 0.04)",
  borderLeft: "4px solid var(--primary-color)",
  padding: "16px",
  borderRadius: "8px",
  marginTop: "10px"
};

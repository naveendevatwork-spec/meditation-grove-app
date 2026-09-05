import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { dataService } from "../services/dataService";
import { FileSpreadsheet, Scale, Heart, User, Ruler } from "lucide-react";

export const ProfileSetup = () => {
  const { currentUser, syncLocalSession } = useAuth();
  const navigate = useNavigate();

  // Redirect if wrong state
  useEffect(() => {
    if (!currentUser) {
      navigate("/auth?mode=login");
    } else if (currentUser.role !== "student") {
      navigate("/trainer");
    } else if (currentUser.registrationCompleted) {
      navigate("/dashboard");
    }
  }, [currentUser, navigate]);

  // Fields
  const [dob, setDob] = useState("");
  const [age, setAge] = useState("");
  const [gender, setGender] = useState("");
  const [height, setHeight] = useState("");
  const [weight, setWeight] = useState("");
  const [bloodGroup, setBloodGroup] = useState("");
  const [occupation, setOccupation] = useState("");
  
  // Computed values
  const [bmi, setBmi] = useState("");
  const [bmiCategory, setBmiCategory] = useState("");
  const [recommendation, setRecommendation] = useState("");

  // Calculate age automatically on dob change
  useEffect(() => {
    if (dob) {
      const birthDate = new Date(dob);
      const today = new Date();
      let calculatedAge = today.getFullYear() - birthDate.getFullYear();
      const monthDiff = today.getMonth() - birthDate.getMonth();
      
      if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate())) {
        calculatedAge--;
      }
      setAge(calculatedAge >= 0 ? calculatedAge : 0);
    } else {
      setAge("");
    }
  }, [dob]);

  // Calculate BMI and Category on height/weight change
  useEffect(() => {
    const h = parseFloat(height);
    const w = parseFloat(weight);

    if (h > 0 && w > 0) {
      const heightInMeters = h / 100;
      const computedBmi = (w / (heightInMeters * heightInMeters)).toFixed(1);
      setBmi(computedBmi);

      // Determine Category and Recommendation
      const val = parseFloat(computedBmi);
      if (val < 18.5) {
        setBmiCategory("Underweight");
        setRecommendation("Consider a nutrient-dense diet. Focus on gentle strengthening yoga poses like Tadasana and Virabhadrasana to safely build muscle mass.");
      } else if (val >= 18.5 && val < 25) {
        setBmiCategory("Normal Weight");
        setRecommendation("Excellent BMI balance! Keep up your steady state through daily Surya Namaskar repetitions, active Pranayama breathing, and stretching.");
      } else if (val >= 25 && val < 30) {
        setBmiCategory("Overweight");
        setRecommendation("Aim for a balanced diet. We recommend expanding active Hatha flows, increasing repetitions, and incorporating stress-relief pranayamas.");
      } else {
        setBmiCategory("Obese");
        setRecommendation("Consult your wellness counselor. Incorporate light weight-bearing movement, joints-opening flows, slow meditation, and clean breathing exercises.");
      }
    } else {
      setBmi("");
      setBmiCategory("");
      setRecommendation("");
    }
  }, [height, weight]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!dob || !gender || !height || !weight || !bloodGroup || !occupation) {
      alert("Please fill in all biometric fields.");
      return;
    }

    const profileData = {
      fullName: currentUser.fullName,
      dob,
      age: parseInt(age),
      gender,
      height: parseFloat(height),
      weight: parseFloat(weight),
      bmi: parseFloat(bmi),
      bmiCategory,
      bloodGroup,
      occupation
    };

    try {
      await dataService.saveStudentProfile(currentUser.uid, profileData);
      
      // Update Auth context state to mark registrationCompleted
      syncLocalSession({
        ...currentUser,
        registrationCompleted: true
      });

      navigate("/assessment");
    } catch (error) {
      console.error("Save profile error:", error);
      alert("Failed to save biometrics profile. Please try again.");
    }
  };

  const getBmiBadgeClass = (category) => {
    switch (category) {
      case "Underweight": return "bmi-badge bmi-underweight";
      case "Normal Weight": return "bmi-badge bmi-normal";
      case "Overweight": return "bmi-badge bmi-overweight";
      case "Obese": return "bmi-badge bmi-obese";
      default: return "";
    }
  };

  return (
    <div style={{ maxWidth: "800px", margin: "40px auto", padding: "0 20px" }}>
      <div style={{ textAlign: "center", marginBottom: "30px" }}>
        <span className="text-overline">Step 1 of 2</span>
        <h1 style={{ fontSize: "2.2rem" }}>First-Time Profile Setup</h1>
        <p style={{ color: "var(--muted-text)" }}>Let's compile your health stats to assist the trainer in crafting your routines</p>
      </div>

      <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: "24px" }}>
        <div className="glass-card" style={{ padding: "32px", display: "grid", gridTemplateColumns: "1fr 1fr", gap: "20px" }}>
          <h3 style={{ gridColumn: "span 2", fontSize: "1.25rem", borderBottom: "1.5px solid var(--border-color)", paddingBottom: "10px", display: "flex", alignItems: "center", gap: "8.5px" }}>
            <User size={18} style={{ color: "var(--primary-color)" }} /> Biographics
          </h3>
          
          <div className="form-group" style={{ margin: 0 }}>
            <label className="form-label">Full Name</label>
            <input type="text" disabled className="form-input" value={currentUser?.fullName || ""} style={{ background: "var(--accent-light)", cursor: "not-allowed" }} />
          </div>

          <div className="form-group" style={{ margin: 0 }}>
            <label className="form-label">Date of Birth</label>
            <input type="date" required value={dob} onChange={(e) => setDob(e.target.value)} className="form-input" max={new Date().toISOString().split('T')[0]} />
          </div>

          <div className="form-group" style={{ margin: 0 }}>
            <label className="form-label">Age</label>
            <input type="number" readOnly value={age} placeholder="Age" className="form-input" style={{ background: "var(--accent-light)" }} />
          </div>

          <div className="form-group" style={{ margin: 0 }}>
            <label className="form-label">Gender</label>
            <select required value={gender} onChange={(e) => setGender(e.target.value)} className="form-input">
              <option value="">Choose Gender</option>
              <option value="Male">Male</option>
              <option value="Female">Female</option>
              <option value="Other">Other</option>
              <option value="Prefer Not To Say">Prefer Not To Say</option>
            </select>
          </div>

          <div className="form-group" style={{ margin: 0 }}>
            <label className="form-label">Blood Group</label>
            <select required value={bloodGroup} onChange={(e) => setBloodGroup(e.target.value)} className="form-input">
              <option value="">Select Blood Group</option>
              {["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"].map((bg) => (
                <option key={bg} value={bg}>{bg}</option>
              ))}
            </select>
          </div>

          <div className="form-group" style={{ margin: 0 }}>
            <label className="form-label">Occupation</label>
            <input type="text" required value={occupation} onChange={(e) => setOccupation(e.target.value)} placeholder="E.g. Accountant, Student, Retired" className="form-input" />
          </div>
        </div>

        <div className="glass-card" style={{ padding: "32px", display: "grid", gridTemplateColumns: "1fr 1fr", gap: "20px" }}>
          <h3 style={{ gridColumn: "span 2", fontSize: "1.25rem", borderBottom: "1.5px solid var(--border-color)", paddingBottom: "10px", display: "flex", alignItems: "center", gap: "8.5px" }}>
            <Ruler size={18} style={{ color: "var(--primary-color)" }} /> Biometrics & BMI
          </h3>

          <div className="form-group" style={{ margin: 0 }}>
            <label className="form-label">Height (cm)</label>
            <input type="number" required min="50" max="250" value={height} onChange={(e) => setHeight(e.target.value)} placeholder="E.g. 170" className="form-input" />
          </div>

          <div className="form-group" style={{ margin: 0 }}>
            <label className="form-label">Weight (kg)</label>
            <input type="number" required min="10" max="300" step="0.1" value={weight} onChange={(e) => setWeight(e.target.value)} placeholder="E.g. 68.5" className="form-input" />
          </div>

          {bmi && (
            <div style={{ gridColumn: "span 2", background: "var(--accent-light)", padding: "20px", borderRadius: "12px", border: "1.5px solid var(--border-color)" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "10px" }}>
                <span style={{ fontWeight: 600, display: "flex", alignItems: "center", gap: "6px" }}><Scale size={18} /> Body Mass Index (BMI)</span>
                <span className={getBmiBadgeClass(bmiCategory)}>{bmiCategory}</span>
              </div>
              <p style={{ fontSize: "1.8rem", fontWeight: 800, color: "var(--primary-hover)" }}>{bmi} kg/m²</p>
              <div style={{ marginTop: "10px", borderTop: "1px solid var(--border-color)", paddingTop: "10px" }}>
                <small style={{ color: "var(--muted-text)", display: "flex", alignItems: "flex-start", gap: "6px" }}>
                  <Heart size={16} style={{ color: "var(--accent-color)", marginTop: "2px", flexShrink: 0 }} />
                  <span><strong>Recommendation:</strong> {recommendation}</span>
                </small>
              </div>
            </div>
          )}
        </div>

        <button type="submit" className="btn-primary" style={{ width: "100%", padding: "16px", borderRadius: "var(--radius-md)" }}>
          Save Biometrics & Continue <FileSpreadsheet size={18} />
        </button>
      </form>

      {/* Styled JSX to handle media responsiveness */}
      <style>{`
        @media (max-width: 600px) {
          form .glass-card {
            grid-template-columns: 1fr !important;
          }
          form h3 {
            grid-column: span 1 !important;
          }
          form div[style*="gridColumn"] {
            grid-column: span 1 !important;
          }
        }
      `}</style>
    </div>
  );
};

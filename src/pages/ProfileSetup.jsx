import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { dataService } from "../services/dataService";
import { FileSpreadsheet, Scale, Heart, User, Ruler, Calendar } from "lucide-react";

import { scrollToTop } from "../App";

export const ProfileSetup = () => {
  const { currentUser, syncLocalSession } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    scrollToTop();
  }, []);

  // Fields
  const [dob, setDob] = useState("");
  // Date picker modal state
  const [showDobPicker, setShowDobPicker] = useState(false);
  const [pickerYear, setPickerYear] = useState(2000);
  const [pickerMonth, setPickerMonth] = useState(0);
  const [pickerDay, setPickerDay] = useState(1);

  const openDobPicker = () => {
    if (dob) {
      const d = new Date(dob);
      if (!isNaN(d.getTime())) {
        setPickerYear(d.getFullYear());
        setPickerMonth(d.getMonth());
        setPickerDay(d.getDate());
      }
    } else {
      setPickerYear(2000);
      setPickerMonth(0);
      setPickerDay(1);
    }
    setShowDobPicker(true);
  };

  const handlePrevMonth = () => {
    if (pickerMonth === 0) {
      setPickerMonth(11);
      setPickerYear(prev => prev - 1);
    } else {
      setPickerMonth(prev => prev - 1);
    }
  };

  const handleNextMonth = () => {
    if (pickerMonth === 11) {
      setPickerMonth(0);
      setPickerYear(prev => prev + 1);
    } else {
      setPickerMonth(prev => prev + 1);
    }
  };

  const handleSetDob = () => {
    const mStr = String(pickerMonth + 1).padStart(2, "0");
    const dStr = String(pickerDay).padStart(2, "0");
    const formatted = `${pickerYear}-${mStr}-${dStr}`;
    setDob(formatted);
    setShowDobPicker(false);
  };

  const handleClearDob = () => {
    setDob("");
    setAge("");
    setShowDobPicker(false);
  };

  const getDaysInMonth = (year, month) => {
    return new Date(year, month + 1, 0).getDate();
  };

  const getFirstDayOfWeek = (year, month) => {
    const day = new Date(year, month, 1).getDay();
    return day === 0 ? 6 : day - 1;
  };
  const [age, setAge] = useState("");
  const [gender, setGender] = useState("");
  const [height, setHeight] = useState("");
  const [weight, setWeight] = useState("");
  const [bloodGroup, setBloodGroup] = useState("");
  const [occupation, setOccupation] = useState("");
  const [chapter, setChapter] = useState("");
  const [phone, setPhone] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  
  // Computed values
  const [bmi, setBmi] = useState("");
  const [bmiCategory, setBmiCategory] = useState("");
  const [recommendation, setRecommendation] = useState("");

  // Pre-fill existing user details if available
  useEffect(() => {
    if (currentUser) {
      if (currentUser.chapter) setChapter(currentUser.chapter);
      if (currentUser.phone) setPhone(currentUser.phone);
      if (currentUser.profile) {
        const p = currentUser.profile;
        if (p.dob) setDob(p.dob);
        if (p.gender) setGender(p.gender);
        if (p.height) setHeight(p.height.toString());
        if (p.weight) setWeight(p.weight.toString());
        if (p.bloodGroup) setBloodGroup(p.bloodGroup);
        if (p.occupation) setOccupation(p.occupation);
        if (p.chapter) setChapter(p.chapter);
        if (p.phone) setPhone(p.phone);
      }
    }
  }, [currentUser]);

  // Redirect if wrong state
  useEffect(() => {
    if (!currentUser) {
      navigate("/auth?mode=login");
    } else if (currentUser.role === "trainer" || currentUser.isTrainer) {
      navigate("/trainer");
    } else {
      const isProfileComplete = Boolean(
        currentUser.registrationCompleted ||
        currentUser.profile?.chapter ||
        currentUser.chapter ||
        currentUser.assessment
      );
      if (isProfileComplete && !isSubmitting) {
        navigate("/dashboard");
      }
    }
  }, [currentUser, navigate, isSubmitting]);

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

  const handlePhoneChange = (e) => {
    const rawVal = e.target.value;
    const digitsOnly = rawVal.replace(/\D/g, "").slice(0, 10);
    setPhone(digitsOnly);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!currentUser || !currentUser.uid) {
      alert("No active login session found. Please sign in again.");
      navigate("/auth?mode=login");
      return;
    }

    if (!dob || !gender || !height || !weight || !bloodGroup || !occupation || !chapter || !phone) {
      alert("Please fill in all biometric fields including your phone number and chapter selection.");
      return;
    }

    const cleanPhone = phone.replace(/\D/g, "");
    if (cleanPhone.length !== 10) {
      alert("Please enter a valid 10-digit phone number (digits only).");
      return;
    }

    if (!["Nedumangad", "Mundela"].includes(chapter)) {
      alert("Please select a valid chapter (Nedumangad or Mundela).");
      return;
    }

    setIsSubmitting(true);

    const profileData = {
      fullName: currentUser.fullName || "",
      phone: cleanPhone,
      dob,
      age: parseInt(age) || 0,
      gender,
      height: parseFloat(height),
      weight: parseFloat(weight),
      bmi: parseFloat(bmi) || 0,
      bmiCategory: bmiCategory || "Normal Weight",
      bloodGroup,
      occupation,
      chapter
    };

    try {
      // Save student profile in Firestore & local storage
      await dataService.saveStudentProfile(currentUser.uid, profileData);
      
      // Update Auth context state (keep registrationCompleted false until Step 2: Health Assessment is done)
      const updatedUser = {
        ...currentUser,
        phone: cleanPhone,
        chapter,
        profile: profileData,
        registrationCompleted: false
      };
      
      syncLocalSession(updatedUser);

      // Navigate to Step 2: Health & Wellness Assessment
      navigate("/assessment", { replace: true });
    } catch (error) {
      console.error("Save profile error:", error);
      alert(`Failed to save biometrics profile: ${error.message || "Please try again."}`);
      setIsSubmitting(false);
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
    <div style={{ maxWidth: "800px", margin: "20px auto", padding: "0 20px" }}>
      <div style={{ textAlign: "center", marginBottom: "20px" }}>
        <span className="text-overline" style={{ fontSize: "0.85rem", letterSpacing: "1px", fontWeight: "bold" }}>First-Time Profile Setup</span>
        <h1 style={{ fontSize: "clamp(1.6rem, 5.5vw, 2.2rem)", whiteSpace: "nowrap", margin: "6px 0", lineHeight: "1.2" }}>Your Profile</h1>
        <p style={{ color: "var(--muted-text)", fontSize: "0.95rem", margin: 0 }}>Let's compile your health stats to assist the trainer in crafting your routines</p>
      </div>

      <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: "24px" }}>
        <div className="glass-card" style={{ padding: "32px", display: "grid", gridTemplateColumns: "1fr 1fr", gap: "20px" }}>
          <h3 style={{ gridColumn: "span 2", fontSize: "clamp(1.1rem, 4.2vw, 1.25rem)", whiteSpace: "nowrap", borderBottom: "1.5px solid var(--border-color)", paddingBottom: "10px", display: "flex", alignItems: "center", gap: "8.5px", margin: 0 }}>
            <User size={18} style={{ color: "var(--primary-color)" }} /> About You
          </h3>
          
          <div className="form-group" style={{ margin: 0 }}>
            <label className="form-label">Full Name</label>
            <input type="text" disabled className="form-input" value={currentUser?.fullName || ""} style={{ background: "var(--accent-light)", cursor: "not-allowed" }} />
          </div>

          <div className="form-group" style={{ margin: 0 }}>
            <label className="form-label">Phone Number</label>
            <input
              type="tel"
              required
              maxLength={10}
              value={phone}
              onChange={handlePhoneChange}
              placeholder="E.g. 9876543210"
              className="form-input"
            />
            {phone && phone.length !== 10 && (
              <span style={{ fontSize: "0.78rem", color: "#e53935", marginTop: "4px", display: "block" }}>
                Phone number must be exactly 10 digits ({phone.length}/10)
              </span>
            )}
          </div>

          <div className="form-group" style={{ margin: 0 }}>
            <label className="form-label">Which chapter do you belong to?</label>
            <select required value={chapter} onChange={(e) => setChapter(e.target.value)} className="form-input">
              <option value="">Choose a chapter</option>
              <option value="Nedumangad">Nedumangad</option>
              <option value="Mundela">Mundela</option>
            </select>
          </div>

          <div className="form-group" style={{ margin: 0 }}>
            <label className="form-label">Date of Birth</label>
            <div style={{ position: "relative" }}>
              <input
                type="text"
                readOnly
                required
                value={dob}
                onClick={openDobPicker}
                placeholder="Select Date of Birth"
                className="form-input"
                style={{ cursor: "pointer", background: "#ffffff", paddingRight: "40px" }}
              />
              <Calendar
                size={18}
                onClick={openDobPicker}
                style={{ position: "absolute", right: "12px", top: "50%", transform: "translateY(-50%)", color: "var(--primary-color, #1b4d3e)", cursor: "pointer" }}
              />
            </div>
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

        <button 
          type="submit" 
          disabled={isSubmitting}
          className="btn-primary" 
          style={{ 
            width: "100%", 
            padding: "16px", 
            borderRadius: "var(--radius-md)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: "8px",
            opacity: isSubmitting ? 0.7 : 1,
            cursor: isSubmitting ? "not-allowed" : "pointer"
          }}
        >
          {isSubmitting ? "Saving Biometrics & Completing Setup..." : "Save Biometrics & Continue"} <FileSpreadsheet size={18} />
        </button>
      </form>

      {/* Date of Birth Picker Modal */}
      {showDobPicker && (
        <div style={{ position: "fixed", top: 0, left: 0, width: "100vw", height: "100vh", background: "rgba(0,0,0,0.5)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 1200, padding: "16px" }}>
          <div style={{ background: "#ffffff", borderRadius: "16px", padding: "24px", maxWidth: "360px", width: "100%", boxShadow: "0 10px 30px rgba(0,0,0,0.25)" }}>
            
            {/* Header with Month & Year Selectors */}
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "20px" }}>
              <button type="button" onClick={handlePrevMonth} style={{ background: "none", border: "none", cursor: "pointer", fontSize: "1.2rem", fontWeight: "bold", padding: "4px 8px", color: "#143e23" }}>
                ‹
              </button>

              <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
                <select
                  value={pickerMonth}
                  onChange={(e) => setPickerMonth(Number(e.target.value))}
                  style={{ fontSize: "0.95rem", fontWeight: 700, border: "1px solid #cbd5e1", borderRadius: "6px", padding: "4px 8px", color: "#143e23", background: "#f8fafc", cursor: "pointer" }}
                >
                  {["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"].map((m, idx) => (
                    <option key={m} value={idx}>{m}</option>
                  ))}
                </select>

                <select
                  value={pickerYear}
                  onChange={(e) => setPickerYear(Number(e.target.value))}
                  style={{ fontSize: "0.95rem", fontWeight: 700, border: "1px solid #cbd5e1", borderRadius: "6px", padding: "4px 8px", color: "#143e23", background: "#f8fafc", cursor: "pointer" }}
                >
                  {Array.from({ length: 97 }, (_, i) => 2026 - i).map(yr => (
                    <option key={yr} value={yr}>{yr}</option>
                  ))}
                </select>
              </div>

              <button type="button" onClick={handleNextMonth} style={{ background: "none", border: "none", cursor: "pointer", fontSize: "1.2rem", fontWeight: "bold", padding: "4px 8px", color: "#143e23" }}>
                ›
              </button>
            </div>

            {/* Days of week header */}
            <div style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", textAlign: "center", fontWeight: 600, fontSize: "0.8rem", color: "#64748b", marginBottom: "10px" }}>
              <span>M</span><span>T</span><span>W</span><span>T</span><span>F</span><span>S</span><span>S</span>
            </div>

            {/* Calendar Days Grid */}
            <div style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", gap: "4px", marginBottom: "20px" }}>
              {Array.from({ length: getFirstDayOfWeek(pickerYear, pickerMonth) }).map((_, idx) => (
                <div key={`empty-${idx}`} />
              ))}
              {Array.from({ length: getDaysInMonth(pickerYear, pickerMonth) }).map((_, idx) => {
                const dayNum = idx + 1;
                const isSelected = pickerDay === dayNum;
                return (
                  <button
                    key={dayNum}
                    type="button"
                    onClick={() => setPickerDay(dayNum)}
                    style={{
                      aspectRatio: "1",
                      borderRadius: "50%",
                      border: "none",
                      background: isSelected ? "#0d8a6e" : "transparent",
                      color: isSelected ? "#ffffff" : "#1e293b",
                      fontWeight: isSelected ? "700" : "500",
                      fontSize: "0.88rem",
                      cursor: "pointer",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center"
                    }}
                  >
                    {dayNum}
                  </button>
                );
              })}
            </div>

            {/* Action Buttons */}
            <div style={{ display: "flex", justifyContent: "flex-end", gap: "12px", borderTop: "1px solid #f1f5f9", paddingTop: "14px" }}>
              <button
                type="button"
                onClick={handleClearDob}
                style={{ background: "none", border: "none", color: "#0d8a6e", fontWeight: 700, fontSize: "0.85rem", cursor: "pointer", letterSpacing: "0.5px" }}
              >
                CLEAR
              </button>
              <button
                type="button"
                onClick={() => setShowDobPicker(false)}
                style={{ background: "none", border: "none", color: "#0d8a6e", fontWeight: 700, fontSize: "0.85rem", cursor: "pointer", letterSpacing: "0.5px" }}
              >
                CANCEL
              </button>
              <button
                type="button"
                onClick={handleSetDob}
                style={{ background: "none", border: "none", color: "#0d8a6e", fontWeight: 700, fontSize: "0.85rem", cursor: "pointer", letterSpacing: "0.5px" }}
              >
                SET
              </button>
            </div>

          </div>
        </div>
      )}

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

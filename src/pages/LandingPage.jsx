import React from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { SvgLogo } from "../components/SvgLogo";
import { ArrowRight, Star, Heart, Shield, Compass, Calendar, Phone, Mail, MapPin } from "lucide-react";

export const LandingPage = () => {
  const { currentUser } = useAuth();

  return (
    <div className="landing-container">
      {/* Hero Section */}
      <section className="hero-banner" style={heroStyles}>
        <div style={heroOverlay}></div>
        <div style={heroContent}>
          <div style={badgeStyle}>🧘 Powered by The Meditation Grove</div>
          <h1 style={heroTitle}>Transform<br/>Your Body,<br/>Mind & Soul</h1>
          <p style={heroSub}>
            Welcome to <strong>Smile</strong>, your personalized yoga, meditation, and 
            yoga therapy companion. Discover balance, build energy, and cultivate steady peace.
          </p>
          <div style={btnGroupStyle}>
            {currentUser ? (
              <Link to={currentUser.role === "trainer" ? "/trainer" : "/dashboard"} className="btn-primary">
                Go to Dashboard <ArrowRight size={18} />
              </Link>
            ) : (
              <>
                <Link to="/auth?mode=signup" className="btn-primary">
                  Begin Onboarding <ArrowRight size={18} />
                </Link>
                <Link to="/auth?mode=login" className="btn-secondary" style={{ background: "rgba(255,255,255,0.7)" }}>
                  Sign In
                </Link>
              </>
            )}
          </div>
        </div>
      </section>

      {/* About The Meditation Grove */}
      <section id="about" className="container" style={{ padding: "80px 20px", textAlign: "center" }}>
        <span className="text-overline">The Meditation Grove</span>
        <h2 style={{ fontSize: "2.5rem", marginBottom: "20px" }}>Rooted in Authentic Wellness</h2>
        <p style={{ maxWidth: "800px", margin: "0 auto", fontSize: "1.1rem", color: "var(--muted-text)", lineHeight: "1.8" }}>
          Located at Mundela, Nedumangad, The Meditation Grove belongs to a legacy of certified healers and yoga teachers. 
          Through "Smile", we extend clinical yoga therapy, structured breathing pranayamas, and mindfulness trackers 
          directly to your screen. From children to seniors, we tailor schedules to improve joint flexibility, hypertension, and stress levels.
        </p>

        <div style={iconGridStyle}>
          <div className="glass-card" style={iconCardStyle}>
            <div style={iconBadge(true)}><Heart size={24} /></div>
            <h3>Custom Routine Planner</h3>
            <p style={{ color: "var(--muted-text)", fontSize: "0.9rem" }}>Assign custom yoga workouts, hatha templates, and pranayama sequences tailored directly to client wellness targets.</p>
          </div>
          <div className="glass-card" style={iconCardStyle}>
            <div style={iconBadge(false)}><Compass size={24} /></div>
            <h3>Progress & Stats Logging</h3>
            <p style={{ color: "var(--muted-text)", fontSize: "0.9rem" }}>Log daily stats, flexibility scores, stress assessment diagnostics, and follow progress via visual dashboards.</p>
          </div>
          <div className="glass-card" style={iconCardStyle}>
            <div style={iconBadge(true)}><Shield size={24} /></div>
            <h3>Secure Alignment Guides</h3>
            <p style={{ color: "var(--muted-text)", fontSize: "0.9rem" }}>Step-by-step caution guides, pose alignment safety tips, and rep goals designed for safe older practitioner usage.</p>
          </div>
        </div>
      </section>

      {/* Programs Grid */}
      <section id="programs" style={{ background: "rgba(46, 125, 50, 0.03)", padding: "80px 0" }}>
        <div className="container">
          <div style={{ textAlign: "center", marginBottom: "50px" }}>
            <span className="text-overline">Wellness Programs</span>
            <h2>Our Yoga & Mindfulness Tracks</h2>
            <p style={{ color: "var(--muted-text)" }}>Explore curated categories assigned to match student health needs</p>
          </div>

          <div style={programGridStyle}>
            {programsList.map((p, idx) => (
              <div key={idx} className="premium-card" style={{ background: "var(--white)", border: "1px solid var(--border-color)" }}>
                <div style={{ height: "150px", overflow: "hidden" }}>
                  <img src={p.img} alt={p.title} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                </div>
                <div style={{ padding: "20px" }}>
                  <h3 style={{ fontSize: "1.2rem", marginBottom: "8px", color: "var(--primary-hover)" }}>{p.title}</h3>
                  <p style={{ fontSize: "0.9rem", color: "var(--muted-text)" }}>{p.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="container" style={{ padding: "80px 20px" }}>
        <div style={{ textAlign: "center", marginBottom: "40px" }}>
          <h2>Class Schedule</h2>
          <p style={{ color: "var(--muted-text)", marginTop: "8px" }}>Practice in real-time with certified yoga mentors. Join our live interactive group sessions to align your mind and body.</p>
        </div>

        <div style={{ overflowX: "auto" }}>
          <table style={tableStyle}>
            <thead>
              <tr style={{ background: "var(--primary-color)", color: "var(--white)" }}>
                <th style={{ padding: "16px", borderRadius: "10px 0 0 0" }}>Day</th>
                <th style={{ padding: "16px", borderRadius: "0 10px 0 0" }}>Time</th>
              </tr>
            </thead>
            <tbody>
              {scheduleList.map((s, idx) => (
                <tr key={idx} style={{ borderBottom: "1px solid var(--border-color)", textAlign: "center" }}>
                  <td style={{ padding: "16px", fontWeight: "600" }}>{s.day}</td>
                  <td style={{ padding: "16px" }}>{s.time}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Benefits checklist */}
      <section style={{ background: "var(--accent-light)", padding: "60px 0" }}>
        <div className="container" style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "40px" }}>
          <div style={{ flex: "1 1 450px" }}>
            <span style={{ color: "var(--primary-color)", fontWeight: "600", letterSpacing: "1px" }}>BENEFITS</span>
            <h2 style={{ fontSize: "2.2rem", margin: "10px 0 20px" }}>Healthy Living Starts Here</h2>
            <p style={{ color: "var(--muted-text)", marginBottom: "20px" }}>
              Personalized yoga sessions that support your body, reduce stress, and improve your overall health.
            </p>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "15px" }}>
              {["✔ Reduce Stress & Anxiety", "✔ Improve Flexibility", "✔ Balance Blood Sugar", "✔ Clear Mind Focus", "✔ Strong Respiratory Capacity", "✔ Safe Joint Mobility"].map((b, i) => (
                <div key={i} style={{ display: "flex", alignItems: "center", gap: "8px", fontWeight: 600, color: "var(--primary-hover)" }}>
                  {b}
                </div>
              ))}
            </div>
          </div>
          <div style={{ flex: "1 1 350px", position: "relative" }}>
            <img 
              src="https://images.unsplash.com/photo-1544367567-0f2fcb009e0b?auto=format&fit=crop&w=600&q=80" 
              alt="Meditation practitioner" 
              style={{ width: "100%", borderRadius: "var(--radius-lg)", boxShadow: "var(--shadow-lg)" }}
            />
          </div>
        </div>
      </section>

      {/* Testimonials */}
      <section className="container" style={{ padding: "80px 20px" }}>
        <div style={{ textAlign: "center", marginBottom: "50px" }}>
          <span className="text-overline">Reviews</span>
          <h2>Praised by The Community</h2>
        </div>
        <div style={testimonialsGrid}>
          {testimonialsList.map((t, idx) => (
            <div key={idx} className="glass-card" style={{ padding: "30px", borderLeft: "5px solid var(--primary-color)" }}>
              <div style={{ display: "flex", gap: "2px", color: "#FFB300", marginBottom: "12px" }}>
                {[...Array(5)].map((_, i) => <Star key={i} size={16} fill="currentColor" />)}
              </div>
              <p style={{ fontStyle: "italic", marginBottom: "15px", color: "var(--muted-text)" }}>"{t.text}"</p>
              <h4 style={{ fontWeight: 700 }}>{t.author}</h4>
              <small style={{ color: "var(--accent-color)" }}>{t.context}</small>
            </div>
          ))}
        </div>
      </section>

      {/* Footer Contact Details */}
      <section id="contact" style={{ background: "var(--primary-hover)", color: "var(--white)", padding: "60px 20px" }}>
        <div className="container" style={contactFlex}>
          <div style={{ flex: "1 1 350px" }}>
            <h2 style={{ color: "var(--white)", fontSize: "2rem", marginBottom: "20px", fontFamily: "'Playfair Display', serif" }}>
              Start Your Journey
            </h2>
            <p style={{ color: "#A5D6A7", marginBottom: "30px", maxWidth: "450px" }}>
              Visit our headquarters in Kerala or schedule a telemedicine evaluation for chronic rehabilitation.
            </p>
            <div style={contactDetails}>
              <p style={contactItem}><MapPin size={20} /> Mundela, Nedumangad | Trivandrum, Kerala</p>
              <p style={contactItem}><Phone size={20} /> +91 88482 65004</p>
              <p style={contactItem}><Mail size={20} /> info@meditationgrove.com</p>
            </div>
          </div>
          <div style={{ flex: "1 1 350px", background: "rgba(255,255,255,0.08)", padding: "30px", borderRadius: "16px", border: "1px solid rgba(255,255,255,0.1)" }}>
            <h3 style={{ color: "var(--white)", fontSize: "1.2rem", marginBottom: "15px" }}>Get In Touch</h3>
            <input type="text" placeholder="Your Name" style={footerInput} />
            <input type="email" placeholder="Email Address" style={footerInput} />
            <textarea placeholder="How can we assist you? (e.g. Back pain evaluation)" rows="4" style={footerTextarea}></textarea>
            <button className="btn-primary" style={{ width: "100%", marginTop: "15px", border: "none" }}>Submit Request</button>
          </div>
        </div>
      </section>

      <footer style={{ background: "#113A14", color: "#81C784", textAlign: "center", padding: "20px 0", fontSize: "0.85rem" }}>
        © {new Date().getFullYear()} The Meditation Grove. All rights reserved. Powered by Smile SaaS.
      </footer>
    </div>
  );
};

// Styling structures
const heroStyles = {
  position: "relative",
  minHeight: "75vh",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  padding: "clamp(55px, 8vw, 85px) 16px",
  backgroundImage: "url('https://images.unsplash.com/photo-1544367567-0f2fcb009e0b?auto=format&fit=crop&w=1600&q=80')",
  backgroundSize: "cover",
  backgroundPosition: "center",
  color: "var(--white)"
};

const heroOverlay = {
  position: "absolute",
  top: 0,
  left: 0,
  width: "100%",
  height: "100%",
  background: "linear-gradient(to right, rgba(27,94,32,0.85) 0%, rgba(27,94,32,0.3) 100%)",
  zIndex: 1
};

const heroContent = {
  position: "relative",
  zIndex: 2,
  maxWidth: "800px",
  textAlign: "left",
  marginRight: "auto",
  padding: "0 20px"
};

const badgeStyle = {
  background: "rgba(255, 255, 255, 0.2)",
  backdropFilter: "blur(5px)",
  display: "inline-block",
  padding: "4px 12px",
  borderRadius: "20px",
  fontSize: "clamp(0.75rem, 3vw, 0.85rem)",
  whiteSpace: "nowrap",
  fontWeight: 600,
  letterSpacing: "0.5px",
  marginBottom: "20px",
  border: "1px solid rgba(255,255,255,0.15)"
};

const heroTitle = {
  fontSize: "clamp(2rem, 8vw, 3.5rem)",
  fontFamily: "'Playfair Display', serif",
  lineHeight: "1.15",
  color: "#FFFFFF",
  marginBottom: "15px"
};

const heroSub = {
  fontSize: "clamp(0.95rem, 3.2vw, 1.15rem)",
  lineHeight: "1.7",
  color: "#E8F5E9",
  marginBottom: "35px",
  maxWidth: "600px"
};

const btnGroupStyle = {
  display: "flex",
  gap: "15px",
  flexWrap: "wrap"
};

const iconGridStyle = {
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))",
  gap: "30px",
  marginTop: "50px"
};

const iconCardStyle = {
  textAlign: "center",
  padding: "35px 25px",
  borderRadius: "var(--radius-md)"
};

const iconBadge = (isRed) => ({
  width: "60px",
  height: "60px",
  borderRadius: "50%",
  background: isRed ? "#FFEBEE" : "#E8F5E9",
  color: isRed ? "#C62828" : "#2E7D32",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  margin: "0 auto 20px"
});

const programGridStyle = {
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))",
  gap: "24px",
  marginTop: "40px"
};

const tableStyle = {
  width: "100%",
  borderCollapse: "separate",
  borderSpacing: "0",
  marginTop: "20px",
  boxShadow: "var(--shadow-md)",
  borderRadius: "10px",
  overflow: "hidden"
};

const testimonialsGrid = {
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))",
  gap: "30px",
  marginTop: "40px"
};

const contactFlex = {
  display: "flex",
  justifyContent: "space-between",
  flexWrap: "wrap",
  gap: "50px"
};

const contactDetails = {
  display: "flex",
  flexDirection: "column",
  gap: "15px"
};

const contactItem = {
  display: "flex",
  alignItems: "center",
  gap: "12px",
  fontSize: "1.05rem"
};

const footerInput = {
  width: "100%",
  padding: "10px 14px",
  marginBottom: "12px",
  borderRadius: "8px",
  border: "1px solid rgba(255,255,255,0.2)",
  background: "rgba(255,255,255,0.1)",
  color: "var(--white)"
};

const footerTextarea = {
  width: "100%",
  padding: "10px 14px",
  borderRadius: "8px",
  border: "1px solid rgba(255,255,255,0.2)",
  background: "rgba(255,255,255,0.1)",
  color: "var(--white)"
};

// Raw static database records matching Meditation Grove
const programsList = [
  {
    title: "Yoga Classes",
    desc: "Daily yoga sessions for flexibility, posture and overall fitness.",
    img: "https://images.unsplash.com/photo-1544367567-0f2fcb009e0b?auto=format&fit=crop&w=400&q=80"
  },
  {
    title: "Meditation",
    desc: "Guided meditation to reduce stress and improve concentration.",
    img: "https://images.unsplash.com/photo-1506126613408-eca07ce68773?auto=format&fit=crop&w=400&q=80"
  },
  {
    title: "Pranayama",
    desc: "Breathing techniques to increase energy and strengthen immunity.",
    img: "/pranayama.png"
  },
  {
    title: "Kids Yoga",
    desc: "Fun and engaging yoga classes that improve focus and confidence.",
    img: "/kids_yoga.png"
  },
  {
    title: "Yoga Therapy",
    desc: "Special sessions for back pain, stress, hypertension and lifestyle disorders.",
    img: "/yoga_therapy.jpg"
  },
  {
    title: "Senior Yoga",
    desc: "Gentle yoga designed for healthy aging and better mobility.",
    img: "/senior_yoga.png"
  }
];

const scheduleList = [
  { day: "Monday", time: "7:00 PM – 8:00 PM", focus: "Restorative Hatha" },
  { day: "Tuesday", time: "7:00 PM – 8:00 PM", focus: "Core Alignment" },
  { day: "Thursday", time: "7:00 PM – 8:00 PM", focus: "Knee & Back Therapy" },
  { day: "Friday", time: "7:00 PM – 8:00 PM", focus: "Pranayama & Mind Calm" },
  { day: "Weekend Special", time: "7:00 PM – 8:30 PM", focus: "Kundalini & So-Ham Meditation" }
];

const testimonialsList = [
  {
    text: "Within 90 days I completely improved my sleeping cycle. The breathing techniques gave me confidence again.",
    author: "Prasad Nair",
    context: "Student, Age 58"
  },
  {
    text: "The personalized assignments from the instructor target my lower back pain. It is completely gone now.",
    author: "Anjali Menon",
    context: "Student, Age 34"
  },
  {
    text: "The interface is very easy to read even for senior adults like myself. Extremely useful streak trackers.",
    author: "Mathew Thomas",
    context: "Student, Age 67"
  }
];

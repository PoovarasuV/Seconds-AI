import React, { useState, useEffect } from "react";
import { 
  Github, Linkedin, Mail, ExternalLink, Sun, Moon, Menu, X, 
  Code, Terminal, Database, Cpu, GraduationCap, Briefcase, 
  Award, Send, CheckCircle2, Search, ArrowRight, BookOpen, Layers
} from "lucide-react";

export default function App() {
  const [theme, setTheme] = useState("dark");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [filter, setFilter] = useState("All");
  const [search, setSearch] = useState("");
  const [selectedProject, setSelectedProject] = useState(null);
  const [form, setForm] = useState({ name: "", email: "", subject: "", message: "" });
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
  }, [theme]);

  const toggleTheme = () => {
    setTheme(theme === "dark" ? "light" : "dark");
  };

  const skillsData = [
    {
      category: "Languages",
      icon: <Code size={18} />,
      skills: ["Python", "JavaScript", "TypeScript", "C++", "Java", "SQL", "HTML/CSS"]
    },
    {
      category: "Frameworks & Libraries",
      icon: <Layers size={18} />,
      skills: ["React.js", "Node.js", "Express", "Tailwind CSS", "Next.js", "PyTorch", "FastAPI"]
    },
    {
      category: "Tools & Platforms",
      icon: <Terminal size={18} />,
      skills: ["Git & GitHub", "Docker", "PostgreSQL", "MongoDB", "AWS (S3, EC2)", "Linux/Unix", "Vite"]
    },
    {
      category: "Core CS",
      icon: <Cpu size={18} />,
      skills: ["Data Structures & Algorithms", "Object-Oriented Design", "Database Systems", "RESTful APIs", "Distributed Systems"]
    }
  ];

  const projectsData = [
    {
      id: 1,
      title: "CampusConnect - Student Collaboration Platform",
      category: "Web Dev",
      tagline: "A real-time workspace for university project teams with code review and task boards.",
      desc: "Built a full-stack collaboration platform enabling 500+ active students to form teams, share resources, review code snippets, and manage milestones using Kanban boards.",
      features: [
        "Real-time chat and document collaboration using WebSockets",
        "Role-based access control for student groups and faculty advisors",
        "Integrated Markdown code snippet sharing with syntax highlighting",
        "PostgreSQL database optimized with indexing for lightning-fast queries"
      ],
      tags: ["React", "Node.js", "Express", "PostgreSQL", "Tailwind CSS", "WebSockets"],
      github: "https://github.com",
      demo: "https://example.com"
    },
    {
      id: 2,
      title: "MedScan AI - Diagnostic Assistant Prototype",
      category: "AI / ML",
      tagline: "Deep learning model for preliminary medical image classification and anomaly detection.",
      desc: "Developed a convolutional neural network (CNN) in PyTorch trained on medical imaging datasets to assist radiologists in identifying early signs of pulmonary anomalies with 94% accuracy.",
      features: [
        "Custom CNN architecture trained and evaluated on 10,000+ anonymized scans",
        "FastAPI backend serving real-time inference predictions with confidence scores",
        "Interactive React frontend allowing doctors to upload, view, and inspect heatmaps",
        "Docker containerized deployment for seamless scaling"
      ],
      tags: ["Python", "PyTorch", "FastAPI", "React", "Docker", "OpenCV"],
      github: "https://github.com",
      demo: "https://example.com"
    },
    {
      id: 3,
      title: "Distributed KV Store in C++",
      category: "Systems",
      tagline: "High-performance distributed key-value storage engine with replication and consensus.",
      desc: "Engineered a fault-tolerant in-memory key-value store from scratch in C++ featuring multi-threaded client request handling and Raft-inspired replication protocols.",
      features: [
        "Thread pool architecture supporting concurrent client connections via TCP sockets",
        "Write-ahead logging (WAL) for persistent crash recovery and durability",
        "Leader election and heartbeat mechanisms ensuring high availability",
        "Comprehensive unit testing suite achieving 95% code coverage"
      ],
      tags: ["C++", "Multithreading", "TCP Sockets", "Algorithms", "Make"],
      github: "https://github.com",
      demo: "https://example.com"
    },
    {
      id: 4,
      title: "AlgoTutor - Interactive Data Structures Visualizer",
      category: "Web Dev",
      tagline: "Educational web app visualizing sorting algorithms, graph traversal, and trees.",
      desc: "Created an interactive web tool used by 1,200+ students in introductory CS courses to understand algorithmic complexity through step-by-step graphical animations.",
      features: [
        "Step-through controls for bubble sort, quicksort, BFS, DFS, and Dijkstra's algorithm",
        "Customizable array size, speed controls, and speed adjustments",
        "Responsive UI built with React hooks and CSS grid",
        "Client-side state machine ensuring flawless animation transitions"
      ],
      tags: ["React", "JavaScript", "HTML5 Canvas", "CSS3", "Vite"],
      github: "https://github.com",
      demo: "https://example.com"
    },
    {
      id: 5,
      title: "EcoTrack - Campus Carbon Footprint Tracker",
      category: "Web Dev",
      tagline: "Mobile-first PWA helping university students monitor and reduce daily resource consumption.",
      desc: "Won 1st Place at University Sustainability Hackathon 2024. EcoTrack calculates daily commute, dining, and energy emissions with personalized reduction recommendations.",
      features: [
        "Progressive Web App (PWA) functionality with offline support",
        "Interactive analytics charts tracking monthly footprint reductions",
        "Gamification features including campus leaderboards and eco-badges",
        "REST API backend built with Express and MongoDB"
      ],
      tags: ["React", "Node.js", "MongoDB", "Chart.js", "PWA"],
      github: "https://github.com",
      demo: "https://example.com"
    },
    {
      id: 6,
      title: "Autonomous Rover Pathfinding Simulator",
      category: "AI / ML",
      tagline: "Simulation environment for autonomous robotic navigation in dynamic obstacle courses.",
      desc: "Implemented A* search and Dynamic Window Approach (DWA) algorithms in Python to simulate optimal obstacle avoidance for delivery rovers.",
      features: [
        "Pygame-based 2D simulation environment with custom obstacle generation",
        "Real-time trajectory planning and sensor noise simulation",
        "Performance benchmarking metrics comparing A* vs Dijkstra efficiency"
      ],
      tags: ["Python", "Pygame", "Robotics", "Algorithms", "NumPy"],
      github: "https://github.com",
      demo: "https://example.com"
    }
  ];

  const filteredProjects = projectsData.filter(p => {
    const matchesFilter = filter === "All" || p.category === filter;
    const matchesSearch = p.title.toLowerCase().includes(search.toLowerCase()) ||
                          p.desc.toLowerCase().includes(search.toLowerCase()) ||
                          p.tags.some(t => t.toLowerCase().includes(search.toLowerCase()));
    return matchesFilter && matchesSearch;
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    setSubmitting(true);
    setTimeout(() => {
      setSubmitting(false);
      setSent(true);
      setForm({ name: "", email: "", subject: "", message: "" });
    }, 800);
  };

  return (
    <div className="app">
      {/* Navigation */}
      <nav>
        <a href="#" className="logo">
          <Terminal size={20} color="var(--accent)" />
          Jordan<span>Lee</span>
        </a>
        <div className={`nav-links ${mobileMenuOpen ? "active" : ""}`}>
          <a href="#about" onClick={() => setMobileMenuOpen(false)}>About & Education</a>
          <a href="#skills" onClick={() => setMobileMenuOpen(false)}>Skills</a>
          <a href="#projects" onClick={() => setMobileMenuOpen(false)}>Projects</a>
          <a href="#contact" onClick={() => setMobileMenuOpen(false)}>Contact</a>
          <button className="theme-toggle" onClick={toggleTheme} aria-label="Toggle theme">
            {theme === "dark" ? <Sun size={15} /> : <Moon size={15} />}
            <span>{theme === "dark" ? "Light" : "Dark"}</span>
          </button>
        </div>
        <button className="menu-toggle" onClick={() => setMobileMenuOpen(!mobileMenuOpen)} aria-label="Toggle menu">
          {mobileMenuOpen ? <X size={24} /> : <Menu size={24} />}
        </button>
      </nav>

      {/* Hero Section */}
      <header className="hero">
        <div className="hero-badge">
          <GraduationCap size={15} />
          <span>B.S. Computer Science @ Stanford University · Class of 2026</span>
        </div>
        <h1>
          Building robust software & <span>intelligent systems</span>.
        </h1>
        <p>
          Hi, I'm Jordan. An undergraduate software engineer passionate about full-stack web applications, machine learning, and systems architecture. Actively seeking Software Engineering Internships for Summer 2026.
        </p>
        <div className="btn-group">
          <a href="#projects" className="btn">
            Explore Projects <ArrowRight size={16} />
          </a>
          <a href="#contact" className="btn secondary">
            Get in Touch
          </a>
        </div>
        <div className="hero-stats">
          <div className="stat-item">
            <h3>3.92</h3>
            <p>Cumulative GPA</p>
          </div>
          <div className="stat-item">
            <h3>6+</h3>
            <p>Major Projects</p>
          </div>
          <div className="stat-item">
            <h3>2x</h3>
            <p>Hackathon Winner</p>
          </div>
        </div>
      </header>

      {/* About & Education */}
      <section id="about">
        <div className="section-label">Background</div>
        <h2 className="section-title">About Me & Education</h2>
        <div className="about-grid">
          <div className="about-card">
            <h3 style={{ fontSize: "18px", marginBottom: "16px", color: "var(--text-primary)" }}>
              Driven by curiosity & clean code
            </h3>
            <p className="about-text">
              I am currently a Junior pursuing a Bachelor of Science in Computer Science with a specialization in Systems and Artificial Intelligence. Throughout my academic journey, I’ve combined rigorous theoretical coursework with hands-on project building.
            </p>
            <p className="about-text" style={{ marginBottom: 0 }}>
              Whether I am optimizing multi-threaded C++ backend services, building responsive React interfaces, or training PyTorch neural networks, I focus on writing scalable, maintainable, and impactful code. When not in the lab, I mentor peer students in data structures and participate in collegiate hackathons.
            </p>
          </div>
          <div className="education-card">
            <h3 style={{ fontSize: "18px", marginBottom: "20px", color: "var(--text-primary)", display: "flex", alignItems: "center", gap: "8px" }}>
              <GraduationCap size={20} color="var(--accent)" /> Education
            </h3>
            <div className="edu-item">
              <div className="edu-school">Stanford University</div>
              <div className="edu-degree">B.S. in Computer Science (Honors Track)</div>
              <div className="edu-meta">Expected Graduation: June 2026 · GPA: 3.92 / 4.0</div>
            </div>
            <hr style={{ border: "none", borderTop: "1px solid var(--border)", margin: "16px 0" }} />
            <div className="edu-item">
              <div className="edu-school" style={{ fontSize: "14px", fontWeight: "600" }}>Relevant Coursework</div>
              <div className="edu-meta" style={{ marginTop: "6px" }}>
                Data Structures & Algorithms · Operating Systems · Computer Networks · Database Systems · Artificial Intelligence · Distributed Systems · Software Engineering Principles
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Skills Section */}
      <section id="skills">
        <div className="section-label">Expertise</div>
        <h2 className="section-title">Technical Skills</h2>
        <div className="skills-container">
          {skillsData.map((cat, idx) => (
            <div className="skill-category-card" key={idx}>
              <h3>
                {cat.icon} {cat.category}
              </h3>
              <div className="skills-list">
                {cat.skills.map((skill, sIdx) => (
                  <span className="skill-badge" key={sIdx}>
                    {skill}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Projects Section */}
      <section id="projects">
        <div className="section-label">Portfolio</div>
        <h2 className="section-title">Featured Projects</h2>
        
        <div className="project-filters">
          <div className="filter-buttons">
            {["All", "Web Dev", "AI / ML", "Systems"].map((cat) => (
              <button 
                key={cat}
                className={`filter-btn ${filter === cat ? "active" : ""}`}
                onClick={() => setFilter(cat)}
              >
                {cat}
              </button>
            ))}
          </div>
          <div style={{ position: "relative" }}>
            <Search size={15} style={{ position: "absolute", left: "12px", top: "12px", color: "var(--text-secondary)" }} />
            <input 
              type="text" 
              className="search-input" 
              placeholder="Search projects or tech..." 
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              style={{ paddingLeft: "36px" }}
            />
          </div>
        </div>

        {filteredProjects.length === 0 ? (
          <div style={{ textAlign: "center", padding: "60px 0", color: "var(--text-secondary)" }}>
            <p>No projects found matching your criteria.</p>
          </div>
        ) : (
          <div className="projects-grid">
            {filteredProjects.map((project) => (
              <div className="project-card" key={project.id}>
                <div>
                  <div className="project-header">
                    <span className="project-category">{project.category}</span>
                    <div className="project-links">
                      <a href={project.github} target="_blank" rel="noopener noreferrer" className="project-link" aria-label="GitHub repository">
                        <Github size={18} />
                      </a>
                      <a href={project.demo} target="_blank" rel="noopener noreferrer" className="project-link" aria-label="Live demo">
                        <ExternalLink size={18} />
                      </a>
                    </div>
                  </div>
                  <h3 className="project-title">{project.title}</h3>
                  <p className="project-desc">{project.tagline}</p>
                  <div className="project-tags">
                    {project.tags.map((t, i) => (
                      <span className="project-tag" key={i}>{t}</span>
                    ))}
                  </div>
                </div>
                <div className="project-footer">
                  <span style={{ fontSize: "12px", color: "var(--text-secondary)" }}>Academic & Side Work</span>
                  <button className="details-btn" onClick={() => setSelectedProject(project)}>
                    Details <ArrowRight size={14} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Project Modal */}
      {selectedProject && (
        <div className="modal-overlay" onClick={() => setSelectedProject(null)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <button className="modal-close" onClick={() => setSelectedProject(null)} aria-label="Close modal">
              <X size={20} />
            </button>
            <div className="modal-subtitle">{selectedProject.category} Project</div>
            <h3 className="modal-title">{selectedProject.title}</h3>
            <p className="modal-body">{selectedProject.desc}</p>
            
            <div className="modal-features">
              <h4>Key Highlights & Architecture:</h4>
              <ul>
                {selectedProject.features.map((feat, idx) => (
                  <li key={idx}>{feat}</li>
                ))}
              </ul>
            </div>

            <div className="project-tags" style={{ marginBottom: "24px" }}>
              {selectedProject.tags.map((t, i) => (
                <span className="project-tag" key={i}>{t}</span>
              ))}
            </div>

            <div className="modal-footer">
              <a href={selectedProject.github} target="_blank" rel="noopener noreferrer" className="btn secondary" style={{ flex: 1, justifyContent: "center" }}>
                <Github size={16} /> View Code
              </a>
              <a href={selectedProject.demo} target="_blank" rel="noopener noreferrer" className="btn" style={{ flex: 1, justifyContent: "center" }}>
                <ExternalLink size={16} /> Live Demo
              </a>
            </div>
          </div>
        </div>
      )}

      {/* Contact Section */}
      <section id="contact">
        <div className="section-label">Contact</div>
        <h2 className="section-title">Let's Connect</h2>
        <div className="contact-container">
          <div className="contact-info">
            <h3>I'm looking for Summer 2026 opportunities!</h3>
            <p>
              Whether you have an internship opening, a collaboration idea, or just want to chat about systems programming and machine learning, my inbox is always open.
            </p>
            <div className="contact-details">
              <a href="mailto:jordan.lee@stanford.edu" className="contact-item">
                <Mail size={18} /> jordan.lee@stanford.edu
              </a>
              <a href="https://linkedin.com" target="_blank" rel="noopener noreferrer" className="contact-item">
                <Linkedin size={18} /> linkedin.com/in/jordan-lee-cs
              </a>
              <a href="https://github.com" target="_blank" rel="noopener noreferrer" className="contact-item">
                <Github size={18} /> github.com/jordanlee-dev
              </a>
            </div>
          </div>

          <div>
            {sent ? (
              <div className="form-success">
                <CheckCircle2 size={24} />
                <div>
                  <strong>Message sent successfully!</strong>
                  <p style={{ fontSize: "13px", marginTop: "2px", opacity: 0.9 }}>Thank you for reaching out. I'll get back to you within 24 hours.</p>
                </div>
              </div>
            ) : (
              <form className="contact-form" onSubmit={handleSubmit}>
                <div className="form-group">
                  <label htmlFor="name">Your Name</label>
                  <input 
                    id="name"
                    type="text" 
                    className="form-control" 
                    placeholder="Jane Doe" 
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                  />
                </div>
                <div className="form-group">
                  <label htmlFor="email">Your Email</label>
                  <input 
                    id="email"
                    type="email" 
                    className="form-control" 
                    placeholder="jane@company.com" 
                    required
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                  />
                </div>
                <div className="form-group">
                  <label htmlFor="subject">Subject</label>
                  <input 
                    id="subject"
                    type="text" 
                    className="form-control" 
                    placeholder="Summer 2026 SWE Internship Opportunity" 
                    required
                    value={form.subject}
                    onChange={(e) => setForm({ ...form, subject: e.target.value })}
                  />
                </div>
                <div className="form-group">
                  <label htmlFor="message">Message</label>
                  <textarea 
                    id="message"
                    className="form-control" 
                    placeholder="Hi Jordan, we reviewed your portfolio and would like to chat about..." 
                    required
                    rows={4}
                    value={form.message}
                    onChange={(e) => setForm({ ...form, message: e.target.value })}
                  />
                </div>
                <button type="submit" className="btn" disabled={submitting} style={{ justifyContent: "center" }}>
                  {submitting ? "Sending..." : <>Send Message <Send size={15} /></>}
                </button>
              </form>
            )}
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer>
        <div className="social-links">
          <a href="https://github.com" target="_blank" rel="noopener noreferrer" aria-label="GitHub"><Github size={18} /></a>
          <a href="https://linkedin.com" target="_blank" rel="noopener noreferrer" aria-label="LinkedIn"><Linkedin size={18} /></a>
          <a href="mailto:jordan.lee@stanford.edu" aria-label="Email"><Mail size={18} /></a>
        </div>
        <p>© 2026 Jordan Lee · Built with React & Vite</p>
      </footer>
    </div>
  );
}
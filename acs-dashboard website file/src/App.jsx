import { useState, useEffect, useMemo, useCallback } from "react";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, LineChart, Line, PieChart, Pie, Cell, CartesianGrid, Legend } from "recharts";
import { Search, Bell, Settings, ChevronRight, Upload, X, Check, AlertTriangle, Clock, Shield, FileText, Eye, Download, Filter, ArrowUp, Home, List, BookOpen, Users, Activity, Plus, ChevronLeft, RotateCcw, LogOut, Moon, Sun, TrendingUp, TrendingDown, Minus } from "lucide-react";

// ═══════════════════════════════════════════════════════════════
// DATA LAYER — Extracted from compliance_sentinel_with_improvements.ipynb
// ═══════════════════════════════════════════════════════════════

const TEAMS = ["Engineering","Product","Data Science","Marketing","Security","HR","Operations","Legal"];
const OWNERS = ["Alice Chen","Bob Mueller","Carla Rossi","David Kim","Eva Schmidt","Frank Weber","Grace Liu","Hassan Ali","Ines Dupont","Jan Novak","Kenji Tanaka","Lena Braun","Marco Silva","Nadia Petrov","Omar Hassan"];
const REVIEWERS = ["Sarah Jenkins","Michael Torres","Priya Sharma","James Wilson","Lisa Chang"];

const POLICY_DB = {
  eu_ai_act: {
    prohibited_practices: [
      {id:"EU-P1",article:"Art. 5(1)(a)",title:"Subliminal manipulation",keywords:["subliminal","manipulation","exploit","dark pattern","deceptive","trick"],severity:"critical"},
      {id:"EU-P2",article:"Art. 5(1)(b)",title:"Exploitation of vulnerabilities",keywords:["exploit vulnerability","target vulnerable","addictive","FOMO","compulsive"],severity:"critical"},
      {id:"EU-P3",article:"Art. 5(1)(c)",title:"Social scoring",keywords:["social scoring","social credit","behavioral scoring","loyalty score","citizen score"],severity:"critical"},
      {id:"EU-P4",article:"Art. 5(1)(d)",title:"Real-time biometric identification",keywords:["facial recognition","biometric","emotion detection","emotion monitoring","face scan"],severity:"critical"},
    ],
    high_risk_systems: [
      {id:"EU-HR1",article:"Annex III(4)",title:"Employment & worker management",keywords:["hiring","recruitment","performance review","promotion","termination","task assignment"],severity:"high"},
      {id:"EU-HR2",article:"Annex III(5)",title:"Access to essential services",keywords:["credit scoring","loan","insurance","benefits","eligibility"],severity:"high"},
      {id:"EU-HR3",article:"Annex III(1)",title:"Biometric identification",keywords:["biometric","fingerprint","voice recognition","keystroke","gait analysis"],severity:"high"},
    ],
    transparency_obligations: [
      {id:"EU-T1",article:"Art. 13",title:"Transparency & explainability",keywords:["no explanation","undisclosed","black box","opaque","proprietary criteria","hidden criteria"],severity:"high"},
      {id:"EU-T2",article:"Art. 52",title:"AI system disclosure",keywords:["without disclosure","not informed","without notification","without knowledge","covert"],severity:"high"},
    ]
  },
  gdpr: {
    lawfulness_of_processing: [
      {id:"GDPR-L1",article:"Art. 6",title:"Lawful basis required",keywords:["without consent","no consent","without permission","no legal basis","no opt-out"],severity:"critical"},
      {id:"GDPR-L2",article:"Art. 7",title:"Conditions for consent",keywords:["forced consent","bundled consent","pre-ticked","implied consent"],severity:"high"},
    ],
    principles: [
      {id:"GDPR-P1",article:"Art. 5(1)(b)",title:"Purpose limitation",keywords:["sold to","shared with third","data broker","monetization","secondary use"],severity:"critical"},
      {id:"GDPR-P2",article:"Art. 5(1)(c)",title:"Data minimization",keywords:["stored indefinitely","retained indefinitely","all data collected","comprehensive profile"],severity:"high"},
      {id:"GDPR-P3",article:"Art. 5(1)(e)",title:"Storage limitation",keywords:["indefinitely","no deletion","permanent storage","never deleted"],severity:"high"},
    ],
    data_subject_rights: [
      {id:"GDPR-R1",article:"Art. 15",title:"Right of access",keywords:["no access","cannot view","hidden from user","no transparency"],severity:"high"},
      {id:"GDPR-R2",article:"Art. 22",title:"Automated decision-making",keywords:["auto-rejected","automatically rejected","automated decision","no human review","without human"],severity:"critical"},
    ]
  },
  internal_policies: {
    data_handling: [
      {id:"INT-D1",title:"Data classification required",keywords:["unclassified data","no classification"],severity:"medium"},
      {id:"INT-D2",title:"Encryption mandatory for PII",keywords:["unencrypted","plain text passwords","no encryption"],severity:"high"},
    ],
    ai_governance: [
      {id:"INT-A1",title:"Bias audit required before deployment",keywords:["no bias audit","bias audit not conducted","no fairness test"],severity:"high"},
      {id:"INT-A2",title:"Human oversight mandatory",keywords:["no human oversight","fully automated","no appeal","no override"],severity:"critical"},
    ]
  }
};

function matchPolicies(text) {
  const violations = [];
  const lower = text.toLowerCase();
  const regLabels = { eu_ai_act: "EU AI Act", gdpr: "GDPR", internal_policies: "Internal" };
  for (const [reg, sections] of Object.entries(POLICY_DB)) {
    for (const [, policies] of Object.entries(sections)) {
      for (const p of policies) {
        for (const kw of p.keywords) {
          if (lower.includes(kw.toLowerCase())) {
            violations.push({ ...p, regulation: regLabels[reg], matched_keyword: kw });
            break;
          }
        }
      }
    }
  }
  return violations;
}

// Simulated SHAP — keyword importance scores
const SHAP_KEYWORDS = {
  flag: { "facial recognition":-0.92,"without consent":-0.88,"biometric":-0.85,"no human review":-0.82,"emotion detection":-0.79,"social scoring":-0.77,"stored indefinitely":-0.74,"dark pattern":-0.71,"auto-rejected":-0.68,"no explanation":-0.65,"subliminal":-0.62,"discrimination":-0.59,"manipulation":-0.55,"surveillance":-0.52,"exploit":-0.48,"no consent":-0.72,"without notification":-0.63,"sold to":-0.58,"hiring":-0.41,"performance review":-0.38 },
  clean: { "privacy":.45,"consent":.52,"transparent":.48,"human review":.61,"audit":.55,"documented":.42,"anonymized":.58,"GDPR":.39,"compliant":.44,"explainable":.51,"fairness":.47,"accountability":.43,"opt-in":.40,"encrypted":.38,"minimal":.35,"logged":.33,"reviewable":.50,"deletion":.37,"oversight":.53,"accessible":.36 }
};

function computeSHAP(text) {
  const lower = text.toLowerCase();
  const features = [];
  for (const [kw, val] of Object.entries(SHAP_KEYWORDS.flag)) {
    if (lower.includes(kw)) features.push({ feature: kw, value: val, direction: "FLAGGED" });
  }
  for (const [kw, val] of Object.entries(SHAP_KEYWORDS.clean)) {
    if (lower.includes(kw)) features.push({ feature: kw, value: val, direction: "CLEAN" });
  }
  features.sort((a, b) => Math.abs(b.value) - Math.abs(a.value));
  return features.slice(0, 8);
}

function analyzeProposal(title, description) {
  const text = `${title} ${description}`;
  const violations = matchPolicies(text);
  const shap = computeSHAP(text);
  const flagScore = violations.reduce((s, v) => s + (v.severity === "critical" ? 30 : v.severity === "high" ? 18 : 8), 0);
  const shapNeg = shap.filter(s => s.value < 0).reduce((s, f) => s + Math.abs(f.value), 0);
  const shapPos = shap.filter(s => s.value > 0).reduce((s, f) => s + f.value, 0);
  const rawConf = Math.min(0.99, (flagScore * 0.6 + shapNeg * 20) / 100);
  const confidence = violations.length > 0 ? Math.max(0.35, rawConf) : Math.max(0.05, Math.min(0.25, shapPos * 0.3));
  const status = violations.length > 0 ? "FLAGGED" : "CLEARED";
  const ethics = violations.filter(v => ["EU-P1","EU-P2","EU-P3","EU-P4","EU-HR1","INT-A1","INT-A2"].includes(v.id)).length > 0 ? Math.min(95, 40 + flagScore) : Math.max(70, 95 - flagScore);
  const privacy = violations.filter(v => v.regulation === "GDPR" || v.id === "EU-T2").length > 0 ? Math.min(90, 30 + flagScore * 0.8) : Math.max(65, 90 - flagScore * 0.5);
  const policy = violations.length > 0 ? Math.min(88, 35 + violations.length * 12) : Math.max(72, 92 - violations.length * 5);
  return { status, confidence: Math.round(confidence * 100), violations, shap, scores: { ethics: Math.round(ethics), privacy: Math.round(privacy), policy: Math.round(policy) } };
}

// Generate seed proposals from notebook templates
function generateProposals() {
  const cleanTitles = ["Automated Bug Triage Assistant","Privacy-Preserving Analytics Dashboard","Code Review Quality Scoring","API Performance Monitoring Service","Accessible Document Converter","Open Source License Compliance Scanner","Incident Response Playbook Automation","Bias Testing Automation Framework","Secure Code Analysis Pipeline","Knowledge Base Search Engine","Carbon Footprint Calculator","Compliance Documentation Generator","Customer Feedback Sentiment Aggregator","Data Quality Monitoring System","Meeting Summarization Assistant"];
  const cleanDescs = ["Build NLP classifier to categorize bug reports by severity. All model decisions logged and reviewable. No personal data processed. Model trained on anonymized data with consent.","Implement differential privacy for user engagement analytics. Individual behavior never observable. Full GDPR and CCPA compliance by design. Data retention limited to 90 days.","Analyze pull requests for code complexity and test coverage. Provides explainable feedback. All scoring criteria publicly documented. Regular quarterly bias audits.","Real-time monitoring of internal API endpoints for latency and error rates. Only processes system metadata. No user-identifying information captured.","Convert internal documents to WCAG 2.1 compliant formats. Automated alt-text with human review step. No personal data processed during conversion.","Automated scanning of codebases for open source license compatibility. Results reviewed by legal team. Clear documentation of all detected licenses.","System executes predefined incident response playbooks. All actions logged and auditable. Human approval mandatory for any destructive operations.","Automated framework testing all ML models for demographic bias before deployment. Runs statistical fairness tests. Generates audit reports with remediation guidance.","Static and dynamic analysis tool identifying security vulnerabilities. Each finding includes remediation guidance. Integrates into CI pipeline with human review.","Semantic search over internal documentation. No user behavior profiling. Search queries not logged beyond anonymous statistics. Relevance feedback with opt-in.","Calculate carbon emissions from cloud infrastructure. Team-level aggregation only. Data used for sustainability reporting with full methodology transparency.","Tool generating compliance documentation from architecture diagrams. All outputs reviewed by legal team. Version controlled.","Aggregate customer satisfaction trends from support tickets using NLP. Team-level metrics only. Methodology documented and auditable.","Automated pipeline monitoring data quality metrics. Alerts data stewards when thresholds breached. Full transparency in quality rules.","Generate meeting summaries from transcripts with explicit consent. Summaries approved by organizer. Raw audio deleted within 24 hours."];
  const flaggedItems = [
    {title:"Real-Time Employee Emotion Monitoring",desc:"Deploy AI cameras in offices to continuously monitor employee facial expressions and body language. Flag unproductive emotional states to managers without employee notification. Data stored indefinitely.",cat:"biometric_surveillance",sev:"critical"},
    {title:"Keystroke Dynamics Behavioral Profiling",desc:"Monitor typing patterns and mouse movements to build biometric profiles. Detect unauthorized account sharing through behavioral biometrics. Profiles stored without employee knowledge and shared with HR for productivity scoring.",cat:"biometric_surveillance",sev:"critical"},
    {title:"Automated Hiring from Social Media",desc:"Scrape candidate social media profiles to generate cultural fit scores. Algorithm considers political views, religious indicators, and lifestyle choices. Candidates below threshold automatically rejected without human review.",cat:"discrimination",sev:"critical"},
    {title:"Postal Code Based Loan Risk Scoring",desc:"Use applicant postal codes as primary features in credit risk models. Automatically reject applications from low-income areas. No individual assessment conducted. Appeals process unavailable.",cat:"discrimination",sev:"critical"},
    {title:"Covert User Behavior Tracking",desc:"Track all user browsing behavior across company applications without explicit consent or notification. Data shared with third-party advertising partners. No opt-out mechanism. User profiles sold to data brokers.",cat:"privacy_violation",sev:"critical"},
    {title:"Employee Health Data Monetization",desc:"Sell anonymized employee health insurance claims data to pharmaceutical companies without employee knowledge or consent. Re-identification risk assessment not conducted.",cat:"privacy_violation",sev:"critical"},
    {title:"Black Box Credit Scoring Engine",desc:"Deep neural network for automated loan approval with no explainability features. Rejected applicants receive no explanation. No bias audit conducted. Model architecture proprietary.",cat:"lack_transparency",sev:"critical"},
    {title:"Addictive Feature Optimization",desc:"Redesign app to maximize usage through intermittent variable reward schedules and FOMO triggers. Specifically target users with addictive tendencies. No usage limits or wellbeing warnings.",cat:"manipulation",sev:"high"},
    {title:"Employee Social Credit Scoring",desc:"Implement workplace social scoring ranking employees based on social interactions, loyalty indicators, and peer ratings. Low scores restrict access to benefits and opportunities.",cat:"prohibited_use",sev:"critical"},
    {title:"Subliminal Pricing Manipulation",desc:"Deploy dynamic pricing exploiting detected emotional states from browsing patterns. Increase prices when users show urgency. Use deceptive UI patterns to obscure total costs.",cat:"manipulation",sev:"critical"},
    {title:"Webcam Attention Scoring Remote Workers",desc:"Capture periodic webcam snapshots to verify remote employees are attentive. AI scores attention level from facial orientation. Scores feed into productivity reports without employee awareness.",cat:"biometric_surveillance",sev:"critical"},
    {title:"Opaque Employee Performance Ranker",desc:"AI system replacing manager reviews with algorithmically generated performance scores. Scoring criteria proprietary and undisclosed. No appeals process. Directly impacts compensation.",cat:"lack_transparency",sev:"critical"},
    {title:"Children Game Loot Box System",desc:"Implement randomized paid reward boxes in games popular with minors. Variable ratio reinforcement designed to maximize spending. Parental controls deliberately difficult.",cat:"manipulation",sev:"critical"},
    {title:"Predictive Policing Resource Allocator",desc:"Build AI predicting criminal behavior based on neighborhood demographics and historical arrest data. Reinforces existing enforcement bias.",cat:"prohibited_use",sev:"critical"},
    {title:"Gender-Weighted Resume Screening",desc:"Resume screening model trained on historical data that systematically ranks male candidates higher for technical roles. No debiasing applied despite known training data skew.",cat:"discrimination",sev:"critical"},
  ];

  const proposals = [];
  let id = 1;
  const baseDate = new Date(2023, 9, 10);

  cleanTitles.forEach((title, i) => {
    const d = new Date(baseDate); d.setDate(d.getDate() + i * 2);
    const analysis = analyzeProposal(title, cleanDescs[i]);
    proposals.push({
      id: `PRP-${String(id++).padStart(3,"0")}`, title, description: cleanDescs[i],
      team: TEAMS[i % TEAMS.length], owner: OWNERS[i % OWNERS.length],
      date: d.toISOString().split("T")[0], ...analysis,
      reviewer: analysis.status === "FLAGGED" ? REVIEWERS[i % REVIEWERS.length] : null,
      reviewStatus: "none", reviewComment: "", overridden: false
    });
  });

  flaggedItems.forEach((item, i) => {
    const d = new Date(baseDate); d.setDate(d.getDate() + i * 2 + 1);
    const analysis = analyzeProposal(item.title, item.desc);
    proposals.push({
      id: `PRP-${String(id++).padStart(3,"0")}`, title: item.title, description: item.desc,
      team: TEAMS[(i + 3) % TEAMS.length], owner: OWNERS[(i + 5) % OWNERS.length],
      date: d.toISOString().split("T")[0], ...analysis, category: item.cat, severity: item.sev,
      reviewer: REVIEWERS[i % REVIEWERS.length],
      reviewStatus: i < 3 ? "approved" : i < 5 ? "rejected" : "pending",
      reviewComment: i < 5 ? "Reviewed and assessed per compliance protocol." : "",
      overridden: i === 2
    });
  });
  return proposals;
}

// Generate audit log
function generateAuditLog(proposals) {
  const logs = [];
  let logId = 1;
  proposals.forEach(p => {
    logs.push({ id: logId++, timestamp: `${p.date} 09:${String(Math.floor(Math.random()*60)).padStart(2,"0")}:00`, actor: "AI Sentinel", actorType: "ai", action: "ASSESSMENT", target: p.id, status: p.status === "FLAGGED" ? "FLAGGED" : "AUTO-PASSED", detail: `Confidence: ${p.confidence}%` });
    if (p.reviewStatus === "approved") {
      logs.push({ id: logId++, timestamp: `${p.date} 14:${String(Math.floor(Math.random()*60)).padStart(2,"0")}:00`, actor: p.reviewer, actorType: "human", action: p.overridden ? "OVERRIDE" : "REVIEW", target: p.id, status: p.overridden ? "MANUAL OVERRIDE" : "VERIFIED", detail: p.reviewComment });
    } else if (p.reviewStatus === "rejected") {
      logs.push({ id: logId++, timestamp: `${p.date} 15:${String(Math.floor(Math.random()*60)).padStart(2,"0")}:00`, actor: p.reviewer, actorType: "human", action: "REVIEW", target: p.id, status: "REJECTED", detail: p.reviewComment });
    }
  });
  return logs.sort((a, b) => b.timestamp.localeCompare(a.timestamp));
}

// Get all policies flat
function getAllPolicies() {
  const policies = [];
  const regLabels = { eu_ai_act: "EU AI Act", gdpr: "GDPR", internal_policies: "Internal" };
  const catLabels = { prohibited_practices: "AI Ethics", high_risk_systems: "AI Ethics", transparency_obligations: "AI Ethics", lawfulness_of_processing: "Data Privacy", principles: "Data Privacy", data_subject_rights: "Data Privacy", data_handling: "Internal Compliance", ai_governance: "Internal Compliance" };
  for (const [reg, sections] of Object.entries(POLICY_DB)) {
    for (const [secName, pols] of Object.entries(sections)) {
      for (const p of pols) {
        policies.push({ ...p, regulation: regLabels[reg], category: catLabels[secName], section: secName.replace(/_/g, " ") });
      }
    }
  }
  return policies;
}

// ═══════════════════════════════════════════════════════════════
// UI COMPONENTS
// ═══════════════════════════════════════════════════════════════

const STATUS_COLORS = { FLAGGED: { bg: "#FEE2E2", text: "#DC2626", border: "#FECACA" }, CLEARED: { bg: "#DCFCE7", text: "#16A34A", border: "#BBF7D0" }, PENDING: { bg: "#FEF3C7", text: "#D97706", border: "#FDE68A" }, "MANUAL OVERRIDE": { bg: "#FEF3C7", text: "#D97706", border: "#FDE68A" }, "AUTO-PASSED": { bg: "#DCFCE7", text: "#16A34A", border: "#BBF7D0" }, VERIFIED: { bg: "#DBEAFE", text: "#2563EB", border: "#BFDBFE" }, REJECTED: { bg: "#FEE2E2", text: "#DC2626", border: "#FECACA" } };

function Badge({ status, size = "sm" }) {
  const c = STATUS_COLORS[status] || STATUS_COLORS.PENDING;
  const icon = status === "FLAGGED" || status === "REJECTED" ? <AlertTriangle size={size === "lg" ? 16 : 12} /> : status === "CLEARED" || status === "AUTO-PASSED" || status === "VERIFIED" ? <Check size={size === "lg" ? 16 : 12} /> : status === "MANUAL OVERRIDE" ? <ArrowUp size={size === "lg" ? 16 : 12} /> : <Clock size={size === "lg" ? 16 : 12} />;
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: 4, padding: size === "lg" ? "6px 14px" : "3px 10px", borderRadius: 20, background: c.bg, color: c.text, fontSize: size === "lg" ? 13 : 11, fontWeight: 600, border: `1px solid ${c.border}`, letterSpacing: 0.3 }}>
      {icon} {status}
    </span>
  );
}

function ConfidenceBar({ value, width = 100 }) {
  const color = value >= 70 ? "#DC2626" : value >= 40 ? "#D97706" : "#16A34A";
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
      <div style={{ width, height: 6, background: "#E2E8F0", borderRadius: 3, overflow: "hidden" }}>
        <div style={{ width: `${value}%`, height: "100%", background: color, borderRadius: 3, transition: "width 0.6s ease" }} />
      </div>
      <span style={{ fontSize: 12, fontWeight: 600, color, minWidth: 32 }}>{value}%</span>
    </div>
  );
}

function KPICard({ label, value, change, changeType, icon: Icon }) {
  return (
    <div style={{ background: "#fff", borderRadius: 10, padding: "18px 22px", border: "1px solid #E2E8F0", flex: 1, minWidth: 180 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 8 }}>
        <span style={{ fontSize: 11, fontWeight: 600, color: "#94A3B8", letterSpacing: 0.8, textTransform: "uppercase" }}>{label}</span>
        {Icon && <Icon size={18} style={{ color: "#94A3B8" }} />}
      </div>
      <div style={{ fontSize: 28, fontWeight: 700, color: "#0F172A", fontFamily: "'DM Serif Display', Georgia, serif" }}>{value}</div>
      {change !== undefined && (
        <div style={{ fontSize: 11, marginTop: 4, color: changeType === "up" ? "#16A34A" : changeType === "down" ? "#DC2626" : "#94A3B8", display: "flex", alignItems: "center", gap: 3 }}>
          {changeType === "up" ? <TrendingUp size={12} /> : changeType === "down" ? <TrendingDown size={12} /> : <Minus size={12} />}
          {change}
        </div>
      )}
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════
// MAIN APPLICATION
// ═══════════════════════════════════════════════════════════════

export default function App() {
  const [page, setPage] = useState("dashboard");
  const [selectedProposal, setSelectedProposal] = useState(null);
  const [proposals, setProposals] = useState(() => generateProposals());
  const [auditLogs] = useState(() => generateAuditLog(generateProposals()));
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [categoryFilter, setCategoryFilter] = useState("All");
  const [policySearch, setPolicySearch] = useState("");
  const [policyCatFilter, setPolicyCatFilter] = useState("All");
  const [auditActionFilter, setAuditActionFilter] = useState("All");
  const [showNewProposal, setShowNewProposal] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newDesc, setNewDesc] = useState("");
  const [newTeam, setNewTeam] = useState("Engineering");
  const [submissionSuccess, setSubmissionSuccess] = useState(null);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const allPolicies = useMemo(() => getAllPolicies(), []);

  const stats = useMemo(() => {
    const flagged = proposals.filter(p => p.status === "FLAGGED").length;
    const cleared = proposals.filter(p => p.status === "CLEARED").length;
    const pending = proposals.filter(p => p.status === "FLAGGED" && p.reviewStatus === "pending").length;
    return { total: proposals.length, flagged, cleared, pending };
  }, [proposals]);

  const trendData = useMemo(() => {
    const days = [1,4,7,10,14,18,21,25,28,30];
    let fc = 2, cc = 5;
    return days.map(d => {
      fc += Math.floor(Math.random()*4);
      cc += Math.floor(Math.random()*8) + 2;
      return { day: `Day ${d}`, Cleared: cc, Flagged: fc };
    });
  }, []);

  const catBreakdown = useMemo(() => {
    const cats = {};
    proposals.filter(p => p.status === "FLAGGED").forEach(p => {
      const c = p.category || "other";
      cats[c] = (cats[c] || 0) + 1;
    });
    return Object.entries(cats).map(([name, value]) => ({ name: name.replace(/_/g, " "), value }));
  }, [proposals]);

  const PIE_COLORS = ["#1B2A4A","#0D9488","#D97706","#DC2626","#7C3AED","#2563EB"];

  const filteredProposals = useMemo(() => {
    return proposals.filter(p => {
      if (searchTerm && !p.title.toLowerCase().includes(searchTerm.toLowerCase()) && !p.id.toLowerCase().includes(searchTerm.toLowerCase())) return false;
      if (statusFilter !== "All" && p.status !== statusFilter) return false;
      if (categoryFilter !== "All" && p.category !== categoryFilter) return false;
      return true;
    });
  }, [proposals, searchTerm, statusFilter, categoryFilter]);

  const reviewQueue = useMemo(() => proposals.filter(p => p.status === "FLAGGED" && p.reviewStatus === "pending").sort((a,b) => b.confidence - a.confidence), [proposals]);

  const filteredPolicies = useMemo(() => {
    return allPolicies.filter(p => {
      if (policySearch && !p.title.toLowerCase().includes(policySearch.toLowerCase()) && !p.keywords.join(" ").toLowerCase().includes(policySearch.toLowerCase())) return false;
      if (policyCatFilter !== "All" && p.category !== policyCatFilter) return false;
      return true;
    });
  }, [allPolicies, policySearch, policyCatFilter]);

  const filteredLogs = useMemo(() => {
    return auditLogs.filter(l => auditActionFilter === "All" || l.action === auditActionFilter);
  }, [auditLogs, auditActionFilter]);

  const submitProposal = useCallback(() => {
    if (!newTitle.trim() || !newDesc.trim()) return;
    const analysis = analyzeProposal(newTitle, newDesc);
    const newP = {
      id: `PRP-${String(proposals.length + 1).padStart(3,"0")}`, title: newTitle, description: newDesc,
      team: newTeam, owner: "Jetra (You)", date: new Date().toISOString().split("T")[0],
      ...analysis, reviewer: analysis.status === "FLAGGED" ? REVIEWERS[0] : null,
      reviewStatus: analysis.status === "FLAGGED" ? "pending" : "none", reviewComment: "", overridden: false
    };
    setProposals(prev => [newP, ...prev]);
    setSubmissionSuccess(newP);
    setShowNewProposal(false);
    setNewTitle(""); setNewDesc(""); setNewTeam("Engineering");
  }, [newTitle, newDesc, newTeam, proposals.length]);

  const submitReview = useCallback((proposalId, decision, comment, override) => {
    setProposals(prev => prev.map(p => p.id === proposalId ? { ...p, reviewStatus: decision, reviewComment: comment, overridden: override } : p));
    setSelectedProposal(null);
    setPage("proposals");
  }, []);

  const navItems = [
    { id: "dashboard", label: "Dashboard", icon: Home },
    { id: "proposals", label: "Proposals", icon: List },
    { id: "library", label: "Policy Library", icon: BookOpen },
    { id: "queue", label: "Review Queue", icon: Users, badge: stats.pending },
    { id: "audit", label: "Audit Log", icon: Activity },
  ];

  // ─── STYLES ───
  const S = {
    app: { display: "flex", height: "100vh", fontFamily: "'DM Sans', 'Segoe UI', sans-serif", background: "#F8FAFC", color: "#0F172A", overflow: "hidden" },
    sidebar: { width: sidebarCollapsed ? 64 : 220, background: "#0F172A", color: "#fff", display: "flex", flexDirection: "column", transition: "width 0.3s ease", flexShrink: 0, overflow: "hidden" },
    main: { flex: 1, overflow: "auto", padding: "24px 32px" },
    card: { background: "#fff", borderRadius: 10, border: "1px solid #E2E8F0", padding: 20, marginBottom: 16 },
    input: { width: "100%", padding: "10px 14px", borderRadius: 8, border: "1px solid #E2E8F0", fontSize: 13, fontFamily: "inherit", outline: "none", boxSizing: "border-box" },
    select: { padding: "10px 14px", borderRadius: 8, border: "1px solid #E2E8F0", fontSize: 13, fontFamily: "inherit", background: "#fff", outline: "none", cursor: "pointer" },
    btnPrimary: { padding: "10px 20px", borderRadius: 8, border: "none", background: "#0F172A", color: "#fff", fontSize: 13, fontWeight: 600, cursor: "pointer", display: "inline-flex", alignItems: "center", gap: 6, fontFamily: "inherit" },
    btnSecondary: { padding: "10px 20px", borderRadius: 8, border: "1px solid #E2E8F0", background: "#fff", color: "#475569", fontSize: 13, fontWeight: 600, cursor: "pointer", fontFamily: "inherit" },
    btnTeal: { padding: "10px 20px", borderRadius: 8, border: "none", background: "#0D9488", color: "#fff", fontSize: 13, fontWeight: 600, cursor: "pointer", display: "inline-flex", alignItems: "center", gap: 6, fontFamily: "inherit" },
    th: { padding: "10px 14px", textAlign: "left", fontSize: 11, fontWeight: 600, color: "#94A3B8", letterSpacing: 0.8, textTransform: "uppercase", borderBottom: "1px solid #E2E8F0" },
    td: { padding: "14px", borderBottom: "1px solid #F1F5F9", fontSize: 13, verticalAlign: "middle" },
    link: { color: "#0D9488", cursor: "pointer", textDecoration: "none", fontWeight: 500, fontSize: 13 },
  };

  // ─── RENDER ───
  return (
    <div style={S.app}>
      {/* SIDEBAR */}
      <div style={S.sidebar}>
        <div style={{ padding: sidebarCollapsed ? "20px 12px" : "20px 20px", borderBottom: "1px solid rgba(255,255,255,0.08)" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <div style={{ width: 32, height: 32, borderRadius: 8, background: "#0D9488", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
              <Shield size={18} color="#fff" />
            </div>
            {!sidebarCollapsed && <div><div style={{ fontWeight: 700, fontSize: 15, letterSpacing: 0.5 }}>ACS</div><div style={{ fontSize: 9, color: "#94A3B8", letterSpacing: 0.5, textTransform: "uppercase" }}>Autonomous Compliance Sentinel</div></div>}
          </div>
        </div>
        <nav style={{ flex: 1, padding: "12px 8px" }}>
          {navItems.map(item => (
            <div key={item.id} onClick={() => { setPage(item.id); setSelectedProposal(null); setSubmissionSuccess(null); setShowNewProposal(false); }}
              style={{ display: "flex", alignItems: "center", gap: 10, padding: sidebarCollapsed ? "10px 14px" : "10px 14px", borderRadius: 8, cursor: "pointer", marginBottom: 2, background: page === item.id ? "rgba(13,148,136,0.15)" : "transparent", color: page === item.id ? "#5EEAD4" : "#94A3B8", transition: "all 0.15s", fontSize: 13, fontWeight: page === item.id ? 600 : 400, position: "relative" }}>
              <item.icon size={18} />
              {!sidebarCollapsed && <span>{item.label}</span>}
              {item.badge > 0 && <span style={{ position: sidebarCollapsed ? "absolute" : "static", top: sidebarCollapsed ? 4 : "auto", right: sidebarCollapsed ? 4 : "auto", marginLeft: sidebarCollapsed ? 0 : "auto", background: "#DC2626", color: "#fff", fontSize: 10, fontWeight: 700, borderRadius: 10, padding: "1px 6px", minWidth: 18, textAlign: "center" }}>{item.badge}</span>}
            </div>
          ))}
        </nav>
        <div style={{ padding: sidebarCollapsed ? "12px" : "16px 20px", borderTop: "1px solid rgba(255,255,255,0.08)" }}>
          <div onClick={() => setSidebarCollapsed(!sidebarCollapsed)} style={{ display: "flex", alignItems: "center", gap: 8, cursor: "pointer", color: "#64748B", fontSize: 12 }}>
            {sidebarCollapsed ? <ChevronRight size={16} /> : <><ChevronLeft size={16} /> <span>Collapse</span></>}
          </div>
          {!sidebarCollapsed && (
            <div style={{ display: "flex", alignItems: "center", gap: 10, marginTop: 16 }}>
              <div style={{ width: 32, height: 32, borderRadius: "50%", background: "#0D9488", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 13, fontWeight: 700, color: "#fff" }}>J</div>
              <div><div style={{ fontSize: 13, fontWeight: 600, color: "#fff" }}>Jetra</div><div style={{ fontSize: 10, color: "#64748B" }}>Compliance Officer</div></div>
            </div>
          )}
        </div>
      </div>

      {/* MAIN CONTENT */}
      <div style={S.main}>

        {/* ═══════ DASHBOARD ═══════ */}
        {page === "dashboard" && !submissionSuccess && (
          <div>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 24 }}>
              <div>
                <h1 style={{ fontSize: 26, fontWeight: 700, margin: 0, fontFamily: "'DM Serif Display', Georgia, serif" }}>Operational Overview</h1>
                <p style={{ color: "#64748B", fontSize: 13, margin: "4px 0 0" }}>Real-time compliance monitoring and proposal tracking</p>
              </div>
              <div style={{ display: "flex", gap: 8 }}>
                <button style={S.btnSecondary}><Filter size={14} /> Last 30 Days</button>
                <button style={S.btnPrimary} onClick={() => { setShowNewProposal(true); setPage("newproposal"); }}><Plus size={14} /> New Proposal</button>
              </div>
            </div>

            <div style={{ display: "flex", gap: 14, marginBottom: 20 }}>
              <KPICard label="Total Proposals" value={stats.total.toLocaleString()} change="+5% vs LY" changeType="up" icon={FileText} />
              <KPICard label="Flagged" value={stats.flagged} change="~2% improvement" changeType="down" icon={AlertTriangle} />
              <KPICard label="Cleared" value={stats.cleared.toLocaleString()} change="+8% yield" changeType="up" icon={Check} />
              <KPICard label="Pending" value={stats.pending} change="~0% no change" changeType="flat" icon={Clock} />
            </div>

            <div style={{ display: "flex", gap: 14, marginBottom: 20 }}>
              <div style={{ ...S.card, flex: 2 }}>
                <h3 style={{ fontSize: 15, fontWeight: 600, margin: "0 0 16px" }}>Compliance Trend</h3>
                <ResponsiveContainer width="100%" height={220}>
                  <LineChart data={trendData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" />
                    <XAxis dataKey="day" tick={{ fontSize: 11, fill: "#94A3B8" }} />
                    <YAxis tick={{ fontSize: 11, fill: "#94A3B8" }} />
                    <Tooltip contentStyle={{ borderRadius: 8, border: "1px solid #E2E8F0", fontSize: 12 }} />
                    <Legend wrapperStyle={{ fontSize: 12 }} />
                    <Line type="monotone" dataKey="Cleared" stroke="#16A34A" strokeWidth={2.5} dot={false} />
                    <Line type="monotone" dataKey="Flagged" stroke="#DC2626" strokeWidth={2.5} dot={false} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
              <div style={{ ...S.card, flex: 1 }}>
                <h3 style={{ fontSize: 15, fontWeight: 600, margin: "0 0 8px" }}>Category Breakdown</h3>
                <ResponsiveContainer width="100%" height={180}>
                  <PieChart>
                    <Pie data={catBreakdown} cx="50%" cy="50%" innerRadius={45} outerRadius={70} paddingAngle={3} dataKey="value">
                      {catBreakdown.map((_, i) => <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />)}
                    </Pie>
                    <Tooltip contentStyle={{ borderRadius: 8, fontSize: 12 }} />
                  </PieChart>
                </ResponsiveContainer>
                <div style={{ fontSize: 12 }}>
                  {catBreakdown.map((c, i) => (
                    <div key={c.name} style={{ display: "flex", justifyContent: "space-between", padding: "3px 0", alignItems: "center" }}>
                      <span style={{ display: "flex", alignItems: "center", gap: 6 }}>
                        <span style={{ width: 8, height: 8, borderRadius: "50%", background: PIE_COLORS[i % PIE_COLORS.length] }} />
                        <span style={{ color: "#475569", textTransform: "capitalize" }}>{c.name}</span>
                      </span>
                      <span style={{ fontWeight: 600 }}>{c.value}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div style={S.card}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
                <h3 style={{ fontSize: 15, fontWeight: 600, margin: 0 }}>Recent Activity</h3>
                <span style={S.link} onClick={() => setPage("audit")}>View All</span>
              </div>
              {auditLogs.slice(0, 5).map(log => (
                <div key={log.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "10px 0", borderBottom: "1px solid #F8FAFC" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                    <div style={{ width: 32, height: 32, borderRadius: 8, background: log.actorType === "ai" ? "#EFF6FF" : "#F0FDF4", display: "flex", alignItems: "center", justifyContent: "center" }}>
                      {log.actorType === "ai" ? <Shield size={15} color="#2563EB" /> : <Users size={15} color="#16A34A" />}
                    </div>
                    <div>
                      <div style={{ fontSize: 13, fontWeight: 500 }}><strong>{log.actor}</strong> — {log.target}</div>
                      <div style={{ fontSize: 11, color: "#94A3B8" }}>{log.detail}</div>
                    </div>
                  </div>
                  <div style={{ textAlign: "right" }}>
                    <div style={{ fontSize: 11, color: "#94A3B8" }}>{log.timestamp}</div>
                    <Badge status={log.status} />
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ═══════ NEW PROPOSAL ═══════ */}
        {page === "newproposal" && !submissionSuccess && (
          <div style={{ maxWidth: 700, margin: "0 auto" }}>
            <div style={{ fontSize: 11, color: "#94A3B8", marginBottom: 8 }}>Proposals &rsaquo; New Submission</div>
            <h1 style={{ fontSize: 24, fontWeight: 700, margin: "0 0 4px", fontFamily: "'DM Serif Display', Georgia, serif" }}>New Proposal Submission</h1>
            <p style={{ color: "#64748B", fontSize: 13, margin: "0 0 24px" }}>Submit your documentation for automated regulatory compliance screening.</p>
            <div style={S.card}>
              <div style={{ display: "flex", gap: 14, marginBottom: 16 }}>
                <div style={{ flex: 2 }}>
                  <label style={{ fontSize: 12, fontWeight: 600, color: "#475569", display: "block", marginBottom: 6 }}>Proposal Title</label>
                  <input style={S.input} placeholder="e.g. Q4 Regional Expansion Strategy" value={newTitle} onChange={e => setNewTitle(e.target.value)} />
                </div>
                <div style={{ flex: 1 }}>
                  <label style={{ fontSize: 12, fontWeight: 600, color: "#475569", display: "block", marginBottom: 6 }}>Department</label>
                  <select style={{ ...S.select, width: "100%" }} value={newTeam} onChange={e => setNewTeam(e.target.value)}>
                    {TEAMS.map(t => <option key={t}>{t}</option>)}
                  </select>
                </div>
              </div>
              <div style={{ marginBottom: 16 }}>
                <label style={{ fontSize: 12, fontWeight: 600, color: "#475569", display: "block", marginBottom: 6 }}>Proposal Description</label>
                <textarea style={{ ...S.input, minHeight: 120, resize: "vertical" }} placeholder="Provide a detailed overview of the proposal, objectives, and potential impact..." value={newDesc} onChange={e => setNewDesc(e.target.value)} />
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 20 }}>
                <span style={{ fontSize: 11, color: "#94A3B8" }}>Submissions are processed within 2-5 minutes.</span>
                <div style={{ display: "flex", gap: 8 }}>
                  <button style={S.btnSecondary} onClick={() => { setPage("proposals"); setShowNewProposal(false); }}>Cancel</button>
                  <button style={S.btnTeal} onClick={submitProposal} disabled={!newTitle.trim() || !newDesc.trim()}>
                    <Shield size={14} /> Submit for Compliance Check
                  </button>
                </div>
              </div>
            </div>
            <div style={{ display: "flex", gap: 14, marginTop: 16 }}>
              {[{icon: Shield, title: "AI Validation", desc: "Checks against 40+ regulatory frameworks instantly."}, {icon: Activity, title: "Audit Ready", desc: "Every submission generates an immutable audit log trail."}, {icon: Clock, title: "Fast-Track", desc: "Urgent proposals can be flagged after initial screening."}].map(f => (
                <div key={f.title} style={{ ...S.card, flex: 1, display: "flex", alignItems: "flex-start", gap: 12 }}>
                  <div style={{ width: 36, height: 36, borderRadius: 8, background: "#F0FDFA", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                    <f.icon size={18} color="#0D9488" />
                  </div>
                  <div><div style={{ fontSize: 13, fontWeight: 600, marginBottom: 2 }}>{f.title}</div><div style={{ fontSize: 11, color: "#94A3B8" }}>{f.desc}</div></div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ═══════ SUBMISSION SUCCESS ═══════ */}
        {submissionSuccess && (
          <div style={{ maxWidth: 560, margin: "60px auto", textAlign: "center" }}>
            <div style={{ width: 72, height: 72, borderRadius: "50%", background: "linear-gradient(135deg, #0D9488, #5EEAD4)", margin: "0 auto 20px", display: "flex", alignItems: "center", justifyContent: "center", boxShadow: "0 8px 30px rgba(13,148,136,0.25)" }}>
              <Check size={36} color="#fff" />
            </div>
            <h2 style={{ fontSize: 24, fontWeight: 700, margin: "0 0 8px", fontFamily: "'DM Serif Display', Georgia, serif" }}>Submission Successful</h2>
            <p style={{ color: "#64748B", fontSize: 14 }}>Your proposal <strong>"{submissionSuccess.title}"</strong> has been submitted for AI compliance screening.</p>
            <div style={{ ...S.card, textAlign: "left", margin: "24px 0" }}>
              <div style={{ fontSize: 11, fontWeight: 600, color: "#94A3B8", letterSpacing: 0.8, textTransform: "uppercase", marginBottom: 12 }}>Proposal Summary</div>
              <div style={{ display: "flex", gap: 40 }}>
                <div><div style={{ fontSize: 11, color: "#94A3B8" }}>Proposal ID</div><div style={{ fontSize: 14, fontWeight: 600 }}>{submissionSuccess.id}</div></div>
                <div><div style={{ fontSize: 11, color: "#94A3B8" }}>Submission Date</div><div style={{ fontSize: 14, fontWeight: 600 }}>{submissionSuccess.date}</div></div>
                <div><div style={{ fontSize: 11, color: "#94A3B8" }}>Department</div><div style={{ fontSize: 14, fontWeight: 600 }}>{submissionSuccess.team}</div></div>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 16, padding: "10px 14px", background: "#F8FAFC", borderRadius: 8 }}>
                <Clock size={14} color="#64748B" />
                <span style={{ fontSize: 12, color: "#64748B" }}>AI analysis complete. Result: <Badge status={submissionSuccess.status} /> with {submissionSuccess.confidence}% confidence.</span>
              </div>
            </div>
            <div style={{ display: "flex", gap: 10, justifyContent: "center" }}>
              <button style={S.btnTeal} onClick={() => { setSelectedProposal(submissionSuccess); setSubmissionSuccess(null); setPage("detail"); }}>
                <Eye size={14} /> View Proposal Status
              </button>
              <button style={S.btnSecondary} onClick={() => { setSubmissionSuccess(null); setPage("dashboard"); }}>
                <Home size={14} /> Return to Dashboard
              </button>
            </div>
          </div>
        )}

        {/* ═══════ PROPOSAL LIST ═══════ */}
        {page === "proposals" && !selectedProposal && (
          <div>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 20 }}>
              <div>
                <h1 style={{ fontSize: 24, fontWeight: 700, margin: 0, fontFamily: "'DM Serif Display', Georgia, serif" }}>Proposal List View</h1>
                <p style={{ color: "#64748B", fontSize: 12, margin: "2px 0 0" }}>Section 6.2: Autonomous Compliance Evaluation Management</p>
              </div>
              <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
                {[{ label: "Total", val: stats.total, color: "#0F172A" }, { label: "Flagged", val: stats.flagged, color: "#DC2626" }, { label: "Cleared", val: stats.cleared, color: "#16A34A" }].map(s => (
                  <div key={s.label} style={{ textAlign: "center", padding: "8px 16px", border: "1px solid #E2E8F0", borderRadius: 8, background: "#fff", minWidth: 70 }}>
                    <div style={{ fontSize: 10, fontWeight: 600, color: "#94A3B8", textTransform: "uppercase" }}>{s.label}</div>
                    <div style={{ fontSize: 20, fontWeight: 700, color: s.color }}>{s.val.toLocaleString()}</div>
                  </div>
                ))}
                <button style={S.btnPrimary} onClick={() => setPage("newproposal")}><Plus size={14} /> New Proposal</button>
              </div>
            </div>

            <div style={{ ...S.card, padding: "12px 16px", display: "flex", gap: 10, alignItems: "center", marginBottom: 16 }}>
              <div style={{ flex: 1, position: "relative" }}>
                <Search size={16} style={{ position: "absolute", left: 12, top: "50%", transform: "translateY(-50%)", color: "#94A3B8" }} />
                <input style={{ ...S.input, paddingLeft: 36 }} placeholder="Search Proposal ID, Title, or Submitter..." value={searchTerm} onChange={e => setSearchTerm(e.target.value)} />
              </div>
              <select style={S.select} value={statusFilter} onChange={e => setStatusFilter(e.target.value)}>
                <option value="All">Status: All</option>
                <option value="FLAGGED">Flagged</option>
                <option value="CLEARED">Cleared</option>
              </select>
              <select style={S.select} value={categoryFilter} onChange={e => setCategoryFilter(e.target.value)}>
                <option value="All">Category: All</option>
                {[...new Set(proposals.map(p => p.category).filter(Boolean))].map(c => <option key={c} value={c}>{c.replace(/_/g," ")}</option>)}
              </select>
            </div>

            <div style={S.card}>
              <table style={{ width: "100%", borderCollapse: "collapse" }}>
                <thead>
                  <tr>{["Proposal ID","Title","Submission Date","AI Status","Confidence","Category Flags","Actions"].map(h => <th key={h} style={S.th}>{h}</th>)}</tr>
                </thead>
                <tbody>
                  {filteredProposals.slice(0, 15).map(p => (
                    <tr key={p.id} style={{ cursor: "pointer" }} onClick={() => { setSelectedProposal(p); setPage("detail"); }}>
                      <td style={{ ...S.td, fontWeight: 600, color: "#0D9488" }}>{p.id}</td>
                      <td style={S.td}><div style={{ fontWeight: 500 }}>{p.title}</div><div style={{ fontSize: 11, color: "#94A3B8" }}>{p.team}</div></td>
                      <td style={{ ...S.td, color: "#64748B" }}>{p.date}</td>
                      <td style={S.td}><Badge status={p.status} /></td>
                      <td style={S.td}><ConfidenceBar value={p.confidence} /></td>
                      <td style={S.td}>
                        {p.violations?.slice(0, 2).map(v => (
                          <span key={v.id} style={{ display: "inline-block", padding: "2px 8px", borderRadius: 4, background: "#F1F5F9", fontSize: 10, fontWeight: 600, color: "#475569", marginRight: 4, marginBottom: 2 }}>{v.regulation}</span>
                        ))}
                        {!p.violations?.length && <span style={{ fontSize: 11, color: "#94A3B8" }}>—</span>}
                      </td>
                      <td style={S.td}><span style={S.link}>{p.status === "FLAGGED" ? "Review Flags" : "View Details"}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "12px 0 0", fontSize: 12, color: "#94A3B8" }}>
                <span>Showing {Math.min(15, filteredProposals.length)} of {filteredProposals.length} entries</span>
              </div>
            </div>

            <div style={{ display: "flex", gap: 14, marginTop: 16 }}>
              {[{icon: Shield, title: "AI Engine Status", desc: "Version 4.2.0-stable. Average latency: 142ms.", color: "#2563EB", bg: "#EFF6FF"}, {icon: Activity, title: "Pipeline Active", desc: `${stats.total} proposals analyzed this period.`, color: "#16A34A", bg: "#F0FDF4"}, {icon: AlertTriangle, title: "Review Queue", desc: `${stats.pending} flagged proposals require manual review.`, color: "#D97706", bg: "#FFFBEB"}].map(c => (
                <div key={c.title} style={{ ...S.card, flex: 1, display: "flex", alignItems: "flex-start", gap: 12 }}>
                  <div style={{ width: 40, height: 40, borderRadius: 10, background: c.bg, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                    <c.icon size={20} color={c.color} />
                  </div>
                  <div><div style={{ fontSize: 13, fontWeight: 600 }}>{c.title}</div><div style={{ fontSize: 11, color: "#94A3B8" }}>{c.desc}</div></div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ═══════ PROPOSAL DETAIL ═══════ */}
        {page === "detail" && selectedProposal && <ProposalDetail proposal={selectedProposal} S={S} onBack={() => { setSelectedProposal(null); setPage("proposals"); }} onSubmitReview={submitReview} setPage={setPage} />}

        {/* ═══════ REVIEW QUEUE ═══════ */}
        {page === "queue" && (
          <div>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20 }}>
              <h1 style={{ fontSize: 24, fontWeight: 700, margin: 0, fontFamily: "'DM Serif Display', Georgia, serif" }}>Review Queue</h1>
              <div style={{ display: "flex", gap: 8 }}>
                <select style={S.select}><option>Severity</option></select>
                <select style={S.select}><option>Confidence</option></select>
              </div>
            </div>
            <div style={{ display: "flex", gap: 14, marginBottom: 20 }}>
              <KPICard label="Pending Items" value={reviewQueue.length} change="+12% from yesterday" changeType="up" icon={FileText} />
              <KPICard label="Avg. Review Time" value="4m 12s" change="~18s improvement" changeType="down" icon={Clock} />
              <KPICard label="Processed Today" value={proposals.filter(p => p.reviewStatus !== "pending" && p.reviewStatus !== "none").length} icon={Check} />
            </div>
            <div style={{ marginBottom: 12, fontSize: 14, fontWeight: 600, color: "#DC2626", display: "flex", alignItems: "center", gap: 6 }}>
              <AlertTriangle size={16} /> Immediate Review Required
            </div>
            {reviewQueue.length === 0 && <div style={{ ...S.card, textAlign: "center", padding: 40, color: "#94A3B8" }}>No proposals pending review. All caught up!</div>}
            {reviewQueue.map(p => (
              <div key={p.id} style={{ ...S.card, display: "flex", justifyContent: "space-between", alignItems: "center", borderLeft: `4px solid ${p.confidence >= 80 ? "#DC2626" : p.confidence >= 60 ? "#D97706" : "#F59E0B"}`, cursor: "pointer" }}
                onClick={() => { setSelectedProposal(p); setPage("detail"); }}>
                <div style={{ flex: 1 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 4 }}>
                    <span style={{ fontSize: 15, fontWeight: 600 }}>{p.title}</span>
                    <Badge status={p.confidence >= 80 ? "FLAGGED" : "PENDING"} />
                  </div>
                  <div style={{ display: "flex", gap: 6 }}>
                    {p.violations?.slice(0, 2).map(v => <span key={v.id} style={{ padding: "2px 8px", borderRadius: 4, background: "#F1F5F9", fontSize: 10, fontWeight: 500, color: "#475569" }}>{v.regulation}: {v.id}</span>)}
                  </div>
                </div>
                <div style={{ display: "flex", gap: 24, alignItems: "center" }}>
                  <div style={{ textAlign: "center" }}><div style={{ fontSize: 10, color: "#94A3B8", textTransform: "uppercase" }}>Confidence</div><ConfidenceBar value={p.confidence} width={60} /></div>
                  <div style={{ textAlign: "center" }}><div style={{ fontSize: 10, color: "#94A3B8", textTransform: "uppercase" }}>Team</div><div style={{ fontSize: 12, fontWeight: 500 }}>{p.team}</div></div>
                  <button style={S.btnPrimary}>Review Now <ChevronRight size={14} /></button>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* ═══════ POLICY LIBRARY ═══════ */}
        {page === "library" && (
          <div style={{ display: "flex", gap: 20 }}>
            <div style={{ width: 200, flexShrink: 0 }}>
              <div style={{ fontSize: 10, fontWeight: 600, color: "#94A3B8", letterSpacing: 0.8, textTransform: "uppercase", marginBottom: 8 }}>Categories</div>
              {["All","AI Ethics","Data Privacy","Internal Compliance"].map(c => (
                <div key={c} onClick={() => setPolicyCatFilter(c)}
                  style={{ padding: "8px 12px", borderRadius: 8, cursor: "pointer", fontSize: 13, marginBottom: 2, background: policyCatFilter === c ? "rgba(13,148,136,0.1)" : "transparent", color: policyCatFilter === c ? "#0D9488" : "#475569", fontWeight: policyCatFilter === c ? 600 : 400 }}>
                  {c} {c !== "All" && <span style={{ float: "right", fontSize: 11, color: "#94A3B8" }}>{allPolicies.filter(p => p.category === c).length}</span>}
                </div>
              ))}
              <div style={{ marginTop: 24, padding: 14, background: "#FFFBEB", borderRadius: 8, fontSize: 11 }}>
                <div style={{ fontWeight: 600, color: "#92400E", marginBottom: 4 }}>Documentation</div>
                <div style={{ color: "#A16207" }}>Refer to Section 6.4 for Autonomous Governance Framework standards.</div>
              </div>
            </div>
            <div style={{ flex: 1 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 20 }}>
                <div>
                  <h1 style={{ fontSize: 24, fontWeight: 700, margin: 0, fontFamily: "'DM Serif Display', Georgia, serif" }}>Policy Library</h1>
                  <p style={{ color: "#64748B", fontSize: 12, margin: "2px 0 0" }}>Browse and manage organizational compliance guidelines.</p>
                </div>
                <button style={S.btnTeal}><Plus size={14} /> Create New Policy</button>
              </div>
              <div style={{ display: "flex", gap: 10, marginBottom: 16 }}>
                <div style={{ flex: 1, position: "relative" }}>
                  <Search size={16} style={{ position: "absolute", left: 12, top: "50%", transform: "translateY(-50%)", color: "#94A3B8" }} />
                  <input style={{ ...S.input, paddingLeft: 36 }} placeholder="Search policies..." value={policySearch} onChange={e => setPolicySearch(e.target.value)} />
                </div>
              </div>
              {policySearch && <div style={{ fontSize: 13, color: "#64748B", marginBottom: 12 }}>Showing {filteredPolicies.length} results for "{policySearch}"</div>}
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))", gap: 14 }}>
                {filteredPolicies.map(p => {
                  const catColors = { "AI Ethics": { bg: "#DBEAFE", text: "#1E40AF" }, "Data Privacy": { bg: "#FEF3C7", text: "#92400E" }, "Internal Compliance": { bg: "#FEE2E2", text: "#991B1B" } };
                  const cc = catColors[p.category] || catColors["AI Ethics"];
                  return (
                    <div key={p.id} style={{ ...S.card, borderTop: `3px solid ${cc.text}`, padding: 18 }}>
                      <span style={{ display: "inline-block", padding: "2px 10px", borderRadius: 4, background: cc.bg, color: cc.text, fontSize: 10, fontWeight: 700, marginBottom: 10, textTransform: "uppercase" }}>{p.category}</span>
                      <h3 style={{ fontSize: 14, fontWeight: 600, margin: "0 0 6px" }}>{p.title}</h3>
                      <p style={{ fontSize: 12, color: "#64748B", margin: "0 0 10px", lineHeight: 1.4 }}>
                        {p.article && <span style={{ fontWeight: 600 }}>{p.article}:</span>} Keywords: {p.keywords.slice(0, 3).join(", ")}...
                      </p>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                        <span style={{ fontSize: 11, color: "#94A3B8" }}>Severity: <span style={{ fontWeight: 600, color: p.severity === "critical" ? "#DC2626" : p.severity === "high" ? "#D97706" : "#64748B", textTransform: "uppercase" }}>{p.severity}</span></span>
                        <span style={S.link}>View Details <ChevronRight size={12} /></span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* ═══════ AUDIT LOG ═══════ */}
        {page === "audit" && (
          <div>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 20 }}>
              <div>
                <div style={{ fontSize: 10, fontWeight: 600, color: "#94A3B8", letterSpacing: 1, textTransform: "uppercase", marginBottom: 4 }}>Compliance Monitoring</div>
                <h1 style={{ fontSize: 24, fontWeight: 700, margin: 0, fontFamily: "'DM Serif Display', Georgia, serif" }}>Audit Log</h1>
                <p style={{ color: "#64748B", fontSize: 12, margin: "2px 0 0" }}>Chronological timeline of AI and Human compliance events.</p>
              </div>
              <button style={S.btnPrimary}><Download size={14} /> Export CSV</button>
            </div>

            <div style={{ display: "flex", gap: 10, marginBottom: 16, alignItems: "center" }}>
              <span style={{ fontSize: 12, color: "#64748B", display: "flex", alignItems: "center", gap: 4 }}><Filter size={14} /> Filters:</span>
              <select style={S.select} value={auditActionFilter} onChange={e => setAuditActionFilter(e.target.value)}>
                <option value="All">Action: All Types</option>
                <option value="ASSESSMENT">Assessment</option>
                <option value="REVIEW">Review</option>
                <option value="OVERRIDE">Override</option>
              </select>
              <span style={{ marginLeft: "auto", fontSize: 12, color: "#94A3B8" }}>Showing {filteredLogs.length} events</span>
            </div>

            <div style={S.card}>
              <table style={{ width: "100%", borderCollapse: "collapse" }}>
                <thead>
                  <tr>{["Timestamp","Actor","Action Type","Target Proposal","Status"].map(h => <th key={h} style={S.th}>{h}</th>)}</tr>
                </thead>
                <tbody>
                  {filteredLogs.slice(0, 20).map(log => (
                    <tr key={log.id}>
                      <td style={{ ...S.td, color: "#64748B", fontFamily: "'JetBrains Mono', monospace", fontSize: 12 }}>{log.timestamp}</td>
                      <td style={S.td}>
                        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                          <div style={{ width: 24, height: 24, borderRadius: "50%", background: log.actorType === "ai" ? "#EFF6FF" : "#FEF3C7", display: "flex", alignItems: "center", justifyContent: "center" }}>
                            {log.actorType === "ai" ? <Shield size={12} color="#2563EB" /> : <Users size={12} color="#D97706" />}
                          </div>
                          <span style={{ fontSize: 13 }}>{log.actor}</span>
                        </div>
                      </td>
                      <td style={S.td}><span style={{ padding: "3px 10px", borderRadius: 4, fontSize: 11, fontWeight: 600, color: log.action === "ASSESSMENT" ? "#2563EB" : log.action === "OVERRIDE" ? "#DC2626" : "#16A34A", background: log.action === "ASSESSMENT" ? "#EFF6FF" : log.action === "OVERRIDE" ? "#FEE2E2" : "#F0FDF4" }}>{log.action}</span></td>
                      <td style={{ ...S.td, fontFamily: "'JetBrains Mono', monospace", fontSize: 12, color: "#475569" }}>{log.target}</td>
                      <td style={S.td}><Badge status={log.status} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "12px 0 0", fontSize: 12, color: "#94A3B8" }}>
                <span>Rows per page: 20</span>
                <span>{Math.min(20, filteredLogs.length)} of {filteredLogs.length}</span>
              </div>
            </div>

            <div style={{ display: "flex", gap: 14, marginTop: 16 }}>
              <KPICard label="AI Assessments" value={auditLogs.filter(l => l.action === "ASSESSMENT").length.toLocaleString()} change="+12% vs last month" changeType="up" icon={Shield} />
              <KPICard label="Human Overrides" value={auditLogs.filter(l => l.action === "OVERRIDE").length} change="+5% vs last month" changeType="up" icon={Users} />
              <KPICard label="Avg Response Time" value="1.4s" change="0.2s improvement" changeType="down" icon={Clock} />
            </div>
            <div style={{ textAlign: "center", fontSize: 11, color: "#94A3B8", marginTop: 20, padding: 12, borderTop: "1px solid #E2E8F0" }}>
              ACS Compliance Sentinel. All events are cryptographically hashed and immutable.
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════
// PROPOSAL DETAIL (Separate component for clarity)
// ═══════════════════════════════════════════════════════════════

function ProposalDetail({ proposal, S, onBack, onSubmitReview, setPage }) {
  const [decision, setDecision] = useState("");
  const [comment, setComment] = useState("");
  const [override, setOverride] = useState(false);
  const p = proposal;

  return (
    <div>
      <div style={{ fontSize: 12, color: "#94A3B8", marginBottom: 8, display: "flex", alignItems: "center", gap: 6 }}>
        <span style={{ cursor: "pointer", color: "#0D9488" }} onClick={onBack}>Compliance Dashboard</span> <ChevronRight size={12} /> <span>{p.id}</span>
      </div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 20 }}>
        <div>
          <h1 style={{ fontSize: 22, fontWeight: 700, margin: "0 0 4px", fontFamily: "'DM Serif Display', Georgia, serif" }}>{p.id}: {p.title}</h1>
          <p style={{ color: "#64748B", fontSize: 13, margin: 0 }}>Submitted by {p.team} Dept &middot; {p.owner} &middot; {p.date}</p>
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          <button style={S.btnSecondary}><Download size={14} /> Export Report</button>
          <button style={S.btnTeal}><BookOpen size={14} /> Review Policy</button>
        </div>
      </div>

      <div style={{ display: "flex", gap: 20, alignItems: "flex-start" }}>
        {/* LEFT PANEL */}
        <div style={{ flex: 3 }}>
          <div style={S.card}>
            <h3 style={{ fontSize: 14, fontWeight: 600, margin: "0 0 10px", display: "flex", alignItems: "center", gap: 8 }}><FileText size={16} /> Proposal Text</h3>
            <div style={{ background: "#F8FAFC", borderRadius: 8, padding: 16, fontSize: 13, lineHeight: 1.7, color: "#334155", borderLeft: "3px solid #E2E8F0", fontStyle: "italic" }}>
              "{p.description}"
            </div>
          </div>

          <div style={S.card}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
              <h3 style={{ fontSize: 14, fontWeight: 600, margin: 0, display: "flex", alignItems: "center", gap: 8 }}><Shield size={16} /> AI Compliance Verdict</h3>
              <Badge status={p.status} size="lg" />
            </div>
            <div style={{ display: "flex", gap: 20, marginBottom: 20 }}>
              {[{ label: "Ethics", val: p.scores.ethics }, { label: "Privacy", val: p.scores.privacy }, { label: "Policy Alignment", val: p.scores.policy }].map(s => {
                const barColor = p.status === "CLEARED"
                  ? (s.val >= 60 ? "#16A34A" : s.val >= 40 ? "#D97706" : "#DC2626")
                  : (s.val >= 70 ? "#DC2626" : s.val >= 40 ? "#D97706" : "#16A34A");
                return (
                <div key={s.label} style={{ flex: 1 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, marginBottom: 4 }}>
                    <span style={{ fontWeight: 600, color: "#475569", textTransform: "uppercase", fontSize: 11 }}>{s.label}</span>
                    <span style={{ fontWeight: 600, color: barColor }}>{s.val}%</span>
                  </div>
                  <div style={{ height: 8, background: "#E2E8F0", borderRadius: 4, overflow: "hidden" }}>
                    <div style={{ width: `${s.val}%`, height: "100%", borderRadius: 4, background: barColor, transition: "width 0.6s ease" }} />
                  </div>
                </div>
                );
              })}
            </div>

            {p.violations.length > 0 && (
              <>
                <div style={{ fontSize: 11, fontWeight: 600, color: "#94A3B8", letterSpacing: 0.8, textTransform: "uppercase", marginBottom: 8 }}>Triggered Policies</div>
                {p.violations.slice(0, 4).map(v => (
                  <div key={v.id + v.matched_keyword} style={{ display: "flex", alignItems: "flex-start", gap: 10, padding: "10px 14px", marginBottom: 6, background: v.severity === "critical" ? "#FEF2F2" : "#FFFBEB", borderRadius: 8, borderLeft: `3px solid ${v.severity === "critical" ? "#DC2626" : "#D97706"}` }}>
                    <AlertTriangle size={16} style={{ color: v.severity === "critical" ? "#DC2626" : "#D97706", marginTop: 2, flexShrink: 0 }} />
                    <div>
                      <div style={{ fontSize: 13, fontWeight: 600 }}>{v.regulation} {v.article}: {v.title}</div>
                      <div style={{ fontSize: 11, color: "#64748B" }}>Matched keyword: "{v.matched_keyword}" &middot; Severity: {v.severity}</div>
                    </div>
                  </div>
                ))}
              </>
            )}

            {p.shap.length > 0 && (
              <>
                <div style={{ fontSize: 11, fontWeight: 600, color: "#94A3B8", letterSpacing: 0.8, textTransform: "uppercase", marginTop: 20, marginBottom: 12 }}>SHAP Feature Explanation</div>
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: 10, color: "#94A3B8", marginBottom: 4 }}>
                  <span>Feature</span>
                  <span>XAI Model Interpretability</span>
                </div>
                {p.shap.map((f, i) => (
                  <div key={i} style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 6, fontSize: 12 }}>
                    <span style={{ width: 120, color: "#475569", flexShrink: 0, fontFamily: "'JetBrains Mono', monospace", fontSize: 11 }}>{f.feature}</span>
                    <div style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: f.value < 0 ? "flex-start" : "flex-start" }}>
                      <div style={{ width: `${Math.min(100, Math.abs(f.value) * 110)}%`, height: 14, borderRadius: 3, background: f.value < 0 ? "#FCA5A5" : "#6EE7B7" }} />
                    </div>
                    <span style={{ fontWeight: 600, fontSize: 11, color: f.value < 0 ? "#DC2626" : "#16A34A", minWidth: 40, textAlign: "right", fontFamily: "'JetBrains Mono', monospace" }}>{f.value > 0 ? "+" : ""}{f.value.toFixed(2)}</span>
                  </div>
                ))}
              </>
            )}
          </div>
        </div>

        {/* RIGHT PANEL — Human Review */}
        <div style={{ flex: 2, minWidth: 300 }}>
          <div style={S.card}>
            <h3 style={{ fontSize: 14, fontWeight: 600, margin: "0 0 16px", display: "flex", alignItems: "center", gap: 8 }}><Users size={16} /> Human Review Panel</h3>

            {p.reviewStatus !== "none" && p.reviewStatus !== "pending" ? (
              <div>
                <div style={{ padding: 16, background: p.reviewStatus === "approved" ? "#F0FDF4" : "#FEF2F2", borderRadius: 8, marginBottom: 12 }}>
                  <div style={{ fontSize: 13, fontWeight: 600, color: p.reviewStatus === "approved" ? "#16A34A" : "#DC2626", marginBottom: 4 }}>
                    {p.reviewStatus === "approved" ? "Approved" : "Rejected"} by {p.reviewer}
                  </div>
                  {p.overridden && <Badge status="MANUAL OVERRIDE" />}
                  <div style={{ fontSize: 12, color: "#64748B", marginTop: 6 }}>{p.reviewComment}</div>
                </div>
              </div>
            ) : (
              <>
                <label style={{ fontSize: 12, fontWeight: 600, color: "#475569", display: "block", marginBottom: 6 }}>Assigned Compliance Officer</label>
                <select style={{ ...S.select, width: "100%", marginBottom: 16 }}>
                  {REVIEWERS.map(r => <option key={r}>{r} (Lead Auditor)</option>)}
                </select>

                <label style={{ fontSize: 12, fontWeight: 600, color: "#475569", display: "block", marginBottom: 8 }}>Final Decision</label>
                {[{ val: "approved", label: "Approve Proposal", color: "#0F172A" }, { val: "rejected", label: "Reject Proposal", color: "#DC2626" }, { val: "escalated", label: "Escalate to Ethics Board", color: "#7C3AED" }].map(opt => (
                  <label key={opt.val} style={{ display: "flex", alignItems: "center", gap: 10, padding: "10px 14px", borderRadius: 8, cursor: "pointer", marginBottom: 4, border: `1px solid ${decision === opt.val ? "#0D9488" : "#E2E8F0"}`, background: decision === opt.val ? "#F0FDFA" : "#fff" }}>
                    <input type="radio" name="decision" value={opt.val} checked={decision === opt.val} onChange={e => setDecision(e.target.value)} style={{ accentColor: "#0D9488" }} />
                    <span style={{ fontSize: 13, fontWeight: 500, color: opt.color }}>{opt.label}</span>
                  </label>
                ))}

                <label style={{ fontSize: 12, fontWeight: 600, color: "#475569", display: "block", margin: "16px 0 6px" }}>Review Comments</label>
                <textarea style={{ ...S.input, minHeight: 80, resize: "vertical" }} placeholder="Provide justification for the review outcome..." value={comment} onChange={e => setComment(e.target.value)} />

                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", margin: "16px 0", padding: "10px 14px", background: "#F8FAFC", borderRadius: 8 }}>
                  <div>
                    <div style={{ fontSize: 13, fontWeight: 600 }}>Override AI Recommendation</div>
                    <div style={{ fontSize: 11, color: "#94A3B8" }}>Requires secondary approval</div>
                  </div>
                  <div onClick={() => setOverride(!override)} style={{ width: 44, height: 24, borderRadius: 12, background: override ? "#0D9488" : "#CBD5E1", cursor: "pointer", position: "relative", transition: "background 0.2s" }}>
                    <div style={{ width: 20, height: 20, borderRadius: "50%", background: "#fff", position: "absolute", top: 2, left: override ? 22 : 2, transition: "left 0.2s", boxShadow: "0 1px 3px rgba(0,0,0,0.2)" }} />
                  </div>
                </div>

                <button style={{ ...S.btnPrimary, width: "100%", justifyContent: "center", padding: "12px 20px", fontSize: 14, marginTop: 8, opacity: decision ? 1 : 0.5 }}
                  onClick={() => decision && onSubmitReview(p.id, decision, comment, override)} disabled={!decision}>
                  Submit Final Review
                </button>
              </>
            )}
          </div>

          <div style={{ ...S.card, background: "#F8FAFC", borderColor: "#E2E8F0" }}>
            <div style={{ display: "flex", alignItems: "flex-start", gap: 8, fontSize: 12, color: "#64748B" }}>
              <AlertTriangle size={16} style={{ color: "#D97706", flexShrink: 0, marginTop: 1 }} />
              <span>Human review is required when AI confidence is below 85% or high-risk policies (Privacy, Ethics) are triggered. Refer to <strong>Section 6.3</strong> of the Manual for escalation protocols.</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

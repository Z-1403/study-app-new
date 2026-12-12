(function (global) {
  "use strict";
  const App = (global.StudyApp = global.StudyApp || {});

  App.STORE_KEY = "study_ipados26_v8";
  App.DIAL_C = 2 * Math.PI * 114;
  App.BO_C = 2 * Math.PI * 132;

  App.THEME_NAMES = {
    liquid: "Liquid Glass",
    midnight: "Midnight Glass",
    graphite: "Graphite",
    paper: "Paper"
  };

  App.THEME_COLORS = {
    liquid: "#92C7F5",
    midnight: "#070B18",
    graphite: "#141518",
    paper: "#F5F3EE"
  };

  App.SUBJECTS = [
    { id: "math", name: "Math", color: "#007AFF" },
    { id: "physics", name: "Physics", color: "#5856D6" },
    { id: "chemistry", name: "Chemistry", color: "#0D9488" },
    { id: "biology", name: "Biology", color: "#16A34A" },
    { id: "english", name: "English", color: "#0EA5E9" },
    { id: "english_lit", name: "English Lit", color: "#AF52DE" },
    { id: "cs", name: "Computer Science", color: "#00B4D8" },
    { id: "dt", name: "DT", color: "#EC4899" },
    { id: "chinese", name: "Chinese", color: "#EF4444" },
    { id: "business", name: "Business", color: "#D97706" },
    { id: "other", name: "Other", color: "#64748B" }
  ];

  App.TEMPLATES = {
    stem: [
      {
        subjectId: "math",
        minutes: 60,
        autoBreak: true,
        target: "Calculus Past Paper — Integration",
        details: "Complete Q1–Q6 timed without notes",
        checkpoints: [{ text: "Formula review", done: false }, { text: "Complete Q1–Q6", done: false }]
      },
      {
        subjectId: "physics",
        minutes: 45,
        autoBreak: true,
        target: "Mechanics & Momentum Review",
        details: "Worked examples & free-body diagrams",
        checkpoints: [{ text: "Impulse equations", done: false }]
      },
      {
        subjectId: "english_lit",
        minutes: 30,
        autoBreak: false,
        target: "Essay Plan & Quotes",
        details: "Key themes & literary devices",
        checkpoints: []
      }
    ],
    exam: [
      { subjectId: "chemistry", minutes: 60, autoBreak: true, target: "Organic Reaction Mechanisms", details: "Paper 2 structured questions", checkpoints: [] },
      { subjectId: "biology", minutes: 45, autoBreak: true, target: "Cellular Respiration & ATP", details: "Mark scheme keywords", checkpoints: [] },
      { subjectId: "cs", minutes: 45, autoBreak: false, target: "Algorithms & Big-O Practice", details: "Sorting & trees", checkpoints: [] }
    ],
    humanities: [
      { subjectId: "english", minutes: 45, autoBreak: true, target: "Timed Unseen Passage Analysis", details: "Structure, tone & evidence", checkpoints: [] },
      { subjectId: "business", minutes: 45, autoBreak: true, target: "12-Mark Case Study Evaluation", details: "Finance & operations", checkpoints: [] },
      { subjectId: "chinese", minutes: 30, autoBreak: false, target: "20 Vocab Cards + Short Essay", details: "Idioms practice", checkpoints: [] }
    ],
    light: [
      { subjectId: "math", minutes: 25, autoBreak: true, target: "Quick Formula & Flashcard Drill", details: "Trigonometry identities", checkpoints: [] },
      { subjectId: "physics", minutes: 25, autoBreak: true, target: "Waves Summary Notes", details: "Key definitions", checkpoints: [] },
      { subjectId: "english_lit", minutes: 25, autoBreak: false, target: "Read Act 3 Annotations", details: "Highlight quotes", checkpoints: [] }
    ]
  };

  /* Pure Utility Helpers */
  App.uid = function () {
    return "b_" + Date.now() + "_" + Math.floor(Math.random() * 10000);
  };

  App.esc = function (s) {
    return String(s || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  };

  App.toKey = function (d) {
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  };

  App.todayKey = function () {
    return App.toKey(new Date());
  };

  App.shiftKey = function (k, delta) {
    const p = k.split("-");
    return App.toKey(new Date(parseInt(p[0], 10), parseInt(p[1], 10) - 1, parseInt(p[2], 10) + delta));
  };

  App.fmtClock = function (d, use24) {
    const h = d.getHours();
    const m = String(d.getMinutes()).padStart(2, "0");
    if (use24) return String(h).padStart(2, "0") + ":" + m;
    return (h % 12 || 12) + ":" + m + " " + (h >= 12 ? "PM" : "AM");
  };

  App.fmtMMSS = function (sec) {
    const s = Math.max(0, Math.ceil(sec));
    return String(Math.floor(s / 60)).padStart(2, "0") + ":" + String(s % 60).padStart(2, "0");
  };

  App.parseHHMM = function (hhmm) {
    const p = String(hhmm || "19:00").split(":");
    const d = new Date();
    d.setHours(parseInt(p[0], 10) || 0, parseInt(p[1], 10) || 0, 0, 0);
    return d;
  };

  App.subjMeta = function (id, custom) {
    const s = App.SUBJECTS.find(function (x) { return x.id === id; }) || App.SUBJECTS[App.SUBJECTS.length - 1];
    return {
      id: s.id,
      color: s.color,
      label: (s.id === "other" && custom && custom.trim()) ? custom.trim() : s.name
    };
  };

  App.calcPropBreak = function (mins) {
    const m = Math.max(5, Number(mins) || 45);
    if (m < 20) return 3;
    if (m <= 29) return 5;
    if (m <= 44) return 8;
    if (m <= 54) return 10;
    if (m <= 69) return 12;
    if (m <= 84) return 15;
    if (m <= 104) return 20;
    return 25;
  };

  App.effectiveBreak = function (b, isLast) {
    if (b.autoBreak === false) return 0;
    return isLast ? 0 : App.calcPropBreak(b.minutes);
  };

  App.cloneBlocks = function (arr) {
    return arr.map(function (b) {
      return {
        id: App.uid(),
        subjectId: b.subjectId || "math",
        customSubject: b.customSubject || "",
        minutes: Math.max(5, Math.min(180, Number(b.minutes) || 45)),
        autoBreak: b.autoBreak !== false,
        target: b.target || "",
        details: b.details || "",
        done: false,
        checkpoints: Array.isArray(b.checkpoints)
          ? b.checkpoints.map(function (c) { return { text: c.text, done: !!c.done }; })
          : []
      };
    });
  };
})(window);

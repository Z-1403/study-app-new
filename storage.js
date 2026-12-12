(function (global) {
  "use strict";
  const App = (global.StudyApp = global.StudyApp || {});
  const memStore = {};

  App.storage = {
    get: function (k) {
      try { return global.localStorage.getItem(k); }
      catch (e) { return Object.prototype.hasOwnProperty.call(memStore, k) ? memStore[k] : null; }
    },
    set: function (k, v) {
      memStore[k] = v;
      try { global.localStorage.setItem(k, v); } catch (e) {}
    }
  };

  App.decodeHashPlan = function () {
    try {
      const h = global.location.hash || "";
      if (!h.includes("plan=")) return null;
      const raw = h.split("plan=")[1].split("&")[0];
      const parsed = JSON.parse(decodeURIComponent(escape(atob(raw))));
      if (!parsed || !Array.isArray(parsed.b)) return null;
      return parsed.b.map(function (x) {
        return {
          id: App.uid(),
          subjectId: x.s || "math",
          customSubject: x.c || "",
          minutes: Math.max(5, Math.min(180, Number(x.m) || 45)),
          autoBreak: x.a !== 0,
          target: x.t || "",
          details: x.d || "",
          done: false,
          checkpoints: Array.isArray(x.k) ? x.k.map(function (t) { return { text: String(t), done: false }; }) : []
        };
      });
    } catch (e) {
      return null;
    }
  };

  App.copyText = function (txt) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(txt).catch(function () {});
      return;
    }
    try {
      const ta = document.createElement("textarea");
      ta.value = txt;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      document.body.removeChild(ta);
    } catch (e) {}
  };

  App.downloadFile = function (content, filename, mimeType) {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  };

  App.exportICS = function () {
    const tl = App.computeTimeline();
    const p = App.state.selectedDate.split("-");
    const y = parseInt(p[0], 10);
    const mo = parseInt(p[1], 10) - 1;
    const da = parseInt(p[2], 10);

    function stamp(ms) {
      const t = new Date(ms);
      const d = new Date(y, mo, da, t.getHours(), t.getMinutes(), 0, 0);
      return (
        d.getUTCFullYear() +
        String(d.getUTCMonth() + 1).padStart(2, "0") +
        String(d.getUTCDate()).padStart(2, "0") +
        "T" +
        String(d.getUTCHours()).padStart(2, "0") +
        String(d.getUTCMinutes()).padStart(2, "0") +
        "00Z"
      );
    }

    const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Study//iPadOS 26//EN"];
    tl.items.forEach(function (it, i) {
      const m = App.subjMeta(it.block.subjectId, it.block.customSubject);
      lines.push(
        "BEGIN:VEVENT",
        "UID:study-" + Date.now() + "-" + i + "@study.app",
        "DTSTART:" + stamp(it.start),
        "DTEND:" + stamp(it.end),
        "SUMMARY:" + m.label + " — " + (it.block.target || "Study"),
        "END:VEVENT"
      );
    });
    lines.push("END:VCALENDAR");

    App.downloadFile(lines.join("\r\n"), "study-" + App.state.selectedDate + ".ics", "text/calendar;charset=utf-8");
    App.toast("Exported .ICS calendar");
  };

  App.exportBackupJSON = function () {
    const data = JSON.stringify(App.serializeState(), null, 2);
    App.downloadFile(data, "study-backup-" + App.todayKey() + ".json", "application/json;charset=utf-8");
    App.toast("Backup .json exported");
  };

  App.importBackupJSON = function (file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = function () {
      try {
        const parsed = JSON.parse(String(reader.result || ""));
        if (!parsed || typeof parsed !== "object" || !parsed.schedules) {
          App.toast("Invalid backup file");
          return;
        }
        App.state.schedules = parsed.schedules;
        App.state.notesByDay = parsed.notesByDay || {};
        if (App.THEME_NAMES[parsed.theme]) App.state.theme = parsed.theme;
        if (parsed.density === "classic" || parsed.density === "clean") App.state.density = parsed.density;
        if (parsed.customTime) App.state.customTime = parsed.customTime;

        const blocks = App.currentBlocks();
        const first = blocks.find(function (b) { return !b.done; }) || blocks[0] || null;
        App.state.activeId = first ? first.id : null;
        App.state.phase = "focus";
        App.state.totalSec = (first ? first.minutes : 45) * 60;
        App.state.remSec = App.state.totalSec;
        App.persist();
        App.renderAll();
        App.toast("Backup restored");
      } catch (e) {
        App.toast("Could not read backup");
      }
    };
    reader.readAsText(file);
  };
})(window);

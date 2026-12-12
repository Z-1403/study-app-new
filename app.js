(function (global) {
  "use strict";
  const App = (global.StudyApp = global.StudyApp || {});

  let clockIdleT = null;
  let boIdleT = null;

  function wakeClock(ms) {
    if (App.state.mode !== "clock") return;
    document.body.classList.remove("clock-idle");
    clearTimeout(clockIdleT);
    clockIdleT = setTimeout(function () {
      if (App.state.mode === "clock") document.body.classList.add("clock-idle");
    }, ms || 3200);
  }

  function wakeBlackout() {
    if (App.state.mode !== "blackout") return;
    App.dom.boDock.classList.add("visible");
    clearTimeout(boIdleT);
    boIdleT = setTimeout(function () {
      App.dom.boDock.classList.remove("visible");
    }, 2200);
  }

  function closePopovers() {
    document.querySelectorAll(".popover.open").forEach(function (p) {
      p.classList.remove("open");
    });
  }

  function openComposer() {
    closePopovers();
    App.state.compOpen = true;
    App.renderComposer();
  }

  function closeComposer() {
    if (!App.state.compOpen) return;
    App.state.compOpen = false;
    App.renderComposer();
  }

  function setMode(m) {
    if (m === "blackout" && App.state.mode !== "blackout") {
      App.state.prevMode = App.state.mode;
    }
    App.state.mode = m;
    closePopovers();
    closeComposer();
    clearTimeout(clockIdleT);
    clearTimeout(boIdleT);
    document.body.classList.remove("clock-idle");
    App.dom.boDock.classList.remove("visible");
    App.renderChrome();
    if (m === "clock") wakeClock(3200);
    if (m === "blackout") wakeBlackout();
    if (m === "blackout" || m === "clock") {
      if (document.fullscreenEnabled && !document.fullscreenElement && document.documentElement.requestFullscreen) {
        document.documentElement.requestFullscreen().catch(function () {});
      }
    } else if (document.fullscreenElement && document.exitFullscreen) {
      document.exitFullscreen().catch(function () {});
    }
  }

  function startTimer() {
    if (App.state.running) return;
    if (App.state.remSec <= 0) App.state.remSec = App.state.totalSec;
    App.state.running = true;
    App.state.endTs = Date.now() + App.state.remSec * 1000;
    App.renderTimer();
  }

  function pauseTimer() {
    if (!App.state.running) return;
    App.state.remSec = Math.max(0, (App.state.endTs - Date.now()) / 1000);
    App.state.running = false;
    App.state.endTs = null;
    App.renderTimer();
  }

  function toggleTimer() {
    if (App.state.running) pauseTimer();
    else startTimer();
  }

  function resetTimer() {
    pauseTimer();
    App.state.remSec = App.state.totalSec;
    App.renderTimer();
    App.toast("Timer reset");
  }

  function completeNext(natural) {
    pauseTimer();
    if (natural && App.state.chimeEnabled) App.audio.playChime();

    const blocks = App.currentBlocks();
    const cur = blocks.find(function (b) { return b.id === App.state.activeId; });

    if (cur && App.state.phase === "focus") {
      cur.done = true;
      const bm = App.effectiveBreak(cur, blocks.indexOf(cur) === blocks.length - 1);
      if (bm > 0) {
        App.state.phase = "break";
        App.state.totalSec = bm * 60;
        App.state.remSec = bm * 60;
        App.persist();
        App.renderAll();
        if (natural) {
          App.toast("Focus complete! " + bm + "m break");
          startTimer();
        }
        return;
      }
    }

    const next = blocks.find(function (b) { return !b.done; });
    if (next) {
      App.state.activeId = next.id;
      App.state.phase = "focus";
      App.state.totalSec = next.minutes * 60;
      App.state.remSec = next.minutes * 60;
      App.persist();
      App.renderAll();
      if (natural) {
        App.toast("Up next: " + App.subjMeta(next.subjectId, next.customSubject).label);
        startTimer();
      }
    } else {
      App.state.phase = "focus";
      App.state.remSec = 0;
      App.persist();
      App.renderAll();
      if (natural) App.toast("All study blocks complete!");
    }
  }

  function submitNewBlock() {
    const d = App.dom;
    const mins = Math.max(5, Math.min(180, parseInt(d.compMins.value, 10) || 45));
    const nb = {
      id: App.uid(),
      subjectId: App.state.compSubj || "math",
      customSubject: App.state.compSubj === "other" ? d.compOtherSubj.value.trim() : "",
      minutes: mins,
      autoBreak: !!App.state.compAutoBrk,
      target: d.compTitle.value.trim(),
      details: d.compDetails.value.trim(),
      done: false,
      checkpoints: []
    };

    App.currentBlocks().push(nb);
    if (!App.state.activeId) {
      App.state.activeId = nb.id;
      App.state.totalSec = mins * 60;
      App.state.remSec = mins * 60;
    }

    d.compTitle.value = "";
    d.compDetails.value = "";
    d.compOtherSubj.value = "";
    App.state.compOpen = false;
    App.persist();
    App.renderAll();
    d.timeline.scrollTo({ top: d.timeline.scrollHeight, behavior: "smooth" });
    App.toast("Added " + App.subjMeta(nb.subjectId, nb.customSubject).label);
  }

  function bindEvents() {
    const s = App.state;
    const d = App.dom;

    /* Centralized Click Delegation */
    document.addEventListener("click", function (e) {
      if (s.mode === "clock") wakeClock(3200);
      if (s.mode === "blackout" && !e.target.closest("[data-action]")) {
        wakeBlackout();
        return;
      }

      if (s.compOpen && e.target === d.composerModal) {
        closeComposer();
        return;
      }

      const el = e.target.closest("[data-action]");
      if (!e.target.closest(".popover-wrap")) closePopovers();
      if (!el) return;

      const act = el.dataset.action;

      if (act === "set-mode") setMode(el.dataset.mode || "split");
      else if (act === "toggle-popover") {
        e.stopPropagation();
        const t = document.getElementById(el.dataset.target);
        const was = t && t.classList.contains("open");
        closePopovers();
        if (t && !was) t.classList.add("open");
      } else if (act === "set-theme") {
        s.theme = el.dataset.theme;
        App.persist();
        App.renderChrome();
        closePopovers();
        App.toast(App.THEME_NAMES[s.theme]);
      } else if (act === "set-density") {
        s.density = el.dataset.density;
        App.persist();
        App.renderChrome();
      } else if (act === "export-backup") {
        closePopovers();
        App.exportBackupJSON();
      } else if (act === "import-backup") {
        closePopovers();
        d.importBackupInput.value = "";
        d.importBackupInput.click();
      } else if (act === "toggle-brown") {
        const n = s.sound === "brown" ? "off" : "brown";
        App.audio.setSound(n);
        App.toast(n === "brown" ? "Brown Noise On" : "Brown Noise Off");
      } else if (act === "set-sound") App.audio.setSound(el.dataset.sound || "off");
      else if (act === "test-chime") {
        App.audio.playChime();
        App.toast("Chime played");
      } else if (act === "toggle-timer") toggleTimer();
      else if (act === "reset-timer") resetTimer();
      else if (act === "add-five") {
        s.totalSec += 300;
        s.remSec += 300;
        if (s.running && s.endTs) s.endTs += 300000;
        const b = App.currentBlocks().find(function (x) { return x.id === s.activeId; });
        if (b && s.phase === "focus") {
          b.minutes += 5;
          App.persist();
        }
        App.renderAll();
        App.toast("+5 minutes");
      } else if (act === "complete-next") completeNext(false);
      else if (act === "quick-dur") {
        const m = parseInt(el.dataset.mins, 10) || 45;
        pauseTimer();
        s.totalSec = m * 60;
        s.remSec = m * 60;
        const b = App.currentBlocks().find(function (x) { return x.id === s.activeId; });
        if (b && s.phase === "focus") {
          b.minutes = m;
          App.persist();
        }
        App.renderAll();
      } else if (act === "cycle-subject") {
        if (s.phase === "break") return;
        const b = App.currentBlocks().find(function (x) { return x.id === s.activeId; });
        if (!b) return;
        const i = App.SUBJECTS.findIndex(function (sub) { return sub.id === b.subjectId; });
        b.subjectId = App.SUBJECTS[(i + 1) % App.SUBJECTS.length].id;
        App.persist();
        App.renderAll();
      } else if (act === "toggle-cp") {
        s.cpOpen = !s.cpOpen;
        App.renderTimer();
      } else if (act === "toggle-cp-item") {
        const b = App.currentBlocks().find(function (x) { return x.id === s.activeId; });
        const i = parseInt(el.dataset.idx, 10);
        if (b && b.checkpoints && b.checkpoints[i]) {
          b.checkpoints[i].done = !b.checkpoints[i].done;
          App.persist();
          App.renderTimer();
        }
      } else if (act === "add-cp") {
        const txt = d.cpInput.value.trim();
        const b = App.currentBlocks().find(function (x) { return x.id === s.activeId; });
        if (txt && b) {
          if (!Array.isArray(b.checkpoints)) b.checkpoints = [];
          b.checkpoints.push({ text: txt, done: false });
          d.cpInput.value = "";
          App.persist();
          App.renderTimer();
        }
      } else if (act === "set-tab") {
        s.tab = el.dataset.tab;
        App.renderChrome();
      } else if (act === "select-day") {
        s.selectedDate = el.dataset.date;
        if (!s.running) {
          const f = App.currentBlocks().find(function (b) { return !b.done; }) || App.currentBlocks()[0] || null;
          s.activeId = f ? f.id : null;
          s.phase = "focus";
          s.totalSec = (f ? f.minutes : 45) * 60;
          s.remSec = s.totalSec;
        }
        App.renderAll();
      } else if (act === "shift-window") {
        s.dayWindowOffset += parseInt(el.dataset.delta, 10) || 0;
        App.renderDayStrip();
      } else if (act === "anchor-now") {
        s.anchorMode = "now";
        App.renderSchedule();
        App.toast("Snapped to current time");
      } else if (act === "open-composer") {
        openComposer();
      } else if (act === "close-composer") {
        closeComposer();
      } else if (act === "comp-subj") {
        s.compSubj = el.dataset.subj || "math";
        App.renderComposer();
        if (s.compSubj === "other") d.compOtherSubj.focus();
      } else if (act === "add-block") {
        submitNewBlock();
      } else if (act === "load-block") {
        const b = App.currentBlocks().find(function (x) { return x.id === el.dataset.id; });
        if (b) {
          pauseTimer();
          s.activeId = b.id;
          s.phase = "focus";
          b.done = false;
          s.totalSec = b.minutes * 60;
          s.remSec = b.minutes * 60;
          App.persist();
          App.renderAll();
        }
      } else if (act === "load-break") {
        const bm = parseInt(el.dataset.mins, 10) || 10;
        pauseTimer();
        s.activeId = el.dataset.id;
        s.phase = "break";
        s.totalSec = bm * 60;
        s.remSec = bm * 60;
        App.renderAll();
      } else if (act === "toggle-done") {
        const b = App.currentBlocks().find(function (x) { return x.id === el.dataset.id; });
        if (b) {
          b.done = !b.done;
          App.persist();
          App.renderAll();
        }
      } else if (act === "adj-mins") {
        const b = App.currentBlocks().find(function (x) { return x.id === el.dataset.id; });
        const delta = parseInt(el.dataset.delta, 10) || 0;
        if (b) {
          const nm = Math.max(5, Math.min(180, b.minutes + delta));
          const diff = (nm - b.minutes) * 60;
          b.minutes = nm;
          if (b.id === s.activeId && s.phase === "focus") {
            s.totalSec = Math.max(60, s.totalSec + diff);
            s.remSec = Math.max(60, s.remSec + diff);
            if (s.running && s.endTs) s.endTs += diff * 1000;
          }
          App.persist();
          App.renderAll();
        }
      } else if (act === "move-block") {
        const arr = App.currentBlocks();
        const i = parseInt(el.dataset.idx, 10);
        const t = i + (parseInt(el.dataset.dir, 10) || 0);
        if (t >= 0 && t < arr.length) {
          const tmp = arr[i];
          arr[i] = arr[t];
          arr[t] = tmp;
          App.persist();
          App.renderAll();
        }
      } else if (act === "del-block") {
        s.schedules[s.selectedDate] = App.currentBlocks().filter(function (x) { return x.id !== el.dataset.id; });
        if (s.activeId === el.dataset.id) {
          pauseTimer();
          const f = App.currentBlocks()[0] || null;
          s.activeId = f ? f.id : null;
          s.totalSec = (f ? f.minutes : 45) * 60;
          s.remSec = s.totalSec;
        }
        App.persist();
        App.renderAll();
      } else if (act === "load-template") {
        const tpl = App.TEMPLATES[el.dataset.tpl];
        if (tpl) {
          pauseTimer();
          s.schedules[s.selectedDate] = App.cloneBlocks(tpl);
          s.activeId = s.schedules[s.selectedDate][0].id;
          s.phase = "focus";
          s.totalSec = s.schedules[s.selectedDate][0].minutes * 60;
          s.remSec = s.totalSec;
          closePopovers();
          App.persist();
          App.renderAll();
          App.toast("Template loaded");
        }
      } else if (act === "dup-tomorrow") {
        const tmr = App.shiftKey(s.selectedDate, 1);
        s.schedules[tmr] = App.cloneBlocks(App.currentBlocks());
        closePopovers();
        App.persist();
        App.renderDayStrip();
        App.toast("Duplicated to next day");
      } else if (act === "copy-plan-link") {
        const payload = {
          b: App.currentBlocks().map(function (x) {
            return {
              s: x.subjectId,
              c: x.customSubject,
              m: x.minutes,
              a: x.autoBreak ? 1 : 0,
              t: x.target,
              d: x.details,
              k: (x.checkpoints || []).map(function (c) { return c.text; })
            };
          })
        };
        const url = global.location.href.split("#")[0] + "#plan=" + btoa(unescape(encodeURIComponent(JSON.stringify(payload))));
        App.copyText(url);
        closePopovers();
        App.toast("Share link copied");
      } else if (act === "export-ics") {
        closePopovers();
        App.exportICS();
      } else if (act === "clear-day") {
        pauseTimer();
        s.schedules[s.selectedDate] = [];
        s.activeId = null;
        closePopovers();
        App.persist();
        App.renderAll();
        App.toast("Cleared day");
      } else if (act === "copy-notes") {
        App.copyText(s.notesByDay[s.selectedDate] || "");
        App.toast("Notes copied");
      } else if (act === "clear-notes") {
        s.lastClearedNote = { date: s.selectedDate, text: s.notesByDay[s.selectedDate] || "" };
        s.notesByDay[s.selectedDate] = "";
        d.notesArea.value = "";
        App.persist();
        App.renderNotes();
        App.toast("Notes cleared", true);
      } else if (act === "undo-notes") {
        if (s.lastClearedNote) {
          s.notesByDay[s.lastClearedNote.date] = s.lastClearedNote.text;
          s.lastClearedNote = null;
          App.persist();
          App.renderNotes();
          App.toast("Notes restored");
        }
      } else if (act === "clock-sec") {
        s.clockSec = !s.clockSec;
        App.persist();
        App.renderChrome();
        wakeClock(3200);
      } else if (act === "clock-24h") {
        s.clock24 = !s.clock24;
        App.persist();
        App.renderAll();
        wakeClock(3200);
      } else if (act === "clock-glass") {
        s.clockGlass = !s.clockGlass;
        App.persist();
        App.renderChrome();
        wakeClock(3200);
      } else if (act === "clock-black") {
        s.clockBlack = !s.clockBlack;
        App.persist();
        App.renderChrome();
        wakeClock(3200);
      } else if (act === "bo-style") {
        e.stopPropagation();
        s.boStyle = el.dataset.style === "bar" ? "bar" : "arc";
        App.persist();
        App.renderChrome();
        wakeBlackout();
      } else if (act === "bo-toggle") {
        e.stopPropagation();
        toggleTimer();
        wakeBlackout();
      } else if (act === "exit-bo") {
        e.stopPropagation();
        setMode(s.prevMode || "split");
      }
    });

    /* Input Listeners */
    d.volSlider.addEventListener("input", function () {
      const vol = parseInt(d.volSlider.value, 10) || 0;
      d.volVal.textContent = vol + "%";
      App.audio.setVolume(vol);
      App.persist();
    });

    d.chimeToggle.addEventListener("change", function () {
      s.chimeEnabled = !!d.chimeToggle.checked;
      App.persist();
    });

    d.importBackupInput.addEventListener("change", function () {
      if (d.importBackupInput.files && d.importBackupInput.files[0]) {
        App.importBackupJSON(d.importBackupInput.files[0]);
      }
    });

    d.compMins.addEventListener("input", App.renderComposer);
    d.compAutoBrkCheck.addEventListener("change", function () {
      s.compAutoBrk = !!d.compAutoBrkCheck.checked;
      App.renderComposer();
    });
    d.compTitle.addEventListener("keydown", function (e) {
      if (e.key === "Enter") { e.preventDefault(); submitNewBlock(); }
    });
    d.compDetails.addEventListener("keydown", function (e) {
      if (e.key === "Enter") { e.preventDefault(); submitNewBlock(); }
    });
    d.compOtherSubj.addEventListener("keydown", function (e) {
      if (e.key === "Enter") { e.preventDefault(); submitNewBlock(); }
    });
    d.cpInput.addEventListener("keydown", function (e) {
      if (e.key === "Enter") { e.preventDefault(); document.querySelector('[data-action="add-cp"]').click(); }
    });

    d.customTimeInput.addEventListener("change", function () {
      if (d.customTimeInput.value) {
        s.customTime = d.customTimeInput.value;
        s.anchorMode = "custom";
        App.persist();
        App.renderSchedule();
      }
    });

    d.datePicker.addEventListener("change", function () {
      if (d.datePicker.value) {
        s.selectedDate = d.datePicker.value;
        App.renderAll();
      }
    });

    d.notesArea.addEventListener("input", function () {
      s.notesByDay[s.selectedDate] = d.notesArea.value;
      App.persist();
      App.renderNotes();
    });

    d.activeTargetTitle.addEventListener("blur", function () {
      if (s.phase === "break") return;
      const b = App.currentBlocks().find(function (x) { return x.id === s.activeId; });
      if (b) {
        b.target = d.activeTargetTitle.textContent.trim();
        App.persist();
        App.renderSchedule();
      }
    });
    d.activeTargetTitle.addEventListener("keydown", function (e) {
      if (e.key === "Enter") { e.preventDefault(); d.activeTargetTitle.blur(); }
    });

    d.activeTargetDetails.addEventListener("blur", function () {
      if (s.phase === "break") return;
      const b = App.currentBlocks().find(function (x) { return x.id === s.activeId; });
      if (b) {
        b.details = d.activeTargetDetails.textContent.trim();
        App.persist();
        App.renderSchedule();
      }
    });
    d.activeTargetDetails.addEventListener("keydown", function (e) {
      if (e.key === "Enter") { e.preventDefault(); d.activeTargetDetails.blur(); }
    });

    /* Gliding Segmented Control Resize Sync */
    global.addEventListener("resize", function () {
      requestAnimationFrame(App.updateAllSliders);
    });
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(App.updateAllSliders).catch(function () {});
    }

    /* Immediate Touch Wake for Clock Mode */
    document.addEventListener("pointerdown", function () {
      if (s.mode === "clock") wakeClock(3200);
    }, { passive: true });

    /* Pointer Caustic Sheen (rAF Throttled) */
    let glintRaf = null;
    document.addEventListener("pointermove", function (e) {
      if (s.mode === "clock") wakeClock(3200);
      if (s.mode === "blackout") wakeBlackout();
      const pill = e.target.closest && e.target.closest(".liquid-pill");
      if (!pill || glintRaf) return;
      glintRaf = requestAnimationFrame(function () {
        glintRaf = null;
        const r = pill.getBoundingClientRect();
        pill.style.setProperty("--gx", Math.round(e.clientX - r.left) + "px");
        pill.style.setProperty("--gy", Math.round(e.clientY - r.top) + "px");
      });
    }, { passive: true });

    /* Keyboard Shortcuts */
    document.addEventListener("keydown", function (e) {
      if (s.mode === "clock") wakeClock(3200);
      if (s.mode === "blackout") wakeBlackout();

      const tag = document.activeElement ? document.activeElement.tagName : "";
      const isEdit = document.activeElement && document.activeElement.isContentEditable;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || isEdit) {
        if (e.key === "Escape") {
          document.activeElement.blur();
          closePopovers();
          closeComposer();
        }
        return;
      }

      if (e.key === "Escape") {
        if (s.compOpen) {
          closeComposer();
          return;
        }
        closePopovers();
        setMode("split");
      } else if (s.compOpen) {
        return;
      } else if (e.code === "Space") { e.preventDefault(); toggleTimer(); }
      else if (e.key === "r" || e.key === "R") resetTimer();
      else if (e.key === "n" || e.key === "N") completeNext(false);
      else if (e.key === "f" || e.key === "F") setMode(s.mode === "focus" ? "split" : "focus");
      else if (e.key === "c" || e.key === "C") setMode(s.mode === "clock" ? "split" : "clock");
      else if (e.key === "b" || e.key === "B") setMode(s.mode === "blackout" ? (s.prevMode || "split") : "blackout");
      else if (e.key === "a" || e.key === "A") {
        const n = s.sound === "brown" ? "off" : "brown";
        App.audio.setSound(n);
        App.toast(n === "brown" ? "Brown Noise On" : "Brown Noise Off");
      }
    });
  }

  /* Boot */
  document.addEventListener("DOMContentLoaded", function () {
    try {
      App.initState();
      App.cacheDom();
      bindEvents();

      setInterval(function () {
        if (App.state.running && App.state.endTs !== null) {
          const left = (App.state.endTs - Date.now()) / 1000;
          if (left <= 0) {
            App.state.remSec = 0;
            completeNext(true);
            return;
          }
          App.state.remSec = left;
        }
        App.renderClock();
        App.renderTimer();
        if (App.state.anchorMode === "now" && App.state.selectedDate === App.todayKey()) {
          App.renderSchedule();
        }
      }, 250);

      App.renderAll();
    } catch (err) {
      console.error("Study init error:", err);
    }
  });
})(window);

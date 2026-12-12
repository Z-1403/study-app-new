(function (global) {
  "use strict";
  const App = (global.StudyApp = global.StudyApp || {});

  let toastTimer = null;

  App.cacheDom = function () {
    const $ = function (id) { return document.getElementById(id); };
    App.dom = {
      metaThemeColor: $("metaThemeColor"),
      topClock: $("topClock"),
      brownQuickBtn: $("brownQuickBtn"),
      volSlider: $("volSlider"),
      volVal: $("volVal"),
      chimeToggle: $("chimeToggle"),
      themeBtnLabel: $("themeBtnLabel"),
      importBackupInput: $("importBackupInput"),
      modeSwitcher: $("modeSwitcher"),
      modeSlider: $("modeSlider"),
      tabGroup: $("tabGroup"),
      tabSlider: $("tabSlider"),
      phaseBadge: $("phaseBadge"),
      activeSubjDot: $("activeSubjDot"),
      activeSubjLabel: $("activeSubjLabel"),
      finishesTop: $("finishesTop"),
      activeTargetTitle: $("activeTargetTitle"),
      activeTargetDetails: $("activeTargetDetails"),
      dialTicks: $("dialTicks"),
      dialArc: $("dialArc"),
      timerDigits: $("timerDigits"),
      dialPct: $("dialPct"),
      dialSpan: $("dialSpan"),
      quickDurRow: $("quickDurRow"),
      playIcon: $("playIcon"),
      playLabel: $("playLabel"),
      cpToggleLabel: $("cpToggleLabel"),
      cpChevron: $("cpChevron"),
      cpBody: $("cpBody"),
      cpList: $("cpList"),
      cpInput: $("cpInput"),
      summaryChip: $("summaryChip"),
      nowBtn: $("nowBtn"),
      customTimeInput: $("customTimeInput"),
      schedulePane: $("schedulePane"),
      notesPane: $("notesPane"),
      dayScroll: $("dayScroll"),
      datePicker: $("datePicker"),
      timeline: $("timeline"),
      composerModal: $("composerModal"),
      composerCard: $("composerCard"),
      composerToggleBtn: $("composerToggleBtn"),
      compSubjPicker: $("compSubjPicker"),
      compOtherSubj: $("compOtherSubj"),
      compTitle: $("compTitle"),
      compDetails: $("compDetails"),
      compMins: $("compMins"),
      compAutoBrkCheck: $("compAutoBrkCheck"),
      compAutoBrkText: $("compAutoBrkText"),
      notesArea: $("notesArea"),
      notesCount: $("notesCount"),
      clockView: $("clockView"),
      clockDate: $("clockDate"),
      clockHM: $("clockHM"),
      clockSS: $("clockSS"),
      clockAMPM: $("clockAMPM"),
      clockSecBtn: $("clockSecBtn"),
      clock24Btn: $("clock24Btn"),
      clockGlassBtn: $("clockGlassBtn"),
      clockBlackBtn: $("clockBlackBtn"),
      blackoutView: $("blackoutView"),
      boArcFill: $("boArcFill"),
      boBarFill: $("boBarFill"),
      boDock: $("boDock"),
      boPlayBtn: $("boPlayBtn"),
      toastEl: $("toast"),
      toastMsg: $("toastMsg"),
      toastUndoBtn: $("toastUndoBtn")
    };

    /* Initialize SVG Dial Ticks & Subject Pills */
    App.dom.dialArc.style.strokeDasharray = String(App.DIAL_C);
    App.dom.boArcFill.style.strokeDasharray = String(App.BO_C);

    let ticks = "";
    for (let i = 0; i < 60; i++) {
      const rad = i * 6 * Math.PI / 180;
      const maj = i % 5 === 0;
      const r1 = maj ? 98 : 101.5;
      const r2 = 104.5;
      ticks += '<line class="dial-tick' + (maj ? ' maj' : '') + '" x1="' +
        (130 + r1 * Math.cos(rad)).toFixed(1) + '" y1="' +
        (130 + r1 * Math.sin(rad)).toFixed(1) + '" x2="' +
        (130 + r2 * Math.cos(rad)).toFixed(1) + '" y2="' +
        (130 + r2 * Math.sin(rad)).toFixed(1) + '" />';
    }
    App.dom.dialTicks.innerHTML = ticks;

    App.dom.compSubjPicker.innerHTML = App.SUBJECTS.map(function (s) {
      return '<button type="button" class="subj-chip" data-action="comp-subj" data-subj="' + s.id + '">' +
        '<span class="dot" style="background:' + s.color + ';"></span>' +
        '<span>' + App.esc(s.name) + '</span>' +
      '</button>';
    }).join("");

    App.dom.volSlider.value = String(App.state.volume);
    App.dom.volVal.textContent = App.state.volume + "%";
    App.dom.chimeToggle.checked = App.state.chimeEnabled;
    App.dom.customTimeInput.value = App.state.customTime;
  };

  App.toast = function (msg, showUndo) {
    App.dom.toastMsg.textContent = msg;
    App.dom.toastUndoBtn.style.display = showUndo ? "inline-block" : "none";
    App.dom.toastEl.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      App.dom.toastEl.classList.remove("show");
    }, showUndo ? 4000 : 2200);
  };

  function updateSlider(trackEl, sliderEl, activeSelector) {
    if (!trackEl || !sliderEl) return;
    const btn = trackEl.querySelector(activeSelector);
    if (!btn || btn.offsetWidth === 0) return;
    sliderEl.style.width = btn.offsetWidth + "px";
    sliderEl.style.transform = "translateX(" + btn.offsetLeft + "px)";
    sliderEl.classList.add("ready");
  }

  App.updateAllSliders = function () {
    updateSlider(App.dom.modeSwitcher, App.dom.modeSlider, ".mode-btn.active");
    updateSlider(App.dom.tabGroup, App.dom.tabSlider, ".tab-btn.active");
  };

  App.renderChrome = function () {
    const s = App.state;
    const d = App.dom;
    const isBlackout = s.mode === "blackout";
    const isClockBlack = s.mode === "clock" && s.clockBlack;
    const isPureBlack = isBlackout || isClockBlack;
    document.documentElement.classList.toggle("is-blackout", isBlackout);
    document.documentElement.classList.toggle("is-clock-black", isClockBlack);
    document.documentElement.style.backgroundColor = isPureBlack ? "#000000" : "";
    document.body.classList.toggle("clock-black", isClockBlack);
    document.body.dataset.theme = s.theme;
    document.body.dataset.mode = s.mode;
    document.body.dataset.phase = s.phase;
    document.body.dataset.density = s.density;
    d.themeBtnLabel.textContent = App.THEME_NAMES[s.theme] || "Midnight Glass";

    if (d.metaThemeColor) {
      d.metaThemeColor.setAttribute(
        "content",
        isPureBlack ? "#000000" : (App.THEME_COLORS[s.theme] || "#070B18")
      );
    }

    document.querySelectorAll('[data-action="set-theme"]').forEach(function (c) {
      c.classList.toggle("selected", c.dataset.theme === s.theme);
    });
    document.querySelectorAll('[data-action="set-density"]').forEach(function (b) {
      b.classList.toggle("active", b.dataset.density === s.density);
    });
    document.querySelectorAll('[data-action="set-mode"]').forEach(function (b) {
      b.classList.toggle("active", b.dataset.mode === s.mode);
    });

    d.schedulePane.classList.toggle("active", s.tab === "schedule");
    d.notesPane.classList.toggle("active", s.tab === "notes");
    document.querySelectorAll('[data-action="set-tab"]').forEach(function (b) {
      b.classList.toggle("active", b.dataset.tab === s.tab);
    });

    d.clockView.classList.toggle("show-sec", s.clockSec);
    d.clockView.classList.toggle("glass-digits", s.clockGlass);
    d.clockSecBtn.classList.toggle("pill-blue", s.clockSec);
    d.clock24Btn.classList.toggle("pill-blue", s.clock24);
    d.clock24Btn.textContent = s.clock24 ? "24H" : "12H";
    d.clockGlassBtn.classList.toggle("pill-blue", s.clockGlass);
    if (d.clockBlackBtn) d.clockBlackBtn.classList.toggle("pill-blue", s.clockBlack);

    d.blackoutView.classList.toggle("style-bar", s.boStyle === "bar");
    document.querySelectorAll('[data-action="bo-style"]').forEach(function (b) {
      b.classList.toggle("active", b.dataset.style === s.boStyle);
    });

    requestAnimationFrame(App.updateAllSliders);
  };

  App.renderTimer = function () {
    const s = App.state;
    const d = App.dom;
    const blocks = App.currentBlocks();
    const act = blocks.find(function (b) { return b.id === s.activeId; }) || blocks[0] || null;
    if (act && !s.activeId) s.activeId = act.id;
    const isBrk = s.phase === "break";

    d.phaseBadge.textContent = isBrk ? "BREAK" : "FOCUS";
    d.phaseBadge.className = "phase-pill " + (isBrk ? "pill-emerald" : "pill-blue");

    const meta = act ? App.subjMeta(act.subjectId, act.customSubject) : App.subjMeta("math", "");
    d.activeSubjLabel.textContent = isBrk ? "Proportional Break" : meta.label;
    d.activeSubjDot.style.background = isBrk ? "var(--emerald)" : meta.color;

    d.activeTargetTitle.contentEditable = isBrk ? "false" : "true";
    d.activeTargetDetails.contentEditable = isBrk ? "false" : "true";
    if (document.activeElement !== d.activeTargetTitle) {
      d.activeTargetTitle.textContent = isBrk
        ? "Step away, stretch & hydrate"
        : (act && act.target ? act.target : meta.label + " Study Session");
    }
    if (document.activeElement !== d.activeTargetDetails) {
      d.activeTargetDetails.textContent = isBrk ? "" : (act && act.details ? act.details : "");
    }

    const nowMs = Date.now();
    const endMs = nowMs + Math.max(0, s.remSec) * 1000;
    d.timerDigits.textContent = App.fmtMMSS(s.remSec);
    d.finishesTop.textContent = "Finishes " + App.fmtClock(new Date(endMs), s.clock24);
    d.dialSpan.innerHTML = App.fmtClock(new Date(nowMs), s.clock24) + " &rarr; " + App.fmtClock(new Date(endMs), s.clock24);

    const ratio = s.totalSec > 0 ? Math.max(0, Math.min(1, s.remSec / s.totalSec)) : 0;
    const pctDone = Math.round((1 - ratio) * 100);
    d.dialPct.textContent = (s.running ? "In Progress" : (pctDone > 0 ? "Paused" : "Ready")) + " · " + pctDone + "%";
    d.dialArc.style.strokeDashoffset = String(App.DIAL_C * (1 - ratio));
    d.boArcFill.style.strokeDashoffset = String(App.BO_C * (1 - ratio));
    d.boBarFill.style.width = (ratio * 100).toFixed(2) + "%";

    const actM = Math.round(s.totalSec / 60);
    d.quickDurRow.querySelectorAll(".dur-pill").forEach(function (b) {
      const m = parseInt(b.dataset.mins, 10);
      b.classList.toggle("pill-blue", !isBrk && m === actM);
      b.classList.toggle("pill-emerald", isBrk && m === actM);
    });

    if (s.running) {
      d.playIcon.innerHTML = '<rect x="6" y="5" width="4" height="14" rx="1.2" fill="currentColor" stroke="none" /><rect x="14" y="5" width="4" height="14" rx="1.2" fill="currentColor" stroke="none" />';
      d.playLabel.textContent = "Pause";
      d.boPlayBtn.textContent = "Pause";
    } else {
      d.playIcon.innerHTML = '<polygon points="7 4 20 12 7 20 7 4" fill="currentColor" stroke="none" />';
      d.playLabel.textContent = "Start";
      d.boPlayBtn.textContent = "Play";
    }

    const cps = (act && Array.isArray(act.checkpoints)) ? act.checkpoints : [];
    const doneCp = cps.filter(function (c) { return c.done; }).length;
    d.cpToggleLabel.textContent = "Checkpoints (" + doneCp + "/" + cps.length + ")";
    d.cpChevron.innerHTML = s.cpOpen ? "&#9652;" : "&#9662;";
    d.cpBody.classList.toggle("open", s.cpOpen);
    d.cpList.innerHTML = cps.length
      ? cps.map(function (c, i) {
          return '<button type="button" class="cp-chip ' + (c.done ? 'done' : '') + '" data-action="toggle-cp-item" data-idx="' + i + '"><span>' + (c.done ? '&#10003;' : '&#9675;') + '</span><span>' + App.esc(c.text) + '</span></button>';
        }).join("")
      : '<span style="font-size:0.78rem;color:var(--text-3);">No checkpoints yet.</span>';
  };

  App.renderDayStrip = function () {
    const s = App.state;
    const t = App.todayKey();
    const tmr = App.shiftKey(t, 1);
    let html = "";

    for (let i = 0; i < 7; i++) {
      const k = App.shiftKey(t, s.dayWindowOffset + i);
      let lbl;
      if (k === t) lbl = "Today";
      else if (k === tmr) lbl = "Tomorrow";
      else {
        const p = k.split("-");
        lbl = new Date(parseInt(p[0], 10), parseInt(p[1], 10) - 1, parseInt(p[2], 10))
          .toLocaleDateString("en-US", { weekday: "short", day: "numeric" });
      }
      const has = !!(s.schedules[k] && s.schedules[k].length);
      const sel = s.selectedDate === k;
      html += '<button type="button" class="day-pill ' + (sel ? 'pill-blue ' : '') + (has ? 'has-items' : '') + '" data-action="select-day" data-date="' + k + '"><span>' + lbl + '</span><span class="day-dot"></span></button>';
    }

    App.dom.dayScroll.innerHTML = html;
    App.dom.datePicker.value = s.selectedDate;
  };

  App.renderComposer = function () {
    const s = App.state;
    const d = App.dom;
    const isOpen = !!s.compOpen;

    d.composerModal.classList.toggle("open", isOpen);
    d.composerModal.setAttribute("aria-hidden", String(!isOpen));
    if (d.composerToggleBtn) {
      d.composerToggleBtn.setAttribute("aria-expanded", String(isOpen));
    }

    d.compSubjPicker.querySelectorAll(".subj-chip").forEach(function (btn) {
      btn.classList.toggle("pill-blue", btn.dataset.subj === s.compSubj);
    });
    d.compOtherSubj.style.display = s.compSubj === "other" ? "block" : "none";

    if (d.compAutoBrkCheck) {
      d.compAutoBrkCheck.checked = !!s.compAutoBrk;
    }

    const rawM = parseInt(d.compMins.value, 10);
    const m = isNaN(rawM) ? 45 : Math.max(5, Math.min(180, rawM));
    const brkM = App.calcPropBreak(m);
    if (d.compAutoBrkText) {
      d.compAutoBrkText.textContent = s.compAutoBrk
        ? ("Include proportional recovery break (~20% · " + brkM + "m)")
        : "Include proportional recovery break (~20%)";
    }
  };

  App.renderSchedule = function () {
    App.renderDayStrip();
    const s = App.state;
    const d = App.dom;
    const tl = App.computeTimeline();
    const blocks = App.currentBlocks();
    const isToday = s.selectedDate === App.todayKey();

    d.nowBtn.classList.toggle("pill-blue", s.anchorMode === "now" && isToday);
    d.summaryChip.textContent =
      blocks.length +
      (blocks.length === 1 ? " block" : " blocks") +
      (tl.remCount > 0 ? (" · Done " + App.fmtClock(new Date(tl.doneBy), s.clock24)) : " · All done");

    if (!tl.items.length) {
      d.timeline.innerHTML = '<div class="timeline-empty">No study blocks scheduled for this day. Add one below or pick a template from <strong>&bull;&bull;&bull;</strong>.</div>';
      return;
    }

    d.timeline.innerHTML = tl.items.map(function (it, idx) {
      const b = it.block;
      const meta = App.subjMeta(b.subjectId, b.customSubject);
      const isAct = b.id === s.activeId && s.phase === "focus";
      const win = b.done
        ? "Completed"
        : (App.fmtClock(new Date(it.start), s.clock24) + " – " + App.fmtClock(new Date(it.end), s.clock24));
      const detHtml = b.details ? '<div class="block-details">' + App.esc(b.details) + '</div>' : '';

      let h =
        '<div class="block-row ' + (isAct ? 'active ' : '') + (b.done ? 'done' : '') + '" role="listitem">' +
          '<div class="block-main">' +
            '<button type="button" class="check-btn ' + (b.done ? 'checked' : '') + '" data-action="toggle-done" data-id="' + b.id + '" aria-label="Mark Done"><svg class="icon sm" viewBox="0 0 24 24"><polyline points="20 6 9 17 4 12" /></svg></button>' +
            '<div class="block-body" data-action="load-block" data-id="' + b.id + '">' +
              '<div class="block-meta tabular"><span class="dot" style="background:' + meta.color + ';"></span><span>' + App.esc(meta.label) + '</span><span>&middot;</span><span>' + win + '</span></div>' +
              '<div class="block-title">' + App.esc(b.target || meta.label + " Study") + '</div>' +
              detHtml +
            '</div>' +
          '</div>' +
          '<div class="block-ctrls">' +
            '<div class="stepper-pill">' +
              '<button type="button" class="stepper-btn" data-action="adj-mins" data-id="' + b.id + '" data-delta="-5" title="-5m">&minus;</button>' +
              '<span class="dur-chip tabular">' + b.minutes + 'm</span>' +
              '<button type="button" class="stepper-btn" data-action="adj-mins" data-id="' + b.id + '" data-delta="5" title="+5m">+</button>' +
            '</div>' +
            '<button type="button" class="icon-btn" data-action="move-block" data-idx="' + idx + '" data-dir="-1"' + (idx === 0 ? ' disabled' : '') + ' title="Move Up">&uarr;</button>' +
            '<button type="button" class="icon-btn" data-action="move-block" data-idx="' + idx + '" data-dir="1"' + (idx === tl.items.length - 1 ? ' disabled' : '') + ' title="Move Down">&darr;</button>' +
            '<button type="button" class="icon-btn del" data-action="del-block" data-id="' + b.id + '" title="Delete">&times;</button>' +
          '</div>' +
        '</div>';

      if (it.brk) {
        const bAct = b.id === s.activeId && s.phase === "break";
        const bWin = App.fmtClock(new Date(it.brk.start), s.clock24) + " – " + App.fmtClock(new Date(it.brk.end), s.clock24);
        h += '<div class="break-row ' + (bAct ? 'active' : '') + '" data-action="load-break" data-id="' + b.id + '" data-mins="' + it.brk.mins + '"><span class="tabular">' + bWin + ' · ' + it.brk.mins + 'm Break</span><span class="break-tag pill-emerald">BREAK</span></div>';
      }
      return h;
    }).join("");
  };

  App.renderClock = function () {
    const now = new Date();
    const s = App.state;
    const d = App.dom;

    d.topClock.textContent = App.fmtClock(now, s.clock24);
    d.clockDate.textContent = now
      .toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })
      .toUpperCase();

    const h = now.getHours();
    const m = String(now.getMinutes()).padStart(2, "0");
    const sec = String(now.getSeconds()).padStart(2, "0");

    if (s.clock24) {
      d.clockHM.textContent = String(h).padStart(2, "0") + ":" + m;
      d.clockAMPM.style.display = "none";
    } else {
      d.clockHM.textContent = String(h % 12 || 12) + ":" + m;
      d.clockAMPM.textContent = h >= 12 ? "PM" : "AM";
      d.clockAMPM.style.display = "inline";
    }
    d.clockSS.textContent = ":" + sec;
  };

  App.renderNotes = function () {
    const txt = App.state.notesByDay[App.state.selectedDate] || "";
    if (document.activeElement !== App.dom.notesArea) App.dom.notesArea.value = txt;
    const words = txt.trim() ? txt.trim().split(/\s+/).length : 0;
    App.dom.notesCount.textContent = words + (words === 1 ? " word" : " words");
  };

  App.renderAll = function () {
    App.renderChrome();
    App.renderTimer();
    App.renderSchedule();
    App.renderComposer();
    App.renderClock();
    App.renderNotes();
  };
})(window);

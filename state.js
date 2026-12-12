(function (global) {
  "use strict";
  const App = (global.StudyApp = global.StudyApp || {});

  App.initState = function () {
    let saved = null;
    try { saved = JSON.parse(App.storage.get(App.STORE_KEY) || "null"); } catch (e) {}

    const tk = App.todayKey();
    const schedules = (saved && saved.schedules) ? saved.schedules : {};
    const notesByDay = (saved && saved.notesByDay) ? saved.notesByDay : {};
    const hashBlocks = App.decodeHashPlan();

    if (hashBlocks && hashBlocks.length) {
      schedules[tk] = hashBlocks;
      if (global.history && global.history.replaceState) {
        global.history.replaceState(null, "", global.location.pathname);
      }
    } else if (!schedules[tk] || !schedules[tk].length) {
      schedules[tk] = App.cloneBlocks(App.TEMPLATES.stem);
    }

    const firstMins = schedules[tk][0] ? schedules[tk][0].minutes : 60;

    App.state = {
      theme: (saved && App.THEME_NAMES[saved.theme]) ? saved.theme : "midnight",
      density: (saved && saved.density === "classic") ? "classic" : "clean",
      mode: "split",
      prevMode: "split",
      tab: "schedule",
      selectedDate: tk,
      dayWindowOffset: 0,
      schedules: schedules,
      notesByDay: notesByDay,
      lastClearedNote: null,
      anchorMode: "now",
      customTime: (saved && saved.customTime) ? saved.customTime : "19:00",
      activeId: schedules[tk][0] ? schedules[tk][0].id : null,
      phase: "focus",
      totalSec: firstMins * 60,
      remSec: firstMins * 60,
      running: false,
      endTs: null,
      cpOpen: false,
      compSubj: "math",
      compAutoBrk: true,
      compOpen: false,
      sound: "off",
      volume: (saved && typeof saved.volume === "number") ? saved.volume : 40,
      chimeEnabled: (saved && typeof saved.chimeEnabled === "boolean") ? saved.chimeEnabled : true,
      clockSec: !!(saved && saved.clockSec),
      clock24: !!(saved && saved.clock24),
      clockGlass: !!(saved && saved.clockGlass),
      clockBlack: !!(saved && saved.clockBlack),
      boStyle: (saved && saved.boStyle === "bar") ? "bar" : "arc"
    };
  };

  App.currentBlocks = function () {
    if (!App.state.schedules[App.state.selectedDate]) {
      App.state.schedules[App.state.selectedDate] = [];
    }
    return App.state.schedules[App.state.selectedDate];
  };

  App.serializeState = function () {
    const s = App.state;
    return {
      theme: s.theme,
      density: s.density,
      schedules: s.schedules,
      notesByDay: s.notesByDay,
      customTime: s.customTime,
      volume: s.volume,
      chimeEnabled: s.chimeEnabled,
      clockSec: s.clockSec,
      clock24: s.clock24,
      clockGlass: s.clockGlass,
      clockBlack: s.clockBlack,
      boStyle: s.boStyle
    };
  };

  App.persist = function () {
    App.storage.set(App.STORE_KEY, JSON.stringify(App.serializeState()));
  };

  App.computeTimeline = function () {
    const blocks = App.currentBlocks();
    const s = App.state;
    let cursor = (s.anchorMode === "now" && s.selectedDate === App.todayKey())
      ? Date.now()
      : App.parseHHMM(s.customTime).getTime();
    let remCount = 0;

    const items = blocks.map(function (b, idx) {
      const isLast = idx === blocks.length - 1;
      const isAct = b.id === s.activeId && s.phase === "focus" && !b.done;
      const durMs = isAct ? Math.max(0, s.remSec) * 1000 : b.minutes * 60000;
      const start = cursor;
      const end = start + durMs;
      if (!b.done) {
        cursor = end;
        remCount++;
      }

      const bm = App.effectiveBreak(b, isLast);
      let brk = null;
      if (bm > 0) {
        const bStart = cursor;
        const bEnd = bStart + bm * 60000;
        if (!b.done) cursor = bEnd;
        brk = { mins: bm, start: bStart, end: bEnd };
      }
      return { block: b, start: start, end: end, brk: brk };
    });

    return { items: items, doneBy: cursor, remCount: remCount };
  };
})(window);

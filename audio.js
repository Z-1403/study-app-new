(function (global) {
  "use strict";
  const App = (global.StudyApp = global.StudyApp || {});

  let actx = null;
  let mgain = null;
  let nodes = [];

  function ensureAudio() {
    try {
      const Ctx = global.AudioContext || global.webkitAudioContext;
      if (!Ctx) return null;
      if (!actx) actx = new Ctx();
      if (actx.state === "suspended") actx.resume().catch(function () {});
      return actx;
    } catch (e) {
      return null;
    }
  }

  function stopSound() {
    if (actx && mgain) {
      try {
        mgain.gain.cancelScheduledValues(actx.currentTime);
        mgain.gain.linearRampToValueAtTime(0.0001, actx.currentTime + 0.08);
      } catch (e) {}
    }
    const old = nodes;
    nodes = [];
    setTimeout(function () {
      old.forEach(function (n) {
        try { if (n.stop) n.stop(); } catch (e) {}
        try { n.disconnect(); } catch (e) {}
      });
    }, 100);
  }

  function makeNoise(ctx, type) {
    const sr = ctx.sampleRate || 44100;
    const len = sr * 3;
    const buf = ctx.createBuffer(2, len, sr);
    for (let c = 0; c < 2; c++) {
      const d = buf.getChannelData(c);
      if (type === "brown") {
        let last = 0;
        for (let i = 0; i < len; i++) {
          const w = Math.random() * 2 - 1;
          d[i] = (last + 0.02 * w) / 1.02;
          last = d[i];
          d[i] *= 3.0;
        }
      } else {
        let b0 = 0, b1 = 0, b2 = 0;
        for (let i = 0; i < len; i++) {
          const w = Math.random() * 2 - 1;
          b0 = 0.997 * b0 + w * 0.05;
          b1 = 0.985 * b1 + w * 0.08;
          b2 = 0.950 * b2 + w * 0.12;
          d[i] = (b0 + b1 + b2 + w * 0.06) * 0.45;
        }
      }
    }
    return buf;
  }

  App.audio = {
    setSound: function (mode) {
      App.state.sound = mode;
      stopSound();

      document.querySelectorAll('[data-action="set-sound"]').forEach(function (b) {
        b.classList.toggle("pill-blue", b.dataset.sound === mode);
      });

      const isBrown = mode === "brown";
      if (App.dom && App.dom.brownQuickBtn) {
        App.dom.brownQuickBtn.classList.toggle("pill-blue", isBrown);
        App.dom.brownQuickBtn.classList.toggle("playing", isBrown);
      }
      if (mode === "off") return;

      const ctx = ensureAudio();
      if (!ctx) return;
      try {
        if (!mgain) {
          mgain = ctx.createGain();
          mgain.connect(ctx.destination);
        }
        mgain.gain.cancelScheduledValues(ctx.currentTime);
        mgain.gain.setValueAtTime(0.0001, ctx.currentTime);
        mgain.gain.linearRampToValueAtTime(
          Math.max(0.001, (App.state.volume / 100) * 0.30),
          ctx.currentTime + 0.18
        );

        if (mode === "brown") {
          const src = ctx.createBufferSource();
          src.buffer = makeNoise(ctx, "brown");
          src.loop = true;
          const flt = ctx.createBiquadFilter();
          flt.type = "lowpass";
          flt.frequency.value = 320;
          src.connect(flt);
          flt.connect(mgain);
          src.start(0);
          nodes.push(src, flt);
        } else if (mode === "rain") {
          const src = ctx.createBufferSource();
          src.buffer = makeNoise(ctx, "pink");
          src.loop = true;
          const flt = ctx.createBiquadFilter();
          flt.type = "bandpass";
          flt.frequency.value = 950;
          flt.Q.value = 0.7;
          src.connect(flt);
          flt.connect(mgain);
          src.start(0);
          nodes.push(src, flt);
        } else if (mode === "hum") {
          [110, 164.81, 220].forEach(function (f, i) {
            const o = ctx.createOscillator();
            const g = ctx.createGain();
            o.type = i === 1 ? "triangle" : "sine";
            o.frequency.value = f;
            g.gain.value = i === 0 ? 0.22 : 0.09;
            o.connect(g);
            g.connect(mgain);
            o.start(0);
            nodes.push(o, g);
          });
        }
      } catch (e) {}
    },

    setVolume: function (vol) {
      App.state.volume = vol;
      if (actx && mgain && App.state.sound !== "off") {
        try {
          mgain.gain.setTargetAtTime(Math.max(0.0001, (vol / 100) * 0.30), actx.currentTime, 0.05);
        } catch (e) {}
      }
    },

    playChime: function () {
      const ctx = ensureAudio();
      if (!ctx) return;
      try {
        const now = ctx.currentTime;
        [432, 648, 864].forEach(function (f, i) {
          const o = ctx.createOscillator();
          const g = ctx.createGain();
          o.type = "sine";
          o.frequency.value = f;
          g.gain.setValueAtTime(0.0001, now + i * 0.06);
          g.gain.linearRampToValueAtTime(0.11 / (i + 1), now + i * 0.06 + 0.05);
          g.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.06 + 2.2);
          o.connect(g);
          g.connect(ctx.destination);
          o.start(now + i * 0.06);
          o.stop(now + i * 0.06 + 2.3);
        });
      } catch (e) {}
    }
  };
})(window);

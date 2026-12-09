(function () {
  const { metro, patcher } = vendetta;
  const { findByProps } = metro;
  const FluxDispatcher = metro.common.FluxDispatcher;
  const unpatches = [];
  const seen = new Set();
  const RE = /ptt|push.?to.?talk/i;

  const queue = [];
  let busy = false;
  function pump() {
    const t = queue.shift();
    if (!t) { busy = false; return; }
    busy = true;
    try { vendetta.ui.toasts.showToast(t); } catch (e) {}
    console.log("[PTTSpy]", t);
    setTimeout(pump, 1800);
  }
  function say(t) { if (queue.length < 14) queue.push(t); if (!busy) pump(); }
  function chunks(s, n) { const o = []; for (let i = 0; i < s.length; i += n) o.push(s.slice(i, i + n)); return o; }

  return {
    onLoad() {
      unpatches.push(
        patcher.before("dispatch", FluxDispatcher, ([ev]) => {
          const t = ev && ev.type;
          if (!t || !RE.test(t)) return;
          const { type, ...rest } = ev;
          const data = JSON.stringify(rest);
          const key = t + data;
          if (seen.has(key)) return;
          seen.add(key);
          chunks(t, 26).forEach((c, i, a) => say("TYPE " + (i + 1) + "/" + a.length + ": " + c));
          chunks(data, 40).slice(0, 4).forEach((c, i) => say("DATA " + (i + 1) + ": " + c));
        })
      );
      const mods = [findByProps("setInputMode"), findByProps("toggleSelfMute"), findByProps("setPTTActive")].filter(Boolean);
      const done = new Set();
      for (const m of mods) {
        if (done.has(m)) continue; done.add(m);
        for (const k of Object.keys(m)) {
          if (typeof m[k] === "function" && RE.test(k))
            unpatches.push(patcher.before(k, m, (args) => say("CALL " + k + "(" + JSON.stringify(args).slice(0, 60) + ")")));
        }
      }
      say("PTT Spy v2 on. Press native PTT, then let go.");
    },
    onUnload() { unpatches.forEach((u) => u()); },
  };
})();

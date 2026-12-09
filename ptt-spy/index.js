(function () {
  const { metro, patcher } = vendetta;
  const { findByProps } = metro;
  const FluxDispatcher = metro.common.FluxDispatcher;
  const toast = (t) => { try { vendetta.ui.toasts.showToast(t); } catch (e) {} console.log("[PTTSpy]", t); };
  const unpatches = [];
  const seen = new Set();
  const RE = /ptt|push.?to.?talk|talk/i;

  return {
    onLoad() {
      // 1) every Flux event whose type looks PTT-related
      unpatches.push(
        patcher.before("dispatch", FluxDispatcher, ([ev]) => {
          const t = ev && ev.type;
          if (t && RE.test(t)) {
            const key = t + JSON.stringify(ev).slice(0, 80);
            if (!seen.has(key)) { seen.add(key); toast("EVENT " + t + " " + JSON.stringify(ev).slice(0, 120)); }
          }
        })
      );

      // 2) every function on likely voice action modules whose name looks PTT-related
      const mods = [
        findByProps("setInputMode"), findByProps("toggleSelfMute"),
        findByProps("setPTTActive"), findByProps("setPushToTalk"),
      ].filter(Boolean);
      const done = new Set();
      for (const m of mods) {
        if (done.has(m)) continue; done.add(m);
        for (const k of Object.keys(m)) {
          if (typeof m[k] === "function" && RE.test(k)) {
            unpatches.push(patcher.before(k, m, (args) => toast("CALL " + k + "(" + JSON.stringify(args).slice(0, 80) + ")")));
          }
        }
      }
      toast("PTT Spy on. Press the native PTT button in a call.");
    },
    onUnload() { unpatches.forEach((u) => u()); },
  };
})();

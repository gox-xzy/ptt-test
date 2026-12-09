(function () {
  const { metro } = vendetta;
  const queue = []; let busy = false;
  function pump() {
    const t = queue.shift();
    if (!t) { busy = false; return; }
    busy = true;
    try { vendetta.ui.toasts.showToast(t); } catch (e) {}
    console.log("[ChatPTT-list]", t);
    setTimeout(pump, 1800);
  }
  function say(t) { queue.push(t); if (!busy) pump(); }

  return {
    onLoad() {
      const mods = metro.modules || globalThis.modules;
      if (!mods) return say("no module registry found");
      const RE = /chat.?input|message.?input|input.?bar/i;
      const names = [];
      for (const id in mods) {
        try {
          const m = mods[id];
          if (!m || !m.isInitialized) continue;
          const ex = m.publicModule && m.publicModule.exports;
          const d = ex && ex.default;
          if (typeof d !== "function") continue;
          const nm = d.displayName || d.name;
          if (nm && RE.test(nm) && names.indexOf(nm) === -1) names.push(nm);
        } catch (e) {}
      }
      say("LIST ONLY (no patching). Found " + names.length);
      names.slice(0, 20).forEach((n, i) => say((i + 1) + "/" + names.length + ": " + n));
    },
    onUnload() {},
  };
})();

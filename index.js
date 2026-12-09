(function () {
  const { metro, patcher } = vendetta;
  const { findByStoreName } = metro;
  const { React, ReactNative: RN } = metro.common;
  const FluxDispatcher = metro.common.FluxDispatcher;
  const { View, Pressable, Text } = RN;

  const queue = []; let busy = false;
  function pump() {
    const t = queue.shift();
    if (!t) { busy = false; return; }
    busy = true;
    try { vendetta.ui.toasts.showToast(t); } catch (e) {}
    console.log("[ChatPTT]", t);
    setTimeout(pump, 1700);
  }
  function say(t) { if (queue.length < 16) queue.push(t); if (!busy) pump(); }

  const RTC = findByStoreName("RTCConnectionStore");
  function setPTT(active) {
    FluxDispatcher.dispatch({ type: "PUSH_TO_TALK_STATE_CHANGE", isActive: active, isPriority: false });
  }

  function PTTStrip({ src }) {
    const [held, setHeld] = React.useState(false);
    const call = RTC?.getChannelId ? String(RTC.getChannelId()) : "nostore";
    React.useEffect(() => () => setPTT(false), []);
    const set = (v) => { setHeld(v); setPTT(v); };
    return React.createElement(
      View,
      { style: { alignItems: "center", justifyContent: "center", height: 48, backgroundColor: "#d83c3e" } },
      React.createElement(
        Pressable,
        { onPressIn: () => set(true), onPressOut: () => set(false), style: { padding: 10 } },
        React.createElement(Text, { style: { color: "#fff", fontWeight: "700" } },
          (held ? "TALKING" : "HOLD TO TALK") + "  [" + src + " call:" + call + "]")
      )
    );
  }

  const unpatches = [];
  const rendered = new Set();
  const RE = /chat.?input|message.?input|input.?bar/i;

  return {
    onLoad() {
      const mods = metro.modules || globalThis.modules;
      if (!mods) return say("no module registry found");
      const hits = [];
      for (const id in mods) {
        try {
          const m = mods[id];
          if (!m || !m.isInitialized) continue;
          const ex = m.publicModule && m.publicModule.exports;
          if (!ex) continue;
          const d = ex.default;
          if (typeof d !== "function") continue;
          const nm = d.displayName || d.name;
          if (!nm || !RE.test(nm)) continue;
          if (hits.length >= 12) break;
          hits.push(nm);
          unpatches.push(patcher.after("default", ex, (_a, ret) => {
            if (!rendered.has(nm)) { rendered.add(nm); say("RENDER " + nm); }
            return React.createElement(React.Fragment, null, React.createElement(PTTStrip, { src: nm }), ret);
          }));
        } catch (e) {}
      }
      say("FOUND " + hits.length + ": " + (hits.join(", ") || "none"));
    },
    onUnload() { unpatches.forEach((u) => u()); setPTT(false); },
  };
})();

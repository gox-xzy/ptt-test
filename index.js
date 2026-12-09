(function () {
  const { metro, patcher } = vendetta;
  const { findByName, findByStoreName } = metro;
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
  function say(t) { if (queue.length < 14) queue.push(t); if (!busy) pump(); }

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
  return {
    onLoad() {
      const names = ["ChatInputGuard", "ChatInput", "ChatInputContainer", "ChatInputWrapper",
                     "MessagesWrapper", "Messages", "ChatView", "ChannelChat"];
      const found = [], missing = [];
      for (const n of names) {
        try {
          const mod = findByName(n, false);
          if (!mod || typeof mod.default !== "function") { missing.push(n); continue; }
          found.push(n);
          unpatches.push(patcher.after("default", mod, (_a, ret) => {
            if (!rendered.has(n)) { rendered.add(n); say("RENDER " + n); }
            return React.createElement(React.Fragment, null, React.createElement(PTTStrip, { src: n }), ret);
          }));
        } catch (e) { missing.push(n + "(err)"); }
      }
      say("FOUND: " + (found.join(", ") || "none"));
      say("MISSING: " + (missing.join(", ") || "none"));
    },
    onUnload() { unpatches.forEach((u) => u()); setPTT(false); },
  };
})();

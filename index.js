(function () {
  const { metro, patcher } = vendetta;
  const { findByStoreName } = metro;
  const { React, ReactNative: RN } = metro.common;
  const FluxDispatcher = metro.common.FluxDispatcher;
  const { View, Pressable, Text } = RN;
  const TARGET = "chatinputguardwrapper";

  const toast = (t) => { try { vendetta.ui.toasts.showToast(t); } catch (e) {} console.log("[ChatPTT]", t); };
  const RTC = findByStoreName("RTCConnectionStore");
  function setPTT(active) {
    FluxDispatcher.dispatch({ type: "PUSH_TO_TALK_STATE_CHANGE", isActive: active, isPriority: false });
  }

  // a crash inside the strip must never take the chat down
  class Safe extends React.Component {
    constructor(p) { super(p); this.state = { bad: false }; }
    static getDerivedStateFromError() { return { bad: true }; }
    componentDidCatch(e) { console.log("[ChatPTT] strip crashed", e); }
    render() { return this.state.bad ? null : this.props.children; }
  }

  function Strip() {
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
          (held ? "TALKING" : "HOLD TO TALK") + "  [call:" + call + "]")
      )
    );
  }

  const unpatches = [];
  let said = false;
  return {
    onLoad() {
      const mods = metro.modules || globalThis.modules;
      if (!mods) return toast("no module registry");
      let done = false;
      for (const id in mods) {
        try {
          const m = mods[id];
          if (!m || !m.isInitialized) continue;
          const ex = m.publicModule && m.publicModule.exports;
          const d = ex && ex.default;
          if (typeof d !== "function") continue;
          const nm = (d.displayName || d.name || "").toLowerCase();
          if (nm !== TARGET) continue;
          unpatches.push(patcher.after("default", ex, (_a, ret) => {
            if (!said) { said = true; toast("RENDER ChatInputGuardWrapper"); }
            return React.createElement(React.Fragment, null,
              React.createElement(Safe, null, React.createElement(Strip)), ret);
          }));
          done = true;
          break;
        } catch (e) {}
      }
      toast(done ? "patched ChatInputGuardWrapper" : "ChatInputGuardWrapper not found");
    },
    onUnload() { unpatches.forEach((u) => u()); setPTT(false); },
  };
})();

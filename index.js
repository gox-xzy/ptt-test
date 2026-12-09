(function () {
  const { metro, patcher } = vendetta;
  const { findByStoreName } = metro;
  const { React, ReactNative: RN } = metro.common;
  const FluxDispatcher = metro.common.FluxDispatcher;
  const { View, Pressable, Text } = RN;
  const TARGET = "chatinputguardwrapper";

  const RTC = findByStoreName("RTCConnectionStore");
  function setPTT(active) {
    FluxDispatcher.dispatch({ type: "PUSH_TO_TALK_STATE_CHANGE", isActive: active, isPriority: false });
  }

  // a crash inside the button must never take the chat down
  class Safe extends React.Component {
    constructor(p) { super(p); this.state = { bad: false }; }
    static getDerivedStateFromError() { return { bad: true }; }
    componentDidCatch(e) { console.log("[ChatPTT] button crashed", e); }
    render() { return this.state.bad ? null : this.props.children; }
  }

  // when several copies are mounted, only the most recent one draws
  const stack = [];
  const subs = new Set();
  const notify = () => subs.forEach((f) => f());
  function useIsTop() {
    const id = React.useRef(Math.random()).current;
    const [, force] = React.useState(0);
    React.useEffect(() => {
      const s = () => force((x) => x + 1);
      subs.add(s);
      stack.push(id);
      notify();
      return () => {
        subs.delete(s);
        const i = stack.indexOf(id);
        if (i > -1) stack.splice(i, 1);
        notify();
      };
    }, []);
    return stack[stack.length - 1] === id;
  }

  function useInCall() {
    const get = () => (RTC?.getChannelId ? !!RTC.getChannelId() : false);
    const [v, setV] = React.useState(get);
    React.useEffect(() => {
      const l = () => setV(get());
      RTC?.addChangeListener?.(l);
      l();
      return () => RTC?.removeChangeListener?.(l);
    }, []);
    return v;
  }

  function PTTButton() {
    const isTop = useIsTop();
    const inCall = useInCall();
    const [held, setHeld] = React.useState(false);
    React.useEffect(() => () => setPTT(false), []);
    if (!isTop || !inCall) return null;
    const set = (v) => { setHeld(v); setPTT(v); };
    return React.createElement(
      View,
      { pointerEvents: "box-none", style: { alignItems: "center", marginBottom: 18, zIndex: 50 } },
      React.createElement(
        Pressable,
        {
          onPressIn: () => set(true),
          onPressOut: () => set(false),
          style: { paddingHorizontal: 22, paddingVertical: 10, borderRadius: 20, backgroundColor: held ? "#23a55a" : "#4e5058" },
        },
        React.createElement(Text, { style: { color: "#fff", fontWeight: "700" } }, held ? "Talking…" : "Hold to talk")
      )
    );
  }

  const unpatches = [];
  return {
    onLoad() {
      const mods = metro.modules || globalThis.modules;
      if (!mods) return;
      for (const id in mods) {
        try {
          const m = mods[id];
          if (!m || !m.isInitialized) continue;
          const ex = m.publicModule && m.publicModule.exports;
          const d = ex && ex.default;
          if (typeof d !== "function") continue;
          if ((d.displayName || d.name || "").toLowerCase() !== TARGET) continue;
          unpatches.push(patcher.after("default", ex, (_a, ret) =>
            React.createElement(React.Fragment, null, React.createElement(Safe, null, React.createElement(PTTButton)), ret)));
          break;
        } catch (e) {}
      }
    },
    onUnload() { unpatches.forEach((u) => u()); setPTT(false); },
  };
})();

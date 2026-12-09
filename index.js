(function () {
  const { metro, patcher } = vendetta;
  const { findByName, findByStoreName } = metro;
  const { React, ReactNative: RN } = metro.common;
  const FluxDispatcher = metro.common.FluxDispatcher;
  const { View, Pressable, Text } = RN;
  const toast = (t) => { try { vendetta.ui.toasts.showToast(t); } catch (e) {} console.log("[ChatPTT]", t); };

  const RTC = findByStoreName("RTCConnectionStore");

  function setPTT(active) {
    FluxDispatcher.dispatch({ type: "PUSH_TO_TALK_STATE_CHANGE", isActive: active, isPriority: false });
  }

  function useInCall() {
    const get = () => (RTC?.getChannelId ? !!RTC.getChannelId() : true); // if store missing, show anyway
    const [v, setV] = React.useState(get);
    React.useEffect(() => {
      const l = () => setV(get());
      RTC?.addChangeListener?.(l);
      l();
      return () => RTC?.removeChangeListener?.(l);
    }, []);
    return v;
  }

  let owner = null; // only one patched component draws the button
  function PTTButton({ src }) {
    if (owner === null) owner = src;
    const inCall = useInCall();
    const [held, setHeld] = React.useState(false);

    React.useEffect(() => () => {
      if (owner === src) owner = null;
      setPTT(false);
    }, []);

    if (owner !== src || !inCall) return null;

    const set = (v) => { setHeld(v); setPTT(v); };
    return React.createElement(
      View,
      { pointerEvents: "box-none", style: { position: "absolute", right: 12, bottom: 90, zIndex: 9999, elevation: 9999 } },
      React.createElement(
        Pressable,
        {
          onPressIn: () => set(true),
          onPressOut: () => set(false),
          style: { paddingHorizontal: 16, paddingVertical: 12, borderRadius: 18, backgroundColor: held ? "#23a55a" : "#4e5058" },
        },
        React.createElement(Text, { style: { color: "#fff", fontWeight: "700" } }, held ? "Talking…" : "Hold to talk")
      )
    );
  }

  const unpatches = [];
  return {
    onLoad() {
      const names = ["ChatInputGuard", "ChatInput", "ChatInputContainer", "ChatInputWrapper",
                     "MessagesWrapper", "Messages", "ChatView", "ChannelChat"];
      const patched = [];
      for (const n of names) {
        try {
          const mod = findByName(n, false);
          if (!mod || typeof mod.default !== "function") continue;
          unpatches.push(patcher.after("default", mod, (_a, ret) =>
            React.createElement(React.Fragment, null, ret, React.createElement(PTTButton, { src: n }))));
          patched.push(n);
        } catch (e) { console.log("[ChatPTT] patch failed", n, e); }
      }
      toast(patched.length ? "ChatPTT patched: " + patched.join(", ") : "ChatPTT: nothing found");
    },
    onUnload() { unpatches.forEach((u) => u()); owner = null; setPTT(false); },
  };
})();

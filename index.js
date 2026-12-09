(function () {
  const { metro, patcher } = vendetta;
  const { findByProps, findByName, findByStoreName } = metro;
  const { React, ReactNative: RN } = metro.common;
  const { View, Pressable, Text } = RN;
  const toast = (t) => { try { vendetta.ui.toasts.showToast(t); } catch (e) {} console.log("[ChatPTT]", t); };

  const RTC = findByStoreName("RTCConnectionStore");
  const ME = findByStoreName("MediaEngineStore");

  // own store hook, no dependency on useStateFromStores
  function useStore(store, getter) {
    const [v, setV] = React.useState(() => { try { return getter(); } catch (e) { return undefined; } });
    React.useEffect(() => {
      const l = () => { try { setV(getter()); } catch (e) {} };
      store?.addChangeListener?.(l);
      l();
      return () => store?.removeChangeListener?.(l);
    }, []);
    return v;
  }

  let pttFn;
  function findPTT() {
    if (pttFn) return pttFn;
    const actions = findByProps("setPTTActive") || findByProps("setInputMode") || findByProps("toggleSelfMute");
    if (!actions) return null;
    const key = Object.keys(actions).find((k) => /ptt|pushtotalk/i.test(k));
    if (key) pttFn = actions[key].bind(actions);
    return pttFn;
  }

  const mounted = new Set();
  function PTTButton({ src }) {
    const inCall = useStore(RTC, () => !!RTC.getChannelId?.());
    const mode = useStore(ME, () => ME.getMode?.());
    const [held, setHeld] = React.useState(false);

    React.useEffect(() => {
      if (!mounted.has(src)) { mounted.add(src); toast("ChatPTT button mounted via " + src); }
    }, []);

    const set = (v) => { setHeld(v); findPTT()?.(v); };
    return React.createElement(
      View,
      { pointerEvents: "box-none", style: { position: "absolute", right: 12, bottom: 90, zIndex: 9999, elevation: 9999 } },
      React.createElement(
        Pressable,
        {
          onPressIn: () => set(true),
          onPressOut: () => set(false),
          style: { padding: 12, borderRadius: 16, backgroundColor: held ? "#23a55a" : "#d83c3e" },
        },
        React.createElement(Text, { style: { color: "#fff", fontWeight: "700" } },
          (held ? "TALKING" : "PTT") + " [" + src + " rtc:" + !!RTC + " me:" + !!ME + " call:" + inCall + " mode:" + mode + "]")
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
    onUnload() { unpatches.forEach((u) => u()); findPTT()?.(false); },
  };
})();

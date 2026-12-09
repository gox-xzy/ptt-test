(function () {
  const { metro, patcher } = vendetta;
  const { findByProps, findByName, findByStoreName } = metro;
  const { React, ReactNative: RN } = metro.common;
  const { View, Pressable, Text } = RN;

  const RTCConnectionStore = findByStoreName("RTCConnectionStore");
  const MediaEngineStore = findByStoreName("MediaEngineStore");
  const useStateFromStores = findByProps("useStateFromStores")?.useStateFromStores;

  // Find whatever function the call screen's PTT button uses to key the mic.
  let pttFn;
  function findPTT() {
    if (pttFn) return pttFn;
    const actions =
      findByProps("setPTTActive") ||
      findByProps("setInputMode") ||
      findByProps("toggleSelfMute");
    if (!actions) return null;
    const key = Object.keys(actions).find((k) => /ptt|pushtotalk/i.test(k));
    if (key) pttFn = actions[key].bind(actions);
    else console.log("[ChatPTT] no PTT fn found, keys:", Object.keys(actions));
    return pttFn;
  }

  function PTTButton() {
    const inCall = useStateFromStores([RTCConnectionStore], () => !!RTCConnectionStore.getChannelId?.());
    const isPTT = useStateFromStores([MediaEngineStore], () => MediaEngineStore.getMode?.() === "PUSH_TO_TALK");
    const [held, setHeld] = React.useState(false);

    React.useEffect(() => () => findPTT()?.(false), []); // release on unmount

    const DEBUG = true;
    if (!DEBUG && (!inCall || !isPTT)) return null;

    const set = (v) => { setHeld(v); findPTT()?.(v); };

    return React.createElement(
      View,
      { style: { alignItems: "center", paddingVertical: 6 } },
      React.createElement(
        Pressable,
        {
          onPressIn: () => set(true),
          onPressOut: () => set(false),
          style: {
            paddingHorizontal: 24, paddingVertical: 10, borderRadius: 20,
            backgroundColor: held ? "#23a55a" : "#4e5058",
          },
        },
        React.createElement(Text, { style: { color: "#fff", fontWeight: "600" } },
          held ? "Talking…" : "Hold to talk [call:" + inCall + " ptt:" + isPTT + "]")
      )
    );
  }

  const unpatches = [];

  return {
    onLoad() {
      const toast = (t) => { try { vendetta.ui.toasts.showToast(t); } catch (e) { console.log(t); } };
      const names = ["ChatInputGuard", "ChatInput", "ChatInputContainer", "ChatInputWrapper"];
      let patched = [];
      for (const n of names) {
        try {
          const mod = findByName(n, false);
          if (!mod || typeof mod.default !== "function") continue;
          unpatches.push(
            patcher.after("default", mod, (_a, ret) =>
              React.createElement(React.Fragment, null, React.createElement(PTTButton), ret)
            )
          );
          patched.push(n);
          break; // only patch the first match so the button isn't duplicated
        } catch (e) { console.log("[ChatPTT] patch failed for", n, e); }
      }
      toast(patched.length ? "ChatPTT patched: " + patched.join(", ")
                           : "ChatPTT: no chat input component found");
    },
    onUnload() {
      unpatches.forEach((u) => u());
      findPTT()?.(false);
    },
  };
})();

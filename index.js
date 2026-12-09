(function () {
const { findByProps, findByStoreName } = vendetta.metro;
const { React, ReactNative: RN } = vendetta.metro.common;
const { showToast } = vendetta.ui.toasts;

const RTC = findByStoreName("RTCConnectionStore");
const { AppRegistry } = RN;

const engine =
  findByProps("setTransmitting") ||
  findByProps("setPushToTalk") ||
  findByProps("setSelfMute");

function setTalking(on) {
  try {
    if (engine?.setTransmitting) return engine.setTransmitting(on);
    if (engine?.setPushToTalk) return engine.setPushToTalk(on);
    if (engine?.setSelfMute) return engine.setSelfMute(!on);
    showToast("PTT: no voice engine found");
  } catch (e) {
    showToast("PTT error: " + e.message);
  }
}

function useInCall() {
  const [c, setC] = React.useState(!!RTC?.getChannelId?.());
  React.useEffect(() => {
    const f = () => setC(!!RTC?.getChannelId?.());
    RTC?.addChangeListener?.(f);
    return () => RTC?.removeChangeListener?.(f);
  }, []);
  return c;
}

const pos = new RN.Animated.ValueXY({ x: 20, y: 300 });
let shown = false;

function PTTButton() {
  const inCall = useInCall();
  const [down, setDown] = React.useState(false);
  const moved = React.useRef(false);

  const pan = React.useRef(
    RN.PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onPanResponderGrant: () => {
        moved.current = false;
        pos.setOffset({ x: pos.x._value, y: pos.y._value });
        pos.setValue({ x: 0, y: 0 });
        setDown(true);
        setTalking(true);
      },
      onPanResponderMove: (e, g) => {
        if (Math.abs(g.dx) + Math.abs(g.dy) > 12) {
          moved.current = true;
          setTalking(false);
          setDown(false);
        }
        if (moved.current) RN.Animated.event([null, { dx: pos.x, dy: pos.y }], { useNativeDriver: false })(e, g);
      },
      onPanResponderRelease: () => {
        pos.flattenOffset();
        setDown(false);
        setTalking(false);
      },
      onPanResponderTerminate: () => {
        setDown(false);
        setTalking(false);
      },
    })
  ).current;

  return React.createElement(
    RN.Animated.View,
    {
      ...pan.panHandlers,
      style: {
        position: "absolute",
        width: 72,
        height: 72,
        borderRadius: 36,
        backgroundColor: down ? "#3ba55d" : inCall ? "#5865f2" : "#6b6f7a",
        alignItems: "center",
        justifyContent: "center",
        elevation: 20,
        zIndex: 9999,
        opacity: 0.92,
        transform: pos.getTranslateTransform(),
      },
    },
    React.createElement(RN.Text, { style: { color: "#fff", fontWeight: "700" } }, down ? "LIVE" : "PTT")
  );
}

let unpatch;

function Overlay({ children }) {
  const [full, setFull] = React.useState(false);
  const onLayout = (e) => {
    const { width, height } = e.nativeEvent.layout;
    const d = RN.Dimensions.get("window");
    const ok = width >= d.width * 0.95 && height >= d.height * 0.8;
    setFull(ok);
    if (ok && !shown) {
      shown = true;
      showToast("PTT: overlay on screen");
    }
  };
  return React.createElement(
    React.Fragment,
    null,
    children,
    React.createElement(
      RN.View,
      {
        pointerEvents: "box-none",
        onLayout,
        style: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, zIndex: 9999 },
      },
      full ? React.createElement(PTTButton) : null
    )
  );
}

const onLoad = () => {
  try {
    const { findByName, findByProps } = vendetta.metro;
    const tries = [
      ["AppContainer", () => findByName("AppContainer")],
      ["AppContainer", () => findByName("AppContainer", false)?.default],
      ["AppContainer", () => findByName("AppContainer", false)],
      ["ErrorBoundary", () => findByName("ErrorBoundary")],
    ];
    let label, T;
    for (const [l, f] of tries) {
      let c;
      try { c = f(); } catch (e) {}
      if (c?.prototype?.render) { label = l; T = c; break; }
    }
    if (!T) return showToast("PTT: no root found");
    unpatch = vendetta.patcher.after("render", T.prototype, (_, res) =>
      React.createElement(Overlay, null, res)
    );
    setTimeout(() => {
      try {
        const names = ["AppContainer","NavigationContainer","Portal","PortalContainer","MainTabs","Tabs","Chat","ChatInput","VoiceBar","VoiceConnectedBar","CallBar","RTCConnectionStatus","App","Root","AppRoot","AlertContainer","ToastContainer","DismissibleLayer","Layer","MobileStatusBar"];
        const hit = names.filter((n) => { try { return !!findByName(n); } catch (e) { return false; } });
        showToast("PTT found: " + (hit.join(", ") || "none") + (shown ? "" : " | NO overlay"));
      } catch (e) {}
    }, 4000);
    showToast("PTT via " + label + " | store:" + !!RTC + " engine:" + !!engine);
  } catch (e) {
    showToast("PTT load error: " + e.message);
  }
};

const onUnload = () => { unpatch?.(); shown = false; };

return { onLoad, onUnload };
})()

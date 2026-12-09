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

function PTTButton() {
  const inCall = useInCall();
  const [down, setDown] = React.useState(false);
  const pos = React.useRef(new RN.Animated.ValueXY({ x: 20, y: 300 })).current;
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
let owner = null;
let idc = 0;

function Overlay({ children }) {
  const id = React.useRef(++idc).current;
  if (owner === null) owner = id;
  React.useEffect(() => () => { if (owner === id) owner = null; }, []);
  if (owner !== id) return children;
  return React.createElement(
    RN.View,
    { style: { flex: 1 } },
    children,
    React.createElement(
      RN.View,
      { pointerEvents: "box-none", style: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, zIndex: 9999 } },
      React.createElement(PTTButton)
    )
  );
}

const onLoad = () => {
  try {
    const { findByName } = vendetta.metro;
    let label = "AppContainer";
    let T = findByName("AppContainer");
    if (!T?.prototype?.render) {
      label = "ErrorBoundary";
      T = findByName("ErrorBoundary");
    }
    if (!T?.prototype?.render) return showToast("PTT: no root found");
    unpatch = vendetta.patcher.after("render", T.prototype, (_, res) =>
      React.createElement(Overlay, null, res)
    );
    showToast("PTT via " + label + " | store:" + !!RTC + " engine:" + !!engine);
  } catch (e) {
    showToast("PTT load error: " + e.message);
  }
};

const onUnload = () => { unpatch?.(); owner = null; };

return { onLoad, onUnload };
})()

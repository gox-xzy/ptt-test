import { React, ReactNative } from "@metro/common";
import { findByProps, findByStoreName } from "@metro/filters";
import { storage } from "@plugin";

const { View, PanResponder, Animated, Vibration, Dimensions } = ReactNative;

const roots = [
  typeof vendetta !== "undefined" ? vendetta : null,
  typeof bunny !== "undefined" ? bunny : null,
  typeof revenge !== "undefined" ? revenge : null,
  typeof window !== "undefined" ? (window as any).vendetta : null,
  typeof window !== "undefined" ? (window as any).bunny : null,
  typeof window !== "undefined" ? (window as any).revenge : null,
].filter(Boolean) as any[];

const patcher = roots.find((r) => r?.patcher)?.patcher;

const MediaEngineStore = findByStoreName("MediaEngineStore");
const VoiceStateStore = findByStoreName("VoiceStateStore");
const UserStore = findByStoreName("UserStore");
const AudioActionCreators = findByProps("setPTTActive", "toggleSelfMute");
const FluxUtils = findByProps("useStateFromStores");

const RootViewModule =
  findByProps("AppContainer") ?? findByProps("RootNavigationContainer");

storage.posX ??= Dimensions.get("window").width - 96;
storage.posY ??= Dimensions.get("window").height - 220;
storage.buttonSize ??= 68;
storage.haptics ??= true;

function FloatingPTTButton() {
  const [pressing, setPressing] = React.useState(false);

  const { inVoice, isPTTMode } = FluxUtils.useStateFromStores(
    [VoiceStateStore, MediaEngineStore, UserStore],
    () => {
      const userId = UserStore.getCurrentUser()?.id;
      const voiceState = userId
        ? VoiceStateStore.getVoiceStateForUser(userId)
        : null;
      const mode = MediaEngineStore.getMode?.();

      return {
        inVoice: Boolean(voiceState?.channelId),
        isPTTMode: mode === "PUSH_TO_TALK",
      };
    }
  );

  const pan = React.useRef(
    new Animated.ValueXY({ x: storage.posX, y: storage.posY })
  ).current;
  const isDragging = React.useRef(false);
  const startPos = React.useRef({ x: storage.posX, y: storage.posY });

  const activatePTT = (active: boolean) => {
    setPressing(active);
    if (storage.haptics && active) {
      Vibration.vibrate(15);
    }
    AudioActionCreators?.setPTTActive?.(active);
  };

  const panResponder = React.useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,

        onPanResponderGrant: () => {
          isDragging.current = false;
          startPos.current = {
            x: (pan.x as any)._value,
            y: (pan.y as any)._value,
          };
          activatePTT(true);
        },

        onPanResponderMove: (_, gesture) => {
          if (Math.abs(gesture.dx) > 12 || Math.abs(gesture.dy) > 12) {
            isDragging.current = true;
          }
          if (isDragging.current) {
            const { width, height } = Dimensions.get("window");
            const size = storage.buttonSize;
            const nextX = Math.max(
              8,
              Math.min(width - size - 8, startPos.current.x + gesture.dx)
            );
            const nextY = Math.max(
              32,
              Math.min(height - size - 32, startPos.current.y + gesture.dy)
            );
            pan.setValue({ x: nextX, y: nextY });
          }
        },

        onPanResponderRelease: () => {
          activatePTT(false);
          if (isDragging.current) {
            storage.posX = (pan.x as any)._value;
            storage.posY = (pan.y as any)._value;
          }
        },

        onPanResponderTerminate: () => {
          activatePTT(false);
        },
      }),
    []
  );

  React.useEffect(() => {
    if (!inVoice && pressing) {
      activatePTT(false);
    }
  }, [inVoice]);

  if (!inVoice || !isPTTMode) return null;

  const size = storage.buttonSize;

  return (
    <Animated.View
      {...panResponder.panHandlers}
      style={{
        position: "absolute",
        transform: [{ translateX: pan.x }, { translateY: pan.y }],
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: pressing ? "#23A55A" : "rgba(30, 31, 34, 0.92)",
        borderWidth: 2.5,
        borderColor: pressing ? "#57F287" : "rgba(255, 255, 255, 0.25)",
        justifyContent: "center",
        alignItems: "center",
        elevation: 12,
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.4,
        shadowRadius: 6,
        zIndex: 99999,
      }}
    >
      <View
        style={{
          width: size * 0.36,
          height: size * 0.36,
          borderRadius: (size * 0.36) / 2,
          backgroundColor: pressing ? "#FFFFFF" : "#B5BAC1",
        }}
      />
    </Animated.View>
  );
}

let unpatch: (() => void) | undefined;

export default {
  onLoad() {
    if (!RootViewModule || !patcher?.after) return;

    const targetKey = RootViewModule.AppContainer
      ? "AppContainer"
      : "RootNavigationContainer";

    unpatch = patcher.after(targetKey, RootViewModule, (_, res) => {
      return (
        <View style={{ flex: 1 }}>
          {res}
          <FloatingPTTButton />
        </View>
      );
    });
  },

  onUnload() {
    AudioActionCreators?.setPTTActive?.(false);
    unpatch?.();
  },
};

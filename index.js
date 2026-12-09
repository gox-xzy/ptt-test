(function() {
  "use strict";
  var rt = typeof revenge !== "undefined" ? revenge : (typeof bunny !== "undefined" ? bunny : vendetta);
  var React = rt.metro.common.React;
  var ReactNative = rt.metro.common.ReactNative;
  var findByProps = rt.metro.filters.findByProps;
  var findByStoreName = rt.metro.filters.findByStoreName;
  var after = rt.patcher.after;
  var storage = rt.plugin.storage;

  var View = ReactNative.View;
  var PanResponder = ReactNative.PanResponder;
  var Animated = ReactNative.Animated;
  var Vibration = ReactNative.Vibration;
  var Dimensions = ReactNative.Dimensions;

  var MediaEngineStore = findByStoreName("MediaEngineStore");
  var VoiceStateStore = findByStoreName("VoiceStateStore");
  var UserStore = findByStoreName("UserStore");
  var AudioActionCreators = findByProps("setPTTActive", "toggleSelfMute");
  var FluxUtils = findByProps("useStateFromStores");

  var RootViewModule = findByProps("AppContainer") || findByProps("RootNavigationContainer");

  if (storage.posX == null) storage.posX = Dimensions.get("window").width - 96;
  if (storage.posY == null) storage.posY = Dimensions.get("window").height - 220;
  if (storage.buttonSize == null) storage.buttonSize = 68;
  if (storage.haptics == null) storage.haptics = true;

  function FloatingPTTButton() {
    var pressState = React.useState(false);
    var pressing = pressState[0];
    var setPressing = pressState[1];

    var voiceInfo = FluxUtils.useStateFromStores(
      [VoiceStateStore, MediaEngineStore, UserStore],
      function() {
        var currentUser = UserStore.getCurrentUser ? UserStore.getCurrentUser() : null;
        var userId = currentUser ? currentUser.id : null;
        var voiceState = userId ? VoiceStateStore.getVoiceStateForUser(userId) : null;
        var mode = MediaEngineStore.getMode ? MediaEngineStore.getMode() : null;
        return {
          inVoice: Boolean(voiceState && voiceState.channelId),
          isPTTMode: mode === "PUSH_TO_TALK"
        };
      }
    );

    var inVoice = voiceInfo.inVoice;
    var isPTTMode = voiceInfo.isPTTMode;

    var pan = React.useRef(
      new Animated.ValueXY({ x: storage.posX, y: storage.posY })
    ).current;
    var isDragging = React.useRef(false);
    var startPos = React.useRef({ x: storage.posX, y: storage.posY });

    var activatePTT = function(active) {
      setPressing(active);
      if (storage.haptics && active) {
        Vibration.vibrate(15);
      }
      if (AudioActionCreators && AudioActionCreators.setPTTActive) {
        AudioActionCreators.setPTTActive(active);
      }
    };

    var panResponder = React.useMemo(function() {
      return PanResponder.create({
        onStartShouldSetPanResponder: function() { return true; },
        onMoveShouldSetPanResponder: function() { return true; },
        onPanResponderGrant: function() {
          isDragging.current = false;
          startPos.current = {
            x: pan.x._value,
            y: pan.y._value
          };
          activatePTT(true);
        },
        onPanResponderMove: function(_, gesture) {
          if (Math.abs(gesture.dx) > 12 || Math.abs(gesture.dy) > 12) {
            isDragging.current = true;
          }
          if (isDragging.current) {
            var dims = Dimensions.get("window");
            var size = storage.buttonSize;
            var nextX = Math.max(8, Math.min(dims.width - size - 8, startPos.current.x + gesture.dx));
            var nextY = Math.max(32, Math.min(dims.height - size - 32, startPos.current.y + gesture.dy));
            pan.setValue({ x: nextX, y: nextY });
          }
        },
        onPanResponderRelease: function() {
          activatePTT(false);
          if (isDragging.current) {
            storage.posX = pan.x._value;
            storage.posY = pan.y._value;
          }
        },
        onPanResponderTerminate: function() {
          activatePTT(false);
        }
      });
    }, []);

    React.useEffect(function() {
      if (!inVoice && pressing) {
        activatePTT(false);
      }
    }, [inVoice]);

    if (!inVoice || !isPTTMode) return null;

    var size = storage.buttonSize;

    return React.createElement(
      Animated.View,
      Object.assign({}, panResponder.panHandlers, {
        style: {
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
          zIndex: 99999
        }
      }),
      React.createElement(View, {
        style: {
          width: size * 0.36,
          height: size * 0.36,
          borderRadius: (size * 0.36) / 2,
          backgroundColor: pressing ? "#FFFFFF" : "#B5BAC1"
        }
      })
    );
  }

  var unpatch;

  return {
    onLoad: function() {
      if (!RootViewModule) return;
      var targetKey = RootViewModule.AppContainer ? "AppContainer" : "RootNavigationContainer";
      unpatch = after(targetKey, RootViewModule, function(_, res) {
        return React.createElement(
          View,
          { style: { flex: 1 } },
          res,
          React.createElement(FloatingPTTButton, null)
        );
      });
    },
    onUnload: function() {
      if (AudioActionCreators && AudioActionCreators.setPTTActive) {
        AudioActionCreators.setPTTActive(false);
      }
      if (unpatch) unpatch();
    }
  };
})();

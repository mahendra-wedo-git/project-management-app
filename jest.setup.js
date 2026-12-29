const mockMemStore = new Map();

jest.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: {
    getItem: jest.fn(key => Promise.resolve(mockMemStore.get(key) ?? null)),
    setItem: jest.fn((key, val) => {
      mockMemStore.set(key, val);
      return Promise.resolve();
    }),
    removeItem: jest.fn(key => {
      mockMemStore.delete(key);
      return Promise.resolve();
    }),
    getMany: jest.fn(keys => {
      const out = {};
      keys.forEach(k => {
        out[k] = mockMemStore.get(k) ?? null;
      });
      return Promise.resolve(out);
    }),
    setMany: jest.fn(entries => {
      Object.entries(entries).forEach(([k, v]) => mockMemStore.set(k, v));
      return Promise.resolve();
    }),
    removeMany: jest.fn(keys => {
      keys.forEach(k => mockMemStore.delete(k));
      return Promise.resolve();
    }),
    clear: jest.fn(() => {
      mockMemStore.clear();
      return Promise.resolve();
    }),
  },
}));

jest.mock('@react-native-community/netinfo', () => ({
  fetch: jest.fn(() => Promise.resolve({ isConnected: true, type: 'wifi' })),
  addEventListener: jest.fn(() => jest.fn()),
}));

jest.mock('react-native-config', () => ({
  __esModule: true,
  default: {
    BASE_API: 'https://timely-dev.wedowebapps.in',
    GOOGLE_CLIENT_ID: '',
    GOOGLE_SERVER_CLIENT_ID: '',
    GOOGLE_IOS_CLIENT_ID: '',
    REVERSED_GOOGLE_IOS_CLIENT_ID: '',
    UNSPLASH_API: '',
  },
  BASE_API: 'https://timely-dev.wedowebapps.in',
}));

jest.mock('@react-native-google-signin/google-signin', () => ({
  GoogleSignin: {
    configure: jest.fn(),
    hasPlayServices: jest.fn(() => Promise.resolve(true)),
    signIn: jest.fn(() => Promise.resolve({ data: { idToken: null } })),
    signOut: jest.fn(() => Promise.resolve()),
  },
}));

jest.mock('@notifee/react-native', () => ({
  __esModule: true,
  AndroidImportance: { HIGH: 4, DEFAULT: 3 },
  AuthorizationStatus: { DENIED: 0, AUTHORIZED: 1, PROVISIONAL: 2 },
  EventType: {
    DISMISSED: 0,
    PRESS: 1,
    ACTION_PRESS: 2,
    DELIVERED: 3,
  },
  default: {
    requestPermission: jest.fn(() => Promise.resolve({ authorizationStatus: 1 })),
    createChannel: jest.fn(() => Promise.resolve('default')),
    displayNotification: jest.fn(() => Promise.resolve()),
    onForegroundEvent: jest.fn(() => jest.fn()),
    onBackgroundEvent: jest.fn(),
    getInitialNotification: jest.fn(() => Promise.resolve(null)),
  },
}));

jest.mock('@sentry/react-native', () => ({
  init: jest.fn(),
  captureException: jest.fn(),
  wrap: jest.fn(c => c),
}));

jest.mock('posthog-react-native', () => ({
  __esModule: true,
  default: jest.fn().mockImplementation(() => ({
    capture: jest.fn(),
    identify: jest.fn(),
  })),
}));

jest.mock('react-native-gesture-handler', () => {
  const View = require('react-native').View;
  const makePan = () => {
    const chain = {
      enabled: () => chain,
      activeOffsetX: () => chain,
      failOffsetY: () => chain,
      onStart: () => chain,
      onUpdate: () => chain,
      onEnd: () => chain,
      onFinalize: () => chain,
    };
    return chain;
  };
  return {
    GestureHandlerRootView: View,
    GestureDetector: ({ children }) => children,
    Gesture: { Pan: makePan },
    Swipeable: View,
    DrawerLayout: View,
    State: {},
    PanGestureHandler: View,
    TapGestureHandler: View,
    ScrollView: require('react-native').ScrollView,
  };
});

jest.mock('react-native-reanimated', () => {
  const React = require('react');
  const { View, Text, ScrollView } = require('react-native');
  return {
    __esModule: true,
    default: {
      call: () => {},
      View,
      Text,
      ScrollView: React.forwardRef((props, ref) =>
        React.createElement(ScrollView, { ...props, ref }),
      ),
      createAnimatedComponent: c => c,
    },
    useSharedValue: v => React.useRef({ value: v }).current,
    useAnimatedStyle: fn => (typeof fn === 'function' ? fn() : {}),
    useAnimatedScrollHandler: () => jest.fn(),
    cancelAnimation: jest.fn(),
    interpolate: (v, input, output) => {
      if (!Array.isArray(input) || !Array.isArray(output) || input.length < 2) {
        return v;
      }
      const clamped = Math.max(input[0], Math.min(input[input.length - 1], v));
      const ratio = (clamped - input[0]) / (input[input.length - 1] - input[0] || 1);
      return output[0] + ratio * (output[output.length - 1] - output[0]);
    },
    Extrapolation: { CLAMP: 'clamp', EXTEND: 'extend', IDENTITY: 'identity' },
    withTiming: v => v,
    withSpring: v => v,
    withSequence: (...args) => args[args.length - 1],
    withRepeat: v => v,
    withDelay: (_delay, v) => v,
    Easing: {
      linear: jest.fn(),
      cubic: jest.fn(),
      quad: jest.fn(),
      out: fn => fn,
    },
    runOnJS: fn => fn,
  };
});

jest.mock('@gorhom/bottom-sheet', () => {
  const React = require('react');
  const { View, ScrollView } = require('react-native');
  return {
    __esModule: true,
    BottomSheetModalProvider: ({ children }) => React.createElement(View, null, children),
    BottomSheetModal: React.forwardRef(({ children }, _ref) =>
      React.createElement(View, null, children),
    ),
    BottomSheetScrollView: ScrollView,
    BottomSheetView: View,
    BottomSheetBackdrop: () => null,
    default: React.forwardRef(({ children }, _ref) =>
      React.createElement(View, null, children),
    ),
  };
});

jest.mock('react-native-safe-area-context', () => {
  const React = require('react');
  const { View } = require('react-native');
  const inset = { top: 0, right: 0, bottom: 0, left: 0 };
  const frame = { x: 0, y: 0, width: 390, height: 844 };
  const SafeAreaInsetsContext = React.createContext(inset);
  const SafeAreaFrameContext = React.createContext(frame);
  return {
    SafeAreaInsetsContext,
    SafeAreaFrameContext,
    SafeAreaProvider: ({ children }) => React.createElement(View, null, children),
    SafeAreaView: ({ children, style }) => React.createElement(View, { style }, children),
    useSafeAreaInsets: () => inset,
    useSafeAreaFrame: () => frame,
    initialWindowMetrics: { frame, insets: inset },
  };
});

jest.mock('@react-native-documents/picker', () => ({
  pick: jest.fn(() => Promise.resolve([])),
}));

jest.mock('react-native-image-picker', () => ({
  launchImageLibrary: jest.fn(() => Promise.resolve({ didCancel: true })),
  launchCamera: jest.fn(() => Promise.resolve({ didCancel: true })),
}));

jest.mock('react-native-webview', () => ({
  WebView: () => null,
}));

jest.mock('lucide-react-native', () => {
  const React = require('react');
  const { View } = require('react-native');
  return new Proxy(
    {},
    {
      get: (_target, prop) => {
        if (prop === '__esModule') return true;
        return props => React.createElement(View, props);
      },
    },
  );
});

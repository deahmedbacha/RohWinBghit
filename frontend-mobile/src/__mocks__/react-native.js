// src/__mocks__/react-native.js
// Mock complet de react-native pour l'environnement Node/Jest
// Ne pas utiliser jest.requireActual (charge les TurboModules natifs → crash)

const AppState = {
  addEventListener: jest.fn(() => ({ remove: jest.fn() })),
  removeEventListener: jest.fn(),
  currentState: 'active',
};

const Platform = {
  OS: 'ios',
  select: (obj) => obj.ios ?? obj.default,
};

const Alert = {
  alert: jest.fn(),
};

const Linking = {
  openURL: jest.fn(),
  getInitialURL: jest.fn(() => Promise.resolve(null)),
};

const Dimensions = {
  get: jest.fn(() => ({ width: 375, height: 812 })),
  addEventListener: jest.fn(() => ({ remove: jest.fn() })),
};

const PixelRatio = {
  get: jest.fn(() => 2),
  getFontScale: jest.fn(() => 1),
};

const StyleSheet = {
  create: (styles) => styles,
  flatten: (style) => style,
  hairlineWidth: 1,
};

const Animated = {
  Value: jest.fn(() => ({
    setValue: jest.fn(),
    interpolate: jest.fn(),
  })),
  timing: jest.fn(() => ({ start: jest.fn() })),
  spring: jest.fn(() => ({ start: jest.fn() })),
  View: 'Animated.View',
  Text: 'Animated.Text',
};

module.exports = {
  AppState,
  Platform,
  Alert,
  Linking,
  Dimensions,
  PixelRatio,
  StyleSheet,
  Animated,
  View: 'View',
  Text: 'Text',
  Image: 'Image',
  TouchableOpacity: 'TouchableOpacity',
  TouchableHighlight: 'TouchableHighlight',
  TouchableWithoutFeedback: 'TouchableWithoutFeedback',
  ScrollView: 'ScrollView',
  FlatList: 'FlatList',
  ActivityIndicator: 'ActivityIndicator',
  Modal: 'Modal',
  TextInput: 'TextInput',
  SafeAreaView: 'SafeAreaView',
  KeyboardAvoidingView: 'KeyboardAvoidingView',
  StatusBar: { setBarStyle: jest.fn(), setHidden: jest.fn(), currentHeight: 0 },
  NativeModules: {},
  NativeEventEmitter: jest.fn(() => ({
    addListener: jest.fn(() => ({ remove: jest.fn() })),
    removeAllListeners: jest.fn(),
  })),
  I18nManager: { isRTL: false },
  Appearance: { getColorScheme: jest.fn(() => 'light') },
};

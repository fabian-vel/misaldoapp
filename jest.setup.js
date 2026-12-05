const mockSafeAreaContext = require('react-native-safe-area-context/jest/mock').default;

jest.mock('react-native-safe-area-context', () => mockSafeAreaContext);

// Animaciones: los simuladores oficiales no cargan con jest-expo; este salta al valor final.
jest.mock('react-native-worklets', () => ({ scheduleOnRN: (fn, ...args) => fn(...args) }));
jest.mock('react-native-reanimated', () => {
  const { View } = require('react-native');
  const valor = (inicial) => {
    let actual = inicial;
    return { get: () => actual, set: (nuevo) => (actual = nuevo) };
  };
  return {
    __esModule: true,
    default: { View, createAnimatedComponent: (componente) => componente },
    Easing: { out: () => undefined, cubic: undefined },
    withTiming: (destino) => destino,
    useSharedValue: (inicial) => require('react').useState(() => valor(inicial))[0],
    useAnimatedStyle: (estilo) => estilo(),
    useAnimatedProps: (props) => props(),
    useAnimatedReaction: () => undefined,
  };
});

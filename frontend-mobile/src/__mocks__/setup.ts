// __mocks__/setup.ts
// Chargé avant chaque fichier de test via setupFiles dans jest.config.js

// Mock React Native — AppState (accessible via its internal path)
const mockAppState = {
  addEventListener: jest.fn(() => ({ remove: jest.fn() })),
  currentState: 'active',
};
jest.mock('react-native/Libraries/AppState/AppState', () => mockAppState);

// Socket.IO client — remplacé par un mock complet
jest.mock('socket.io-client', () => {
  const mockSocket = {
    connected: false,
    active: false,
    on: jest.fn(),
    onAny: jest.fn(),
    off: jest.fn(),
    emit: jest.fn(),
    disconnect: jest.fn(),
  };
  return { io: jest.fn(() => mockSocket) };
});

// Timers — on garde les vrais (jest.useFakeTimers() à la demande dans chaque test)
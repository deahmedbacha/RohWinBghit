# Tests — Frontend Mobile (Expo + TypeScript)
## Installation

```bash
cd frontend-mobile

# Dépendances de test (à ajouter dans package.json devDependencies)
npm install --save-dev \
  jest \
  jest-expo \
  @testing-library/react-hooks \
  @testing-library/react-native \
  babel-jest \
  @types/jest \
  react-test-renderer
```

## Scripts à ajouter dans package.json

```json
{
  "scripts": {
    "test":          "jest",
    "test:watch":    "jest --watch",
    "test:coverage": "jest --coverage",
    "test:ci":       "jest --ci --coverage --forceExit"
  },
  "jest": {
    "preset": "jest-expo"
  }
}
```

> Note : la config complète est dans `jest.config.js` à la racine de `frontend-mobile/`.
> Le champ `"jest"` dans package.json peut rester minimal si jest.config.js est présent.

## Structure des fichiers à créer

```
frontend-mobile/
├── jest.config.js                        ← config principale
├── __mocks__/
│   ├── setup.ts                          ← mocks globaux (AppState, Socket.IO)
│   ├── fileMock.js                       ← assets statiques
│   ├── config.mock.ts                    ← API_URL = localhost
│   ├── authStore.mock.ts                 ← token = 'mock-token-xyz'
│   ├── rideStore.mock.ts                 ← setSocketConnected mock
│   ├── userStore.mock.ts                 ← refreshVerificationStatus mock
│   └── http.mock.ts                      ← axios wrapper mock
└── __tests__/
    ├── useSocket.test.ts                 ← 18 tests
    └── useVerificationV2.test.ts         ← 17 tests
```

## Lancer les tests

```bash
# Tous les tests
npm test

# Un seul fichier
npm test -- useSocket

# Avec couverture
npm run test:coverage

# Mode CI (pas de prompt interactif)
npm run test:ci
```

## Couverture attendue

| Hook               | Lignes | Branches | Fonctions |
|--------------------|--------|----------|-----------|
| useSocket          | ~90%   | ~85%     | 100%      |
| useVerificationV2  | ~88%   | ~80%     | 100%      |

## Points d'attention

- `jest.useFakeTimers()` est essentiel — le hook attend 300ms avant de connecter
  et pollVerificationResult attend 3000ms entre chaque appel. Sans fake timers
  les tests dureraient plusieurs minutes.

- `jest.resetModules()` dans `beforeEach` de useSocket.test.ts est nécessaire
  car le socket est un **singleton module-level**. Sans reset, l'état du socket
  se propage d'un test à l'autre.

- `global.fetch` doit être mocké manuellement — jsdom ne l'implémente pas pour
  les FormData multipart.

- Le test "timeout 90s" a un `testTimeout: 20_000` car jest.advanceTimersByTime
  simule 30 iterations en mémoire (pas en temps réel).
# Tests Readme

# Tests Backend — RohWinBghit API (Node.js + Jest + Supertest)

## Vue d'ensemble

| Fichier de test              | Routes couvertes          | Tests |
|------------------------------|---------------------------|-------|
| `auth.routes.test.js`        | POST /auth/* (10 routes)  | 44    |
| `rides.routes.test.js`       | GET /rides/* (4 routes)   | 22    |
| `chats.routes.test.js`       | /chats/* (5 routes)       | 20    |
| `users.routes.test.js`       | PUT+GET /users/* (4 routes)| 16   |
| **Total**                    |                           | **102**|

---

## Installation (déjà dans ton package.json)

```bash
cd backend

# Dépendances déjà présentes (jest + supertest dans devDependencies)
npm install
```

Vérifie que ces packages sont bien dans `devDependencies` :
```json
{
  "devDependencies": {
    "jest": "^29.7.0",
    "supertest": "^6.3.4"
  }
}
```

---

## Structure des fichiers à créer

```
backend/
├── jest.config.js                          ← remplace ou complète l'existant
└── tests/
    ├── helpers/
    │   ├── createTestApp.js                ← app Express isolée pour Supertest
    │   ├── dbHelpers.js                    ← seed + cleanup helpers
    │   └── jestSetup.js                    ← setup global (env vars)
    ├── auth.routes.test.js                 ← 44 tests
    ├── rides.routes.test.js                ← 22 tests
    ├── chats.routes.test.js                ← 20 tests
    ├── users.routes.test.js                ← 16 tests
    │
    │   ── Existants (à conserver) ──
    ├── driver-score.test.js
    ├── fraud-detection.test.js
    ├── heatmap.test.js
    ├── matching.test.js
    └── pricing.test.js
```

---

## Scripts à ajouter dans `package.json`

```json
{
  "scripts": {
    "test":          "jest --runInBand",
    "test:watch":    "jest --watch --runInBand",
    "test:coverage": "jest --coverage --runInBand",
    "test:ci":       "jest --ci --coverage --forceExit --runInBand",
    "test:auth":     "jest tests/auth.routes.test.js --runInBand",
    "test:rides":    "jest tests/rides.routes.test.js --runInBand",
    "test:chats":    "jest tests/chats.routes.test.js --runInBand",
    "test:users":    "jest tests/users.routes.test.js --runInBand"
  }
}
```

> `--runInBand` est obligatoire — les tests partagent la même base PostgreSQL.
> Sans ça, les tests s'exécutent en parallèle et les `cleanDb()` peuvent
> supprimer des données d'un autre test en cours.

---

## Base de données de test

Les tests utilisent la config `test` de `database.js` :
- DB : `rohwinbghit_test` (séparée de la DB de dev)
- `createTestApp()` lance automatiquement `db.migrate.latest()` avant les tests
- `cleanDb()` truncate les tables après chaque test (`afterEach`)

### Créer la DB de test (une seule fois)

```bash
# PostgreSQL
psql -U postgres -c "CREATE DATABASE rohwinbghit_test;"

# Appliquer les migrations sur la DB de test
NODE_ENV=test npx knex migrate:latest --knexfile knexfile.js
```

### Variables d'environnement requises

```bash
# .env (ou .env.test)
DB_HOST=localhost
DB_PORT=5432
DB_USER=postgres
DB_PASSWORD=ton_mot_de_passe
DB_TEST_NAME=rohwinbghit_test

JWT_SECRET=ton-secret-jwt
JWT_REFRESH_SECRET=ton-secret-refresh
```

---

## Lancer les tests

```bash
# Tous les tests
npm test

# Un seul fichier
npm run test:auth
npm run test:rides

# Avec couverture
npm run test:coverage

# Mode CI (pas de prompt interactif)
npm run test:ci
```

---

## Couverture attendue

| Controller         | Lignes | Branches | Fonctions |
|--------------------|--------|----------|-----------|
| auth.controller    | ~85%   | ~80%     | 100%      |
| rides.controller   | ~90%   | ~85%     | 100%      |
| chats.controller   | ~85%   | ~75%     | 100%      |
| users.controller   | ~80%   | ~70%     | ~90%      |

---

## Points d'attention

### `--runInBand` — obligatoire
Jest exécute les fichiers de test en parallèle par défaut (workers).
Avec une vraie DB PostgreSQL partagée, ça cause des race conditions
sur `cleanDb()`. `--runInBand` force l'exécution séquentielle.

### `createTestApp()` vs `server.js`
`server.js` démarre : BullMQ workers, WebSocket, Redis, earnings reconciliation.
`createTestApp()` monte uniquement l'Express app avec les 4 routers testés,
Redis mocké, et multer en mémoire (pas de disque). Zero side-effects.

### Mock Mapbox dans `rides.routes.test.js`
`global.fetch` est mocké pour retourner une route fictive Alger → Bab El Oued.
Les tests `/estimate` vérifient la structure de la réponse, pas les vraies
distances Mapbox. Retire le mock et ajoute `MAPBOX_TOKEN` dans `.env.test`
si tu veux tester l'intégration réelle.

### OTP bypass en développement
Le controller a un bypass `code === '000000'` quand `NODE_ENV !== 'production'`.
Les tests OTP exploitent ce bypass. Le test `401 — wrong code (production mode)`
simule temporairement `NODE_ENV=production` pour tester le vrai chemin de vérif.

### `cleanDb()` — ordre FK-safe
La fonction désactive temporairement les FK checks PostgreSQL
(`session_replication_role = replica`) avant de truncater, pour éviter les
erreurs de contraintes lors du nettoyage.
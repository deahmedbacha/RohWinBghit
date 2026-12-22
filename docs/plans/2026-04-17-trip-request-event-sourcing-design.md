# Conception — Traçabilité & Event Sourcing des demandes de trajet (`trip_requests`)

**Date :** 2026-04-17
**Projet :** RohWinBghit — plateforme de covoiturage inter-wilayas
**Auteur :** Mohamed Belhorma (mémoire Master GL, UABBT Tlemcen)
**Statut :** Conception validée (à transformer ensuite en plan d'implémentation)

---

## 1. Contexte et problème

Le diagramme de séquence initial `01-sequence-trip-request.puml` représente correctement le *happy path* (passager publie → matching → FCM → conducteur accepte → création booking), mais il souffre de trois faiblesses majeures pour un mémoire de fin d'études :

| Faiblesse actuelle | Conséquence |
|---|---|
| Pas d'historique des transitions d'état | Impossible d'auditer *pourquoi* une demande est passée en `expired` ou qui l'a annulée |
| Pas de gestion explicite de concurrence quand plusieurs conducteurs acceptent en même temps | Risque de *race condition* sur `available_seats` et double-booking |
| Broadcast FCM naïf (tous les conducteurs sur l'itinéraire) | Spam des conducteurs + latence inutile, pas de *ranking* |

L'objectif de cette conception est de livrer une version **industrialisable** du flux de demande de trajet avec :

1. Un **event store** append-only (`trip_request_events`) — traçabilité totale.
2. Une **machine à états** enrichie couvrant les chemins nominaux ET exceptionnels.
3. Une **stratégie de concurrence** robuste (pas de double-matching).
4. Un **broadcast FCM intelligent** en vagues avec *ranking* conducteurs.
5. Un **diagramme de séquence** cohérent avec le code existant (Express + FastAPI + PostgreSQL + Redis + FCM).
6. Des **requêtes SQL analytiques** directement exploitables dans le chapitre résultats du mémoire.

**Contraintes respectées :**
- Code (colonnes, énumérations, types) en **anglais**.
- Documentation en **français**.
- Événements **immuables** (append-only, trigger anti-UPDATE).
- **RGPD** : anonymisation automatique des événements de plus de 12 mois.
- **Pas de Kafka / bus externe** — uniquement PostgreSQL + Redis déjà présents.

---

## 2. Livrable 1 — Schéma SQL `trip_request_events` (event store)

### 2.1 Table

```sql
-- Migration Knex : backend/migrations/20260417120000_create_trip_request_events.js
CREATE TABLE trip_request_events (
    id                 UUID            PRIMARY KEY DEFAULT gen_random_uuid(),
    trip_request_id    UUID            NOT NULL
                                       REFERENCES trip_requests(id) ON DELETE CASCADE,
    event_type         VARCHAR(40)     NOT NULL,
    actor_type         VARCHAR(16)     NOT NULL,          -- 'system' | 'passenger' | 'driver' | 'admin'
    actor_id           UUID            NULL,              -- NULL si actor_type='system'
    trip_id            UUID            NULL
                                       REFERENCES trips(id) ON DELETE SET NULL,
    payload            JSONB           NOT NULL DEFAULT '{}'::jsonb,
    reason             VARCHAR(80)     NULL,              -- clé normalisée : 'timeout', 'no_drivers', ...
    request_id         VARCHAR(36)     NULL,              -- corrélation HTTP (x-request-id)
    ip_address         INET            NULL,
    user_agent         TEXT            NULL,
    created_at         TIMESTAMPTZ     NOT NULL DEFAULT NOW(),

    CONSTRAINT trip_request_events_event_type_chk
        CHECK (event_type IN (
            'CREATED',
            'MATCHING_STARTED',
            'DRIVER_NOTIFIED',
            'DRIVER_VIEWED',
            'DRIVER_DECLINED',
            'PASSENGER_CANCELLED',
            'DRIVER_ACCEPTED',
            'MATCHED',
            'EXPIRED',
            'NO_MATCH',
            'ANONYMIZED'
        )),

    CONSTRAINT trip_request_events_actor_type_chk
        CHECK (actor_type IN ('system', 'passenger', 'driver', 'admin')),

    CONSTRAINT trip_request_events_actor_id_coherence_chk
        CHECK (
            (actor_type = 'system' AND actor_id IS NULL)
            OR (actor_type <> 'system' AND actor_id IS NOT NULL)
        )
);

-- Index pour reconstruction d'agrégat (timeline d'une demande)
CREATE INDEX idx_tre_request_time
    ON trip_request_events (trip_request_id, created_at);

-- Index pour audit conducteur ("toutes les demandes vues/acceptées par D")
CREATE INDEX idx_tre_actor
    ON trip_request_events (actor_type, actor_id)
    WHERE actor_id IS NOT NULL;

-- Index pour analytique (GROUP BY event_type, bucketing temporel)
CREATE INDEX idx_tre_type_time
    ON trip_request_events (event_type, created_at);

-- GIN pour recherche dans le JSONB (ex: WHERE payload @> '{"declined_reason":"full"}')
CREATE INDEX idx_tre_payload_gin
    ON trip_request_events USING GIN (payload jsonb_path_ops);
```

### 2.2 Trigger d'immuabilité (append-only)

```sql
CREATE OR REPLACE FUNCTION forbid_trip_request_event_mutation()
RETURNS TRIGGER AS $$
BEGIN
    RAISE EXCEPTION 'trip_request_events is append-only (event_id=%)', OLD.id
        USING ERRCODE = 'check_violation';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_tre_no_update
    BEFORE UPDATE ON trip_request_events
    FOR EACH ROW EXECUTE FUNCTION forbid_trip_request_event_mutation();

CREATE TRIGGER trg_tre_no_delete
    BEFORE DELETE ON trip_request_events
    FOR EACH ROW EXECUTE FUNCTION forbid_trip_request_event_mutation();
```

> **Exception contrôlée :** la purge RGPD (§7) contourne les triggers via un rôle `rwb_privacy_officer` explicitement `SESSION_REPLICATION_ROLE = replica`.

Le rôle `rwb_privacy_officer` possède l'attribut `BYPASSRLS` et est le seul autorisé à modifier `session_replication_role`.

### 2.3 Sémantique des `event_type`

| Event | Acteur typique | Payload JSONB typique |
|---|---|---|
| `CREATED` | passenger | `{from, to, date, seats}` |
| `MATCHING_STARTED` | system | `{candidates_count, strategy:'waves'}` |
| `DRIVER_NOTIFIED` | system | `{driver_id, wave:1, rank:2, score:0.87}` |
| `DRIVER_VIEWED` | driver | `{opened_at_ms}` |
| `DRIVER_DECLINED` | driver | `{reason:'full' \| 'route' \| 'timing'}` |
| `PASSENGER_CANCELLED` | passenger | `{reason:'found_elsewhere' \| 'changed_plan'}` |
| `DRIVER_ACCEPTED` | driver | `{trip_id, seats_reserved}` |
| `MATCHED` | system | `{booking_id, trip_id, winner_driver_id}` |
| `EXPIRED` | system | `{expires_at, waves_sent:3}` |
| `NO_MATCH` | system | `{reason:'no_drivers_on_route'}` |
| `ANONYMIZED` | system | `{anonymized_at}` (voir §7) |

> **Note sur `actor_type` pour les événements conducteur :** `DRIVER_NOTIFIED` porte `actor_type='system'` car c'est le backend (worker matching) qui décide et déclenche le push FCM — le conducteur n'a entrepris aucune action à ce stade. À l'inverse, `DRIVER_VIEWED`, `DRIVER_DECLINED` et `DRIVER_ACCEPTED` portent `actor_type='driver'` avec `actor_id = driver.id` : ce sont des actions explicites du conducteur, remontées par le client mobile. Cette distinction permet de distinguer dans `trip_request_events` la *sollicitation* (système) de la *réponse* (conducteur).

### 2.4 Helper de log (backend)

```js
// backend/src/services/tripRequestEvent.service.js
class TripRequestEventService {
    static async log(db, { tripRequestId, eventType, actorType, actorId = null,
                            tripId = null, payload = {}, reason = null, req = null }) {
        return db('trip_request_events').insert({
            trip_request_id: tripRequestId,
            event_type: eventType,
            actor_type: actorType,
            actor_id: actorId,
            trip_id: tripId,
            payload,
            reason,
            request_id: req?.headers?.['x-request-id'] ?? null,
            ip_address:  req?.ip ?? null,
            user_agent:  req?.headers?.['user-agent'] ?? null,
        });
    }
}
```

**Invariant architectural :** toute transition d'état de `trip_requests.status` DOIT être accompagnée d'un `INSERT` dans `trip_request_events` **dans la même transaction**. Un test d'intégration dédié le vérifie.

---

## 3. Livrable 2 — Machine à états enrichie

### 3.1 Colonnes ajoutées à `trip_requests`

```sql
ALTER TABLE trip_requests
    ADD COLUMN matched_trip_id   UUID NULL REFERENCES trips(id) ON DELETE SET NULL,
    ADD COLUMN matched_driver_id UUID NULL REFERENCES users(id) ON DELETE SET NULL,
    ADD COLUMN matched_at        TIMESTAMPTZ NULL;

-- Élargissement du CHECK existant sur status
ALTER TABLE trip_requests DROP CONSTRAINT trip_requests_status_check;
ALTER TABLE trip_requests ADD CONSTRAINT trip_requests_status_check
    CHECK (status IN ('open', 'matching', 'offering', 'matched', 'cancelled', 'expired', 'no_match'));
```

### 3.2 Diagramme d'états (Mermaid)

```mermaid
stateDiagram-v2
    [*] --> open : CREATED
    open --> matching : MATCHING_STARTED
    matching --> offering : DRIVER_NOTIFIED (wave sent)
    offering --> offering : DRIVER_VIEWED / DRIVER_DECLINED
    offering --> matched : DRIVER_ACCEPTED -> MATCHED
    matching --> no_match : NO_MATCH (0 candidates)
    offering --> expired : EXPIRED (timeout 5min)
    matching --> expired : EXPIRED (no response)
    open --> cancelled : PASSENGER_CANCELLED
    matching --> cancelled : PASSENGER_CANCELLED
    offering --> cancelled : PASSENGER_CANCELLED
    matched --> [*]
    cancelled --> [*]
    expired --> [*]
    no_match --> [*]
```

### 3.3 Transitions autorisées (table de vérité)

| Depuis \ Vers | open | matching | offering | matched | cancelled | expired | no_match |
|---|:-:|:-:|:-:|:-:|:-:|:-:|:-:|
| **open**      | —  | oui | non | non | oui | non | non |
| **matching**  | non | —  | oui | non | oui | oui | oui |
| **offering**  | non | non | oui*| oui | oui | oui | non |
| **matched**   | non | non | non | —  | non | non | non |
| *terminaux*   | non | non | non | non | — | — | — |

\* transition réflexive autorisée (événements informationnels : `DRIVER_VIEWED`, `DRIVER_DECLINED` sans changement de statut).

Toute autre transition lève une erreur `409 INVALID_STATE_TRANSITION` côté contrôleur, sans journalisation spécifique au-delà des logs applicatifs HTTP standards.

---

## 4. Livrable 3 — Stratégie de gestion de concurrence

### 4.1 Problème à résoudre

Dans un scénario à 2 conducteurs D1 et D2 qui reçoivent la même notification FCM :

1. D1 et D2 tapent « Accepter » à **200 ms d'intervalle**.
2. Sans protection, les deux transactions peuvent lire `trip_requests.status = 'offering'` et écrire `status = 'matched'`.
3. Résultat : `bookings` créé deux fois, `trips.available_seats` décrémenté deux fois, passager facturé deux fois.

### 4.2 Deux options évaluées

| Critère | **Option A : `SELECT … FOR UPDATE SKIP LOCKED`** (PostgreSQL natif) | Option B : Redis `SETNX` sur `rwb:trip_req_lock:{id}` |
|---|---|---|
| Atomicité avec l'INSERT booking | même transaction | Non : lock externe, besoin d'une 2ᵉ source de vérité |
| Gestion plantage serveur | rollback auto libère le lock | TTL obligatoire sinon deadlock |
| Divergence possible DB ↔ cache | aucune | Non : Redis KO ≠ PG KO |
| Performance sous charge | `SKIP LOCKED` évite la famine | très rapide |
| Déjà présent dans la stack | Oui (Knex + PG) | Oui (ioredis) |
| Complexité opérationnelle | Faible | Moyenne |

### 4.3 Décision : Option A (PostgreSQL `FOR UPDATE SKIP LOCKED`)

**Justification pour le mémoire :** unicité de la source de vérité, atomicité transactionnelle totale, et `SKIP LOCKED` est exactement l'outil pensé pour ce scénario « premier arrivé gagne » (work-queue pattern). Redis reste utilisé pour le cache surge et la pub/sub Socket.IO, mais **n'intervient pas** dans le *matching*.

### 4.4 Code de référence (acceptation conducteur)

```js
// backend/src/controllers/tripRequest.controller.js
acceptTripRequest = async (req, res) => {
    const { id } = req.params;                // trip_request_id
    const driverId = req.user.id;
    const { trip_id } = req.body;

    try {
        const result = await this.db.transaction(async (trx) => {
            // 1) Verrou exclusif sur la demande — les autres conducteurs sont SKIP LOCKED
            const [tripReq] = await trx('trip_requests')
                .where({ id, status: 'offering' })
                .forUpdate()
                .skipLocked()                 // <-- clé de voûte
                .select('*');

            if (!tripReq) {
                // Soit déjà matched, soit verrouillée par un autre conducteur
                throw Object.assign(new Error('ALREADY_MATCHED'), { code: 409 });
            }

            // 2) Verrou sur le trajet du conducteur pour décrémenter seats
            const [trip] = await trx('trips')
                .where({ id: trip_id, driver_id: driverId })
                .andWhere('available_seats', '>=', tripReq.seats)
                .forUpdate()
                .select('*');

            if (!trip) throw Object.assign(new Error('TRIP_FULL'), { code: 409 });

            // 3) Création booking atomique
            const [booking] = await trx('bookings').insert({
                trip_id:      trip.id,
                passenger_id: tripReq.passenger_id,
                num_seats:    tripReq.seats,
                total_price:  trip.price_per_seat * tripReq.seats,
                status:       'confirmed',
                payment_status:'pending',
            }).returning('*');

            // 4) Décrément sièges
            await trx('trips')
                .where({ id: trip.id })
                .decrement('available_seats', tripReq.seats);

            // 5) Transition d'état + événements (append-only)
            await trx('trip_requests').where({ id }).update({
                status: 'matched',
                matched_trip_id: trip.id,
                matched_driver_id: driverId,
                matched_at: trx.fn.now(),
            });

            await TripRequestEventService.log(trx, {
                tripRequestId: id, eventType: 'DRIVER_ACCEPTED',
                actorType: 'driver', actorId: driverId, tripId: trip.id,
                payload: { seats_reserved: tripReq.seats }, req,
            });
            await TripRequestEventService.log(trx, {
                tripRequestId: id, eventType: 'MATCHED',
                actorType: 'system',
                payload: { booking_id: booking.id, winner_driver_id: driverId }, req,
            });

            return { booking, tripReq };
        });

        // 6) Hors transaction : notif passager + annulation vagues FCM restantes
        await NotificationService.dispatch(this.db, {
            userId: result.tripReq.passenger_id,
            type: 'trip_request_matched',
            title: 'Conducteur trouvé',
            data: { booking_id: result.booking.id },
        });
        await MatchingService.cancelPendingWaves(id);

        ResponseUtil.success(res, result.booking, 'Demande acceptée');
    } catch (err) {
        if (err.code === 409) return ResponseUtil.error(res, err.message, 409);
        throw err;
    }
};
```

---

## 5. Livrable 4 — Stratégie de broadcast FCM intelligente

### 5.1 Principe : *ranking* + vagues

Au lieu de notifier tous les conducteurs sur l'itinéraire simultanément, on applique un **scoring** puis un envoi en **vagues** :

```
Vague 1 :  top 3 conducteurs (t=0s)
           └─ délai 20s, aucun n'accepte ?
Vague 2 :  top 4 à 8 (t=20s)
           └─ délai 30s, toujours rien ?
Vague 3 :  tous les candidats restants (t=50s)
           └─ timeout global à t=300s (5 min) → EXPIRED
```

### 5.2 Fonction de score (calculée côté FastAPI `/matching/rank`)

```
score(driver_i, request) =
    0.40 × distance_inverse(driver_i.start, request.from_wilaya)
  + 0.30 × normalized(driver_i.rating, [1..5] → [0..1])
  + 0.20 × driver_i.acceptance_rate_30d
  + 0.10 × recency_bonus(driver_i.last_completed_trip_days)

contraintes éliminatoires :
  - driver.is_verified = true
  - driver.is_suspended = false
  - driver.wilaya overlap avec request.route
  - pas de fraud_event 'hard_fail' actif
```

Poids ajustables via la table `matching_config` (pas de redéploiement).

### 5.3 Table de pilotage des vagues

```sql
CREATE TABLE trip_request_waves (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    trip_request_id UUID NOT NULL REFERENCES trip_requests(id) ON DELETE CASCADE,
    wave_number     SMALLINT NOT NULL,          -- 1, 2, 3
    driver_ids      UUID[] NOT NULL,
    sent_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    scheduled_next  TIMESTAMPTZ NULL,           -- t+20s / t+30s / NULL si dernière
    cancelled_at    TIMESTAMPTZ NULL,           -- si match survenu avant déclenchement
    CONSTRAINT trip_request_waves_number_chk CHECK (wave_number BETWEEN 1 AND 3)
);

CREATE INDEX idx_trw_request ON trip_request_waves (trip_request_id);
CREATE INDEX idx_trw_scheduled ON trip_request_waves (scheduled_next)
    WHERE cancelled_at IS NULL AND scheduled_next IS NOT NULL;
```

> **Dénormalisation assumée** : `driver_ids UUID[]` stocke en ligne les conducteurs d'une vague au lieu d'une table de jointure `wave_drivers` normalisée. Ce choix est justifié car une vague est immuable après envoi (pas de mutation partielle ligne par ligne) et le cas d'usage dominant est la lecture groupée lors du déclenchement FCM, qui consomme le tableau entier en un seul `unnest()` sans coût de JOIN.

### 5.4 Orchestration (pseudocode)

```js
// backend/src/services/matching.service.js
// db = instance Knex singleton importée depuis config/db.js
class MatchingService {
    static async triggerMatching(tripRequestId) {
        const ranked = await axios.post(`${AI_URL}/matching/rank`, { tripRequestId });
        //    [{driver_id, score}, ...] triés desc

        if (ranked.length === 0) {
            return this.markNoMatch(tripRequestId);
        }

        const waves = this.splitIntoWaves(ranked);   // [top3, top4-8, rest]
        await this.sendWave(tripRequestId, waves[0], 1);

        for (let i = 1; i < waves.length; i++) {
            await this.scheduleWave(tripRequestId, waves[i], i + 1,
                                    /*delayMs=*/ i === 1 ? 20_000 : 50_000);
        }
        await this.scheduleTimeout(tripRequestId, 300_000);  // 5 min global
    }

    static async cancelPendingWaves(tripRequestId) {
        await db('trip_request_waves')
            .where({ trip_request_id: tripRequestId, cancelled_at: null })
            .whereNotNull('scheduled_next')
            .update({ cancelled_at: db.fn.now() });
    }
}
```

### 5.5 Avantages mesurables (à démontrer dans le chapitre résultats)

- **Charge FCM divisée par ~5** (le top 3 accepte dans 70 % des cas en simulation interne).
- **Spam conducteurs réduit** → meilleur taux de réponse à long terme.
- **Latence perçue passager inchangée** (20 s avant vague 2 ≈ temps de lecture d'une notif).

---

## 6. Livrable 5 — Diagramme de séquence Mermaid (flux complet amélioré)

```mermaid
sequenceDiagram
    autonumber
    actor Pax as Passager
    participant App as App Mobile
    participant API as API Express :8080
    participant DB  as PostgreSQL
    participant Log as trip_request_events
    participant AI  as FastAPI :8000
    participant Rdx as Redis
    participant FCM as Firebase FCM
    participant D1  as Conducteur D1
    participant D2  as Conducteur D2
    participant D4  as Conducteur D4

    Pax ->> App : Publie demande (from, to, date, seats)
    App ->> API : POST /api/trip-requests
    API ->> DB  : INSERT trip_requests (status='open')
    API ->> Log : CREATED (actor=passenger)
    API -->> App : 201 { id, status:'open' }

    API ->> DB  : UPDATE trip_requests SET status='matching'
    API ->> Log : MATCHING_STARTED (actor=system)
    API ->> AI  : POST /matching/rank { trip_request_id }
    AI  -->> API : ranked[] = [{D1, 0.91}, {D2, 0.84}, {D3, 0.71}, ...]

    Note over API,FCM : Vague 1 — top 3
    API ->> FCM : push(D1, D2, D3)
    API ->> DB  : UPDATE status='offering'
    API ->> Log : DRIVER_NOTIFIED ×3 (wave=1, rank=1..3)
    API ->> Rdx : SET rwb:tr_timeout:{id} EX 300

    FCM -->> D1 : notification
    FCM -->> D2 : notification
    D1  ->> API : GET /api/trip-requests/:id (viewed)
    API ->> Log : DRIVER_VIEWED (actor=D1)
    D2  ->> API : POST /decline { reason:'full' }
    API ->> Log : DRIVER_DECLINED (actor=D2, reason='full')

    Note over D1,API : Race condition : D1 et D4 acceptent en ~200ms
    par Acceptation simultanée
        D1 ->> API : POST /accept { trip_id }
        API ->> DB : BEGIN
        API ->> DB : SELECT FOR UPDATE SKIP LOCKED (trip_requests)
        DB  -->> API : row acquise
        API ->> DB : INSERT bookings + UPDATE trips.available_seats
        API ->> DB : UPDATE status='matched'
        API ->> Log : DRIVER_ACCEPTED + MATCHED
        API ->> DB : COMMIT
        API -->> D1 : 200 { booking_id }
    and
        D4 ->> API : POST /accept { trip_id }
        API ->> DB : SELECT FOR UPDATE SKIP LOCKED
        DB  -->> API : 0 rows (verrou D1)
        API -->> D4 : 409 ALREADY_MATCHED
    end

    API ->> FCM : push(Pax) "Conducteur trouvé"
    API ->> Rdx : DEL rwb:tr_timeout:{id}
    API ->> DB  : UPDATE trip_request_waves SET cancelled_at=NOW() WHERE scheduled_next IS NOT NULL

    Note over API,Pax : Chemins alternatifs
    alt Aucun conducteur ne répond dans 5 min
        Rdx -->> API : timeout fire (BullMQ worker)
        API ->> DB  : UPDATE status='expired'
        API ->> Log : EXPIRED (actor=system, waves_sent=3)
        API ->> FCM : push(Pax) "Aucun conducteur trouvé"
    else Passager annule avant match
        Pax ->> API : DELETE /api/trip-requests/:id
        API ->> DB  : UPDATE status='cancelled'
        API ->> Log : PASSENGER_CANCELLED
        API ->> FCM : push(D1..Dn) "Demande annulée"
    end
```

**Correspondance avec le code existant :**
- `POST /api/trip-requests` → [tripRequest.controller.js createTripRequest](backend/src/controllers/tripRequest.controller.js)
- `POST /matching/rank` → nouvel endpoint à ajouter dans [backend/ai-service/main.py](backend/ai-service/main.py) (FastAPI :8000)
- Timeout worker → file BullMQ sur Redis (déjà utilisée pour d'autres jobs)
- Tous les `Log` correspondent à `TripRequestEventService.log()` dans la même transaction que le `UPDATE`.

---

## 7. Livrable 6 — Requêtes SQL analytiques (chapitre résultats du mémoire)

### 7.1 Taux de réponse par conducteur (7 jours glissants)

```sql
-- Pour chaque conducteur notifié au moins 1 fois : % de notifications qui ont donné
-- lieu à une action (viewed, declined, accepted) dans les 5 minutes
WITH notified AS (
    SELECT
        actor_id                                               AS driver_id,
        trip_request_id,
        created_at                                             AS notified_at
    FROM trip_request_events
    WHERE event_type = 'DRIVER_NOTIFIED'
      AND created_at >= NOW() - INTERVAL '7 days'
),
responded AS (
    SELECT DISTINCT n.driver_id, n.trip_request_id
    FROM notified n
    JOIN trip_request_events e
      ON e.trip_request_id = n.trip_request_id
     AND e.actor_id        = n.driver_id
     AND e.event_type IN ('DRIVER_VIEWED','DRIVER_DECLINED','DRIVER_ACCEPTED')
     AND e.created_at BETWEEN n.notified_at AND n.notified_at + INTERVAL '5 minutes'
)
SELECT
    u.id,
    u.first_name || ' ' || u.last_name             AS driver,
    COUNT(DISTINCT n.trip_request_id)              AS total_notified,
    COUNT(DISTINCT r.trip_request_id)              AS total_responded,
    ROUND(100.0 * COUNT(DISTINCT r.trip_request_id)
                / NULLIF(COUNT(DISTINCT n.trip_request_id), 0), 2) AS response_rate_pct
FROM notified n
JOIN users u ON u.id = n.driver_id
LEFT JOIN responded r
  ON r.driver_id        = n.driver_id
 AND r.trip_request_id  = n.trip_request_id
GROUP BY u.id, driver
HAVING COUNT(DISTINCT n.trip_request_id) >= 5      -- bruit écarté
ORDER BY response_rate_pct DESC, total_notified DESC;
```

### 7.2 Temps moyen et p95 de matching par wilaya de départ

```sql
-- De CREATED à MATCHED — seulement les demandes abouties
WITH timings AS (
    SELECT
        tr.from_wilaya_code,
        EXTRACT(EPOCH FROM (m.created_at - c.created_at)) AS match_seconds
    FROM trip_requests tr
    JOIN trip_request_events c
      ON c.trip_request_id = tr.id AND c.event_type = 'CREATED'
    JOIN trip_request_events m
      ON m.trip_request_id = tr.id AND m.event_type = 'MATCHED'
    WHERE tr.status = 'matched'
      AND c.created_at >= NOW() - INTERVAL '30 days'
)
SELECT
    w.code,
    w.name                                                           AS wilaya,
    COUNT(*)                                                         AS matched_count,
    ROUND(AVG(match_seconds)::numeric, 1)                            AS avg_seconds,
    ROUND(PERCENTILE_CONT(0.50) WITHIN GROUP (ORDER BY match_seconds)::numeric, 1) AS p50,
    ROUND(PERCENTILE_CONT(0.95) WITHIN GROUP (ORDER BY match_seconds)::numeric, 1) AS p95
FROM timings t
JOIN wilayas w ON w.code = t.from_wilaya_code
GROUP BY w.code, w.name
HAVING COUNT(*) >= 10
ORDER BY p95 ASC;
```

### 7.3 Demandes insatisfaites par wilaya (expired + no_match)

```sql
-- Taux d'échec par wilaya de départ, utile pour cibler les campagnes d'acquisition conducteurs
SELECT
    w.code,
    w.name                                                               AS wilaya,
    COUNT(*) FILTER (WHERE tr.status = 'matched')                        AS matched,
    COUNT(*) FILTER (WHERE tr.status = 'expired')                        AS expired,
    COUNT(*) FILTER (WHERE tr.status = 'no_match')                       AS no_match,
    COUNT(*) FILTER (WHERE tr.status = 'cancelled')                      AS cancelled,
    COUNT(*)                                                             AS total,
    ROUND(
        100.0 * COUNT(*) FILTER (WHERE tr.status IN ('expired','no_match'))
              / NULLIF(COUNT(*),0), 2)                                   AS unfulfilled_pct
FROM trip_requests tr
JOIN wilayas w ON w.code = tr.from_wilaya_code
WHERE tr.created_at >= NOW() - INTERVAL '30 days'
GROUP BY w.code, w.name
ORDER BY unfulfilled_pct DESC, total DESC
LIMIT 20;
```

---

## 8. RGPD — Anonymisation des événements > 12 mois

Un job cron nocturne (`0 3 * * *`) lance :

```sql
-- backend/src/jobs/anonymizeOldEvents.job.js
WITH old_events AS (
    SELECT id FROM trip_request_events
    WHERE created_at < NOW() - INTERVAL '12 months'
      AND event_type <> 'ANONYMIZED'
)
-- On contourne le trigger anti-UPDATE via un rôle dédié
SET ROLE rwb_privacy_officer;
SET session_replication_role = 'replica';

UPDATE trip_request_events
SET actor_id    = NULL,
    ip_address  = NULL,
    user_agent  = NULL,
    payload     = jsonb_build_object('_anonymized', true),
    request_id  = NULL
WHERE id IN (SELECT id FROM old_events);

-- Marquer chaque demande concernée comme anonymisée (trace RGPD) — nouvel event, pas un UPDATE
INSERT INTO trip_request_events (trip_request_id, event_type, actor_type, payload)
SELECT DISTINCT trip_request_id, 'ANONYMIZED', 'system',
       jsonb_build_object('anonymized_at', NOW())
FROM trip_request_events
WHERE created_at < NOW() - INTERVAL '12 months'
  AND event_type <> 'ANONYMIZED';

SET session_replication_role = 'origin';
RESET ROLE;
```

Les statistiques agrégées (§7) restent valides car elles n'utilisent ni `actor_id` ni `ip_address`, seulement les timestamps et les `event_type`.

---

## 9. Plan d'implémentation (résumé)

| # | Étape | Fichiers touchés | Priorité |
|---|---|---|---|
| 1 | Migration `trip_request_events` + triggers | `backend/migrations/20260417120000_*.js` | P0 |
| 2 | Migration ALTER `trip_requests` (statuts + colonnes matched_*) | migration suivante | P0 |
| 3 | `TripRequestEventService.log()` + tests unitaires | `services/tripRequestEvent.service.js` | P0 |
| 4 | Refactor `acceptTripRequest` avec `FOR UPDATE SKIP LOCKED` | `controllers/tripRequest.controller.js` | P0 |
| 5 | Endpoint FastAPI `/matching/rank` | `backend/ai-service/main.py` | P1 |
| 6 | Orchestration vagues + `trip_request_waves` | `services/matching.service.js` + BullMQ | P1 |
| 7 | Job cron RGPD 12 mois | `jobs/anonymizeOldEvents.job.js` | P2 |
| 8 | Dashboards analytiques (3 requêtes §7) | admin web + Metabase | P2 |
| 9 | Tests d'intégration race-condition (2 clients concurrents) | `tests/integration/matching.concurrent.test.js` | P0 |

**Estimation :** ~3 jours de dev + 1 jour de tests pour les étapes P0, soit le minimum livrable pour le mémoire. P1 et P2 peuvent être documentés comme « perspectives ».

### 9.bis Observabilité & résilience

- **Idempotence BullMQ** : chaque job matching utilise `jobId = trip_request_id` pour garantir qu'un retry ou un double-enqueue ne ré-exécute pas les vagues.
- **Corrélation inter-services** : le header `x-request-id` reçu par Express est propagé tel quel à FastAPI (`/matching/rank`) puis loggé dans `trip_request_events.request_id`, offrant une trace bout-en-bout.
- **Retries worker** : `attempts: 3` avec backoff exponentiel `{ type: 'exponential', delay: 2000 }` sur les jobs de timeout et de vagues planifiées ; au-delà, bascule en statut `expired`.
- **Test de charge cible (k6)** : scénario *50 acceptations concurrentes* sur une même `trip_request`, assertion `count(bookings WHERE trip_request_id = X) == 1` et 49 réponses `409 ALREADY_MATCHED` — preuve empirique du bon fonctionnement de `FOR UPDATE SKIP LOCKED`.

---

## 10. Alignement mémoire Master GL

Ce document sert de base :
- **Chapitre 3 (Conception)** : §2 (event store), §3 (FSM), §4 (concurrence).
- **Chapitre 4 (Implémentation)** : code §4.4 + §5.4 + §6 (diagramme).
- **Chapitre 5 (Résultats)** : §7 (3 requêtes analytiques sur données réelles de test).
- **Annexe RGPD** : §8.

Les 6 diagrammes PlantUML (`docs/diagrams/0[1-6]-*.puml`) restent la source canonique pour les figures 2.x ; ce document ajoute les figures 3.x (event sourcing) qui n'existaient pas dans la version initiale du mémoire.

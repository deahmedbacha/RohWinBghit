-- Lecture seule. Vérifier les absences et les remboursements externes avant toute décision.
SELECT id, trip_id, passenger_id, payment_method, total_price,
       status, cancel_reason, checked_in_at, updated_at
FROM bookings
WHERE status IN ('cancelled', 'rejected')
  AND payment_method IN ('cib', 'edahabia')
  AND payment_status = 'paid'
ORDER BY updated_at DESC;

-- Indice uniquement. is_verified ne prouve pas la validation du téléphone par SMS.
SELECT id, created_at, updated_at
FROM users
WHERE is_verified = false
  AND NULLIF(BTRIM(phone), '') IS NOT NULL
  AND email NOT ILIKE '%@rohwinbghit.local'
ORDER BY created_at DESC;

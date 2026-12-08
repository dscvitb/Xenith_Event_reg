-- internal/db/migrations/002_stay_type_txn.sql
ALTER TABLE registrations
    ADD COLUMN IF NOT EXISTS stay_type      text NOT NULL DEFAULT ''
        CHECK (stay_type IN ('', 'HOSTELLER', 'DAY_SCHOLAR')),
    ADD COLUMN IF NOT EXISTS transaction_id text NOT NULL DEFAULT '';

CREATE INDEX IF NOT EXISTS registrations_txn_idx
    ON registrations (event_id, transaction_id)
    WHERE transaction_id <> '';
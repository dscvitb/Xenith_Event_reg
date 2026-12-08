-- Adds an optional referral code column
ALTER TABLE registrations
    ADD COLUMN IF NOT EXISTS referral text NOT NULL DEFAULT '';
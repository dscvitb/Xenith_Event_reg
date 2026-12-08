-- The register form never collected year or branch, so the backend was
-- rejecting every submission with VALIDATION_ERROR on fields the form
-- cannot render. Remove them; the fields that remain are the ones the
-- form actually sends.
ALTER TABLE registrations
    DROP COLUMN IF EXISTS year,
    DROP COLUMN IF EXISTS branch;
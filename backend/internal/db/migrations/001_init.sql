CREATE TABLE users (
    id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    email        text NOT NULL,
    name         text NOT NULL DEFAULT '',
    role         text NOT NULL DEFAULT 'student',
    photo_url    text,
    firebase_uid text,
    created_at   timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT users_email_key UNIQUE (email),
    CONSTRAINT users_email_lower CHECK (email = lower(email)),
    CONSTRAINT users_firebase_uid_key UNIQUE (firebase_uid),
    CONSTRAINT users_role_check CHECK (role IN ('student', 'volunteer', 'admin'))
);

CREATE TABLE events (
    id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    name              text NOT NULL,
    description       text,
    date              timestamptz NOT NULL,
    venue             text NOT NULL,
    price             integer NOT NULL DEFAULT 0 CHECK (price >= 0),
    registration_open boolean NOT NULL DEFAULT true,
    payment_info      text,
    created_at        timestamptz NOT NULL DEFAULT now(),
    updated_at        timestamptz NOT NULL DEFAULT now()
);

-- Screenshots a user has been given a presigned upload URL for.
-- A registration may only reference a key that belongs to the same user.
CREATE TABLE uploads (
    key          text PRIMARY KEY,
    user_id      uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    content_type text NOT NULL,
    size         bigint NOT NULL,
    created_at   timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX uploads_user_idx ON uploads(user_id);

CREATE TABLE registrations (
    id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id        uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    event_id       uuid NOT NULL REFERENCES events(id) ON DELETE CASCADE,
    name           text NOT NULL,
    email          text NOT NULL,
    reg_number     text NOT NULL,
    year           smallint NOT NULL CHECK (year BETWEEN 1 AND 4),
    branch         text NOT NULL,
    phone          text NOT NULL,
    payment_s3_key text NOT NULL,
    status         text NOT NULL DEFAULT 'PENDING',
    reject_reason  text,
    qr_token       text,
    checked_in     boolean NOT NULL DEFAULT false,
    checked_in_at  timestamptz,
    created_at     timestamptz NOT NULL DEFAULT now(),
    updated_at     timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT registrations_status_check CHECK (status IN ('PENDING', 'APPROVED', 'REJECTED')),
    CONSTRAINT registrations_user_event_key UNIQUE (user_id, event_id),
    CONSTRAINT registrations_payment_key_key UNIQUE (payment_s3_key),
    CONSTRAINT registrations_qr_token_key UNIQUE (qr_token)
);

-- One live registration per reg number; a rejected one frees the number again.
CREATE UNIQUE INDEX registrations_reg_number_active
    ON registrations (event_id, reg_number) WHERE status <> 'REJECTED';
CREATE INDEX registrations_event_status_idx ON registrations (event_id, status, created_at DESC);

INSERT INTO events (name, description, date, venue, price, registration_open, payment_info)
VALUES (
    'Xenith 2.0',
    'A night of stand-up comedy presented by DSC, the Data Science Club of VIT Bhopal. Register, upload your payment screenshot and get your QR ticket.',
    '2027-01-23T10:00:00+05:30',
    'Auditorium, AB-1',
    199,
    true,
    'Pay ₹199 via UPI to dsc@upi and upload the screenshot.'
);

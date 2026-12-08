package store

import (
	"context"
	"errors"
	"fmt"
	"strings"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/dsc-vitb/xenith-backend/internal/crypto"
	"github.com/dsc-vitb/xenith-backend/internal/models"
)

var (
	ErrNotFound            = errors.New("not found")
	ErrAlreadyRegistered   = errors.New("already registered")
	ErrDuplicateRegNumber  = errors.New("registration number already used")
	ErrDuplicateScreenshot = errors.New("screenshot already used")
	ErrCheckedIn           = errors.New("already checked in")
	ErrAlreadyStaff        = errors.New("already staff")
	ErrInvalidQR           = errors.New("invalid qr")
	ErrNotApproved         = errors.New("not approved")
)

type Store struct{ db *pgxpool.Pool }

func New(db *pgxpool.Pool) *Store { return &Store{db: db} }

func (s *Store) Ping(ctx context.Context) error { return s.db.Ping(ctx) }

func constraintOf(err error) string {
	var pgErr *pgconn.PgError
	if errors.As(err, &pgErr) && pgErr.Code == "23505" {
		return pgErr.ConstraintName
	}
	return ""
}

// ---------- Users ----------

const userCols = `id::text, email, name, role, photo_url`

func scanUser(row pgx.Row) (*models.User, error) {
	var u models.User
	if err := row.Scan(&u.ID, &u.Email, &u.Name, &u.Role, &u.PhotoURL); err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return nil, ErrNotFound
		}
		return nil, err
	}
	return &u, nil
}

func (s *Store) UserByID(ctx context.Context, id string) (*models.User, error) {
	return scanUser(s.db.QueryRow(ctx, `SELECT `+userCols+` FROM users WHERE id = $1::uuid`, id))
}

func (s *Store) UpsertLogin(ctx context.Context, email, name, photo, firebaseUID string, makeAdmin bool) (*models.User, error) {
	role := models.RoleStudent
	if makeAdmin {
		role = models.RoleAdmin
	}
	return scanUser(s.db.QueryRow(ctx, `
		INSERT INTO users (email, name, photo_url, firebase_uid, role)
		VALUES ($1, $2, NULLIF($3, ''), NULLIF($4, ''), $5)
		ON CONFLICT (email) DO UPDATE SET
			firebase_uid = COALESCE(NULLIF($4, ''), users.firebase_uid),
			photo_url    = COALESCE(NULLIF($3, ''), users.photo_url),
			name         = CASE WHEN users.firebase_uid IS NULL AND $2 <> '' THEN $2 ELSE users.name END,
			role         = CASE WHEN $6::boolean THEN 'admin' ELSE users.role END
		RETURNING `+userCols,
		email, name, photo, firebaseUID, role, makeAdmin))
}

func (s *Store) EnsureAdmins(ctx context.Context, emails []string) error {
	for _, e := range emails {
		if _, err := s.db.Exec(ctx, `
			INSERT INTO users (email, name, role) VALUES ($1, $2, 'admin')
			ON CONFLICT (email) DO UPDATE SET role = 'admin'`, e, NameFromEmail(e)); err != nil {
			return err
		}
	}
	return nil
}

func (s *Store) ListStaff(ctx context.Context) ([]models.Volunteer, error) {
	rows, err := s.db.Query(ctx, `
		SELECT id::text, email, name, role, created_at FROM users
		WHERE role IN ('volunteer', 'admin') ORDER BY role, email`)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	out := []models.Volunteer{}
	for rows.Next() {
		var v models.Volunteer
		if err := rows.Scan(&v.ID, &v.Email, &v.Name, &v.Role, &v.CreatedAt); err != nil {
			return nil, err
		}
		out = append(out, v)
	}
	return out, rows.Err()
}

func (s *Store) AddStaff(ctx context.Context, email, name, role string) (*models.Volunteer, error) {
	var v models.Volunteer
	err := s.db.QueryRow(ctx, `
		INSERT INTO users (email, name, role) VALUES ($1, $2, $3)
		ON CONFLICT (email) DO UPDATE SET role = EXCLUDED.role
		WHERE users.role = 'student'
		   OR (users.role = 'volunteer' AND EXCLUDED.role = 'admin')
		RETURNING id::text, email, name, role, created_at`, email, name, role).
		Scan(&v.ID, &v.Email, &v.Name, &v.Role, &v.CreatedAt)
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, ErrAlreadyStaff
	}
	return &v, err
}

func (s *Store) RemoveStaff(ctx context.Context, id string) error {
	tag, err := s.db.Exec(ctx,
		`UPDATE users SET role = 'student' WHERE id = $1::uuid AND role IN ('volunteer', 'admin')`, id)
	if err != nil {
		return err
	}
	if tag.RowsAffected() == 0 {
		return ErrNotFound
	}
	return nil
}

// ---------- Events ----------

const eventCols = `id::text, name, description, date, venue, price, registration_open, payment_info`

func scanEvent(row pgx.Row) (*models.Event, error) {
	var e models.Event
	if err := row.Scan(&e.ID, &e.Name, &e.Description, &e.Date, &e.Venue, &e.Price, &e.RegistrationOpen, &e.PaymentInfo); err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return nil, ErrNotFound
		}
		return nil, err
	}
	return &e, nil
}

func (s *Store) CurrentEvent(ctx context.Context) (*models.Event, error) {
	return scanEvent(s.db.QueryRow(ctx, `SELECT `+eventCols+` FROM events ORDER BY created_at LIMIT 1`))
}

func (s *Store) EventByID(ctx context.Context, id string) (*models.Event, error) {
	return scanEvent(s.db.QueryRow(ctx, `SELECT `+eventCols+` FROM events WHERE id = $1::uuid`, id))
}

func (s *Store) SaveEvent(ctx context.Context, e *models.Event) (*models.Event, error) {
	return scanEvent(s.db.QueryRow(ctx, `
		UPDATE events SET name=$2, description=$3, date=$4, venue=$5, price=$6, payment_info=$7, updated_at=now()
		WHERE id = $1::uuid RETURNING `+eventCols,
		e.ID, e.Name, e.Description, e.Date, e.Venue, e.Price, e.PaymentInfo))
}

func (s *Store) SetRegistrationOpen(ctx context.Context, id string, open bool) (*models.Event, error) {
	return scanEvent(s.db.QueryRow(ctx, `
		UPDATE events SET registration_open=$2, updated_at=now() WHERE id = $1::uuid RETURNING `+eventCols, id, open))
}

// ---------- Uploads ----------

func (s *Store) RecordUpload(ctx context.Context, key, userID, contentType string, size int64) error {
	_, err := s.db.Exec(ctx,
		`INSERT INTO uploads (key, user_id, content_type, size) VALUES ($1, $2::uuid, $3, $4)`,
		key, userID, contentType, size)
	return err
}

func (s *Store) UploadOwnedBy(ctx context.Context, key, userID string) (bool, error) {
	var ok bool
	err := s.db.QueryRow(ctx,
		`SELECT EXISTS(SELECT 1 FROM uploads WHERE key = $1 AND user_id = $2::uuid)`, key, userID).Scan(&ok)
	return ok, err
}

func (s *Store) DeleteUpload(ctx context.Context, key string) error {
	_, err := s.db.Exec(ctx, `DELETE FROM uploads WHERE key = $1`, key)
	return err
}

// ---------- Registrations ----------

const regCols = `id::text, user_id::text, event_id::text, name, email, reg_number, phone,
	stay_type, transaction_id, referral, payment_s3_key, status, reject_reason, qr_token,
	checked_in, checked_in_at, created_at, updated_at`

func scanReg(row pgx.Row) (*models.Registration, error) {
	var r models.Registration
	err := row.Scan(&r.ID, &r.UserID, &r.EventID, &r.Name, &r.Email, &r.RegNumber, &r.Phone,
		&r.StayType, &r.TransactionID, &r.Referral, &r.PaymentS3Key,
		&r.Status, &r.RejectReason, &r.QRToken, &r.CheckedIn, &r.CheckedInAt, &r.CreatedAt, &r.UpdatedAt)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return nil, ErrNotFound
		}
		return nil, err
	}

	// Decrypt sensitive fields
	if r.Phone != "" {
		if dec, err := crypto.Decrypt(r.Phone); err == nil {
			r.Phone = dec
		}
	}
	if r.TransactionID != "" {
		if dec, err := crypto.Decrypt(r.TransactionID); err == nil {
			r.TransactionID = dec
		}
	}

	return &r, nil
}

func (s *Store) RegistrationByID(ctx context.Context, id string) (*models.Registration, error) {
	return scanReg(s.db.QueryRow(ctx, `SELECT `+regCols+` FROM registrations WHERE id = $1::uuid`, id))
}

func (s *Store) RegistrationByUser(ctx context.Context, userID, eventID string) (*models.Registration, error) {
	return scanReg(s.db.QueryRow(ctx,
		`SELECT `+regCols+` FROM registrations WHERE user_id = $1::uuid AND event_id = $2::uuid`, userID, eventID))
}

type NewRegistration struct {
	UserID, EventID, Name, Email, RegNumber string
	Phone, PaymentKey                       string
	StayType, TransactionID                 string
	Referral                                string
}

// SubmitRegistration inserts a registration, or replaces the student's earlier
// REJECTED one (resubmission). It returns the previous screenshot key, if any,
// so the caller can delete that object.
func (s *Store) SubmitRegistration(ctx context.Context, in NewRegistration) (*models.Registration, string, error) {
	// Encrypt sensitive fields before saving
	encPhone, err := crypto.Encrypt(in.Phone)
	if err != nil {
		return nil, "", fmt.Errorf("encrypt phone: %w", err)
	}
	encTxn, err := crypto.Encrypt(in.TransactionID)
	if err != nil {
		return nil, "", fmt.Errorf("encrypt txn: %w", err)
	}

	tx, err := s.db.Begin(ctx)
	if err != nil {
		return nil, "", err
	}
	defer tx.Rollback(ctx) //nolint:errcheck

	var existingID, existingStatus, oldKey string
	err = tx.QueryRow(ctx, `
		SELECT id::text, status, payment_s3_key FROM registrations
		WHERE user_id = $1::uuid AND event_id = $2::uuid FOR UPDATE`, in.UserID, in.EventID).
		Scan(&existingID, &existingStatus, &oldKey)

	var reg *models.Registration
	switch {
	case errors.Is(err, pgx.ErrNoRows):
		reg, err = scanReg(tx.QueryRow(ctx, `
			INSERT INTO registrations
				(user_id, event_id, name, email, reg_number, phone,
				 stay_type, transaction_id, referral, payment_s3_key)
			VALUES ($1::uuid, $2::uuid, $3, $4, $5, $6, $7, $8, $9, $10)
			RETURNING `+regCols,
			in.UserID, in.EventID, in.Name, in.Email, in.RegNumber, encPhone,
			in.StayType, encTxn, in.Referral, in.PaymentKey))
	case err != nil:
		return nil, "", err
	default:
		if existingStatus != models.StatusRejected {
			return nil, "", ErrAlreadyRegistered
		}
		if oldKey == in.PaymentKey {
			return nil, "", ErrDuplicateScreenshot
		}
		reg, err = scanReg(tx.QueryRow(ctx, `
			UPDATE registrations SET
				name=$2, reg_number=$3, phone=$4,
				stay_type=$5, transaction_id=$6, referral=$7, payment_s3_key=$8,
				status='PENDING', reject_reason=NULL, qr_token=NULL,
				checked_in=false, checked_in_at=NULL, updated_at=now()
			WHERE id = $1::uuid RETURNING `+regCols,
			existingID, in.Name, in.RegNumber, encPhone,
			in.StayType, encTxn, in.Referral, in.PaymentKey))
	}
	if err != nil {
		switch constraintOf(err) {
		case "registrations_reg_number_active":
			return nil, "", ErrDuplicateRegNumber
		case "registrations_payment_key_key":
			return nil, "", ErrDuplicateScreenshot
		case "registrations_user_event_key":
			return nil, "", ErrAlreadyRegistered
		}
		return nil, "", err
	}

	if _, err := tx.Exec(ctx, `UPDATE users SET name = $2 WHERE id = $1::uuid`, in.UserID, in.Name); err != nil {
		return nil, "", err
	}
	if err := tx.Commit(ctx); err != nil {
		return nil, "", err
	}
	return reg, oldKey, nil
}

// BulkApprove approves every PENDING registration for an event in one
// statement. A QR token is generated for each row that doesn't already have
// one, so bulk-approved tickets are indistinguishable from individually
// approved ones. Returns the number of rows approved.
func (s *Store) BulkApprove(ctx context.Context, eventID string) (int64, error) {
	tag, err := s.db.Exec(ctx, `
		UPDATE registrations
		SET status = 'APPROVED',
		    reject_reason = NULL,
		    qr_token = COALESCE(qr_token, gen_random_uuid()::text),
		    updated_at = now()
		WHERE event_id = $1::uuid AND status = 'PENDING'`, eventID)
	if err != nil {
		return 0, err
	}
	return tag.RowsAffected(), nil
}

type RegFilter struct {
	EventID   string
	Status    string // "" = any
	Search    string
	CheckedIn *bool
	Page      int
	PageSize  int // 0 = no paging (used by CSV export)
}

var likeEscaper = strings.NewReplacer(`\`, `\\`, `%`, `\%`, `_`, `\_`)

func (f RegFilter) where() (string, []any) {
	conds := []string{"event_id = $1::uuid"}
	args := []any{f.EventID}
	add := func(cond string, v any) {
		args = append(args, v)
		conds = append(conds, strings.ReplaceAll(cond, "?", fmt.Sprintf("$%d", len(args))))
	}
	if f.Status != "" {
		add("status = ?", f.Status)
	}
	if f.CheckedIn != nil {
		add("checked_in = ?", *f.CheckedIn)
	}
	// Note: Phone and TransactionID are encrypted and cannot be searched in SQL.
	// We only search the unencrypted fields here, and handle the rest in memory.
	if f.Search != "" {
		add("(name ILIKE ? OR email ILIKE ? OR reg_number ILIKE ? OR referral ILIKE ?)",
			"%"+likeEscaper.Replace(f.Search)+"%")
	}
	return strings.Join(conds, " AND "), args
}

func (s *Store) ListRegistrations(ctx context.Context, f RegFilter) ([]models.Registration, int, error) {
	where, args := f.where()

	q := `SELECT ` + regCols + ` FROM registrations WHERE ` + where
	// Always sort by created_at DESC for the admin UI
	q += ` ORDER BY created_at DESC, id`

	rows, err := s.db.Query(ctx, q, args...)
	if err != nil {
		return nil, 0, err
	}
	defer rows.Close()

	out := []models.Registration{}
	for rows.Next() {
		r, err := scanReg(rows)
		if err != nil {
			return nil, 0, err
		}

		// In-memory search for encrypted fields (Phone / TransactionID)
		// and to double-check the unencrypted fields.
		if f.Search != "" {
			searchLower := strings.ToLower(f.Search)
			match := strings.Contains(strings.ToLower(r.Name), searchLower) ||
				strings.Contains(strings.ToLower(r.Email), searchLower) ||
				strings.Contains(strings.ToLower(r.RegNumber), searchLower) ||
				strings.Contains(strings.ToLower(r.Phone), searchLower) ||
				strings.Contains(strings.ToLower(r.TransactionID), searchLower) ||
				strings.Contains(strings.ToLower(r.Referral), searchLower)
			if !match {
				continue
			}
		}

		out = append(out, *r)
	}
	if err := rows.Err(); err != nil {
		return nil, 0, err
	}

	total := len(out)

	// Apply pagination in memory (since we had to filter encrypted fields)
	if f.PageSize > 0 {
		start := (f.Page - 1) * f.PageSize
		if start >= total {
			return []models.Registration{}, total, nil
		}
		end := start + f.PageSize
		if end > total {
			end = total
		}
		out = out[start:end]
	}

	return out, total, nil
}

func (s *Store) Approve(ctx context.Context, id, newQRToken string) (*models.Registration, error) {
	return scanReg(s.db.QueryRow(ctx, `
		UPDATE registrations SET status='APPROVED', reject_reason=NULL,
			qr_token = COALESCE(qr_token, $2), updated_at=now()
		WHERE id = $1::uuid RETURNING `+regCols, id, newQRToken))
}

func (s *Store) Reject(ctx context.Context, id, reason string) (*models.Registration, error) {
	reg, err := scanReg(s.db.QueryRow(ctx, `
		UPDATE registrations SET status='REJECTED', reject_reason=$2, qr_token=NULL, updated_at=now()
		WHERE id = $1::uuid AND checked_in = false RETURNING `+regCols, id, reason))
	if errors.Is(err, ErrNotFound) {
		if _, e := s.RegistrationByID(ctx, id); e == nil {
			return nil, ErrCheckedIn // it exists, so it was blocked by the checked_in guard
		}
	}
	return reg, err
}

// DeleteRegistration removes the row and returns its screenshot key.
func (s *Store) DeleteRegistration(ctx context.Context, id string) (string, error) {
	var key string
	err := s.db.QueryRow(ctx, `DELETE FROM registrations WHERE id = $1::uuid RETURNING payment_s3_key`, id).Scan(&key)
	if errors.Is(err, pgx.ErrNoRows) {
		return "", ErrNotFound
	}
	return key, err
}

// CheckIn is a single atomic UPDATE: of two simultaneous scans, only one wins.
func (s *Store) CheckIn(ctx context.Context, token string) (*models.Registration, error) {
	reg, err := scanReg(s.db.QueryRow(ctx, `
		UPDATE registrations SET checked_in = true, checked_in_at = now(), updated_at = now()
		WHERE qr_token = $1 AND status = 'APPROVED' AND checked_in = false
		RETURNING `+regCols, token))
	if err == nil {
		return reg, nil
	}
	if !errors.Is(err, ErrNotFound) {
		return nil, err
	}

	existing, err := scanReg(s.db.QueryRow(ctx, `SELECT `+regCols+` FROM registrations WHERE qr_token = $1`, token))
	if errors.Is(err, ErrNotFound) {
		return nil, ErrInvalidQR
	}
	if err != nil {
		return nil, err
	}
	if existing.Status != models.StatusApproved {
		return existing, ErrNotApproved
	}
	return existing, ErrCheckedIn
}

func (s *Store) AdminStats(ctx context.Context, eventID string) (*models.AdminStats, error) {
	var st models.AdminStats
	err := s.db.QueryRow(ctx, `
		SELECT count(*),
		       count(*) FILTER (WHERE status = 'PENDING'),
		       count(*) FILTER (WHERE status = 'APPROVED'),
		       count(*) FILTER (WHERE status = 'REJECTED'),
		       count(*) FILTER (WHERE checked_in)
		FROM registrations WHERE event_id = $1::uuid`, eventID).
		Scan(&st.Total, &st.Pending, &st.Approved, &st.Rejected, &st.CheckedIn)
	return &st, err
}

// NameFromEmail turns "riya.sharma23@x" into "Riya Sharma".
func NameFromEmail(email string) string {
	local := email
	if i := strings.Index(email, "@"); i >= 0 {
		local = email[:i]
	}
	parts := strings.FieldsFunc(local, func(r rune) bool { return r == '.' || r == '_' || r == '-' })
	var words []string
	for _, p := range parts {
		p = strings.TrimFunc(p, func(r rune) bool { return r >= '0' && r <= '9' })
		if p == "" {
			continue
		}
		words = append(words, strings.ToUpper(p[:1])+strings.ToLower(p[1:]))
	}
	if len(words) == 0 {
		return local
	}
	return strings.Join(words, " ")
}
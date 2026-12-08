package models

import "time"

const (
	RoleStudent   = "student"
	RoleVolunteer = "volunteer"
	RoleAdmin     = "admin"

	StatusPending  = "PENDING"
	StatusApproved = "APPROVED"
	StatusRejected = "REJECTED"
)

// JSON field names are snake_case to match types/index.ts in the frontend.

type User struct {
	ID       string  `json:"id"`
	Email    string  `json:"email"`
	Name     string  `json:"name"`
	Role     string  `json:"role"`
	PhotoURL *string `json:"photo_url,omitempty"`
}

type Event struct {
	ID               string    `json:"id"`
	Name             string    `json:"name"`
	Description      *string   `json:"description"`
	Date             time.Time `json:"date"`
	Venue            string    `json:"venue"`
	Price            int       `json:"price"`
	RegistrationOpen bool      `json:"registration_open"`
	PaymentInfo      *string   `json:"payment_info"`
}

type Registration struct {
	ID            string     `json:"id"`
	UserID        string     `json:"user_id"`
	EventID       string     `json:"event_id"`
	Name          string     `json:"name"`
	Email         string     `json:"email"`
	RegNumber     string     `json:"reg_number"`
	Phone         string     `json:"phone"`
	StayType      string     `json:"stay_type"`
	TransactionID string     `json:"transaction_id"`
	Referral      string     `json:"referral"`
	PaymentS3Key  string     `json:"payment_s3_key"`
	Status        string     `json:"status"`
	RejectReason  *string    `json:"reject_reason"`
	QRToken       *string    `json:"-"` // only ever exposed through GET /qr/me
	CheckedIn     bool       `json:"checked_in"`
	CheckedInAt   *time.Time `json:"checked_in_at"`
	CreatedAt     time.Time  `json:"created_at"`
	UpdatedAt     time.Time  `json:"updated_at"`
}

type Volunteer struct {
	ID        string    `json:"id"`
	Email     string    `json:"email"`
	Name      string    `json:"name"`
	Role      string    `json:"role"`
	CreatedAt time.Time `json:"created_at"`
}

type AdminStats struct {
	Total     int `json:"total"`
	Pending   int `json:"pending"`
	Approved  int `json:"approved"`
	Rejected  int `json:"rejected"`
	CheckedIn int `json:"checked_in"`
}

type Paginated[T any] struct {
	Items    []T `json:"items"`
	Total    int `json:"total"`
	Page     int `json:"page"`
	PageSize int `json:"page_size"`
}
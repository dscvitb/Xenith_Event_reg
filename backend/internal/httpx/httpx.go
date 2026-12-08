package httpx

import (
	"encoding/json"
	"errors"
	"log/slog"
	"net/http"
)

// Error codes: these must match lib/errors.ts in the frontend.
const (
	CodeUnauthorized       = "UNAUTHORIZED"
	CodeForbidden          = "FORBIDDEN"
	CodeNotFound           = "NOT_FOUND"
	CodeValidation         = "VALIDATION_ERROR"
	CodeInvalidDomain      = "INVALID_DOMAIN"
	CodeRegistrationClosed = "REGISTRATION_CLOSED"
	CodeAlreadyRegistered  = "ALREADY_REGISTERED"
	CodeNotApproved        = "NOT_APPROVED"
	CodeInvalidQR          = "INVALID_QR"
	CodeAlreadyCheckedIn   = "ALREADY_CHECKED_IN"
	CodeInvalidState       = "INVALID_STATE"
	CodeInternal           = "UNKNOWN_ERROR"
)

// Error is returned by handlers and rendered as {"error":{code,message,details}}.
type Error struct {
	Status  int
	Code    string
	Message string
	Details any
}

func (e *Error) Error() string { return e.Code + ": " + e.Message }

func NewError(status int, code, message string) *Error {
	return &Error{Status: status, Code: code, Message: message}
}

func (e *Error) WithDetails(d any) *Error {
	c := *e
	c.Details = d
	return &c
}

// Validation builds a 400 whose details map field name -> message
// (the admin and register forms show these under the matching field).
func Validation(fields map[string]string) *Error {
	return &Error{Status: http.StatusBadRequest, Code: CodeValidation, Message: "Please fix the highlighted fields.", Details: fields}
}

func NotFound(msg string) *Error { return NewError(http.StatusNotFound, CodeNotFound, msg) }

type HandlerFunc func(http.ResponseWriter, *http.Request) error

// Wrap turns an error-returning handler into an http.HandlerFunc.
func Wrap(log *slog.Logger, h HandlerFunc) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		if err := h(w, r); err != nil {
			var he *Error
			if errors.As(err, &he) {
				WriteError(w, he)
				return
			}
			log.Error("unhandled error", "err", err, "method", r.Method, "path", r.URL.Path)
			WriteError(w, NewError(http.StatusInternalServerError, CodeInternal, "Something went wrong. Please try again."))
		}
	}
}

func WriteError(w http.ResponseWriter, e *Error) {
	body := map[string]any{"code": e.Code, "message": e.Message}
	if e.Details != nil {
		body["details"] = e.Details
	}
	JSON(w, e.Status, map[string]any{"error": body})
}

func JSON(w http.ResponseWriter, status int, v any) {
	b, err := json.Marshal(v)
	if err != nil {
		http.Error(w, `{"error":{"code":"UNKNOWN_ERROR","message":"encode failed"}}`, http.StatusInternalServerError)
		return
	}
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.WriteHeader(status)
	_, _ = w.Write(b)
}

func NoContent(w http.ResponseWriter) { w.WriteHeader(http.StatusNoContent) }

// Decode reads a JSON body (max 1 MB).
func Decode(r *http.Request, dst any) error {
	r.Body = http.MaxBytesReader(nil, r.Body, 1<<20)
	if err := json.NewDecoder(r.Body).Decode(dst); err != nil {
		return NewError(http.StatusBadRequest, CodeValidation, "Invalid request body.")
	}
	return nil
}

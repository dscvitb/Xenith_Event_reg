package api

import (
	"errors"
	"net/http"
	"strconv"
	"strings"
	"unicode/utf8"

	"github.com/dsc-vitb/xenith-backend/internal/httpx"
	"github.com/dsc-vitb/xenith-backend/internal/models"
	"github.com/dsc-vitb/xenith-backend/internal/store"
)

func (s *Server) createRegistration(w http.ResponseWriter, r *http.Request) error {
	u := userFrom(r)
	ctx := r.Context()

	ev, err := s.store.CurrentEvent(ctx)
	if err != nil {
		return err
	}
	if !ev.RegistrationOpen {
		return httpx.NewError(http.StatusForbidden, httpx.CodeRegistrationClosed, "Registration is closed.")
	}

	var in struct {
		Name          string `json:"name"`
		RegNumber     string `json:"reg_number"`
		Phone         string `json:"phone"`
		StayType      string `json:"stay_type"`
		TransactionID string `json:"transaction_id"`
		Referral      string `json:"referral"`
		PaymentS3Key  string `json:"payment_s3_key"`
	}
	if err := httpx.Decode(r, &in); err != nil {
		return err
	}

	errs := map[string]string{}
	if m := validName(in.Name); m != "" {
		errs["name"] = m
	}
	reg := normalizeRegNumber(in.RegNumber)
	switch {
	case reg == "":
		errs["reg_number"] = "Enter your registration number."
	case !regNumberRe.MatchString(reg):
		errs["reg_number"] = "Use the format 23BCE10123."
	}
	phone := normalizePhone(in.Phone)
	switch {
	case phone == "":
		errs["phone"] = "Enter your phone number."
	case !phoneRe.MatchString(phone):
		errs["phone"] = "Enter a 10-digit mobile number."
	}
	if in.StayType != "HOSTELLER" && in.StayType != "DAY_SCHOLAR" {
		errs["stay_type"] = "Select hosteller or day scholar."
	}
	txn := strings.TrimSpace(in.TransactionID)
	switch {
	case txn == "":
		errs["transaction_id"] = "Enter the UPI transaction ID."
	case len(txn) < 6 || len(txn) > 40:
		errs["transaction_id"] = "Use the alphanumeric ID from your UPI app (6–40 characters)."
	}

	// The referral code is optional, but if provided it shouldn't be massive.
	referral := strings.TrimSpace(in.Referral)
	if utf8.RuneCountInString(referral) > 50 {
		errs["referral"] = "Referral code is too long (max 50 characters)."
	}

	// The screenshot must be one this user was given an upload URL for,
	// and it must really be in the bucket, as an image, within the size limit.
	if in.PaymentS3Key == "" {
		errs["payment_s3_key"] = "Upload your payment screenshot."
	} else if owned, err := s.store.UploadOwnedBy(ctx, in.PaymentS3Key, u.ID); err != nil {
		return err
	} else if !owned {
		errs["payment_s3_key"] = "Upload your payment screenshot."
	} else if size, ct, herr := s.files.Head(ctx, in.PaymentS3Key); herr != nil {
		errs["payment_s3_key"] = "We couldn't find your screenshot. Please upload it again."
	} else if size > s.cfg.MaxUploadBytes || (ct != "image/jpeg" && ct != "image/png") {
		errs["payment_s3_key"] = "Screenshot must be a JPG or PNG under 5 MB."
	}
	if len(errs) > 0 {
		return httpx.Validation(errs)
	}

	created, oldKey, err := s.store.SubmitRegistration(ctx, store.NewRegistration{
		UserID:        u.ID,
		EventID:       ev.ID,
		Name:          strings.TrimSpace(in.Name),
		Email:         u.Email,
		RegNumber:     reg,
		Phone:         phone,
		StayType:      in.StayType,
		TransactionID: txn,
		Referral:      referral,
		PaymentKey:    in.PaymentS3Key,
	})
	switch {
	case errors.Is(err, store.ErrAlreadyRegistered):
		return httpx.NewError(http.StatusConflict, httpx.CodeAlreadyRegistered, "You have already registered for this event.")
	case errors.Is(err, store.ErrDuplicateRegNumber):
		return httpx.NewError(http.StatusConflict, httpx.CodeAlreadyRegistered, "This registration number is already registered.")
	case errors.Is(err, store.ErrDuplicateScreenshot):
		return httpx.Validation(map[string]string{"payment_s3_key": "Upload a new screenshot to resubmit."})
	case err != nil:
		return err
	}

	// Resubmission: the replaced screenshot is no longer needed.
	if oldKey != "" && oldKey != created.PaymentS3Key {
		if err := s.files.Delete(ctx, oldKey); err != nil {
			s.log.Warn("delete old screenshot", "key", oldKey, "err", err)
		}
		_ = s.store.DeleteUpload(ctx, oldKey)
	}
	httpx.JSON(w, http.StatusCreated, created)
	return nil
}

func (s *Server) myRegistration(w http.ResponseWriter, r *http.Request) error {
	ev, err := s.store.CurrentEvent(r.Context())
	if err != nil {
		return err
	}
	reg, err := s.store.RegistrationByUser(r.Context(), userFrom(r).ID, ev.ID)
	if err != nil {
		if errors.Is(err, store.ErrNotFound) {
			return httpx.NotFound("No registration yet.")
		}
		return err
	}
	httpx.JSON(w, http.StatusOK, reg)
	return nil
}

func (s *Server) listRegistrations(w http.ResponseWriter, r *http.Request) error {
	ev, err := s.store.CurrentEvent(r.Context())
	if err != nil {
		return err
	}
	q := r.URL.Query()

	f := store.RegFilter{EventID: ev.ID, Search: strings.TrimSpace(q.Get("search"))}
	switch st := q.Get("status"); st {
	case "", "ALL":
	case models.StatusPending, models.StatusApproved, models.StatusRejected:
		f.Status = st
	default:
		return httpx.Validation(map[string]string{"status": "Unknown status."})
	}
	switch q.Get("checked_in") {
	case "true":
		t := true
		f.CheckedIn = &t
	case "false":
		t := false
		f.CheckedIn = &t
	}
	f.Page = atoiClamp(q.Get("page"), 1, 1, 1_000_000)
	f.PageSize = atoiClamp(q.Get("page_size"), 20, 1, 100)

	items, total, err := s.store.ListRegistrations(r.Context(), f)
	if err != nil {
		return err
	}
	httpx.JSON(w, http.StatusOK, models.Paginated[models.Registration]{
		Items: items, Total: total, Page: f.Page, PageSize: f.PageSize,
	})
	return nil
}

func (s *Server) getRegistration(w http.ResponseWriter, r *http.Request) error {
	id, err := pathID(r)
	if err != nil {
		return err
	}
	reg, err := s.store.RegistrationByID(r.Context(), id)
	if err != nil {
		return notFoundOr(err, "Registration not found.")
	}
	httpx.JSON(w, http.StatusOK, reg)
	return nil
}

func (s *Server) approve(w http.ResponseWriter, r *http.Request) error {
	id, err := pathID(r)
	if err != nil {
		return err
	}
	reg, err := s.store.Approve(r.Context(), id, randomHex(24))
	if err != nil {
		return notFoundOr(err, "Registration not found.")
	}
	httpx.JSON(w, http.StatusOK, reg)
	return nil
}

func (s *Server) reject(w http.ResponseWriter, r *http.Request) error {
	id, err := pathID(r)
	if err != nil {
		return err
	}
	var body struct {
		Reason string `json:"reason"`
	}
	if err := httpx.Decode(r, &body); err != nil {
		return err
	}
	reason := strings.TrimSpace(body.Reason)
	if reason == "" {
		return httpx.NewError(http.StatusBadRequest, httpx.CodeValidation, "Give a reason for rejecting.")
	}
	if utf8.RuneCountInString(reason) > 300 {
		return httpx.NewError(http.StatusBadRequest, httpx.CodeValidation, "Reason is too long (max 300 characters).")
	}
	reg, err := s.store.Reject(r.Context(), id, reason)
	if errors.Is(err, store.ErrCheckedIn) {
		return httpx.NewError(http.StatusConflict, httpx.CodeInvalidState, "Can't reject: this student has already checked in.")
	}
	if err != nil {
		return notFoundOr(err, "Registration not found.")
	}
	httpx.JSON(w, http.StatusOK, reg)
	return nil
}

func (s *Server) deleteRegistration(w http.ResponseWriter, r *http.Request) error {
	id, err := pathID(r)
	if err != nil {
		return err
	}
	key, err := s.store.DeleteRegistration(r.Context(), id)
	if err != nil {
		return notFoundOr(err, "Registration not found.")
	}
	if err := s.files.Delete(r.Context(), key); err != nil {
		s.log.Warn("delete screenshot", "key", key, "err", err)
	}
	_ = s.store.DeleteUpload(r.Context(), key)
	httpx.NoContent(w)
	return nil
}

func notFoundOr(err error, msg string) error {
	if errors.Is(err, store.ErrNotFound) {
		return httpx.NotFound(msg)
	}
	return err
}

func atoiClamp(v string, def, min, max int) int {
	n, err := strconv.Atoi(v)
	if err != nil {
		return def
	}
	return max2(min, min2(max, n))
}

func min2(a, b int) int {
	if a < b {
		return a
	}
	return b
}

func max2(a, b int) int {
	if a > b {
		return a
	}
	return b
}
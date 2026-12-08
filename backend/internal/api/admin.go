package api

import (
	"encoding/csv"
	"errors"
	"net/http"
	"strconv"
	"strings"
	"time"

	"github.com/dsc-vitb/xenith-backend/internal/httpx"
	"github.com/dsc-vitb/xenith-backend/internal/models"
	"github.com/dsc-vitb/xenith-backend/internal/store"
)

func (s *Server) adminStats(w http.ResponseWriter, r *http.Request) error {
	ev, err := s.store.CurrentEvent(r.Context())
	if err != nil {
		return err
	}
	st, err := s.store.AdminStats(r.Context(), ev.ID)
	if err != nil {
		return err
	}
	httpx.JSON(w, http.StatusOK, st)
	return nil
}

// csvSafe stops spreadsheet formula injection from user-typed fields.
func csvSafe(v string) string {
	if v != "" && strings.ContainsRune("=+-@\t\r", rune(v[0])) {
		return "'" + v
	}
	return v
}

func fmtTime(t *time.Time) string {
	if t == nil {
		return ""
	}
	return t.UTC().Format(time.RFC3339)
}

func (s *Server) exportCSV(w http.ResponseWriter, r *http.Request) error {
	ev, err := s.store.CurrentEvent(r.Context())
	if err != nil {
		return err
	}
	f := store.RegFilter{EventID: ev.ID}
	switch st := r.URL.Query().Get("status"); st {
	case "", "ALL":
	case models.StatusPending, models.StatusApproved, models.StatusRejected:
		f.Status = st
	default:
		return httpx.Validation(map[string]string{"status": "Unknown status."})
	}
	regs, _, err := s.store.ListRegistrations(r.Context(), f)
	if err != nil {
		return err
	}

	w.Header().Set("Content-Type", "text/csv; charset=utf-8")
	w.Header().Set("Content-Disposition", `attachment; filename="xenith-registrations.csv"`)
	cw := csv.NewWriter(w)
	cw.UseCRLF = true
	_ = cw.Write([]string{"id", "name", "email", "reg_number", "phone",
		"stay_type", "transaction_id", "referral",
		"status", "checked_in", "checked_in_at", "created_at"})
	for _, g := range regs {
		_ = cw.Write([]string{
			g.ID, csvSafe(g.Name), g.Email, g.RegNumber, g.Phone,
			g.StayType, csvSafe(g.TransactionID), csvSafe(g.Referral),
			g.Status, strconv.FormatBool(g.CheckedIn), fmtTime(g.CheckedInAt), g.CreatedAt.UTC().Format(time.RFC3339),
		})
	}
	cw.Flush()
	return cw.Error()
}

func (s *Server) listStaff(w http.ResponseWriter, r *http.Request) error {
	list, err := s.store.ListStaff(r.Context())
	if err != nil {
		return err
	}
	httpx.JSON(w, http.StatusOK, list)
	return nil
}

func (s *Server) addStaff(w http.ResponseWriter, r *http.Request) error {
	var body struct {
		Email string `json:"email"`
		Role  string `json:"role"`
	}
	if err := httpx.Decode(r, &body); err != nil {
		return err
	}
	email := strings.ToLower(strings.TrimSpace(body.Email))
	if !s.isCollegeEmail(email) {
		return httpx.NewError(http.StatusBadRequest, httpx.CodeInvalidDomain, "Must be an @"+s.cfg.CollegeDomain+" email.")
	}
	role := models.RoleVolunteer
	if body.Role == models.RoleAdmin {
		role = models.RoleAdmin
	}
	v, err := s.store.AddStaff(r.Context(), email, store.NameFromEmail(email), role)
	if errors.Is(err, store.ErrAlreadyStaff) {
		return httpx.NewError(http.StatusConflict, httpx.CodeInvalidState, email+" is already on the staff.")
	}
	if err != nil {
		return err
	}
	httpx.JSON(w, http.StatusCreated, v)
	return nil
}

func (s *Server) removeStaff(w http.ResponseWriter, r *http.Request) error {
	id, err := pathID(r)
	if err != nil {
		return err
	}
	if id == userFrom(r).ID {
		return httpx.NewError(http.StatusConflict, httpx.CodeInvalidState, "You can't remove yourself.")
	}
	if err := s.store.RemoveStaff(r.Context(), id); err != nil {
		return notFoundOr(err, "Staff member not found.")
	}
	httpx.NoContent(w)
	return nil
}

func (s *Server) bulkApprove(w http.ResponseWriter, r *http.Request) error {
	ev, err := s.store.CurrentEvent(r.Context())
	if err != nil {
		return err
	}
	n, err := s.store.BulkApprove(r.Context(), ev.ID)
	if err != nil {
		return err
	}
	s.log.Info("registrations.bulk_approve",
		"event_id", ev.ID, "count", n, "admin", userFrom(r).Email)
	httpx.JSON(w, http.StatusOK, map[string]any{"approved": n})
	return nil
}
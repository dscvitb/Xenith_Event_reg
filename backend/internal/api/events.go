package api

import (
	"encoding/json"
	"errors"
	"math"
	"net/http"
	"strings"
	"time"
	"unicode/utf8"

	"github.com/dsc-vitb/xenith-backend/internal/httpx"
	"github.com/dsc-vitb/xenith-backend/internal/store"
)

func (s *Server) currentEvent(w http.ResponseWriter, r *http.Request) error {
	ev, err := s.store.CurrentEvent(r.Context())
	if err != nil {
		if errors.Is(err, store.ErrNotFound) {
			return httpx.NotFound("No event is set up yet.")
		}
		return err
	}
	httpx.JSON(w, http.StatusOK, ev)
	return nil
}

// updateEvent applies a partial update: only the keys present in the body change.
func (s *Server) updateEvent(w http.ResponseWriter, r *http.Request) error {
	id, err := pathID(r)
	if err != nil {
		return err
	}
	var raw map[string]json.RawMessage
	if err := httpx.Decode(r, &raw); err != nil {
		return err
	}
	ev, err := s.store.EventByID(r.Context(), id)
	if err != nil {
		if errors.Is(err, store.ErrNotFound) {
			return httpx.NotFound("Event not found.")
		}
		return err
	}

	errs := map[string]string{}

	str := func(key string, max int, required bool, msg string) (string, bool) {
		v, ok := raw[key]
		if !ok {
			return "", false
		}
		var sv string
		if json.Unmarshal(v, &sv) != nil {
			errs[key] = msg
			return "", false
		}
		sv = strings.TrimSpace(sv)
		if (required && sv == "") || utf8.RuneCountInString(sv) > max {
			errs[key] = msg
			return "", false
		}
		return sv, true
	}
	optional := func(key string, max int) (*string, bool) {
		v, ok := raw[key]
		if !ok {
			return nil, false
		}
		if string(v) == "null" {
			return nil, true
		}
		sv, ok := str(key, max, false, "Too long (max "+itoa(max)+" characters).")
		if !ok {
			return nil, false
		}
		if sv == "" {
			return nil, true
		}
		return &sv, true
	}

	if v, ok := str("name", 80, true, "The event needs a name (max 80 characters)."); ok {
		ev.Name = v
	}
	if v, ok := str("venue", 120, true, "Where is it happening? (max 120 characters)"); ok {
		ev.Venue = v
	}
	if v, ok := str("date", 40, true, "Pick a date and start time."); ok {
		t, perr := time.Parse(time.RFC3339, v)
		if perr != nil {
			errs["date"] = "Pick a date and start time."
		} else {
			ev.Date = t
		}
	}
	if v, ok := raw["price"]; ok {
		var f float64
		if json.Unmarshal(v, &f) != nil || f < 0 || f > 1_000_000 || f != math.Trunc(f) {
			errs["price"] = "Whole rupees, 0 or more (0 makes it free)."
		} else {
			ev.Price = int(f)
		}
	}
	if v, ok := optional("description", 1000); ok {
		ev.Description = v
	}
	if v, ok := optional("payment_info", 500); ok {
		ev.PaymentInfo = v
	}

	if len(errs) > 0 {
		return httpx.Validation(errs)
	}
	saved, err := s.store.SaveEvent(r.Context(), ev)
	if err != nil {
		return err
	}
	httpx.JSON(w, http.StatusOK, saved)
	return nil
}

func (s *Server) setRegistration(w http.ResponseWriter, r *http.Request) error {
	id, err := pathID(r)
	if err != nil {
		return err
	}
	var body struct {
		RegistrationOpen *bool `json:"registration_open"`
	}
	if err := httpx.Decode(r, &body); err != nil {
		return err
	}
	if body.RegistrationOpen == nil {
		return httpx.NewError(http.StatusBadRequest, httpx.CodeValidation, "registration_open is required.")
	}
	ev, err := s.store.SetRegistrationOpen(r.Context(), id, *body.RegistrationOpen)
	if err != nil {
		if errors.Is(err, store.ErrNotFound) {
			return httpx.NotFound("Event not found.")
		}
		return err
	}
	httpx.JSON(w, http.StatusOK, ev)
	return nil
}

func itoa(n int) string {
	b, _ := json.Marshal(n)
	return string(b)
}

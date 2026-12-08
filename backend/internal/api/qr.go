package api

import (
	"encoding/base64"
	"errors"
	"net/http"
	"strings"

	qrcode "github.com/skip2/go-qrcode"

	"github.com/dsc-vitb/xenith-backend/internal/httpx"
	"github.com/dsc-vitb/xenith-backend/internal/models"
	"github.com/dsc-vitb/xenith-backend/internal/store"
)

// myQR returns the student's ticket: the token and a ready-to-show PNG data URL.
func (s *Server) myQR(w http.ResponseWriter, r *http.Request) error {
	ev, err := s.store.CurrentEvent(r.Context())
	if err != nil {
		return err
	}
	reg, err := s.store.RegistrationByUser(r.Context(), userFrom(r).ID, ev.ID)
	if err != nil {
		return notFoundOr(err, "No registration yet.")
	}
	if reg.Status != models.StatusApproved || reg.QRToken == nil {
		return httpx.NewError(http.StatusForbidden, httpx.CodeNotApproved, "Your QR appears once you're approved.")
	}
	png, err := qrcode.Encode(*reg.QRToken, qrcode.Medium, 512)
	if err != nil {
		return err
	}
	httpx.JSON(w, http.StatusOK, map[string]string{
		"qr_token": *reg.QRToken,
		"image":    "data:image/png;base64," + base64.StdEncoding.EncodeToString(png),
	})
	return nil
}

// scan checks a ticket in. Errors carry the registration in details so the
// scanner can show who it was (INVALID_QR / NOT_APPROVED / ALREADY_CHECKED_IN).
func (s *Server) scan(w http.ResponseWriter, r *http.Request) error {
	var body struct {
		QRToken string `json:"qr_token"`
	}
	if err := httpx.Decode(r, &body); err != nil {
		return err
	}
	token := strings.TrimSpace(body.QRToken)
	if token == "" || len(token) > 200 {
		return httpx.NewError(http.StatusNotFound, httpx.CodeInvalidQR, "Invalid QR code.")
	}

	reg, err := s.store.CheckIn(r.Context(), token)
	switch {
	case errors.Is(err, store.ErrInvalidQR):
		return httpx.NewError(http.StatusNotFound, httpx.CodeInvalidQR, "Invalid QR code.")
	case errors.Is(err, store.ErrNotApproved):
		return httpx.NewError(http.StatusConflict, httpx.CodeNotApproved, "This registration is not approved.").
			WithDetails(map[string]any{"registration": reg})
	case errors.Is(err, store.ErrCheckedIn):
		return httpx.NewError(http.StatusConflict, httpx.CodeAlreadyCheckedIn, "Already checked in.").
			WithDetails(map[string]any{"registration": reg, "checked_in_at": reg.CheckedInAt})
	case err != nil:
		return err
	}
	httpx.JSON(w, http.StatusOK, map[string]any{"registration": reg, "checked_in_at": reg.CheckedInAt})
	return nil
}

func (s *Server) scanStats(w http.ResponseWriter, r *http.Request) error {
	ev, err := s.store.CurrentEvent(r.Context())
	if err != nil {
		return err
	}
	st, err := s.store.AdminStats(r.Context(), ev.ID)
	if err != nil {
		return err
	}
	httpx.JSON(w, http.StatusOK, map[string]int{"checked_in": st.CheckedIn, "approved": st.Approved})
	return nil
}

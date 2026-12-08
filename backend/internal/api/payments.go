package api

import (
	"errors"
	"net/http"

	"github.com/dsc-vitb/xenith-backend/internal/httpx"
	"github.com/dsc-vitb/xenith-backend/internal/store"
)

// uploadURL hands the browser a presigned S3 PUT URL for a JPG/PNG up to 5 MB.
func (s *Server) uploadURL(w http.ResponseWriter, r *http.Request) error {
	u := userFrom(r)
	var body struct {
		FileName    string `json:"file_name"`
		ContentType string `json:"content_type"`
		Size        int64  `json:"size"`
	}
	if err := httpx.Decode(r, &body); err != nil {
		return err
	}
	if body.ContentType != "image/jpeg" && body.ContentType != "image/png" {
		return httpx.NewError(http.StatusBadRequest, httpx.CodeValidation, "Only JPG or PNG images are allowed.")
	}
	if body.Size <= 0 || body.Size > s.cfg.MaxUploadBytes {
		return httpx.NewError(http.StatusBadRequest, httpx.CodeValidation, "File must be under 5 MB.")
	}

	ev, err := s.store.CurrentEvent(r.Context())
	if err != nil {
		return err
	}
	key := "payments/" + ev.ID + "/" + u.ID + "/" + randomHex(8) + "." + extFor(body.ContentType)

	url, err := s.files.PresignPut(r.Context(), key, body.ContentType, body.Size, s.cfg.UploadURLTTL)
	if err != nil {
		return err
	}
	if err := s.store.RecordUpload(r.Context(), key, u.ID, body.ContentType, body.Size); err != nil {
		return err
	}
	httpx.JSON(w, http.StatusOK, map[string]any{
		"upload_url": url,
		"key":        key,
		"expires_in": int(s.cfg.UploadURLTTL.Seconds()),
	})
	return nil
}

// viewURL (admin) returns a 60-second presigned GET URL for a registration's screenshot.
func (s *Server) viewURL(w http.ResponseWriter, r *http.Request) error {
	id, err := pathID(r)
	if err != nil {
		return err
	}
	reg, err := s.store.RegistrationByID(r.Context(), id)
	if err != nil {
		if errors.Is(err, store.ErrNotFound) {
			return httpx.NotFound("Registration not found.")
		}
		return err
	}
	url, err := s.files.PresignGet(r.Context(), reg.PaymentS3Key, s.cfg.ViewURLTTL)
	if err != nil {
		return err
	}
	httpx.JSON(w, http.StatusOK, map[string]any{"url": url, "expires_in": int(s.cfg.ViewURLTTL.Seconds())})
	return nil
}

package api

import (
	"context"
	"net/http"
	"slices"
	"strings"

	"github.com/dsc-vitb/xenith-backend/internal/httpx"
	"github.com/dsc-vitb/xenith-backend/internal/store"
)

type identity struct{ uid, email, name, picture string }

// resolveIdentity verifies the id_token the frontend got from Firebase Google
// sign-in. "demo:<email>" tokens are only honoured when AUTH_ALLOW_DEMO=true.
func (s *Server) resolveIdentity(ctx context.Context, token string) (*identity, error) {
	token = strings.TrimSpace(token)
	unauth := func(msg string) error {
		return httpx.NewError(http.StatusUnauthorized, httpx.CodeUnauthorized, msg)
	}
	if token == "" {
		return nil, unauth("Missing sign-in token.")
	}

	if email, ok := strings.CutPrefix(token, "demo:"); ok {
		if !s.cfg.AllowDemoAuth {
			return nil, unauth("Invalid sign-in token.")
		}
		email = strings.ToLower(strings.TrimSpace(email))
		return &identity{email: email, name: store.NameFromEmail(email)}, nil
	}

	if s.fb == nil {
		return nil, unauth("Google sign-in is not configured on the server.")
	}
	fi, err := s.fb.Verify(ctx, token)
	if err != nil {
		s.log.Warn("firebase token rejected", "err", err)
		return nil, unauth("Couldn't verify your Google sign-in. Please try again.")
	}
	if !fi.EmailVerified {
		return nil, unauth("Your Google email isn't verified.")
	}
	name := fi.Name
	if name == "" {
		name = store.NameFromEmail(fi.Email)
	}
	return &identity{uid: fi.UID, email: fi.Email, name: name, picture: fi.Picture}, nil
}

func (s *Server) login(w http.ResponseWriter, r *http.Request) error {
	var body struct {
		IDToken string `json:"id_token"`
	}
	if err := httpx.Decode(r, &body); err != nil {
		return err
	}
	id, err := s.resolveIdentity(r.Context(), body.IDToken)
	if err != nil {
		return err
	}
	if !s.isCollegeEmail(id.email) {
		return httpx.NewError(http.StatusForbidden, httpx.CodeInvalidDomain,
			"Please sign in with your @"+s.cfg.CollegeDomain+" Google account.")
	}

	isBootstrapAdmin := slices.Contains(s.cfg.BootstrapAdmins, id.email)
	user, err := s.store.UpsertLogin(r.Context(), id.email, id.name, id.picture, id.uid, isBootstrapAdmin)
	if err != nil {
		return err
	}
	token, err := s.sessions.Issue(user.ID)
	if err != nil {
		return err
	}
	httpx.JSON(w, http.StatusOK, map[string]any{"token": token, "user": user})
	return nil
}

func (s *Server) me(w http.ResponseWriter, r *http.Request) error {
	httpx.JSON(w, http.StatusOK, userFrom(r))
	return nil
}

// Sessions are stateless JWTs, so logout is the client discarding its token.
func (s *Server) logout(w http.ResponseWriter, _ *http.Request) error {
	httpx.NoContent(w)
	return nil
}

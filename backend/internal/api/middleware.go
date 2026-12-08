package api

import (
	"context"
	"net/http"
	"slices"
	"strings"

	"github.com/dsc-vitb/xenith-backend/internal/httpx"
	"github.com/dsc-vitb/xenith-backend/internal/models"
	"github.com/dsc-vitb/xenith-backend/internal/store"
)

type ctxKey struct{}

func userFrom(r *http.Request) *models.User {
	u, _ := r.Context().Value(ctxKey{}).(*models.User)
	return u
}

// authenticate checks the Bearer session token and loads the user from the
// database on every request, so a role change or removal applies immediately.
func (s *Server) authenticate(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		raw, ok := strings.CutPrefix(r.Header.Get("Authorization"), "Bearer ")
		if !ok || raw == "" {
			httpx.WriteError(w, httpx.NewError(http.StatusUnauthorized, httpx.CodeUnauthorized, "Please sign in."))
			return
		}
		uid, err := s.sessions.Parse(raw)
		if err != nil {
			httpx.WriteError(w, httpx.NewError(http.StatusUnauthorized, httpx.CodeUnauthorized, "Your session has expired. Please sign in again."))
			return
		}
		user, err := s.store.UserByID(r.Context(), uid)
		if err != nil {
			if err == store.ErrNotFound {
				httpx.WriteError(w, httpx.NewError(http.StatusUnauthorized, httpx.CodeUnauthorized, "Your session has expired. Please sign in again."))
				return
			}
			s.log.Error("load user", "err", err)
			httpx.WriteError(w, httpx.NewError(http.StatusInternalServerError, httpx.CodeInternal, "Something went wrong."))
			return
		}
		next.ServeHTTP(w, r.WithContext(context.WithValue(r.Context(), ctxKey{}, user)))
	})
}

func (s *Server) requireRole(roles ...string) func(http.Handler) http.Handler {
	return func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			u := userFrom(r)
			if u == nil || !slices.Contains(roles, u.Role) {
				httpx.WriteError(w, httpx.NewError(http.StatusForbidden, httpx.CodeForbidden, "You don't have access to this."))
				return
			}
			next.ServeHTTP(w, r)
		})
	}
}

package api

import (
	"context"
	"log/slog"
	"net/http"
	"regexp"
	"time"

	"github.com/go-chi/chi/v5"
	"github.com/go-chi/chi/v5/middleware"
	"github.com/go-chi/cors"
	"github.com/go-chi/httprate"

	"github.com/dsc-vitb/xenith-backend/internal/auth"
	"github.com/dsc-vitb/xenith-backend/internal/config"
	"github.com/dsc-vitb/xenith-backend/internal/httpx"
	"github.com/dsc-vitb/xenith-backend/internal/models"
	"github.com/dsc-vitb/xenith-backend/internal/storage"
	"github.com/dsc-vitb/xenith-backend/internal/store"
)

type Server struct {
	cfg      *config.Config
	log      *slog.Logger
	store    *store.Store
	sessions *auth.Sessions
	fb       *auth.FirebaseVerifier
	files    *storage.S3
}

func New(cfg *config.Config, log *slog.Logger, st *store.Store, sessions *auth.Sessions, fb *auth.FirebaseVerifier, files *storage.S3) *Server {
	return &Server{cfg: cfg, log: log, store: st, sessions: sessions, fb: fb, files: files}
}

func (s *Server) Router() http.Handler {
	r := chi.NewRouter()

	r.Use(middleware.RequestID)
	if s.cfg.TrustProxy {
		r.Use(middleware.RealIP)
	}
	r.Use(middleware.Recoverer)
	r.Use(middleware.Timeout(30 * time.Second))

	// ULTRA SECURE: Standard security headers + hide server identity
	r.Use(func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			w.Header().Set("X-Content-Type-Options", "nosniff")
			w.Header().Set("X-Frame-Options", "DENY")
			w.Header().Set("Referrer-Policy", "strict-origin-when-cross-origin")
			w.Header().Set("Strict-Transport-Security", "max-age=31536000; includeSubDomains")
			w.Header().Del("Server") // Don't leak that we use Go
			w.Header().Set("X-Powered-By", "Xenith-Ultra")
			next.ServeHTTP(w, r)
		})
	})

	r.Use(cors.Handler(cors.Options{
		AllowedOrigins:   s.cfg.AllowedOrigins,
		AllowedMethods:   []string{"GET", "POST", "PATCH", "DELETE", "OPTIONS"},
		AllowedHeaders:   []string{"Authorization", "Content-Type", "Accept"},
		AllowCredentials: true,
		MaxAge:           300,
	}))
	r.Use(s.accessLog)

	h := func(f httpx.HandlerFunc) http.HandlerFunc { return httpx.Wrap(s.log, f) }
	staff := s.requireRole(models.RoleVolunteer, models.RoleAdmin)
	admin := s.requireRole(models.RoleAdmin)

	r.Get("/healthz", h(s.health))

	// Public
	r.With(httprate.LimitByIP(20, time.Minute)).Post("/auth/login", h(s.login))
	r.Get("/events/current", h(s.currentEvent))

	// Signed in
	r.Group(func(r chi.Router) {
		r.Use(s.authenticate)

		// ULTRA SECURE: Prevent browsers from caching sensitive PII (back-button data theft)
		r.Use(func(next http.Handler) http.Handler {
			return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
				w.Header().Set("Cache-Control", "no-store, no-cache, must-revalidate, max-age=0")
				w.Header().Set("Pragma", "no-cache")
				next.ServeHTTP(w, r)
			})
		})

		r.Get("/auth/me", h(s.me))
		r.Post("/auth/logout", h(s.logout))

		r.With(httprate.LimitByIP(30, time.Minute)).Post("/payments/upload-url", h(s.uploadURL))

		// ULTRA SECURE: Rate limit registration to prevent spam/DoS
		r.With(
			s.requireRole(models.RoleStudent, models.RoleAdmin),
			httprate.LimitByIP(5, time.Minute),
		).Post("/registrations", h(s.createRegistration))
		
		// ULTRA SECURE: Rate limit QR generation to prevent CPU exhaustion
		r.With(httprate.LimitByIP(15, time.Minute)).Get("/registrations/me", h(s.myRegistration))
		r.With(httprate.LimitByIP(10, time.Minute)).Get("/qr/me", h(s.myQR))

		r.With(staff).Post("/scan", h(s.scan))
		r.With(staff).Get("/scan/stats", h(s.scanStats))

		// Admin only
		r.Group(func(r chi.Router) {
			r.Use(admin)

			r.Patch("/events/{id}", h(s.updateEvent))
			r.Patch("/events/{id}/registration", h(s.setRegistration))

			r.Get("/payments/{id}/view-url", h(s.viewURL))

			r.Get("/registrations", h(s.listRegistrations))
			r.Get("/registrations/{id}", h(s.getRegistration))
			r.Patch("/registrations/{id}/approve", h(s.approve))
			r.Patch("/registrations/{id}/reject", h(s.reject))
			r.Delete("/registrations/{id}", h(s.deleteRegistration))
			r.Post("/registrations/bulk-approve", h(s.bulkApprove))

			r.Get("/admin/stats", h(s.adminStats))
			r.Get("/admin/export", h(s.exportCSV))
			r.Get("/admin/volunteers", h(s.listStaff))
			r.Post("/admin/volunteers", h(s.addStaff))
			r.Delete("/admin/volunteers/{id}", h(s.removeStaff))
		})
	})

	r.NotFound(func(w http.ResponseWriter, _ *http.Request) {
		httpx.WriteError(w, httpx.NotFound("Not found."))
	})
	r.MethodNotAllowed(func(w http.ResponseWriter, _ *http.Request) {
		httpx.WriteError(w, httpx.NewError(http.StatusMethodNotAllowed, httpx.CodeNotFound, "Method not allowed."))
	})
	return r
}

func (s *Server) health(w http.ResponseWriter, r *http.Request) error {
	ctx, cancel := context.WithTimeout(r.Context(), 3*time.Second)
	defer cancel()
	if err := s.store.Ping(ctx); err != nil {
		return httpx.NewError(http.StatusServiceUnavailable, httpx.CodeInternal, "database unavailable")
	}
	httpx.JSON(w, http.StatusOK, map[string]string{"status": "ok"})
	return nil
}

var uuidRe = regexp.MustCompile(`^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$`)

func pathID(r *http.Request) (string, error) {
	id := chi.URLParam(r, "id")
	if !uuidRe.MatchString(id) {
		return "", httpx.NotFound("Not found.")
	}
	return id, nil
}

func (s *Server) accessLog(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		start := time.Now()
		ww := middleware.NewWrapResponseWriter(w, r.ProtoMajor)
		next.ServeHTTP(ww, r)
		if r.URL.Path == "/healthz" {
			return
		}
		s.log.Info("request",
			"method", r.Method, "path", r.URL.Path, "status", ww.Status(),
			"ms", time.Since(start).Milliseconds(), "id", middleware.GetReqID(r.Context()))
	})
}
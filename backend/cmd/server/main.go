package main

import (
	"context"
	"errors"
	"fmt"
	"log/slog"
	"net/http"
	"os"
	"os/signal"
	"syscall"
	"time"

	"github.com/joho/godotenv"

	"github.com/dsc-vitb/xenith-backend/internal/api"
	"github.com/dsc-vitb/xenith-backend/internal/auth"
	"github.com/dsc-vitb/xenith-backend/internal/config"
	"github.com/dsc-vitb/xenith-backend/internal/crypto"
	"github.com/dsc-vitb/xenith-backend/internal/db"
	"github.com/dsc-vitb/xenith-backend/internal/storage"
	"github.com/dsc-vitb/xenith-backend/internal/store"
)

func main() {
	// Load .env if it exists (local dev). Real environment variables still win,
	// so on AWS, where there is no .env file, nothing changes.
	_ = godotenv.Load()

	log := slog.New(slog.NewJSONHandler(os.Stdout, nil))
	if err := run(log); err != nil {
		log.Error("fatal", "err", err)
		os.Exit(1)
	}
}

func run(log *slog.Logger) error {
	cfg, err := config.Load()
	if err != nil {
		return err
	}

	// Initialize AES encryption for sensitive DB fields
	if err := crypto.Init(cfg.EncryptionKey); err != nil {
		return fmt.Errorf("invalid ENCRYPTION_KEY: %w", err)
	}

	ctx, stop := signal.NotifyContext(context.Background(), syscall.SIGINT, syscall.SIGTERM)
	defer stop()

	pool, err := db.Connect(ctx, cfg.DatabaseURL)
	if err != nil {
		return err
	}
	defer pool.Close()

	if err := db.Migrate(ctx, pool); err != nil {
		return err
	}
	log.Info("database ready")

	st := store.New(pool)
	if err := st.EnsureAdmins(ctx, cfg.BootstrapAdmins); err != nil {
		return err
	}

	files, err := storage.New(ctx, cfg.AWSRegion, cfg.S3Bucket)
	if err != nil {
		return err
	}

	var fb *auth.FirebaseVerifier
	if cfg.FirebaseProjectID != "" {
		fb = auth.NewFirebaseVerifier(cfg.FirebaseProjectID)
	} else {
		log.Warn("FIREBASE_PROJECT_ID is empty: only demo tokens can sign in")
	}

	srv := api.New(cfg, log, st, auth.NewSessions(cfg.JWTSecret, cfg.SessionTTL), fb, files)

	httpSrv := &http.Server{
		Addr:              ":" + cfg.Port,
		Handler:           srv.Router(),
		ReadHeaderTimeout: 10 * time.Second,
		ReadTimeout:       30 * time.Second,
		WriteTimeout:      60 * time.Second,
		IdleTimeout:       120 * time.Second,
	}

	errCh := make(chan error, 1)
	go func() {
		log.Info("listening", "addr", httpSrv.Addr, "env", cfg.Env)
		errCh <- httpSrv.ListenAndServe()
	}()

	select {
	case err := <-errCh:
		if !errors.Is(err, http.ErrServerClosed) {
			return err
		}
	case <-ctx.Done():
		log.Info("shutting down")
		shutdownCtx, cancel := context.WithTimeout(context.Background(), 15*time.Second)
		defer cancel()
		return httpSrv.Shutdown(shutdownCtx)
	}
	return nil
}
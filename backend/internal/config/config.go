package config

import (
	"errors"
	"fmt"
	"os"
	"strconv"
	"strings"
	"time"
)

type Config struct {
	Env  string
	Port string

	DatabaseURL string

	JWTSecret     string
	SessionTTL    time.Duration
	EncryptionKey string

	CollegeDomain     string
	FirebaseProjectID string
	AllowDemoAuth     bool
	BootstrapAdmins   []string

	AllowedOrigins []string
	TrustProxy     bool

	AWSRegion      string
	S3Bucket       string
	UploadURLTTL   time.Duration
	ViewURLTTL     time.Duration
	MaxUploadBytes int64
}

func Load() (*Config, error) {
	c := &Config{
		Env:               get("APP_ENV", "development"),
		Port:              get("PORT", "8080"),
		DatabaseURL:       os.Getenv("DATABASE_URL"),
		JWTSecret:         os.Getenv("JWT_SECRET"),
		SessionTTL:        time.Duration(getInt("SESSION_TTL_HOURS", 168)) * time.Hour,
		EncryptionKey:     os.Getenv("ENCRYPTION_KEY"),
		CollegeDomain:     strings.ToLower(get("COLLEGE_DOMAIN", "vitbhopal.ac.in")),
		FirebaseProjectID: os.Getenv("FIREBASE_PROJECT_ID"),
		AllowDemoAuth:     getBool("AUTH_ALLOW_DEMO", false),
		BootstrapAdmins:   splitList(os.Getenv("BOOTSTRAP_ADMIN_EMAILS")),
		AllowedOrigins:    splitList(get("ALLOWED_ORIGINS", "http://localhost:3000")),
		TrustProxy:        getBool("TRUST_PROXY", false),
		AWSRegion:         get("AWS_REGION", "ap-south-1"),
		S3Bucket:          os.Getenv("S3_BUCKET"),
		UploadURLTTL:      5 * time.Minute,
		ViewURLTTL:        60 * time.Second,
		MaxUploadBytes:    5 * 1024 * 1024,
	}

	var errs []error
	if c.DatabaseURL == "" {
		errs = append(errs, errors.New("DATABASE_URL is required"))
	}
	if len(c.JWTSecret) < 32 {
		errs = append(errs, errors.New("JWT_SECRET is required and must be at least 32 characters"))
	}
	if c.EncryptionKey == "" {
		errs = append(errs, errors.New("ENCRYPTION_KEY is required"))
	}
	if c.S3Bucket == "" {
		errs = append(errs, errors.New("S3_BUCKET is required"))
	}
	if c.FirebaseProjectID == "" && !c.AllowDemoAuth {
		errs = append(errs, errors.New("FIREBASE_PROJECT_ID is required (or set AUTH_ALLOW_DEMO=true for local dev)"))
	}
	if c.AllowDemoAuth && c.Env == "production" {
		errs = append(errs, errors.New("AUTH_ALLOW_DEMO must not be enabled when APP_ENV=production"))
	}
	for i, a := range c.BootstrapAdmins {
		c.BootstrapAdmins[i] = strings.ToLower(a)
		if !strings.HasSuffix(c.BootstrapAdmins[i], "@"+c.CollegeDomain) {
			errs = append(errs, fmt.Errorf("BOOTSTRAP_ADMIN_EMAILS: %q is not an @%s address", a, c.CollegeDomain))
		}
	}
	if len(errs) > 0 {
		return nil, errors.Join(errs...)
	}
	return c, nil
}

func get(k, def string) string {
	if v := strings.TrimSpace(os.Getenv(k)); v != "" {
		return v
	}
	return def
}

func getInt(k string, def int) int {
	if v, err := strconv.Atoi(strings.TrimSpace(os.Getenv(k))); err == nil && v > 0 {
		return v
	}
	return def
}

func getBool(k string, def bool) bool {
	if v, err := strconv.ParseBool(strings.TrimSpace(os.Getenv(k))); err == nil {
		return v
	}
	return def
}

func splitList(s string) []string {
	var out []string
	for _, p := range strings.Split(s, ",") {
		if p = strings.TrimSpace(p); p != "" {
			out = append(out, p)
		}
	}
	return out
}
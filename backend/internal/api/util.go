package api

import (
	"crypto/rand"
	"encoding/hex"
	"regexp"
	"strings"
	"unicode/utf8"
)

var (
	regNumberRe = regexp.MustCompile(`^[0-9]{2}[A-Z]{2,4}[0-9]{4,6}$`)
	phoneRe     = regexp.MustCompile(`^[6-9][0-9]{9}$`)
	emailRe     = regexp.MustCompile(`^[^\s@]+@[^\s@]+\.[^\s@]+$`)
)

func randomHex(nBytes int) string {
	b := make([]byte, nBytes)
	if _, err := rand.Read(b); err != nil {
		panic(err) // crypto/rand failing is unrecoverable
	}
	return hex.EncodeToString(b)
}

func normalizeRegNumber(v string) string {
	return strings.ToUpper(strings.Join(strings.Fields(v), ""))
}

// normalizePhone strips spaces, dashes and a +91 / 91 / 0 prefix.
func normalizePhone(v string) string {
	v = strings.NewReplacer(" ", "", "-", "").Replace(v)
	for _, p := range []string{"+91", "91", "0"} {
		if strings.HasPrefix(v, p) && len(v)-len(p) == 10 && v[len(p)] >= '6' && v[len(p)] <= '9' {
			return v[len(p):]
		}
	}
	return v
}

func validName(v string) string {
	n := utf8.RuneCountInString(strings.TrimSpace(v))
	switch {
	case n == 0:
		return "Enter your full name."
	case n < 2:
		return "Name is too short."
	case n > 80:
		return "Name is too long."
	}
	return ""
}

func (s *Server) isCollegeEmail(email string) bool {
	email = strings.ToLower(strings.TrimSpace(email))
	i := strings.LastIndex(email, "@")
	return emailRe.MatchString(email) && i > 0 && email[i+1:] == s.cfg.CollegeDomain
}

func extFor(contentType string) string {
	if contentType == "image/png" {
		return "png"
	}
	return "jpg"
}

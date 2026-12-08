package crypto

import (
	"crypto/aes"
	"crypto/cipher"
	"crypto/rand"
	"encoding/base64"
	"encoding/hex"
	"errors"
	"fmt"
	"io"
	"strings"
)

var key []byte

// Init accepts either a 64-char Hex string OR a 44-char Base64 string.
func Init(secret string) error {
	secret = strings.TrimSpace(secret)
	
	// Try Hex first (64 characters)
	var err error
	key, err = hex.DecodeString(secret)
	
	// If Hex fails or is not 32 bytes, try Base64
	if err != nil || len(key) != 32 {
		key, err = base64.StdEncoding.DecodeString(secret)
		if err != nil || len(key) != 32 {
			return fmt.Errorf("encryption key must resolve to exactly 32 bytes. Provide either a 64-char hex string or a 44-char base64 string")
		}
	}
	
	return nil
}

// Encrypt takes plain text and returns a base64 encoded ciphertext
func Encrypt(text string) (string, error) {
	if text == "" {
		return "", nil
	}
	block, err := aes.NewCipher(key)
	if err != nil {
		return "", err
	}

	gcm, err := cipher.NewGCM(block)
	if err != nil {
		return "", err
	}

	nonce := make([]byte, gcm.NonceSize())
	if _, err := io.ReadFull(rand.Reader, nonce); err != nil {
		return "", err
	}

	ciphertext := gcm.Seal(nonce, nonce, []byte(text), nil)
	return base64.StdEncoding.EncodeToString(ciphertext), nil
}

// Decrypt takes a base64 ciphertext and returns the plain text
func Decrypt(cryptoText string) (string, error) {
	if cryptoText == "" {
		return "", nil
	}
	data, err := base64.StdEncoding.DecodeString(cryptoText)
	if err != nil {
		return "", err
	}

	block, err := aes.NewCipher(key)
	if err != nil {
		return "", err
	}

	gcm, err := cipher.NewGCM(block)
	if err != nil {
		return "", err
	}

	nonceSize := gcm.NonceSize()
	if len(data) < nonceSize {
		return "", errors.New("ciphertext too short")
	}

	nonce, ciphertext := data[:nonceSize], data[nonceSize:]
	plaintext, err := gcm.Open(nil, nonce, ciphertext, nil)
	if err != nil {
		return "", err
	}

	return string(plaintext), nil
}
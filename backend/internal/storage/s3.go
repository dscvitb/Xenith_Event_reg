package storage

import (
	"context"
	"fmt"
	"time"

	"github.com/aws/aws-sdk-go-v2/aws"
	awsconfig "github.com/aws/aws-sdk-go-v2/config"
	"github.com/aws/aws-sdk-go-v2/service/s3"
)

// S3 wraps the few bucket operations the API needs. The bucket stays private:
// browsers upload with a short-lived presigned PUT and admins view screenshots
// with a short-lived presigned GET. Credentials come from the default AWS chain
// (IAM role on ECS/EC2/App Runner, or AWS_ACCESS_KEY_ID locally).
type S3 struct {
	client  *s3.Client
	presign *s3.PresignClient
	bucket  string
}

func New(ctx context.Context, region, bucket string) (*S3, error) {
	cfg, err := awsconfig.LoadDefaultConfig(ctx, awsconfig.WithRegion(region))
	if err != nil {
		return nil, fmt.Errorf("load aws config: %w", err)
	}
	c := s3.NewFromConfig(cfg)
	return &S3{client: c, presign: s3.NewPresignClient(c), bucket: bucket}, nil
}

// PresignPut returns a URL the browser PUTs the file to.
//
// Only the bucket and key are signed. Content-Type and Content-Length are
// deliberately NOT signed: when they are, every mismatch between what the
// browser sends and what was declared at upload-url time (a differing
// file.type, a re-encoded Blob, a different MIME spelling) surfaces as an
// opaque 403 SignatureDoesNotMatch that looks identical to a network failure.
//
// Content type and size are enforced server-side instead:
//   - uploadURL rejects anything that isn't image/jpeg or image/png and
//     declares a size over the limit before signing.
//   - createRegistration calls S3.Head on the object and rejects it if the
//     stored Content-Type or ContentLength doesn't match.
func (s *S3) PresignPut(ctx context.Context, key string, ttl time.Duration) (string, error) {
	req, err := s.presign.PresignPutObject(ctx, &s3.PutObjectInput{
		Bucket: aws.String(s.bucket),
		Key:    aws.String(key),
	}, s3.WithPresignExpires(ttl))
	if err != nil {
		return "", err
	}
	return req.URL, nil
}

func (s *S3) PresignGet(ctx context.Context, key string, ttl time.Duration) (string, error) {
	req, err := s.presign.PresignGetObject(ctx, &s3.GetObjectInput{
		Bucket: aws.String(s.bucket),
		Key:    aws.String(key),
	}, s3.WithPresignExpires(ttl))
	if err != nil {
		return "", err
	}
	return req.URL, nil
}

// Head returns the stored object's size and content type (error if missing).
func (s *S3) Head(ctx context.Context, key string) (size int64, contentType string, err error) {
	out, err := s.client.HeadObject(ctx, &s3.HeadObjectInput{
		Bucket: aws.String(s.bucket),
		Key:    aws.String(key),
	})
	if err != nil {
		return 0, "", err
	}
	return aws.ToInt64(out.ContentLength), aws.ToString(out.ContentType), nil
}

func (s *S3) Delete(ctx context.Context, key string) error {
	_, err := s.client.DeleteObject(ctx, &s3.DeleteObjectInput{
		Bucket: aws.String(s.bucket),
		Key:    aws.String(key),
	})
	return err
}
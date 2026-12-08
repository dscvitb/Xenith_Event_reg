.PHONY: tidy run build docker vet
tidy:
	go mod tidy
run: tidy
	set -a; . ./.env; set +a; go run ./cmd/server
build: tidy
	go build -o bin/xenith-api ./cmd/server
vet:
	go vet ./...
docker:
	docker build -t xenith-api .

FROM golang:1.24-alpine AS build
WORKDIR /src
COPY . .
RUN go mod tidy && CGO_ENABLED=0 go build -trimpath -ldflags="-s -w" -o /out/xenith-api ./cmd/server

FROM gcr.io/distroless/static-debian12:nonroot
COPY --from=build /out/xenith-api /xenith-api
EXPOSE 8080
USER nonroot:nonroot
ENTRYPOINT ["/xenith-api"]

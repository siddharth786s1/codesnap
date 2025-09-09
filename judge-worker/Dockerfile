FROM golang:1.19-alpine

# Install Docker client to create sandboxes
RUN apk add --no-cache docker-cli

# Set working directory
WORKDIR /app

# Copy go.mod and go.sum files
COPY go.mod go.sum ./

# Download dependencies
RUN go mod download

# Copy the source code
COPY . .

# Build the Go app
RUN go build -o judge-worker .

# Command to run the executable
CMD ["./judge-worker"]

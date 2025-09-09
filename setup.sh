#!/bin/bash

# CodeSnap Setup Script
# This script initializes the project, creates necessary databases,
# and sets up sample problems.

set -e

echo "🚀 Starting CodeSnap setup..."
echo "-------------------------------"

# Check if docker and docker-compose are installed
if ! command -v docker &> /dev/null || ! command -v docker-compose &> /dev/null; then
  echo "❌ Docker and/or docker-compose are not installed. Please install them first."
  exit 1
fi

# Create .env files if they don't exist
echo "📝 Setting up environment files..."

# Generate random JWT secret
JWT_SECRET=$(openssl rand -base64 32)

# Create required directories
mkdir -p problem-service/uploads

# API Gateway
if [ ! -f api-gateway/.env ]; then
  echo "Creating api-gateway/.env..."
  cat > api-gateway/.env << EOF
# API Gateway Environment Variables
PORT=8000
USER_SERVICE_URL=http://user-service:3001
SUBMISSION_SERVICE_URL=http://submission-service:3002
EOF
fi

# User Service
if [ ! -f user-service/.env ]; then
  echo "Creating user-service/.env..."
  cat > user-service/.env << EOF
# User Service Environment Variables
PORT=3001
DATABASE_URL=postgres://codesnap:codesnap@postgres:5432/codesnap
JWT_SECRET=${JWT_SECRET}
NODE_ENV=development
EOF
fi

# Submission Service
if [ ! -f submission-service/.env ]; then
  echo "Creating submission-service/.env..."
  cat > submission-service/.env << EOF
# Submission Service Environment Variables
PORT=3002
DATABASE_URL=postgres://codesnap:codesnap@postgres:5432/codesnap
RABBITMQ_URL=amqp://guest:guest@rabbitmq:5672
JWT_SECRET=${JWT_SECRET}
NODE_ENV=development
EOF
fi

# Judge Worker
if [ ! -f judge-worker/.env ]; then
  echo "Creating judge-worker/.env..."
  cat > judge-worker/.env << EOF
# Judge Worker Environment Variables
DATABASE_URL=postgres://codesnap:codesnap@postgres:5432/codesnap?sslmode=disable
RABBITMQ_URL=amqp://guest:guest@rabbitmq:5672/
QUEUE_NAME=submissions_queue
EOF
fi

# Frontend
if [ ! -f frontend/.env ]; then
  echo "Creating frontend/.env..."
  cat > frontend/.env << EOF
REACT_APP_API_URL=http://localhost:8000
REACT_APP_API_VERSION=v1
EOF
fi

# Problem Service
if [ ! -f problem-service/.env ]; then
  echo "Creating problem-service/.env..."
  cat > problem-service/.env << EOF
# Problem Service Environment Variables
PORT=3004
DATABASE_URL=postgres://codesnap:codesnap@postgres:5432/codesnap
JWT_SECRET=${JWT_SECRET}
IMAGE_PROCESSOR_URL=http://image-processor:5000
NODE_ENV=development
UPLOAD_DIR=/app/uploads
EOF
fi

# Image Processor
if [ ! -f image-processor/.env ]; then
  echo "Creating image-processor/.env..."
  cat > image-processor/.env << EOF
# Image Processor Environment Variables
PORT=5000
UPLOAD_FOLDER=/app/uploads
OCR_CONFIDENCE_THRESHOLD=60
LOG_LEVEL=INFO
FLASK_DEBUG=false
MAX_CONTENT_LENGTH=10485760  # 10MB max upload size
ALLOW_DEBUG_ENDPOINTS=false  # Set to true in development to enable debug endpoints
TESSERACT_CONFIG=--psm 3
EOF
fi

echo "✅ Environment files created successfully"
echo "-------------------------------"

echo "🏗️ Building and starting containers..."
docker-compose build
docker-compose up -d postgres rabbitmq

echo "⏳ Waiting for database to be ready..."
sleep 5

echo "🗄️ Initializing database..."
docker-compose exec postgres psql -U codesnap -d codesnap -f /docker-entrypoint-initdb.d/schema.sql

echo "📊 Creating sample problem..."
docker-compose exec postgres psql -U codesnap -d codesnap -c "
INSERT INTO problems (title, description, difficulty, time_limit_ms, memory_limit_mb)
VALUES ('Sum Two Numbers', 'Write a function that takes two integers as input and returns their sum.', 'easy', 1000, 128);

INSERT INTO test_cases (problem_id, input_data, expected_output, is_sample)
VALUES (1, '5 3', '8', true),
       (1, '100 200', '300', true),
       (1, '0 0', '0', false),
       (1, '-5 10', '5', false),
       (1, '999999 1', '1000000', false);
"

echo "✅ Database initialization complete!"
echo "-------------------------------"

echo "🚀 Starting all services..."
docker-compose up -d

# Setup image processor dependencies and models
echo "⏳ Setting up image processor..."
docker-compose exec image-processor bash -c "chmod +x /app/setup.sh && /app/setup.sh"
echo "✅ Image processor setup complete!"

echo "✅ Setup complete! CodeSnap is now running."
echo "-------------------------------"
echo "📊 Access the application at: http://localhost:3000"
echo "API Gateway: http://localhost:8000"
echo "Services:"
echo "- User Service: http://localhost:3001"
echo "- Submission Service: http://localhost:3002"
echo "- Judge Worker: http://localhost:3003"
echo "- Problem Service: http://localhost:3004"
echo "- Image Processor: http://localhost:5000"
echo "-------------------------------"
echo "To stop all services: docker-compose down"

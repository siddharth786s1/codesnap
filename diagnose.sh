#!/bin/bash

# CodeSnap Troubleshooting Script
# This script helps diagnose common issues with the CodeSnap application

set -e

echo "🔍 Running CodeSnap diagnostics..."
echo "-------------------------------"

# Check if containers are running
echo "📊 Checking container status..."
docker-compose ps

echo "-------------------------------"
echo "📊 Checking database connection..."
docker-compose exec postgres psql -U codesnap -d codesnap -c "\dt" || echo "❌ Database connection failed"

echo "-------------------------------"
echo "📊 Checking RabbitMQ connection..."
docker-compose exec rabbitmq rabbitmqctl status || echo "❌ RabbitMQ connection failed"

echo "-------------------------------"
echo "📊 Checking API Gateway..."
curl -s http://localhost:8000/health || echo "❌ API Gateway health check failed"

echo "-------------------------------"
echo "📊 Checking User Service..."
curl -s http://localhost:3001/health || echo "❌ User Service health check failed"

echo "-------------------------------"
echo "📊 Checking Submission Service..."
curl -s http://localhost:3002/health || echo "❌ Submission Service health check failed"

echo "-------------------------------"
echo "📊 Container Logs Summary:"
echo "1. API Gateway logs:"
docker-compose logs --tail=10 api-gateway

echo "-------------------------------"
echo "2. User Service logs:"
docker-compose logs --tail=10 user-service

echo "-------------------------------"
echo "3. Submission Service logs:"
docker-compose logs --tail=10 submission-service

echo "-------------------------------"
echo "4. Judge Worker logs:"
docker-compose logs --tail=10 judge-worker

echo "-------------------------------"
echo "5. Frontend logs:"
docker-compose logs --tail=10 frontend

echo "-------------------------------"
echo "✅ Diagnostics complete!"
echo "For more detailed logs use: docker-compose logs [service-name]"
echo "To restart a specific service: docker-compose restart [service-name]"
echo "To restart all services: docker-compose restart"

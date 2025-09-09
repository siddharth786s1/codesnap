#!/bin/bash
# CodeSnap Deployment Script

set -e

# Configuration
REPO_URL="https://github.com/siddharth786s1/codesnap.git"
DEPLOY_DIR="/opt/codesnap"
LOG_FILE="/var/log/codesnap-deploy.log"
BACKUP_DIR="/opt/codesnap-backups"
ENV_FILE=".env"
ENV_BACKUP="$BACKUP_DIR/env-backup-$(date +%Y%m%d-%H%M%S)"

# Colors for output
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
NC='\033[0m' # No Color

log() {
    echo -e "${GREEN}[$(date '+%Y-%m-%d %H:%M:%S')] $1${NC}" | tee -a "$LOG_FILE"
}

warn() {
    echo -e "${YELLOW}[$(date '+%Y-%m-%d %H:%M:%S')] WARNING: $1${NC}" | tee -a "$LOG_FILE"
}

error() {
    echo -e "${RED}[$(date '+%Y-%m-%d %H:%M:%S')] ERROR: $1${NC}" | tee -a "$LOG_FILE"
    exit 1
}

# Check if running as root
if [ "$(id -u)" != "0" ]; then
   error "This script must be run as root"
fi

# Create directories if they don't exist
mkdir -p "$DEPLOY_DIR" "$BACKUP_DIR" "$(dirname "$LOG_FILE")"

log "Starting CodeSnap deployment..."

# Check for Docker
if ! command -v docker &> /dev/null || ! command -v docker-compose &> /dev/null; then
    error "Docker and/or docker-compose are not installed. Please install them first."
fi

# Back up .env files if they exist
log "Backing up environment files..."
mkdir -p "$ENV_BACKUP"

for SERVICE_DIR in api-gateway frontend user-service submission-service problem-service judge-worker image-processor; do
    if [ -f "$DEPLOY_DIR/$SERVICE_DIR/$ENV_FILE" ]; then
        cp "$DEPLOY_DIR/$SERVICE_DIR/$ENV_FILE" "$ENV_BACKUP/$SERVICE_DIR.env"
        log "Backed up $SERVICE_DIR environment file"
    fi
done

# Check if it's a new installation or update
if [ ! -d "$DEPLOY_DIR/.git" ]; then
    log "Performing fresh installation..."
    
    # Clone the repository
    git clone "$REPO_URL" "$DEPLOY_DIR"
    cd "$DEPLOY_DIR"
else
    log "Updating existing installation..."
    
    # Pull the latest changes
    cd "$DEPLOY_DIR"
    
    # Backup any local changes
    if git status --porcelain | grep -q '^.M'; then
        BACKUP_BRANCH="backup-$(date +%Y%m%d-%H%M%S)"
        warn "Local changes detected. Creating backup branch: $BACKUP_BRANCH"
        git checkout -b "$BACKUP_BRANCH"
        git add -A
        git commit -m "Automatic backup before deployment"
        git checkout main
    fi
    
    # Update the repository
    git fetch --all
    git reset --hard origin/main
fi

# Restore environment files
log "Restoring environment files..."
for SERVICE_DIR in api-gateway frontend user-service submission-service problem-service judge-worker image-processor; do
    if [ -f "$ENV_BACKUP/$SERVICE_DIR.env" ]; then
        cp "$ENV_BACKUP/$SERVICE_DIR.env" "$DEPLOY_DIR/$SERVICE_DIR/$ENV_FILE"
        log "Restored $SERVICE_DIR environment file"
    fi
done

# Build and start the services
log "Building and starting Docker containers..."
cd "$DEPLOY_DIR"

docker-compose build
docker-compose up -d

# Run database migrations
log "Running database migrations..."
docker-compose exec -T submission-service npm run migrate

# Clean up old Docker images
log "Cleaning up old Docker images..."
docker image prune -f

# Check service health
log "Checking service health..."
sleep 10

# Define services to check
SERVICES=("api-gateway:8000" "user-service:3001" "submission-service:3002" "problem-service:3004" "image-processor:5000")

for SERVICE in "${SERVICES[@]}"; do
    SERVICE_NAME="${SERVICE%%:*}"
    SERVICE_PORT="${SERVICE##*:}"
    
    # Check if service is running
    if docker-compose ps | grep -q "$SERVICE_NAME.*Up"; then
        # Try to connect to the health endpoint
        if docker-compose exec -T "$SERVICE_NAME" wget -q -O - "http://localhost:$SERVICE_PORT/health" | grep -q "ok"; then
            log "$SERVICE_NAME health check passed"
        else
            warn "$SERVICE_NAME health check failed"
        fi
    else
        error "$SERVICE_NAME is not running"
    fi
done

log "Deployment completed successfully!"
log "CodeSnap is now available at http://localhost:3000"

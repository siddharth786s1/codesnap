#!/bin/bash
# CodeSnap Monitoring Script

set -e

# Configuration
DEPLOY_DIR="/opt/codesnap"
LOG_FILE="/var/log/codesnap-monitor.log"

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
}

# Check if Docker and Docker Compose are available
if ! command -v docker &> /dev/null || ! command -v docker-compose &> /dev/null; then
    error "Docker and/or docker-compose are not installed."
    exit 1
fi

# Create log directory if it doesn't exist
mkdir -p "$(dirname "$LOG_FILE")"

# Navigate to the deployment directory
cd "$DEPLOY_DIR" || { error "Deployment directory not found"; exit 1; }

# Check if we're in the right directory
if [ ! -f "docker-compose.yml" ]; then
    error "docker-compose.yml not found in $DEPLOY_DIR"
    exit 1
fi

log "Starting CodeSnap monitoring..."

# Service status
log "=== Service Status ==="
docker-compose ps

# Resource usage
log "=== Resource Usage ==="
docker stats --no-stream $(docker-compose ps -q)

# Check service health
log "=== Health Status ==="
SERVICES=("api-gateway:8000" "user-service:3001" "submission-service:3002" "problem-service:3004" "image-processor:5000")

for SERVICE in "${SERVICES[@]}"; do
    SERVICE_NAME="${SERVICE%%:*}"
    SERVICE_PORT="${SERVICE##*:}"
    
    # Check if service is running
    if docker-compose ps | grep -q "$SERVICE_NAME.*Up"; then
        # Try to connect to the health endpoint
        HEALTH_RESULT=$(docker-compose exec -T "$SERVICE_NAME" wget -q -O - "http://localhost:$SERVICE_PORT/health" 2>/dev/null || echo '{"status":"error"}')
        STATUS=$(echo "$HEALTH_RESULT" | grep -o '"status":"[^"]*' | cut -d'"' -f4)
        
        if [ "$STATUS" == "ok" ]; then
            log "$SERVICE_NAME is healthy"
        else
            warn "$SERVICE_NAME health check failed: $HEALTH_RESULT"
        fi
    else
        error "$SERVICE_NAME is not running"
    fi
done

# Database status
log "=== Database Status ==="
DB_SIZE=$(docker-compose exec -T postgres psql -U codesnap -t -c "SELECT pg_size_pretty(pg_database_size('codesnap'))" 2>/dev/null)
if [ -n "$DB_SIZE" ]; then
    log "Database size: $DB_SIZE"
    
    # Get table counts
    log "--- Table Counts ---"
    docker-compose exec -T postgres psql -U codesnap -c "SELECT schemaname, relname, n_live_tup FROM pg_stat_user_tables ORDER BY n_live_tup DESC LIMIT 10" 2>/dev/null
else
    warn "Unable to get database status"
fi

# RabbitMQ status
log "=== RabbitMQ Status ==="
RABBITMQ_STATUS=$(docker-compose exec -T rabbitmq rabbitmqctl status 2>/dev/null || echo "RabbitMQ status check failed")
QUEUE_STATUS=$(docker-compose exec -T rabbitmq rabbitmqctl list_queues name messages consumers 2>/dev/null || echo "Queue status check failed")

echo "$RABBITMQ_STATUS" | grep -A 5 "Memory"
echo "Queue status:"
echo "$QUEUE_STATUS"

# Recent logs
log "=== Recent Logs ==="
for SERVICE in api-gateway user-service submission-service problem-service judge-worker image-processor; do
    log "--- $SERVICE Logs (Last 10 lines) ---"
    docker-compose logs --tail=10 "$SERVICE"
    echo ""
done

# Test coverage monitoring
log "=== Test Coverage ==="

# Check if we have coverage reports for each service
for SERVICE in user-service submission-service problem-service; do
    if [ -d "$SERVICE/coverage" ]; then
        COVERAGE=$(cat "$SERVICE/coverage/lcov-report/index.html" 2>/dev/null | grep -oP 'class="strong">\d+(\.\d+)?%' | head -1 | grep -oP '\d+(\.\d+)?')
        
        if [ -n "$COVERAGE" ]; then
            if (( $(echo "$COVERAGE < 70" | bc -l) )); then
                warn "$SERVICE test coverage: $COVERAGE% (below target of 70%)"
            else
                log "$SERVICE test coverage: $COVERAGE%"
            fi
        else
            warn "Unable to determine test coverage for $SERVICE"
        fi
    else
        warn "No coverage report found for $SERVICE"
    fi
done

# Check Go test coverage for judge-worker
if [ -d "judge-worker" ]; then
    # Run Go tests with coverage
    cd judge-worker
    GO_COVERAGE=$(go test ./... -cover 2>/dev/null | grep -oP '\d+\.\d+%' | sort | tail -1)
    cd ..
    
    if [ -n "$GO_COVERAGE" ]; then
        GO_COVERAGE_NUM=$(echo "$GO_COVERAGE" | grep -oP '\d+(\.\d+)?')
        if (( $(echo "$GO_COVERAGE_NUM < 70" | bc -l) )); then
            warn "judge-worker test coverage: $GO_COVERAGE (below target of 70%)"
        else
            log "judge-worker test coverage: $GO_COVERAGE"
        fi
    else
        warn "Unable to determine test coverage for judge-worker"
    fi
fi

# Check Python test coverage for image-processor
if [ -d "image-processor" ]; then
    # Run Python tests with coverage
    cd image-processor
    PYTHON_COVERAGE=$(python -m pytest --cov=app tests/ 2>/dev/null | grep -oP 'TOTAL\s+\d+\s+\d+\s+\d+\s+\d+\s+\d+%' | grep -oP '\d+%')
    cd ..
    
    if [ -n "$PYTHON_COVERAGE" ]; then
        PYTHON_COVERAGE_NUM=$(echo "$PYTHON_COVERAGE" | grep -oP '\d+')
        if (( PYTHON_COVERAGE_NUM < 70 )); then
            warn "image-processor test coverage: $PYTHON_COVERAGE (below target of 70%)"
        else
            log "image-processor test coverage: $PYTHON_COVERAGE"
        fi
    else
        warn "Unable to determine test coverage for image-processor"
    fi
fi

log "Monitoring complete!"

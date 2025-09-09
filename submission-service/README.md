# CodeSnap Submission Service

The Submission Service is a core component of the CodeSnap platform, responsible for handling user code submissions, interacting with the judge worker, and providing submission status and results.

## Features

- Submit code for evaluation
- Track submission status and results
- View submission history
- View problem leaderboards
- Generate submission statistics

## Architecture

The Submission Service follows a RESTful API design and communicates with:

- PostgreSQL database for storing submissions and results
- RabbitMQ for sending submissions to the Judge Worker
- User Service for authentication validation
- Frontend for providing user interfaces

## API Endpoints

### Submission Management

- `POST /api/v1/submissions/submit` - Submit code for evaluation
- `GET /api/v1/submissions/:id` - Get status and details of a specific submission
- `GET /api/v1/submissions` - List submissions with optional filtering

### Statistics & Leaderboards

- `GET /api/v1/submissions/stats/problem/:problem_id` - Get submission statistics for a problem
- `GET /api/v1/submissions/leaderboard/:problem_id` - Get performance leaderboard for a problem

## Getting Started

### Prerequisites

- Node.js 16+
- PostgreSQL
- RabbitMQ

### Environment Variables

Copy `.env.example` to `.env` and configure the following variables:

```
PORT=3002
DATABASE_URL=postgres://username:password@postgres:5432/codesnap
RABBITMQ_URL=amqp://guest:guest@rabbitmq:5672
JWT_SECRET=your_jwt_secret_key
NODE_ENV=development
```

### Running the Service

```bash
# Install dependencies
npm install

# Start the service
npm start

# Development mode with auto-restart
npm run dev
```

### Docker

Build and run with Docker:

```bash
docker build -t codesnap/submission-service .
docker run -p 3002:3002 --env-file .env codesnap/submission-service
```

## Error Handling

The service uses standard HTTP status codes:

- `200 OK` - Request succeeded
- `201 Created` - Resource was created
- `400 Bad Request` - Invalid input
- `401 Unauthorized` - Authentication required
- `403 Forbidden` - Insufficient permissions
- `404 Not Found` - Resource not found
- `500 Internal Server Error` - Server error

## Security

- JWT authentication for all endpoints
- User can only access their own submissions
- Input validation for all requests

## Code Structure

- `index.js` - Entry point
- `server.js` - Express server setup
- `routes/` - API route definitions
- `middleware/` - Authentication and validation middleware
- `models/` - Data models
- `services/` - Business logic services

## Testing

Run tests with:

```bash
npm test
```

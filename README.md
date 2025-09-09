# CodeSnap - AI-Powered Coding Challenge Platform

CodeSnap is an innovative platform that allows users to upload images of coding problems (from textbooks, competition websites, or whiteboards), and the application uses AI to parse the problem, provide an online IDE, and judge the user's code against a suite of automatically generated test cases.

## Project Overview

The CodeSnap platform consists of the following components:

1. **Vision & NLP Pipeline**: Processes images of coding problems using OCR and NLP techniques
2. **Test Case Generation Engine**: Generates comprehensive test cases based on problem constraints
3. **Online IDE**: A browser-based code editor for solving problems
4. **Judge System**: Securely executes user code and evaluates it against test cases

## Architecture

CodeSnap follows a microservices architecture with the following services:

- `api-gateway`: Routes requests to appropriate services
- `frontend`: React application with Monaco editor
- `user-service`: Handles user registration, authentication, and profiles
- `submission-service`: Processes code submissions and interacts with the judge
- `judge-worker`: Securely executes code in isolated containers

## Getting Started

### Prerequisites

- Docker and Docker Compose
- Node.js 16+ (for local development)
- Go 1.19+ (for local development)

### Running with Docker Compose

1. Clone the repository:

```bash
git clone https://github.com/siddharth786s1/codesnap.git
cd codesnap
```

2. Start the services:

```bash
docker-compose up
```

3. Access the application at http://localhost:3000

## Development

Each service can be developed independently:

- Frontend: React application with Monaco editor at `/frontend`
- User Service: Node.js/Express API at `/user-service`
- Submission Service: Node.js/Express API at `/submission-service`
- Judge Worker: Go service at `/judge-worker`
- API Gateway: Go service at `/api-gateway`

## Security

Security is a top priority for CodeSnap, especially in the code execution sandbox. The judge-worker service runs user code in isolated Docker containers with:

- Resource limits (CPU, memory, execution time)
- No network access
- Read-only file system except for necessary files
- Proper cleanup after execution
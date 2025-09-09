# CodeSnap - AI-Powered Coding Challenge Platform

CodeSnap is an innovative platform that allows users to upload images of coding problems (from textbooks, competition websites, or whiteboards), and the application uses AI to parse the problem, provide an online IDE, and judge the user's code against a suite of automatically generated test cases. The platform leverages OCR and NLP technologies to extract and analyze problem statements from images.

## Project Overview

The CodeSnap platform consists of the following components:

1. **Vision & NLP Pipeline**: Processes images of coding problems using OCR and NLP techniques
   - Tesseract OCR for text extraction
   - OpenCV for image preprocessing
   - SpaCy for natural language processing
   - Custom algorithms for problem component identification
2. **Test Case Generation Engine**: Generates comprehensive test cases based on problem constraints
3. **Online IDE**: A browser-based code editor for solving problems
   - Monaco Editor with syntax highlighting
   - Support for multiple programming languages
   - Real-time feedback and error detection
4. **Judge System**: Securely executes user code and evaluates it against test cases
   - Isolated Docker containers for secure execution
   - Real-time status updates and performance metrics

## Architecture

CodeSnap follows a microservices architecture with the following services:

- `api-gateway`: Routes requests to appropriate services
- `frontend`: React application with Monaco editor
- `user-service`: Handles user registration, authentication, and profiles
- `submission-service`: Processes code submissions and interacts with the judge
- `judge-worker`: Securely executes code in isolated containers
- `image-processor`: Processes uploaded problem images using OCR and NLP
- `problem-service`: Manages problem creation, storage, and retrieval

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

2. Run the setup script:

```bash
./setup.sh
```

This script will:
- Create all necessary .env files
- Generate a secure JWT secret
- Build and start the Docker containers
- Initialize the database with schema and sample problems

3. Access the application at http://localhost:3000

### Development Mode

For a better development experience with hot reloading:

```bash
docker-compose -f docker-compose.yml -f docker-compose.dev.yml up
```

### Troubleshooting

If you encounter issues, run the diagnostic script:

```bash
./diagnose.sh
```

This will check container status, service health, and show recent logs for all services.

## Development

Each service can be developed independently:

- Frontend: React application with Monaco editor at `/frontend`
- User Service: Node.js/Express API at `/user-service`
- Submission Service: Node.js/Express API at `/submission-service`
- Judge Worker: Go service at `/judge-worker`
- API Gateway: Go service at `/api-gateway`
- Image Processor: Python/Flask service at `/image-processor`
- Problem Service: Node.js/Express API at `/problem-service`

### Testing

Each service has its own test suite:

```bash
# Run tests for a specific service
cd user-service
npm test

cd submission-service
npm test

cd problem-service
npm test

cd judge-worker
go test ./...

cd image-processor
python -m pytest
```

### CI/CD Pipeline

CodeSnap uses GitHub Actions for continuous integration and deployment:

- **CI Workflow**: Automatically runs linting and tests for all services on every pull request and push to main.
  - Includes service-specific tests with proper database and message queue integration
  - Builds Docker images to ensure all services can be properly containerized

- **CD Workflow**: Automatically deploys to production when tests pass on the main branch.
  - Builds and pushes Docker images to registry
  - Deploys to production server via SSH
  - Runs database migrations
  - Cleans up old Docker images

### Monitoring

Monitor the health and performance of your CodeSnap deployment:

```bash
./monitor.sh
```

This script provides:
- Service status and health checks
- Resource usage statistics
- Database metrics
- Message queue status
- Test coverage reporting
- Recent logs from each service

### Supported Languages

CodeSnap currently supports the following programming languages:

- Python
- C++
- Java
- JavaScript

Each language runs in its own Docker container with appropriate runtime:

## Image Processing Capabilities

The image processing pipeline in CodeSnap allows users to upload images of coding problems and automatically extract structured problem information:

1. **Image Upload**: Upload JPEG, PNG, GIF, or WEBP images through the intuitive UI with drag-and-drop support
2. **Advanced Preprocessing**: Images are enhanced for better OCR results using multiple techniques:
   - Adaptive thresholding and contrast enhancement
   - Noise reduction and edge detection
   - Automatic skew correction for misaligned text
   - Multiple processing methods with confidence scoring
3. **Optimized Text Extraction**: Multi-stage OCR processing using Tesseract with custom configurations:
   - Multiple preprocessing approaches are tried and the best result is selected
   - OCR confidence metrics are tracked and reported
   - Support for different languages and character sets
4. **Intelligent Problem Analysis**: Enhanced NLP algorithms identify problem components:
   - Problem title and description with auto-formatting
   - Input/output format specifications
   - Constraints and limitations with value extraction
   - Example test cases with input/output pairs
   - Time and memory limits detection
5. **Problem Creation**: The extracted information is used to create interactive coding problems
6. **Test Case Generation**: Based on the extracted constraints and examples
7. **Visual Feedback**: Detailed processing information for transparency:
   - OCR confidence metrics
   - Processing method used
   - Processing time statistics
   - Raw OCR text access for verification

### Supported Image Types

- Clean textbook or website screenshots
- Printed documents
- Well-lit whiteboard photos
- Hand-written problems (with reasonably clear handwriting)

## Security

Security is a top priority for CodeSnap, especially in the code execution sandbox. The judge-worker service runs user code in isolated Docker containers with:

- Resource limits (CPU, memory, execution time)
- No network access
- Read-only file system except for necessary files
- Proper cleanup after execution
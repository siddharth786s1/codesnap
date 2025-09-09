# CodeSnap Frontend

The CodeSnap frontend is a React-based user interface for the CodeSnap platform, which allows users to solve coding problems, upload images of coding problems for analysis, and participate in coding challenges.

## Features

- **Problem List**: Browse and filter coding problems by difficulty, tags, and search queries
- **Problem Detail**: View detailed information about a coding problem
- **Code Editor**: Solve problems using an interactive Monaco editor with syntax highlighting
- **Image Upload**: Upload images of coding problems for automatic analysis and creation
- **Multiple Language Support**: Write solutions in Python, JavaScript, C++, and Java
- **Submission System**: Submit code solutions and see real-time judging results

## Components

- `App.js`: Main application component with React Router setup
- `ProblemList.js`: List and filter available coding problems
- `ProblemDetail.js`: View detailed problem information
- `ProblemUpload.js`: Upload and process images of coding problems
- `IdeView.js`: Interactive code editor with execution and submission

## Technology Stack

- React
- React Router for navigation
- Monaco Editor for code editing
- Axios for API communication
- CSS for styling (no external UI libraries)

## API Integration

The frontend communicates with the CodeSnap backend services through RESTful APIs:

- `/api/v1/problems`: List and view problems
- `/api/v1/submissions`: Submit code solutions and view results
- `/api/v1/images/upload`: Upload and process problem images

## Development

### Prerequisites

- Node.js (v14+)
- npm or yarn

### Setup

1. Clone the repository
2. Navigate to the frontend directory
3. Install dependencies:
   ```bash
   npm install
   ```
4. Start the development server:
   ```bash
   npm start
   ```

### Building for Production

```bash
npm run build
```

### Environment Variables

- `REACT_APP_API_VERSION`: API version to use (default: 'v1')
- `REACT_APP_API_BASE_URL`: Base URL for API requests (default: '')

## Docker

The frontend is containerized using Docker and can be run as part of the overall CodeSnap infrastructure using Docker Compose.

```bash
# Build the frontend container
docker-compose build frontend

# Run the entire stack including the frontend
docker-compose up
```

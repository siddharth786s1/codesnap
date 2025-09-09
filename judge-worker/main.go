package main

import (
	"context"
	"database/sql"
	"encoding/json"
	"fmt"
	"log"
	"net/http"
	"os"
	"os/exec"
	"path/filepath"
	"strconv"
	"strings"
	"time"

	"github.com/google/uuid"
	_ "github.com/lib/pq"
	"github.com/streadway/amqp"
)

// Configuration via environment variables
var (
	databaseURL = getEnv("DATABASE_URL", "postgres://codesnap:codesnap@postgres:5432/codesnap?sslmode=disable")
	rabbitmqURL = getEnv("RABBITMQ_URL", "amqp://guest:guest@rabbitmq:5672/")
	queueName   = getEnv("QUEUE_NAME", "submissions_queue")
)

// SubmissionTask represents a task message from RabbitMQ
type SubmissionTask struct {
	SubmissionID int    `json:"submission_id"`
	SourceCode   string `json:"source_code"`
	Language     string `json:"language"`
	ProblemID    int    `json:"problem_id"`
}

// TestCase represents a test case for a problem
type TestCase struct {
	ID            int
	ProblemID     int
	InputData     string
	ExpectedOutput string
	IsSample      bool
}

// JudgeResult represents the result of judging a submission
type JudgeResult struct {
	Status        string `json:"status"`
	ExecutionTime int    `json:"execution_time_ms"`
	MemoryUsed    int    `json:"memory_used_kb"`
	ErrorMessage  string `json:"error_message,omitempty"`
	FailedTestID  int    `json:"failed_test_id,omitempty"`
}

func main() {
	log.Println("Starting judge-worker service...")

	// Connect to PostgreSQL
	db, err := sql.Open("postgres", databaseURL)
	if err != nil {
		log.Fatalf("Failed to connect to database: %v", err)
	}
	defer db.Close()

	// Verify database connection
	if err := db.Ping(); err != nil {
		log.Fatalf("Failed to ping database: %v", err)
	}
	log.Println("Connected to PostgreSQL")
	
	// Start a simple health check HTTP server
	go startHealthCheckServer()

	// Connect to RabbitMQ
	conn, err := amqp.Dial(rabbitmqURL)
	if err != nil {
		log.Fatalf("Failed to connect to RabbitMQ: %v", err)
	}
	defer conn.Close()

	ch, err := conn.Channel()
	if err != nil {
		log.Fatalf("Failed to open a channel: %v", err)
	}
	defer ch.Close()

	// Declare a queue
	q, err := ch.QueueDeclare(
		queueName,
		true,  // durable
		false, // delete when unused
		false, // exclusive
		false, // no-wait
		nil,   // arguments
	)
	if err != nil {
		log.Fatalf("Failed to declare a queue: %v", err)
	}

	// Set QoS/prefetch count
	err = ch.Qos(
		1,     // prefetch count
		0,     // prefetch size
		false, // global
	)
	if err != nil {
		log.Fatalf("Failed to set QoS: %v", err)
	}

	// Consume messages
	msgs, err := ch.Consume(
		q.Name,
		"",    // consumer
		false, // auto-ack
		false, // exclusive
		false, // no-local
		false, // no-wait
		nil,   // args
	)
	if err != nil {
		log.Fatalf("Failed to register a consumer: %v", err)
	}

	forever := make(chan bool)

	// Process messages
	go func() {
		for d := range msgs {
			log.Printf("Received a message: %s", d.Body)

			var task SubmissionTask
			if err := json.Unmarshal(d.Body, &task); err != nil {
				log.Printf("Error parsing message: %v", err)
				d.Ack(false)
				continue
			}

			// Update status to "judging"
			updateStatus(db, task.SubmissionID, "judging", nil)

			// Get test cases for the problem
			testCases, err := getTestCases(db, task.ProblemID)
			if err != nil {
				log.Printf("Error getting test cases: %v", err)
				updateStatus(db, task.SubmissionID, "runtime_error", &JudgeResult{
					Status:       "runtime_error",
					ErrorMessage: fmt.Sprintf("Error getting test cases: %v", err),
				})
				d.Ack(false)
				continue
			}

			// Judge the submission
			judgeResult, err := judgeSubmission(task, testCases)
			if err != nil {
				log.Printf("Error judging submission: %v", err)
				updateStatus(db, task.SubmissionID, "runtime_error", &JudgeResult{
					Status:       "runtime_error",
					ErrorMessage: fmt.Sprintf("Error judging submission: %v", err),
				})
				d.Ack(false)
				continue
			}

			// Update the submission status with the judge result
			updateStatus(db, task.SubmissionID, judgeResult.Status, judgeResult)

			// Acknowledge the message
			d.Ack(false)
		}
	}()

	log.Printf(" [*] Waiting for messages. To exit press CTRL+C")
	<-forever
}

// getEnv gets an environment variable or returns a default value
func getEnv(key, defaultValue string) string {
	if value, exists := os.LookupEnv(key); exists {
		return value
	}
	return defaultValue
}

// updateStatus updates the status of a submission in the database
func updateStatus(db *sql.DB, submissionID int, status string, result *JudgeResult) {
	var resultJSON []byte
	var err error

	if result != nil {
		resultJSON, err = json.Marshal(result)
		if err != nil {
			log.Printf("Error marshaling result: %v", err)
			return
		}
	}

	_, err = db.Exec(
		"UPDATE submissions SET status = $1, result_details_json = $2 WHERE id = $3",
		status,
		resultJSON,
		submissionID,
	)
	if err != nil {
		log.Printf("Error updating submission status: %v", err)
	}
}

// getTestCases retrieves all test cases for a given problem
func getTestCases(db *sql.DB, problemID int) ([]TestCase, error) {
	rows, err := db.Query(
		"SELECT id, problem_id, input_data, expected_output, is_sample FROM test_cases WHERE problem_id = $1",
		problemID,
	)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var testCases []TestCase
	for rows.Next() {
		var tc TestCase
		if err := rows.Scan(&tc.ID, &tc.ProblemID, &tc.InputData, &tc.ExpectedOutput, &tc.IsSample); err != nil {
			return nil, err
		}
		testCases = append(testCases, tc)
	}

	if err := rows.Err(); err != nil {
		return nil, err
	}

	return testCases, nil
}

// judgeSubmission judges a submission against test cases
func judgeSubmission(task SubmissionTask, testCases []TestCase) (*JudgeResult, error) {
	// Create a temporary directory for the submission
	workDir := filepath.Join(os.TempDir(), fmt.Sprintf("codesnap_%s", uuid.New().String()))
	if err := os.MkdirAll(workDir, 0750); err != nil {
		return nil, fmt.Errorf("failed to create temporary directory: %v", err)
	}
	defer os.RemoveAll(workDir)

	// Generate container name
	containerName := fmt.Sprintf("judge_%s", uuid.New().String())

	// Initialize the result
	result := &JudgeResult{
		Status:        "accepted",
		ExecutionTime: 0,
		MemoryUsed:    0,
	}

	// Test each test case
	for _, tc := range testCases {
		// Create source code file
		sourceFilePath, err := createSourceFile(workDir, task.Language, task.SourceCode)
		if err != nil {
			return nil, fmt.Errorf("failed to create source file: %v", err)
		}

		// Create input file
		inputFilePath := filepath.Join(workDir, "input.txt")
		if err := os.WriteFile(inputFilePath, []byte(tc.InputData), 0644); err != nil {
			return nil, fmt.Errorf("failed to create input file: %v", err)
		}

		// Run the code in a Docker container
		output, execTime, memUsed, runErr := runCodeInDocker(containerName, workDir, sourceFilePath, inputFilePath, task.Language)

		// Update execution metrics
		if execTime > result.ExecutionTime {
			result.ExecutionTime = execTime
		}
		if memUsed > result.MemoryUsed {
			result.MemoryUsed = memUsed
		}

		// Check for errors
		if runErr != nil {
			result.Status = "runtime_error"
			result.ErrorMessage = runErr.Error()
			result.FailedTestID = tc.ID
			return result, nil
		}

		// Compare output with expected output
		expectedOutput := strings.TrimSpace(tc.ExpectedOutput)
		actualOutput := strings.TrimSpace(output)
		if actualOutput != expectedOutput {
			result.Status = "wrong_answer"
			result.FailedTestID = tc.ID
			result.ErrorMessage = fmt.Sprintf("Expected: %s, Got: %s", expectedOutput, actualOutput)
			return result, nil
		}
	}

	return result, nil
}

// createSourceFile creates a source code file based on the programming language
func createSourceFile(workDir, language, sourceCode string) (string, error) {
	var filename string
	switch language {
	case "python":
		filename = "solution.py"
	case "cpp":
		filename = "solution.cpp"
	case "java":
		filename = "Solution.java"
	case "javascript":
		filename = "solution.js"
	default:
		return "", fmt.Errorf("unsupported language: %s", language)
	}

	filePath := filepath.Join(workDir, filename)
	if err := os.WriteFile(filePath, []byte(sourceCode), 0644); err != nil {
		return "", err
	}
	return filePath, nil
}

// runCodeInDocker runs the code in a Docker container
func runCodeInDocker(containerName, workDir, sourceFilePath, inputFilePath, language string) (string, int, int, error) {
	ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()

	// Get container image and run command based on language
	var image, cmd string
	switch language {
	case "python":
		image = "python:3.9-alpine"
		cmd = "/usr/bin/time -f \"%e,%M\" python /code/solution.py < /code/input.txt"
	case "cpp":
		image = "gcc:latest"
		cmd = "g++ -o /code/solution /code/solution.cpp && /usr/bin/time -f \"%e,%M\" /code/solution < /code/input.txt"
	case "java":
		image = "openjdk:11-jdk-slim"
		cmd = "cd /code && javac Solution.java && /usr/bin/time -f \"%e,%M\" java Solution < /code/input.txt"
	case "javascript":
		image = "node:14-alpine"
		cmd = "/usr/bin/time -f \"%e,%M\" node /code/solution.js < /code/input.txt"
	default:
		return "", 0, 0, fmt.Errorf("unsupported language: %s", language)
	}

	// Create a wrapper script to capture timing and output
	wrapperScript := `#!/bin/sh
mkdir -p /tmp/output
/usr/bin/time -f "%e,%M" sh -c '` + cmd + `' 2> /tmp/output/stats.txt > /tmp/output/result.txt
cat /tmp/output/result.txt
`
	wrapperPath := filepath.Join(workDir, "wrapper.sh")
	if err := os.WriteFile(wrapperPath, []byte(wrapperScript), 0755); err != nil {
		return "", 0, 0, fmt.Errorf("failed to create wrapper script: %v", err)
	}

	// Run Docker container with resource limits
	runCmd := exec.CommandContext(ctx, "docker", "run", "--rm", "--name", containerName,
		"--memory=256m", "--cpus=1",
		"--network=none",
		"--cap-drop=ALL",
		"--security-opt=no-new-privileges",
		"-v", fmt.Sprintf("%s:/code", workDir),
		"--tmpfs", "/tmp:exec,size=64m",
		image,
		"/bin/sh", "-c", "apk add --no-cache time && /code/wrapper.sh")

	startTime := time.Now()
	output, err := runCmd.CombinedOutput()
	executionDuration := time.Since(startTime)

	// Default values in case we can't get actual stats
	execTime := int(executionDuration.Milliseconds())
	memUsed := 10000 // Default memory in KB

	if err != nil {
		if ctx.Err() == context.DeadlineExceeded {
			// Kill the container if it's still running
			exec.Command("docker", "kill", containerName).Run()
			return "", 0, 0, fmt.Errorf("time limit exceeded")
		}
		return "", 0, 0, fmt.Errorf("runtime error: %v: %s", err, string(output))
	}

	// Try to read the stats file
	statsPath := filepath.Join(workDir, "stats.txt")
	if statsData, readErr := os.ReadFile(statsPath); readErr == nil {
		stats := strings.TrimSpace(string(statsData))
		parts := strings.Split(stats, ",")
		if len(parts) == 2 {
			if secsFloat, parseErr := strconv.ParseFloat(parts[0], 64); parseErr == nil {
				execTime = int(secsFloat * 1000) // Convert seconds to milliseconds
			}
			if mem, parseErr := strconv.Atoi(parts[1]); parseErr == nil {
				memUsed = mem // Memory in KB
			}
		}
	}

	return string(output), execTime, memUsed, nil
}

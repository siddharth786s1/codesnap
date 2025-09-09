package config

import (
	"os"
)

// Service represents a backend microservice configuration
type Service struct {
	Name     string
	URL      string
	Patterns []string
}

// Config holds the API Gateway configuration
type Config struct {
	Port     string
	Services []Service
}

// GetConfig loads configuration from environment variables
func GetConfig() *Config {
	return &Config{
		Port: getEnv("PORT", "8000"),
		Services: []Service{
			{
				Name:     "user-service",
				URL:      getEnv("USER_SERVICE_URL", "http://user-service:3001"),
				Patterns: []string{"/api/v1/users", "/api/v1/auth"},
			},
			{
				Name:     "submission-service",
				URL:      getEnv("SUBMISSION_SERVICE_URL", "http://submission-service:3002"),
				Patterns: []string{"/api/v1/submissions"},
			},
			{
				Name:     "problem-service",
				URL:      getEnv("PROBLEM_SERVICE_URL", "http://problem-service:3004"),
				Patterns: []string{"/api/v1/problems", "/api/v1/images"},
			},
		},
	}
}

// getEnv gets an environment variable or returns a default value
func getEnv(key, defaultValue string) string {
	if value, exists := os.LookupEnv(key); exists {
		return value
	}
	return defaultValue
}

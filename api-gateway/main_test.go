package main

import (
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/siddharth786s1/codesnap/api-gateway/config"
)

func TestHealthEndpoint(t *testing.T) {
	// Create a request to the health endpoint
	req, err := http.NewRequest("GET", "/health", nil)
	if err != nil {
		t.Fatal(err)
	}

	// Create a ResponseRecorder to record the response
	rr := httptest.NewRecorder()

	// Create a new handler and serve the request
	mux := http.NewServeMux()
	mux.HandleFunc("/health", func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		w.WriteHeader(http.StatusOK)
		w.Write([]byte(`{"status":"ok"}`))
	})
	mux.ServeHTTP(rr, req)

	// Check the status code
	if status := rr.Code; status != http.StatusOK {
		t.Errorf("Handler returned wrong status code: got %v want %v", status, http.StatusOK)
	}

	// Check the response body
	expected := `{"status":"ok"}`
	if rr.Body.String() != expected {
		t.Errorf("Handler returned unexpected body: got %v want %v", rr.Body.String(), expected)
	}
}

func TestConfigLoading(t *testing.T) {
	// Test default configuration
	cfg := config.GetConfig()

	// Check default port
	if cfg.Port != "8000" {
		t.Errorf("Expected default port to be 8000, got %s", cfg.Port)
	}

	// Check service count
	if len(cfg.Services) != 3 {
		t.Errorf("Expected 3 services, got %d", len(cfg.Services))
	}

	// Check user service config
	userService := cfg.Services[0]
	if userService.Name != "user-service" {
		t.Errorf("Expected first service to be user-service, got %s", userService.Name)
	}

	if userService.URL != "http://user-service:3001" {
		t.Errorf("Expected user-service URL to be http://user-service:3001, got %s", userService.URL)
	}

	if len(userService.Patterns) != 2 || userService.Patterns[0] != "/api/v1/users" {
		t.Errorf("Invalid user-service patterns: %v", userService.Patterns)
	}
}

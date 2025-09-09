package tests

import (
	"net/http"
	"net/http/httptest"
	"testing"
	"time"

	"github.com/siddharth786s1/codesnap/api-gateway/config"
)

// MockService represents a mock of a backend service
type MockService struct {
	Server *httptest.Server
	URL    string
}

// setupMockService creates a new mock service with the specified handler
func setupMockService(handler http.HandlerFunc) MockService {
	server := httptest.NewServer(handler)
	return MockService{
		Server: server,
		URL:    server.URL,
	}
}

// Test the health check endpoint
func TestHealthEndpoint(t *testing.T) {
	// Create a request to the health endpoint
	req, err := http.NewRequest("GET", "/health", nil)
	if err != nil {
		t.Fatal(err)
	}

	// Create a ResponseRecorder to record the response
	rr := httptest.NewRecorder()

	// Create a handler function that calls the health endpoint
	mux := http.NewServeMux()
	mux.HandleFunc("/health", func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		w.WriteHeader(http.StatusOK)
		w.Write([]byte(`{"status":"ok"}`))
	})

	// Serve the request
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

// Test the CORS middleware
func TestCorsMiddleware(t *testing.T) {
	// Create a test handler
	testHandler := http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.WriteHeader(http.StatusOK)
	})

	// Apply the CORS middleware
	handler := corsMiddleware(testHandler)

	// Create a request
	req, err := http.NewRequest("GET", "/", nil)
	if err != nil {
		t.Fatal(err)
	}

	// Create a ResponseRecorder to record the response
	rr := httptest.NewRecorder()

	// Serve the request
	handler.ServeHTTP(rr, req)

	// Check the CORS headers
	expectedHeaders := map[string]string{
		"Access-Control-Allow-Origin":  "*",
		"Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
		"Access-Control-Allow-Headers": "Content-Type, Authorization",
	}

	for key, expected := range expectedHeaders {
		if got := rr.Header().Get(key); got != expected {
			t.Errorf("Header %s = %s; want %s", key, got, expected)
		}
	}
}

// Test the security headers middleware
func TestSecurityHeadersMiddleware(t *testing.T) {
	// Create a test handler
	testHandler := http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.WriteHeader(http.StatusOK)
	})

	// Apply the security headers middleware
	handler := securityHeadersMiddleware(testHandler)

	// Create a request
	req, err := http.NewRequest("GET", "/", nil)
	if err != nil {
		t.Fatal(err)
	}

	// Create a ResponseRecorder to record the response
	rr := httptest.NewRecorder()

	// Serve the request
	handler.ServeHTTP(rr, req)

	// Check the security headers
	expectedHeaders := map[string]string{
		"X-XSS-Protection":          "1; mode=block",
		"X-Content-Type-Options":    "nosniff",
		"X-Frame-Options":           "DENY",
		"Strict-Transport-Security": "max-age=31536000; includeSubDomains",
		"Content-Security-Policy":   "default-src 'self'",
	}

	for key, expected := range expectedHeaders {
		if got := rr.Header().Get(key); got != expected {
			t.Errorf("Header %s = %s; want %s", key, got, expected)
		}
	}
}

// Test the proxy functionality
func TestProxyHandler(t *testing.T) {
	// Create a mock user service
	userService := setupMockService(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		w.WriteHeader(http.StatusOK)
		w.Write([]byte(`{"service":"user-service"}`))
	})
	defer userService.Server.Close()

	// Create a mock submission service
	submissionService := setupMockService(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		w.WriteHeader(http.StatusOK)
		w.Write([]byte(`{"service":"submission-service"}`))
	})
	defer submissionService.Server.Close()

	// Create mock services configuration
	services := []config.Service{
		{
			Name:     "user-service",
			URL:      userService.URL,
			Patterns: []string{"/api/v1/users"},
		},
		{
			Name:     "submission-service",
			URL:      submissionService.URL,
			Patterns: []string{"/api/v1/submissions"},
		},
	}

	// Create proxy handler
	proxyHandler := createProxyHandler(services)

	// Test user service route
	t.Run("User Service Route", func(t *testing.T) {
		req, err := http.NewRequest("GET", "/api/v1/users/profile", nil)
		if err != nil {
			t.Fatal(err)
		}

		rr := httptest.NewRecorder()
		http.HandlerFunc(proxyHandler).ServeHTTP(rr, req)

		if status := rr.Code; status != http.StatusOK {
			t.Errorf("Handler returned wrong status code: got %v want %v", status, http.StatusOK)
		}

		expected := `{"service":"user-service"}`
		if rr.Body.String() != expected {
			t.Errorf("Handler returned unexpected body: got %v want %v", rr.Body.String(), expected)
		}
	})

	// Test submission service route
	t.Run("Submission Service Route", func(t *testing.T) {
		req, err := http.NewRequest("GET", "/api/v1/submissions/123", nil)
		if err != nil {
			t.Fatal(err)
		}

		rr := httptest.NewRecorder()
		http.HandlerFunc(proxyHandler).ServeHTTP(rr, req)

		if status := rr.Code; status != http.StatusOK {
			t.Errorf("Handler returned wrong status code: got %v want %v", status, http.StatusOK)
		}

		expected := `{"service":"submission-service"}`
		if rr.Body.String() != expected {
			t.Errorf("Handler returned unexpected body: got %v want %v", rr.Body.String(), expected)
		}
	})

	// Test route not found
	t.Run("Route Not Found", func(t *testing.T) {
		req, err := http.NewRequest("GET", "/api/v1/unknown", nil)
		if err != nil {
			t.Fatal(err)
		}

		rr := httptest.NewRecorder()
		http.HandlerFunc(proxyHandler).ServeHTTP(rr, req)

		if status := rr.Code; status != http.StatusNotFound {
			t.Errorf("Handler returned wrong status code: got %v want %v", status, http.StatusNotFound)
		}

		expected := `{"error":"not found"}`
		if rr.Body.String() != expected {
			t.Errorf("Handler returned unexpected body: got %v want %v", rr.Body.String(), expected)
		}
	})
}

// Test the logging middleware
func TestLoggingMiddleware(t *testing.T) {
	// Create a test handler
	testHandler := http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		time.Sleep(10 * time.Millisecond) // Sleep to create measurable duration
		w.WriteHeader(http.StatusOK)
	})

	// Apply the logging middleware
	handler := loggingMiddleware(testHandler)

	// Create a request
	req, err := http.NewRequest("GET", "/test", nil)
	if err != nil {
		t.Fatal(err)
	}

	// Create a ResponseRecorder to record the response
	rr := httptest.NewRecorder()

	// Serve the request
	handler.ServeHTTP(rr, req)

	// Verify the status code is correct
	if status := rr.Code; status != http.StatusOK {
		t.Errorf("Handler returned wrong status code: got %v want %v", status, http.StatusOK)
	}

	// We can't easily test the logging output, but at least we can verify the handler completes
	// without errors and the middleware doesn't interfere with the response
}

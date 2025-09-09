package main

import (
	"fmt"
	"io"
	"log"
	"net/http"
	"net/http/httputil"
	"net/url"
	"os"
	"strings"
	"time"
)

// Service represents a backend microservice
type Service struct {
	Name     string
	URL      string
	Patterns []string
}

var (
	// Configuration from environment variables
	port              = getEnv("PORT", "8000")
	userServiceURL    = getEnv("USER_SERVICE_URL", "http://user-service:3001")
	submissionServiceURL = getEnv("SUBMISSION_SERVICE_URL", "http://submission-service:3002")
)

func main() {
	log.Println("Starting API Gateway on port", port)

	// Define our services
	services := []Service{
		{
			Name:     "user-service",
			URL:      userServiceURL,
			Patterns: []string{"/api/v1/users", "/api/v1/auth"},
		},
		{
			Name:     "submission-service",
			URL:      submissionServiceURL,
			Patterns: []string{"/api/v1/submit", "/api/v1/submissions"},
		},
	}

	// Set up routes
	http.HandleFunc("/", createProxyHandler(services))
	
	// Health check endpoint
	http.HandleFunc("/health", func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		w.WriteHeader(http.StatusOK)
		w.Write([]byte(`{"status":"ok"}`))
	})

	// Start server
	server := &http.Server{
		Addr:         ":" + port,
		ReadTimeout:  5 * time.Second,
		WriteTimeout: 10 * time.Second,
		IdleTimeout:  120 * time.Second,
	}

	log.Fatal(server.ListenAndServe())
}

// Create a proxy handler that routes requests to the appropriate service
func createProxyHandler(services []Service) func(http.ResponseWriter, *http.Request) {
	return func(w http.ResponseWriter, r *http.Request) {
		// Log the request
		log.Printf("%s %s", r.Method, r.URL.Path)

		// Find the appropriate service for this request
		for _, service := range services {
			for _, pattern := range service.Patterns {
				if strings.HasPrefix(r.URL.Path, pattern) {
					proxyRequest(w, r, service)
					return
				}
			}
		}

		// No service found for this path
		w.WriteHeader(http.StatusNotFound)
		w.Header().Set("Content-Type", "application/json")
		io.WriteString(w, `{"error":"not found"}`)
	}
}

// Proxy a request to the appropriate service
func proxyRequest(w http.ResponseWriter, r *http.Request, service Service) {
	// Parse the URL
	remote, err := url.Parse(service.URL)
	if err != nil {
		log.Printf("Error parsing service URL: %v", err)
		w.WriteHeader(http.StatusInternalServerError)
		io.WriteString(w, `{"error":"internal server error"}`)
		return
	}

	// Create the reverse proxy
	proxy := httputil.NewSingleHostReverseProxy(remote)
	
	// Set up director
	originalDirector := proxy.Director
	proxy.Director = func(req *http.Request) {
		originalDirector(req)
		req.Header.Set("X-Forwarded-Host", req.Host)
		req.Header.Set("X-Forwarded-Proto", "http")
		req.Header.Set("X-Origin-Host", remote.Host)
		req.Host = remote.Host
	}
	
	// Add error handling
	proxy.ErrorHandler = func(rw http.ResponseWriter, req *http.Request, err error) {
		log.Printf("Proxy error: %v", err)
		rw.WriteHeader(http.StatusBadGateway)
		io.WriteString(rw, `{"error":"bad gateway"}`)
	}

	// Proxy the request
	log.Printf("Proxying request to %s: %s", service.Name, r.URL.Path)
	proxy.ServeHTTP(w, r)
}

// getEnv gets an environment variable or returns a default value
func getEnv(key, defaultValue string) string {
	if value, exists := os.LookupEnv(key); exists {
		return value
	}
	return defaultValue
}

// Middleware for logging requests (can be expanded later)
func loggingMiddleware(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		startTime := time.Now()
		next.ServeHTTP(w, r)
		duration := time.Since(startTime)
		
		// Log the request details
		log.Printf(
			"%s %s %s %v",
			r.Method,
			r.RequestURI,
			r.RemoteAddr,
			duration,
		)
	})
}

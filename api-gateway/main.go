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

	"github.com/siddharth786s1/codesnap/api-gateway/config"
)

func main() {
	// Load configuration
	cfg := config.GetConfig()
	log.Println("Starting API Gateway on port", cfg.Port)

	// Create router with middleware
	mux := http.NewServeMux()
	
	// Add routes
	mux.HandleFunc("/", createProxyHandler(cfg.Services))
	
	// Health check endpoint
	mux.HandleFunc("/health", func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		w.WriteHeader(http.StatusOK)
		w.Write([]byte(`{"status":"ok"}`))
	})

	// Apply middleware
	handler := corsMiddleware(loggingMiddleware(securityHeadersMiddleware(mux)))

	// Start server
	server := &http.Server{
		Addr:         ":" + cfg.Port,
		Handler:      handler,
		ReadTimeout:  5 * time.Second,
		WriteTimeout: 10 * time.Second,
		IdleTimeout:  120 * time.Second,
	}

	log.Println("API Gateway is ready to handle requests")
	log.Fatal(server.ListenAndServe())
}

// Create a proxy handler that routes requests to the appropriate service
func createProxyHandler(services []config.Service) func(http.ResponseWriter, *http.Request) {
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
func proxyRequest(w http.ResponseWriter, r *http.Request, service config.Service) {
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

// loggingMiddleware logs information about each request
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

// corsMiddleware adds CORS headers to responses
func corsMiddleware(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		// Set CORS headers
		w.Header().Set("Access-Control-Allow-Origin", "*")
		w.Header().Set("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS")
		w.Header().Set("Access-Control-Allow-Headers", "Content-Type, Authorization")
		
		// Handle preflight requests
		if r.Method == "OPTIONS" {
			w.WriteHeader(http.StatusOK)
			return
		}
		
		next.ServeHTTP(w, r)
	})
}

// securityHeadersMiddleware adds security-related headers to responses
func securityHeadersMiddleware(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		// Set security headers
		w.Header().Set("X-XSS-Protection", "1; mode=block")
		w.Header().Set("X-Content-Type-Options", "nosniff")
		w.Header().Set("X-Frame-Options", "DENY")
		w.Header().Set("Strict-Transport-Security", "max-age=31536000; includeSubDomains")
		w.Header().Set("Content-Security-Policy", "default-src 'self'")
		
		next.ServeHTTP(w, r)
	})
}

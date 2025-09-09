// startHealthCheckServer starts a simple HTTP server for health checks
func startHealthCheckServer() {
	http.HandleFunc("/health", func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		w.WriteHeader(http.StatusOK)
		w.Write([]byte(`{"status":"ok","service":"judge-worker"}`))
	})
	
	// Listen on port 3003
	log.Println("Starting health check server on port 3003")
	if err := http.ListenAndServe(":3003", nil); err != nil {
		log.Printf("Health check server error: %v", err)
	}
}

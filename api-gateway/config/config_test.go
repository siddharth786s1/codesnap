package config

import (
	"testing"
)

func TestGetConfig(t *testing.T) {
	// Test default configuration
	cfg := GetConfig()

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

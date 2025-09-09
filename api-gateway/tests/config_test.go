package tests

import (
	"os"
	"testing"

	"github.com/siddharth786s1/codesnap/api-gateway/config"
)

func TestGetConfig(t *testing.T) {
	// Test with default values
	cfg := config.GetConfig()

	if cfg.Port != "8000" {
		t.Errorf("Expected default port to be 8000, got %s", cfg.Port)
	}

	if len(cfg.Services) != 3 {
		t.Errorf("Expected 3 services, got %d", len(cfg.Services))
	}

	// Verify user service
	if cfg.Services[0].Name != "user-service" {
		t.Errorf("Expected first service to be user-service, got %s", cfg.Services[0].Name)
	}

	if cfg.Services[0].URL != "http://user-service:3001" {
		t.Errorf("Expected user-service URL to be http://user-service:3001, got %s", cfg.Services[0].URL)
	}

	if len(cfg.Services[0].Patterns) != 2 {
		t.Errorf("Expected user-service to have 2 patterns, got %d", len(cfg.Services[0].Patterns))
	}

	// Test with custom environment variables
	os.Setenv("PORT", "9000")
	os.Setenv("USER_SERVICE_URL", "http://custom-user-service:5000")

	customCfg := config.GetConfig()

	if customCfg.Port != "9000" {
		t.Errorf("Expected custom port to be 9000, got %s", customCfg.Port)
	}

	if customCfg.Services[0].URL != "http://custom-user-service:5000" {
		t.Errorf("Expected custom user-service URL to be http://custom-user-service:5000, got %s", customCfg.Services[0].URL)
	}

	// Clean up
	os.Unsetenv("PORT")
	os.Unsetenv("USER_SERVICE_URL")
}

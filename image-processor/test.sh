#!/bin/bash
# Test script for the image processor service

set -e

echo "Image Processor Test Script"
echo "=========================="
echo

# Check if the service is running
echo "Checking if image processor service is running..."
if ! curl -s http://localhost:5000/health | grep -q "ok"; then
    echo "Error: Image processor service is not running"
    echo "Please start the service with: docker-compose up -d image-processor"
    exit 1
fi
echo "✓ Image processor service is running"
echo

# Get service version information
echo "Getting service version information..."
curl -s http://localhost:5000/version | jq
echo

# Test with a sample image
echo "Testing image processing with a sample image..."
echo "Downloading a sample coding problem image..."

# Create test directory if it doesn't exist
mkdir -p /tmp/codesnap-test

# Download a sample image
SAMPLE_IMAGE="/tmp/codesnap-test/sample_problem.png"
if [ ! -f "$SAMPLE_IMAGE" ]; then
    echo "Downloading sample image..."
    curl -s -o "$SAMPLE_IMAGE" "https://i.imgur.com/JKdX3NV.png"
    echo "Sample image downloaded to $SAMPLE_IMAGE"
fi

# Process the image
echo "Processing image..."
RESPONSE=$(curl -s -X POST \
    -F "image=@$SAMPLE_IMAGE" \
    http://localhost:5000/process?debug=true)

# Check if the request was successful
if echo "$RESPONSE" | grep -q "success"; then
    echo "✓ Image processed successfully"
    
    # Extract and display some of the processed data
    echo "Title: $(echo "$RESPONSE" | jq -r '.title')"
    echo "OCR Confidence: $(echo "$RESPONSE" | jq -r '.ocr_confidence')%"
    echo "OCR Method: $(echo "$RESPONSE" | jq -r '.ocr_method')"
    echo "Processing time: $(echo "$RESPONSE" | jq -r '.processing_time_seconds') seconds"
    echo "Examples detected: $(echo "$RESPONSE" | jq -r '.examples | length')"
    
    # Save the response to a file
    echo "$RESPONSE" | jq > /tmp/codesnap-test/response.json
    echo "Full response saved to /tmp/codesnap-test/response.json"
else
    echo "✗ Error processing image"
    echo "$RESPONSE" | jq
    exit 1
fi

echo
echo "Test completed successfully!"
echo "=========================="

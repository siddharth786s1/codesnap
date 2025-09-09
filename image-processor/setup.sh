#!/bin/bash
set -e

echo "Setting up image processor dependencies..."

# Install system dependencies
apt-get update && apt-get install -y --no-install-recommends \
    tesseract-ocr \
    tesseract-ocr-eng \
    libtesseract-dev \
    && apt-get clean \
    && rm -rf /var/lib/apt/lists/*

echo "System dependencies installed!"

# Download the SpaCy English model
echo "Downloading SpaCy English model..."
python -m spacy download en_core_web_sm

echo "Creating upload directory..."
mkdir -p /tmp/uploads

echo "Setup complete!"

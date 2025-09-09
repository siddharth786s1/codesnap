# CodeSnap Image Processor

The Image Processor service is responsible for extracting and analyzing coding problems from images using OCR and NLP techniques. It provides intelligent analysis of coding problems from textbooks, websites, or handwritten sources.

## Features

- **Advanced OCR** with multiple processing methods and confidence scoring
- **Intelligent problem parsing** to extract problem components
- **Automatic detection** of time and memory limits
- **Example test case extraction** from problem statements
- **Health monitoring** and diagnostic endpoints
- **High performance** with optimized image processing pipeline

## Prerequisites

- Docker and Docker Compose
- Python 3.9+
- Tesseract OCR 4.0+
- 2GB+ of RAM recommended for optimal OCR performance

## Installation Options

### 1. Using Docker (Recommended)

The easiest way to deploy the Image Processor service is using Docker:

```bash
cd /path/to/codesnap
docker-compose up -d image-processor
```

### 2. Manual Installation

If you prefer to run the service directly:

1. Install system dependencies:

```bash
apt-get update && apt-get install -y \
    tesseract-ocr \
    tesseract-ocr-eng \
    libtesseract-dev \
    libgl1-mesa-glx \
    libglib2.0-0
```

2. Create a Python virtual environment:

```bash
cd /path/to/codesnap/image-processor
python -m venv venv
source venv/bin/activate
pip install -r requirements.txt
```

3. Download the SpaCy model:

```bash
python -m spacy download en_core_web_sm
```

4. Run the service:

```bash
python app.py
```

## Configuration

The service can be configured through environment variables in the `.env` file:

- `PORT`: Port on which the service runs (default: 5000)
- `UPLOAD_FOLDER`: Directory for temporary image storage (default: /app/uploads)
- `OCR_CONFIDENCE_THRESHOLD`: Minimum confidence threshold for OCR results (default: 60)
- `LOG_LEVEL`: Logging level (default: INFO)
- `FLASK_DEBUG`: Enable debug mode (default: false)
- `MAX_CONTENT_LENGTH`: Maximum upload size in bytes (default: 10MB)
- `TESSERACT_CONFIG`: Custom Tesseract OCR configuration

## Testing

To test the service functionality:

```bash
./test.sh
```

This script will:
1. Check if the service is running
2. Test OCR functionality with a sample image
3. Verify the response format and data

## Systemd Service (Linux)

To run the service as a systemd daemon:

1. Copy the service file:
```bash
sudo cp codesnap-image-processor.service /etc/systemd/system/
```

2. Enable and start the service:
```bash
sudo systemctl daemon-reload
sudo systemctl enable codesnap-image-processor
sudo systemctl start codesnap-image-processor
```

## Troubleshooting

Common issues and solutions:

1. **Low OCR accuracy**:
   - Check image quality and lighting
   - Try preprocessing images before upload
   - Adjust OCR confidence threshold in .env

2. **Service won't start**:
   - Verify Tesseract OCR is installed correctly
   - Check upload directory permissions
   - Examine logs with `docker logs codesnap_image-processor_1`

3. **Slow processing times**:
   - Ensure sufficient memory allocation
   - Optimize image resolution before upload (1-2MP is optimal)
   - Check for competing processes on the host machine

## API Reference

### Process an Image

```
POST /process
```

**Request:**
- Content-Type: multipart/form-data
- Body: Form with "image" field containing the image file
- Optional query parameter: `debug=true` for additional processing details

**Response:**
```json
{
  "success": true,
  "raw_text": "extracted text from the image...",
  "title": "Problem Title",
  "description": "Detailed problem description...",
  "input_format": "Input format specification...",
  "output_format": "Output format specification...",
  "constraints": "Problem constraints...",
  "examples": [
    {
      "input": "sample input 1",
      "output": "sample output 1"
    }
  ],
  "ocr_confidence": 95.5,
  "ocr_method": "adaptive",
  "processing_time_seconds": 1.25
}
```

### Health Check

```
GET /health
```

**Response:**
```json
{
  "status": "ok",
  "service": "image-processor"
}
```

### Version Information

```
GET /version
```

**Response:**
```json
{
  "service": "image-processor",
  "version": "1.1.0",
  "dependencies": {
    "tesseract": "4.1.1",
    "opencv": "4.7.0",
    "numpy": "1.23.5",
    "pillow": "9.4.0",
    "spacy": "3.5.1"
  }
}
```

### Preview Processed Image

```
GET /preview/:filename?type=threshold
```

Parameters:
- `:filename` - The filename of the uploaded image
- `type` - The processing type (original, gray, threshold, edges)

**Response:** Image file (PNG format)

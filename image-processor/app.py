import os
import uuid
import logging
import traceback
from flask import Flask, request, jsonify, send_file
import cv2
import numpy as np
from PIL import Image
import pytesseract
import spacy
import re
from dotenv import load_dotenv
from datetime import datetime
from io import BytesIO

# Load environment variables
load_dotenv()

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

# Initialize Flask app
app = Flask(__name__)

# Initialize NLP model
try:
    nlp = spacy.load("en_core_web_sm")
    logger.info("NLP model loaded successfully")
except Exception as e:
    logger.error(f"Error loading NLP model: {e}")
    nlp = None

# Configure upload folder
UPLOAD_FOLDER = os.getenv('UPLOAD_FOLDER', '/tmp/uploads')
os.makedirs(UPLOAD_FOLDER, exist_ok=True)

@app.route('/health', methods=['GET'])
def health_check():
    """Health check endpoint for the service."""
    return jsonify({"status": "ok", "service": "image-processor"})

@app.route('/process', methods=['POST'])
def process_image():
    """
    Process an uploaded image containing a coding problem.
    
    Expected request:
    - multipart/form-data with an 'image' field containing the image file
    - Optional 'debug' parameter set to 'true' to include processing details
    
    Returns:
    - JSON with extracted problem text, title, and identified components
    """
    start_time = datetime.now()
    
    # Check if image file is present in request
    if 'image' not in request.files:
        return jsonify({"error": "No image file provided"}), 400
        
    file = request.files['image']
    if file.filename == '':
        return jsonify({"error": "Empty filename provided"}), 400
    
    # Check for debug mode
    debug_mode = request.args.get('debug', 'false').lower() == 'true'
        
    try:
        # Save the uploaded image
        filename = str(uuid.uuid4()) + os.path.splitext(file.filename)[1]
        filepath = os.path.join(UPLOAD_FOLDER, filename)
        file.save(filepath)
        logger.info(f"Image saved to {filepath}")
        
        # Process the image
        ocr_result = extract_text_from_image(filepath)
        extracted_text = ocr_result["text"]
        ocr_confidence = ocr_result["confidence"]
        ocr_method = ocr_result["method"]
        
        # Parse the problem
        problem_components = parse_problem_text(extracted_text)
        
        # Add OCR confidence to the result
        problem_components["ocr_confidence"] = ocr_confidence
        problem_components["ocr_method"] = ocr_method
        
        # Calculate processing time
        processing_time = (datetime.now() - start_time).total_seconds()
        
        result = {
            "success": True,
            "raw_text": extracted_text,
            "processing_time_seconds": processing_time,
            **problem_components
        }
        
        # Add debug info if requested
        if debug_mode:
            result["debug"] = {
                "ocr_method": ocr_method,
                "ocr_confidence": ocr_confidence,
                "processing_time": processing_time,
                "timestamp": datetime.now().isoformat()
            }
        
        # Cleanup
        try:
            if not debug_mode:  # In debug mode, keep the file for potential further analysis
                os.remove(filepath)
        except Exception as e:
            logger.warning(f"Failed to delete temporary file: {e}")
        
        return jsonify(result)
        
    except Exception as e:
        logger.error(f"Error processing image: {e}")
        logger.error(traceback.format_exc())
        return jsonify({
            "error": str(e),
            "timestamp": datetime.now().isoformat()
        }), 500

def extract_text_from_image(image_path):
    """
    Extract text from an image using OCR with enhanced preprocessing.
    
    Args:
        image_path: Path to the image file
        
    Returns:
        Dictionary with extracted text and OCR confidence
    """
    try:
        # Read image using OpenCV
        img = cv2.imread(image_path)
        if img is None:
            logger.error(f"Failed to read image at path: {image_path}")
            raise Exception("Failed to read image file")
        
        # Get image dimensions
        height, width = img.shape[:2]
        
        # Make a copy of the original image for visualization
        visualization = img.copy()
        
        # Convert to grayscale
        gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
        
        # Apply different preprocessing techniques for better OCR
        
        # Method 1: Basic brightness and contrast adjustment
        adjusted = cv2.convertScaleAbs(gray, alpha=1.2, beta=10)
        
        # Method 2: Adaptive thresholding
        blurred = cv2.GaussianBlur(gray, (5, 5), 0)
        adaptive_thresh = cv2.adaptiveThreshold(
            blurred, 255, cv2.ADAPTIVE_THRESH_GAUSSIAN_C, 
            cv2.THRESH_BINARY, 11, 2
        )
        
        # Method 3: Otsu's thresholding
        _, otsu_thresh = cv2.threshold(gray, 0, 255, cv2.THRESH_BINARY + cv2.THRESH_OTSU)
        
        # Method 4: Deskewing (straighten text)
        # Calculate skew angle
        try:
            # Get edges
            edges = cv2.Canny(gray, 50, 150, apertureSize=3)
            
            # Get lines using HoughLines
            lines = cv2.HoughLines(edges, 1, np.pi/180, 100)
            
            if lines is not None and len(lines) > 0:
                angles = []
                for line in lines:
                    rho, theta = line[0]
                    if theta > np.pi/4 and theta < 3*np.pi/4:
                        angles.append(theta - np.pi/2)
                    else:
                        angles.append(theta)
                
                # Get median angle
                if angles:
                    angle = np.median(angles) * (180/np.pi)
                    if abs(angle) > 0.5:  # Only rotate if skew is significant
                        center = (width//2, height//2)
                        rotation_matrix = cv2.getRotationMatrix2D(center, angle, 1.0)
                        deskewed = cv2.warpAffine(gray, rotation_matrix, (width, height), 
                                                flags=cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)
                    else:
                        deskewed = gray
                else:
                    deskewed = gray
            else:
                deskewed = gray
        except Exception as e:
            logger.warning(f"Deskewing failed, proceeding without it: {e}")
            deskewed = gray
        
        # Try OCR with different preprocessing methods and pick the best result
        results = []
        
        # Convert each processed image to PIL format
        images = [
            ("original", Image.fromarray(gray)),
            ("adjusted", Image.fromarray(adjusted)),
            ("adaptive", Image.fromarray(adaptive_thresh)),
            ("otsu", Image.fromarray(otsu_thresh)),
            ("deskewed", Image.fromarray(deskewed))
        ]
        
        best_text = ""
        best_method = ""
        highest_confidence = 0.0
        
        # Get OCR data from each method
        for method_name, pil_img in images:
            try:
                ocr_data = pytesseract.image_to_data(pil_img, lang='eng', output_type=pytesseract.Output.DICT)
                
                # Calculate average confidence for this method
                confidences = [float(conf) for conf in ocr_data['conf'] if conf != '-1']
                avg_confidence = sum(confidences) / len(confidences) if confidences else 0
                
                # Get text
                text = pytesseract.image_to_string(pil_img, lang='eng')
                
                results.append({
                    "method": method_name,
                    "text": text,
                    "confidence": avg_confidence
                })
                
                # Keep track of best result
                if avg_confidence > highest_confidence:
                    highest_confidence = avg_confidence
                    best_text = text
                    best_method = method_name
                    
            except Exception as e:
                logger.warning(f"OCR failed for {method_name} method: {e}")
        
        if not best_text:
            logger.warning("All OCR methods failed, falling back to basic OCR")
            best_text = pytesseract.image_to_string(Image.fromarray(gray), lang='eng')
            best_method = "fallback"
            highest_confidence = 0.0
        
        logger.info(f"Best OCR method: {best_method} with confidence: {highest_confidence:.2f}%")
        
        return {
            "text": best_text,
            "confidence": highest_confidence,
            "method": best_method
        }
    except Exception as e:
        logger.error(f"Error in OCR process: {e}")
        logger.error(traceback.format_exc())
        raise Exception(f"OCR failed: {str(e)}")

def parse_problem_text(text):
    """
    Parse the extracted text to identify problem components with improved section detection.
    
    Args:
        text: Extracted text from the image
        
    Returns:
        Dictionary containing problem components
    """
    if not text or len(text.strip()) == 0:
        logger.error("No text content to parse")
        return {
            "title": "Untitled Problem",
            "description": "No content extracted from image",
            "input_format": "",
            "output_format": "",
            "constraints": "",
            "examples": [],
            "ocr_confidence": 0
        }
    
    # Clean up the text - remove redundant newlines and spaces
    text = re.sub(r'\n{3,}', '\n\n', text)
    
    # Split text into sections using common patterns
    sections = {}
    current_section = "description"
    section_text = []
    examples = []
    
    lines = text.split('\n')
    
    # Identify the title (usually the first non-empty line)
    title = "Untitled Problem"
    title_found = False
    
    for i, line in enumerate(lines):
        if line.strip():
            title = line.strip()
            title_found = True
            # Remove the title line from further processing
            lines = lines[i+1:]
            break
    
    # Make sure the title looks like a title (not too long)
    if title_found and len(title) > 100:
        title = ' '.join(title.split()[:10]) + "..." 
    
    # Look for common competitive programming problem numbers/identifiers
    title_match = re.search(r'([A-Z]\d+|Problem\s+\d+|#\d+)\s*[\.\-:]?\s*(.+)', title)
    if title_match:
        problem_id = title_match.group(1)
        title_text = title_match.group(2).strip()
        if title_text:  # If we found a cleaner title
            title = f"{problem_id}: {title_text}"
    
    # Use NLP for better section identification if available
    try:
        if nlp:
            doc = nlp(text)
            
            # Extract entities that might indicate problem components
            for ent in doc.ents:
                if ent.label_ == "CARDINAL" and "time limit" in text[max(0, ent.start_char-50):ent.start_char].lower():
                    # This could be a time limit
                    pass
            
            # Look for semantic patterns that indicate problem sections
            # ...
    except Exception as e:
        logger.warning(f"NLP analysis failed: {e}, proceeding with regex-based parsing")
    
    # Process the lines to identify sections using regex patterns
    in_example = False
    example = {"input": [], "output": []}
    
    # Common section header patterns
    section_patterns = {
        "description": [r'problem\s*statement', r'description', r'task'],
        "input_format": [r'input\s*(format|specification)', r'input'],
        "output_format": [r'output\s*(format|specification)', r'output'],
        "constraints": [r'constraints', r'limitations', r'assumptions', r'notes', r'where'],
        "example": [r'example\s*\d*', r'sample\s*(input|output|test)', r'sample']
    }
    
    i = 0
    while i < len(lines):
        line = lines[i].strip()
        i += 1
        
        # Skip empty lines
        if not line:
            continue
        
        # Check for section headers
        lower_line = line.lower()
        section_found = False
        
        for section, patterns in section_patterns.items():
            for pattern in patterns:
                if re.search(pattern, lower_line):
                    # Save previous section content
                    if section_text:
                        sections[current_section] = '\n'.join(section_text)
                        section_text = []
                    
                    # If starting a new example
                    if section == "example":
                        if in_example and example["input"]:  # Save previous example
                            examples.append({
                                "input": '\n'.join(example["input"]),
                                "output": '\n'.join(example["output"])
                            })
                        in_example = True
                        example = {"input": [], "output": []}
                        current_section = "example"
                    else:
                        current_section = section
                        in_example = False
                    
                    section_found = True
                    break
            if section_found:
                break
        
        if section_found:
            continue
        
        # Look for input/output sections within an example
        if in_example:
            if re.search(r'^input\s*[:\-]?$', lower_line) or re.search(r'^sample\s*input\s*[:\-]?$', lower_line):
                current_section = "example_input"
                continue
            elif re.search(r'^output\s*[:\-]?$', lower_line) or re.search(r'^sample\s*output\s*[:\-]?$', lower_line):
                current_section = "example_output"
                continue
        
        # Add the line to the appropriate section or example
        if current_section == "example_input":
            example["input"].append(line)
        elif current_section == "example_output":
            example["output"].append(line)
        else:
            section_text.append(line)
    
    # Save the last section
    if section_text:
        sections[current_section] = '\n'.join(section_text)
    
    # Save the last example
    if in_example and example["input"]:
        examples.append({
            "input": '\n'.join(example["input"]),
            "output": '\n'.join(example["output"])
        })
    
    # Post-process the description if it's too short
    if not sections.get("description") or len(sections.get("description", "")) < 50:
        # If description is too short or missing, use the first part of text as description
        first_200_words = ' '.join(text.split()[:200])
        sections["description"] = first_200_words
    
    # Try to extract time and memory limits from text
    time_limit = None
    memory_limit = None
    
    # Look for time limit patterns
    time_matches = re.search(r'time\s+limit.*?(\d+)\s*(s|sec|ms|seconds|milliseconds)', text, re.IGNORECASE)
    if time_matches:
        limit_value = int(time_matches.group(1))
        limit_unit = time_matches.group(2).lower()
        
        # Convert to milliseconds
        if limit_unit in ['s', 'sec', 'seconds']:
            time_limit = limit_value * 1000
        else:
            time_limit = limit_value
    
    # Look for memory limit patterns
    memory_matches = re.search(r'memory\s+limit.*?(\d+)\s*(mb|kb|gb)', text, re.IGNORECASE)
    if memory_matches:
        limit_value = int(memory_matches.group(1))
        limit_unit = memory_matches.group(2).lower()
        
        # Convert to MB
        if limit_unit == 'kb':
            memory_limit = max(16, round(limit_value / 1024))  # Min 16MB
        elif limit_unit == 'gb':
            memory_limit = limit_value * 1024
        else:
            memory_limit = limit_value
    
    # Create the result object
    result = {
        "title": title,
        "description": sections.get("description", ""),
        "input_format": sections.get("input_format", ""),
        "output_format": sections.get("output_format", ""),
        "constraints": sections.get("constraints", ""),
        "examples": examples,
        "time_limit_ms": time_limit,
        "memory_limit_mb": memory_limit
    }
    
    return result

@app.route('/version', methods=['GET'])
def get_version():
    """Return version information about the image processor."""
    try:
        tesseract_version = pytesseract.get_tesseract_version()
    except:
        tesseract_version = "Unknown"
    
    return jsonify({
        "service": "image-processor",
        "version": "1.1.0",
        "dependencies": {
            "tesseract": tesseract_version,
            "opencv": cv2.__version__,
            "numpy": np.__version__,
            "pillow": Image.__version__,
            "spacy": spacy.__version__ if nlp else "Not loaded"
        }
    })

@app.route('/stats', methods=['GET'])
def get_stats():
    """Return statistics about processed images."""
    # In a production system, we would track these metrics in a database
    # For now, return some placeholder statistics
    return jsonify({
        "total_processed": 0,
        "success_rate": 0,
        "average_confidence": 0,
        "average_processing_time": 0
    })

@app.route('/preview/<filename>', methods=['GET'])
def preview_image(filename):
    """Return a preprocessed version of an image for debugging."""
    filepath = os.path.join(UPLOAD_FOLDER, filename)
    
    if not os.path.exists(filepath):
        return jsonify({"error": "Image not found"}), 404
    
    try:
        # Process type can be: original, gray, threshold, etc.
        process_type = request.args.get('type', 'original')
        
        # Read the image
        img = cv2.imread(filepath)
        
        if process_type == 'gray':
            img = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
        elif process_type == 'threshold':
            gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
            img = cv2.adaptiveThreshold(gray, 255, cv2.ADAPTIVE_THRESH_GAUSSIAN_C, 
                                       cv2.THRESH_BINARY, 11, 2)
        elif process_type == 'edges':
            gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
            img = cv2.Canny(gray, 100, 200)
        
        # Convert to PNG bytes
        is_color = len(img.shape) == 3
        if is_color:
            img = cv2.cvtColor(img, cv2.COLOR_BGR2RGB)
        
        pil_img = Image.fromarray(img)
        img_byte_arr = BytesIO()
        pil_img.save(img_byte_arr, format='PNG')
        img_byte_arr.seek(0)
        
        return send_file(img_byte_arr, mimetype='image/png')
        
    except Exception as e:
        logger.error(f"Error generating preview: {e}")
        return jsonify({"error": str(e)}), 500

if __name__ == '__main__':
    port = int(os.getenv('PORT', 5000))
    debug_mode = os.getenv('FLASK_DEBUG', 'false').lower() == 'true'
    app.run(host='0.0.0.0', port=port, debug=debug_mode)

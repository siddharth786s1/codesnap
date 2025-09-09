import os
import sys
import pytest
from flask import Flask
from PIL import Image
import numpy as np
import io

# Add the parent directory to the path so we can import the app
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from app import app, extract_text_from_image, parse_problem_text

@pytest.fixture
def client():
    """Create a test client for the app."""
    app.config['TESTING'] = True
    app.config['UPLOAD_FOLDER'] = '/tmp/test_uploads'
    os.makedirs(app.config['UPLOAD_FOLDER'], exist_ok=True)
    
    with app.test_client() as client:
        yield client

def test_health_endpoint(client):
    """Test that the health endpoint returns OK."""
    response = client.get('/health')
    assert response.status_code == 200
    assert response.json['status'] == 'ok'
    assert response.json['service'] == 'image-processor'

def test_version_endpoint(client):
    """Test that the version endpoint returns version information."""
    response = client.get('/version')
    assert response.status_code == 200
    assert 'service' in response.json
    assert 'version' in response.json
    assert 'dependencies' in response.json

def test_process_endpoint_no_image(client):
    """Test that the process endpoint returns an error when no image is provided."""
    response = client.post('/process')
    assert response.status_code == 400
    assert 'error' in response.json

def test_parse_problem_text():
    """Test the problem parsing logic."""
    sample_text = """
    Two Sum
    
    Given an array of integers nums and an integer target, return indices of the two numbers such that they add up to target.
    
    You may assume that each input would have exactly one solution, and you may not use the same element twice.
    
    Example 1:
    Input: nums = [2,7,11,15], target = 9
    Output: [0,1]
    Explanation: Because nums[0] + nums[1] == 9, we return [0, 1].
    
    Example 2:
    Input: nums = [3,2,4], target = 6
    Output: [1,2]
    
    Constraints:
    2 <= nums.length <= 10^4
    -10^9 <= nums[i] <= 10^9
    -10^9 <= target <= 10^9
    Only one valid answer exists.
    """
    
    result = parse_problem_text(sample_text)
    
    # Check that the title was extracted correctly
    assert 'Two Sum' in result['title']
    
    # Check that examples were extracted
    assert len(result['examples']) > 0
    
    # Check that constraints were extracted
    assert 'constraints' in result
    
    # Check that the problem description was extracted
    assert 'array of integers' in result['description']

def create_test_image(text="Hello World", size=(800, 600)):
    """Create a test image with text for OCR testing."""
    from PIL import Image, ImageDraw, ImageFont
    
    # Create a white image
    img = Image.new('RGB', size, color=(255, 255, 255))
    draw = ImageDraw.Draw(img)
    
    # Try to use a system font
    try:
        font = ImageFont.truetype("Arial", 24)
    except IOError:
        # Fallback to default
        font = ImageFont.load_default()
    
    # Draw text
    draw.text((50, 50), text, fill=(0, 0, 0), font=font)
    
    # Convert to bytes
    img_byte_arr = io.BytesIO()
    img.save(img_byte_arr, format='PNG')
    img_byte_arr.seek(0)
    
    return img_byte_arr

def test_extract_text_from_image():
    """Test the OCR functionality with a simple image."""
    # Skip this test if not running in an environment with Tesseract
    try:
        import pytesseract
        pytesseract.get_tesseract_version()
    except:
        pytest.skip("Tesseract not available")
    
    # Create a temporary image file
    import tempfile
    with tempfile.NamedTemporaryFile(suffix='.png') as tmp:
        # Create an image with text
        img_data = create_test_image("Simple Test")
        tmp.write(img_data.getvalue())
        tmp.flush()
        
        # Extract text from the image
        result = extract_text_from_image(tmp.name)
        
        # Check that we got some text and confidence
        assert 'text' in result
        assert 'confidence' in result
        assert isinstance(result['confidence'], float)
        
        # The text should contain "Simple Test" or something similar
        # We're flexible here because OCR might not be perfect
        assert 'Simple' in result['text'] or 'Test' in result['text'] or \
               'simple' in result['text'] or 'test' in result['text']

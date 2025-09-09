import React, { useState } from 'react';
import axios from 'axios';
import './ProblemUpload.css';

const ProblemUpload = () => {
  const [selectedFile, setSelectedFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);
  const [progress, setProgress] = useState(0);
  const [processingDetails, setProcessingDetails] = useState(null);
  const [showRawText, setShowRawText] = useState(false);
  const [rawText, setRawText] = useState('');

  const handleFileChange = (event) => {
    const file = event.target.files[0];
    if (!file) {
      return;
    }
    
    // Check file type
    if (!file.type.match('image.*')) {
      setError('Please select an image file (JPEG, PNG, GIF, WEBP)');
      return;
    }
    
    // Check file size (max 10MB)
    if (file.size > 10 * 1024 * 1024) {
      setError('File size should be less than 10MB');
      return;
    }
    
    setSelectedFile(file);
    setPreviewUrl(URL.createObjectURL(file));
    setError(null);
  };

  const handleUpload = async () => {
    if (!selectedFile) {
      setError('Please select an image to upload');
      return;
    }
    
    setLoading(true);
    setError(null);
    setSuccess(null);
    setProcessingDetails(null);
    setProgress(0);
    
    const formData = new FormData();
    formData.append('image', selectedFile);
    
    try {
      // Get the JWT token from localStorage
      const token = localStorage.getItem('jwt_token');
      if (!token) {
        setError('You must be logged in to upload problems');
        setLoading(false);
        return;
      }
      
      // Set a progress indicator for the OCR processing
      setProgress(10);
      setTimeout(() => setProgress(30), 500);
      
      // Upload the image
      const response = await axios.post(
        '/api/v1/images/upload',
        formData,
        {
          headers: {
            'Content-Type': 'multipart/form-data',
            'Authorization': `Bearer ${token}`
          },
          onUploadProgress: (progressEvent) => {
            // Cap progress at 50% for upload - the rest is for processing
            const percentCompleted = Math.round((progressEvent.loaded * 50) / progressEvent.total);
            setProgress(Math.min(50, percentCompleted));
          }
        }
      );
      
      // Extract processing details if available
      const processingInfo = {
        confidence: response.data.processedData?.ocr_confidence || 0,
        method: response.data.processedData?.ocr_method || 'unknown',
        time: response.data.processedData?.processing_time_seconds || 0,
        examplesCount: response.data.processedData?.examples?.length || 0
      };
      
      // Store the raw OCR text
      if (response.data.processedData?.raw_text) {
        setRawText(response.data.processedData.raw_text);
      }
      
      setProcessingDetails(processingInfo);
      
      // Set complete
      setProgress(100);
      
      setSuccess({
        message: 'Problem created successfully!',
        problemId: response.data.problem.id,
        problemTitle: response.data.problem.title,
        confidence: processingInfo.confidence
      });
      
      // Reset the form
      setSelectedFile(null);
      setPreviewUrl(null);
    } catch (err) {
      console.error('Upload error:', err);
      setError(err.response?.data?.error || 'Failed to upload image');
    } finally {
      setLoading(false);
    }
  };

  const handleDragOver = (e) => {
    e.preventDefault();
    e.stopPropagation();
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      const file = e.dataTransfer.files[0];
      
      // Check file type
      if (!file.type.match('image.*')) {
        setError('Please drop an image file (JPEG, PNG, GIF, WEBP)');
        return;
      }
      
      // Check file size (max 10MB)
      if (file.size > 10 * 1024 * 1024) {
        setError('File size should be less than 10MB');
        return;
      }
      
      setSelectedFile(file);
      setPreviewUrl(URL.createObjectURL(file));
      setError(null);
    }
  };

  return (
    <div className="problem-upload-container">
      <h2>Upload Problem Image</h2>
      <p>Upload an image of a coding problem, and our AI will analyze it and create a problem for you.</p>
      
      <div 
        className="upload-area"
        onDragOver={handleDragOver}
        onDrop={handleDrop}
      >
        {previewUrl ? (
          <div className="preview-container">
            <img src={previewUrl} alt="Problem preview" className="image-preview" />
            <button className="clear-button" onClick={() => { setSelectedFile(null); setPreviewUrl(null); }}>
              Clear
            </button>
          </div>
        ) : (
          <div className="upload-placeholder">
            <div className="upload-icon">📷</div>
            <p>Drag &amp; drop an image here, or click to browse</p>
            <input 
              type="file" 
              accept="image/*" 
              onChange={handleFileChange} 
              className="file-input"
              disabled={loading}
            />
          </div>
        )}
      </div>
      
      {loading && (
        <div className="progress-container">
          <div className="progress-bar" style={{ width: `${progress}%` }}></div>
          <div className="progress-text">Processing... {progress}%</div>
        </div>
      )}
      
      {error && <div className="error-message">{error}</div>}
      
      {success && (
        <div className="success-message">
          <p>{success.message}</p>
          <p>
            Problem: <a href={`/problems/${success.problemId}`}>{success.problemTitle}</a>
          </p>
          {processingDetails && (
            <div className="processing-details">
              <h4>Processing Details:</h4>
              <ul>
                <li>OCR Confidence: {Math.round(processingDetails.confidence)}%</li>
                <li>OCR Method: {processingDetails.method}</li>
                <li>Processing Time: {processingDetails.time.toFixed(2)}s</li>
                <li>Examples Detected: {processingDetails.examplesCount}</li>
              </ul>
              {processingDetails.confidence < 70 && (
                <div className="warning-note">
                  <p>⚠️ Low confidence detection. You might need to review and edit the problem details.</p>
                </div>
              )}
              <button 
                className="toggle-raw-text-button" 
                onClick={() => setShowRawText(!showRawText)}
              >
                {showRawText ? 'Hide Raw OCR Text' : 'Show Raw OCR Text'}
              </button>
              
              {showRawText && rawText && (
                <div className="raw-ocr-text">
                  <h4>Raw OCR Text:</h4>
                  <pre>{rawText}</pre>
                </div>
              )}
            </div>
          )}
        </div>
      )}
      
      <button 
        className="upload-button" 
        onClick={handleUpload} 
        disabled={!selectedFile || loading}
      >
        {loading ? 'Processing...' : 'Upload & Process'}
      </button>
      
      <div className="upload-tips">
        <h3>Tips for best results:</h3>
        <ul>
          <li>Use clear, high-resolution images</li>
          <li>Ensure the text is readable and not blurry</li>
          <li>Include the problem statement, input/output format, and examples</li>
          <li>Avoid images with complex layouts or diagrams</li>
        </ul>
      </div>
    </div>
  );
};

export default ProblemUpload;

const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { v4: uuidv4 } = require('uuid');
const { authenticateJWT } = require('../middleware/auth');
const { Problem } = require('../models/problem');
const ImageProcessorService = require('../services/image-processor');

const router = express.Router();

// Configure multer for file uploads
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    const uploadDir = process.env.UPLOAD_DIR || path.join(__dirname, '..', 'uploads');
    cb(null, uploadDir);
  },
  filename: function (req, file, cb) {
    const uniqueName = uuidv4();
    const extension = path.extname(file.originalname);
    cb(null, uniqueName + extension);
  }
});

// File filter to accept only images
const fileFilter = (req, file, cb) => {
  const allowedTypes = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];
  if (allowedTypes.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new Error('Invalid file type. Only JPEG, PNG, GIF, and WebP images are allowed.'), false);
  }
};

const upload = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: 10 * 1024 * 1024, // 10MB max file size
  }
});

/**
 * Upload and process a problem image
 * POST /api/v1/images/upload
 */
router.post('/upload', authenticateJWT, upload.single('image'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No image file provided' });
    }

    const imagePath = req.file.path;
    const originalFilename = req.file.originalname;

    // Process the image using the image processor service
    const processedData = await ImageProcessorService.processImage(imagePath);

    // Create a problem from the processed image data
    const client = await req.app.locals.pool.connect();
    try {
      await client.query('BEGIN');

      // Insert problem
      const problemResult = await client.query(
        `INSERT INTO problems (
          title,
          description_text,
          input_format,
          output_format,
          constraints_json,
          difficulty,
          created_by_user_id,
          source_type
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
        RETURNING *`,
        [
          processedData.title || 'Untitled Problem',
          processedData.description || processedData.raw_text,
          processedData.input_format || '',
          processedData.output_format || '',
          JSON.stringify({ ocr_confidence: processedData.ocr_confidence || 0 }),
          'medium', // Default difficulty
          req.user.id,
          'image'
        ]
      );

      const problem = new Problem(problemResult.rows[0]);

      // Store the image path
      await client.query(
        `INSERT INTO problem_images (problem_id, image_path, original_filename, raw_ocr_text)
         VALUES ($1, $2, $3, $4)`,
        [problem.id, imagePath, originalFilename, processedData.raw_text]
      );

      // Insert sample test cases if available
      if (processedData.examples && Array.isArray(processedData.examples)) {
        for (const example of processedData.examples) {
          if (example.input && example.output) {
            await client.query(
              `INSERT INTO test_cases (problem_id, input_data, expected_output, is_sample)
               VALUES ($1, $2, $3, $4)`,
              [problem.id, example.input, example.output, true]
            );
          }
        }
      }

      await client.query('COMMIT');

      res.status(201).json({
        message: 'Problem created from image',
        problem: problem.toApiResponse(),
        processedData
      });
    } catch (error) {
      await client.query('ROLLBACK');
      
      // Clean up the uploaded file if there was an error
      try {
        fs.unlinkSync(imagePath);
      } catch (unlinkError) {
        console.error('Error deleting image file:', unlinkError);
      }
      
      throw error;
    } finally {
      client.release();
    }
  } catch (error) {
    console.error('Error processing image upload:', error);
    
    // Clean up the uploaded file if it exists
    if (req.file && req.file.path) {
      try {
        fs.unlinkSync(req.file.path);
      } catch (unlinkError) {
        console.error('Error deleting image file:', unlinkError);
      }
    }
    
    res.status(500).json({ 
      error: 'An error occurred while processing the image',
      message: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
});

/**
 * Get image for a problem
 * GET /api/v1/images/problem/:id
 */
router.get('/problem/:id', async (req, res) => {
  try {
    const problemId = req.params.id;

    const result = await req.app.locals.pool.query(
      `SELECT * FROM problem_images WHERE problem_id = $1`,
      [problemId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'No image found for this problem' });
    }

    const imageData = result.rows[0];
    
    // Check if the file exists
    if (!fs.existsSync(imageData.image_path)) {
      return res.status(404).json({ error: 'Image file not found' });
    }

    // In production, we would serve the file through a proper storage solution
    // For development, we'll just send the file path
    if (process.env.NODE_ENV === 'development') {
      res.json({
        image_url: `/uploads/${path.basename(imageData.image_path)}`,
        original_filename: imageData.original_filename,
        raw_ocr_text: imageData.raw_ocr_text,
        created_at: imageData.created_at
      });
    } else {
      // In production, we'd generate a signed URL or use a different approach
      res.json({
        message: 'Image retrieval not implemented for production environment',
        original_filename: imageData.original_filename,
        created_at: imageData.created_at
      });
    }
  } catch (error) {
    console.error('Error retrieving problem image:', error);
    res.status(500).json({ error: 'An error occurred while retrieving the image' });
  }
});

module.exports = router;

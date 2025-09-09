const express = require('express');
const bodyParser = require('body-parser');
const { Pool } = require('pg');
const amqp = require('amqplib');
const jwt = require('jsonwebtoken');
const cors = require('cors');
const helmet = require('helmet');

// Initialize Express app
const app = express();
const port = process.env.PORT || 3002;

// Middleware for security
app.use(helmet());
app.use(cors());
app.use(bodyParser.json());

// Database connection
const pool = new Pool({
  connectionString: process.env.DATABASE_URL || 'postgres://codesnap:codesnap@postgres:5432/codesnap'
});

// RabbitMQ connection
let channel;
const connectRabbitMQ = async () => {
  try {
    const connection = await amqp.connect(process.env.RABBITMQ_URL || 'amqp://guest:guest@rabbitmq:5672');
    channel = await connection.createChannel();
    await channel.assertQueue('submissions_queue', { durable: true });
    console.log('Connected to RabbitMQ');
  } catch (error) {
    console.error('RabbitMQ connection error:', error);
    // Retry connection after delay
    setTimeout(connectRabbitMQ, 5000);
  }
};

connectRabbitMQ();

// JWT Authentication middleware (placeholder implementation)
const authenticateJWT = (req, res, next) => {
  const authHeader = req.headers.authorization;

  if (!authHeader) {
    return res.status(401).json({ error: 'No authentication token provided' });
  }

  const token = authHeader.split(' ')[1];

  try {
    // In a real implementation, use a proper secret key stored in environment variables
    const user = jwt.verify(token, process.env.JWT_SECRET || 'your_jwt_secret_key');
    req.user = user;
    next();
  } catch (error) {
    return res.status(403).json({ error: 'Invalid or expired token' });
  }
};

// Validation middleware
const validateSubmission = (req, res, next) => {
  const { problem_id, language, source_code } = req.body;

  if (!problem_id) {
    return res.status(400).json({ error: 'problem_id is required' });
  }

  if (!language) {
    return res.status(400).json({ error: 'language is required' });
  }

  const allowedLanguages = ['python', 'cpp', 'java'];
  if (!allowedLanguages.includes(language)) {
    return res.status(400).json({ error: `language must be one of: ${allowedLanguages.join(', ')}` });
  }

  if (!source_code || source_code.trim() === '') {
    return res.status(400).json({ error: 'source_code cannot be empty' });
  }

  next();
};

// Submit endpoint
app.post('/api/v1/submit', authenticateJWT, validateSubmission, async (req, res) => {
  const { problem_id, language, source_code } = req.body;
  const user_id = req.user.id; // From JWT token
  
  const client = await pool.connect();
  
  try {
    // Begin transaction
    await client.query('BEGIN');

    // Insert submission into database
    const submissionResult = await client.query(
      'INSERT INTO submissions (user_id, problem_id, language, source_code, status) VALUES ($1, $2, $3, $4, $5) RETURNING id',
      [user_id, problem_id, language, source_code, 'pending']
    );

    const submission_id = submissionResult.rows[0].id;

    // Send message to RabbitMQ for judge worker
    const message = JSON.stringify({
      submission_id,
      problem_id,
      language,
      source_code
    });

    channel.sendToQueue('submissions_queue', Buffer.from(message), { persistent: true });

    // Commit transaction
    await client.query('COMMIT');

    // Return submission_id to client
    res.status(201).json({ submission_id });
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Error submitting code:', error);
    res.status(500).json({ error: 'An error occurred while processing your submission' });
  } finally {
    client.release();
  }
});

// Endpoint to check submission status
app.get('/api/v1/submissions/:id', authenticateJWT, async (req, res) => {
  const submission_id = req.params.id;
  const user_id = req.user.id; // From JWT token

  try {
    const result = await pool.query(
      'SELECT id, user_id, problem_id, language, status, result_details_json, submitted_at FROM submissions WHERE id = $1',
      [submission_id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Submission not found' });
    }

    const submission = result.rows[0];

    // Security check: ensure user can only access their own submissions
    if (submission.user_id !== user_id) {
      return res.status(403).json({ error: 'Access denied' });
    }

    res.json({
      id: submission.id,
      problem_id: submission.problem_id,
      language: submission.language,
      status: submission.status,
      result: submission.result_details_json,
      submitted_at: submission.submitted_at
    });
  } catch (error) {
    console.error('Error retrieving submission:', error);
    res.status(500).json({ error: 'An error occurred while retrieving the submission' });
  }
});

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({ status: 'ok' });
});

// Start the server
app.listen(port, () => {
  console.log(`Submission service listening on port ${port}`);
});

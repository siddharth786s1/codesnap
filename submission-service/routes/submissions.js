const express = require('express');
const { authenticateJWT } = require('../middleware/auth');
const { validateSubmission } = require('../middleware/validation');
const { Submission, allowedLanguages } = require('../models/submission');
const queueService = require('../services/queue');

const router = express.Router();

// Submit endpoint
router.post('/submit', authenticateJWT, validateSubmission, async (req, res) => {
  const { problem_id, language, source_code } = req.body;
  const user_id = req.user.id;
  
  const client = await req.app.locals.pool.connect();
  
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
    const message = {
      submission_id,
      problem_id,
      language,
      source_code
    };

    await queueService.publishSubmission(message);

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

// Get submission status
router.get('/:id', authenticateJWT, async (req, res) => {
  const submission_id = req.params.id;
  const user_id = req.user.id; // From JWT token

  try {
    const result = await req.app.locals.pool.query(
      'SELECT id, user_id, problem_id, language, status, result_details_json, submitted_at FROM submissions WHERE id = $1',
      [submission_id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Submission not found' });
    }

    const submission = new Submission(result.rows[0]);

    // Security check: ensure user can only access their own submissions
    if (submission.user_id !== user_id) {
      return res.status(403).json({ error: 'Access denied' });
    }

    // Return sanitized submission
    res.json({
      id: submission.id,
      problem_id: submission.problem_id,
      language: submission.language,
      status: submission.status,
      result: submission.getResultDetails(),
      submitted_at: submission.submitted_at
    });
  } catch (error) {
    console.error('Error retrieving submission:', error);
    res.status(500).json({ error: 'An error occurred while retrieving the submission' });
  }
});

// Get all user submissions
router.get('/', authenticateJWT, async (req, res) => {
  const user_id = req.user.id;
  const problem_id = req.query.problem_id;
  const limit = parseInt(req.query.limit) || 10;
  const offset = parseInt(req.query.offset) || 0;
  
  try {
    let query, params;
    
    if (problem_id) {
      query = `
        SELECT id, problem_id, language, status, submitted_at 
        FROM submissions 
        WHERE user_id = $1 AND problem_id = $2
        ORDER BY submitted_at DESC
        LIMIT $3 OFFSET $4
      `;
      params = [user_id, problem_id, limit, offset];
    } else {
      query = `
        SELECT id, problem_id, language, status, submitted_at 
        FROM submissions 
        WHERE user_id = $1
        ORDER BY submitted_at DESC
        LIMIT $2 OFFSET $3
      `;
      params = [user_id, limit, offset];
    }
    
    const result = await req.app.locals.pool.query(query, params);
    
    res.json({
      submissions: result.rows,
      limit,
      offset
    });
  } catch (error) {
    console.error('Error retrieving submissions:', error);
    res.status(500).json({ error: 'An error occurred while retrieving submissions' });
  }
});

module.exports = router;

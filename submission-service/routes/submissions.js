const express = require('express');
const { authenticateJWT } = require('../middleware/auth');
const { 
  validateSubmission, 
  validatePaginationParams, 
  validateProblemId,
  validateSubmissionId 
} = require('../middleware/validation');
const { Submission, allowedLanguages } = require('../models/submission');
const queueService = require('../services/queue');

const router = express.Router();

/**
 * Submit code for evaluation
 * @route POST /api/v1/submissions/submit
 */
router.post('/submit', authenticateJWT, validateSubmission, async (req, res) => {
  const { problem_id, language, source_code } = req.body;
  const user_id = req.user.id;
  
  const client = await req.app.locals.pool.connect();
  
  try {
    // Check if problem exists
    const problemCheck = await client.query(
      'SELECT id FROM problems WHERE id = $1',
      [problem_id]
    );

    if (problemCheck.rows.length === 0) {
      return res.status(404).json({ error: 'Problem not found' });
    }
    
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
    res.status(201).json({ 
      submission_id,
      status: 'pending',
      message: 'Submission received and queued for judging'
    });
  } catch (error) {
    // Rollback transaction on error
    await client.query('ROLLBACK');
    console.error('Error submitting code:', error);
    
    if (error.code === '23503') { // Foreign key violation
      return res.status(404).json({ error: 'Problem not found' });
    }
    
    res.status(500).json({ 
      error: 'An error occurred while processing your submission',
      message: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  } finally {
    client.release();
  }
});

/**
 * Get submission status and details
 * @route GET /api/v1/submissions/:id
 */
router.get('/:id', authenticateJWT, validateSubmissionId, async (req, res) => {
  const submission_id = parseInt(req.params.id);
  const user_id = req.user.id;

  try {
    const result = await req.app.locals.pool.query(
      `SELECT s.id, s.user_id, s.problem_id, p.title as problem_title, 
              s.language, s.status, s.result_details_json, s.submitted_at
       FROM submissions s
       JOIN problems p ON s.problem_id = p.id
       WHERE s.id = $1`,
      [submission_id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Submission not found' });
    }

    const submission = new Submission(result.rows[0]);
    const problemTitle = result.rows[0].problem_title;

    // Security check: ensure user can only access their own submissions
    if (submission.user_id !== user_id) {
      return res.status(403).json({ error: 'Access denied. You can only view your own submissions.' });
    }

    // Get result details
    const resultDetails = submission.getResultDetails();
    
    // Return sanitized submission with problem title
    res.json({
      id: submission.id,
      problem_id: submission.problem_id,
      problem_title: problemTitle,
      language: submission.language,
      status: submission.status,
      result: resultDetails,
      submitted_at: submission.submitted_at,
      runtime_ms: resultDetails?.runtime_ms,
      memory_mb: resultDetails?.memory_mb,
      passed: submission.isPassed()
    });
  } catch (error) {
    console.error('Error retrieving submission:', error);
    res.status(500).json({ 
      error: 'An error occurred while retrieving the submission',
      message: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
});

/**
 * Get all user submissions with optional filtering by problem_id
 * @route GET /api/v1/submissions
 */
router.get('/', authenticateJWT, validatePaginationParams, validateProblemId, async (req, res) => {
  const user_id = req.user.id;
  const problem_id = req.query.problem_id ? parseInt(req.query.problem_id) : null;
  const limit = parseInt(req.query.limit) || 10;
  const offset = parseInt(req.query.offset) || 0;
  
  try {
    let query, params, countQuery, countParams;
    
    // Base query with JOIN to get problem titles
    const baseQuery = `
      FROM submissions s
      JOIN problems p ON s.problem_id = p.id
      WHERE s.user_id = $1
    `;
    
    // Query for filtering by problem_id
    if (problem_id) {
      query = `
        SELECT s.id, s.problem_id, p.title as problem_title, 
               s.language, s.status, s.result_details_json, s.submitted_at
        ${baseQuery}
        AND s.problem_id = $2
        ORDER BY s.submitted_at DESC
        LIMIT $3 OFFSET $4
      `;
      params = [user_id, problem_id, limit, offset];
      
      countQuery = `SELECT COUNT(*) ${baseQuery} AND s.problem_id = $2`;
      countParams = [user_id, problem_id];
    } else {
      query = `
        SELECT s.id, s.problem_id, p.title as problem_title,
               s.language, s.status, s.result_details_json, s.submitted_at
        ${baseQuery}
        ORDER BY s.submitted_at DESC
        LIMIT $2 OFFSET $3
      `;
      params = [user_id, limit, offset];
      
      countQuery = `SELECT COUNT(*) ${baseQuery}`;
      countParams = [user_id];
    }
    
    // Get submissions
    const result = await req.app.locals.pool.query(query, params);
    
    // Get total count for pagination
    const countResult = await req.app.locals.pool.query(countQuery, countParams);
    const totalCount = parseInt(countResult.rows[0].count);
    
    // Process submissions with Submission model
    const submissions = result.rows.map(row => {
      const submission = new Submission(row);
      const resultDetails = submission.getResultDetails();
      
      return {
        id: submission.id,
        problem_id: submission.problem_id,
        problem_title: row.problem_title,
        language: submission.language,
        status: submission.status,
        runtime_ms: resultDetails?.runtime_ms || null,
        memory_mb: resultDetails?.memory_mb || null,
        submitted_at: submission.submitted_at,
        passed: submission.isPassed()
      };
    });
    
    // Return submissions with pagination metadata
    res.json({
      submissions,
      pagination: {
        total: totalCount,
        limit,
        offset,
        has_more: offset + submissions.length < totalCount
      }
    });
  } catch (error) {
    console.error('Error retrieving submissions:', error);
    res.status(500).json({ 
      error: 'An error occurred while retrieving submissions',
      message: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
});

/**
 * Get submission statistics for a specific problem
 * @route GET /api/v1/submissions/stats/problem/:problem_id
 */
router.get('/stats/problem/:problem_id', authenticateJWT, async (req, res) => {
  const user_id = req.user.id;
  const problem_id = parseInt(req.params.problem_id);
  
  if (isNaN(problem_id) || problem_id <= 0) {
    return res.status(400).json({ error: 'Invalid problem_id' });
  }
  
  try {
    // Check if problem exists
    const problemCheck = await req.app.locals.pool.query(
      'SELECT id FROM problems WHERE id = $1',
      [problem_id]
    );

    if (problemCheck.rows.length === 0) {
      return res.status(404).json({ error: 'Problem not found' });
    }
    
    // Get user's submissions for this problem
    const userSubmissionsQuery = `
      SELECT 
        COUNT(*) as total_submissions,
        SUM(CASE WHEN status = 'accepted' THEN 1 ELSE 0 END) as accepted_submissions,
        MIN(CASE WHEN status = 'accepted' THEN 
            COALESCE((result_details_json->>'runtime_ms')::numeric, NULL) 
            ELSE NULL END) as best_runtime,
        MIN(CASE WHEN status = 'accepted' THEN 
            COALESCE((result_details_json->>'memory_mb')::numeric, NULL) 
            ELSE NULL END) as best_memory
      FROM submissions
      WHERE user_id = $1 AND problem_id = $2
    `;
    
    const userStatsResult = await req.app.locals.pool.query(userSubmissionsQuery, [user_id, problem_id]);
    const userStats = userStatsResult.rows[0];
    
    // Get global statistics for this problem
    const globalStatsQuery = `
      SELECT 
        COUNT(*) as total_submissions,
        SUM(CASE WHEN status = 'accepted' THEN 1 ELSE 0 END) as accepted_submissions,
        COUNT(DISTINCT user_id) as total_users,
        SUM(CASE WHEN status = 'accepted' THEN 1 ELSE 0 END) / 
          NULLIF(COUNT(DISTINCT user_id), 0)::float * 100 as success_rate
      FROM submissions
      WHERE problem_id = $1
    `;
    
    const globalStatsResult = await req.app.locals.pool.query(globalStatsQuery, [problem_id]);
    const globalStats = globalStatsResult.rows[0];
    
    res.json({
      user_stats: {
        total_submissions: parseInt(userStats.total_submissions) || 0,
        accepted_submissions: parseInt(userStats.accepted_submissions) || 0,
        acceptance_rate: userStats.total_submissions > 0 
          ? ((userStats.accepted_submissions / userStats.total_submissions) * 100).toFixed(1) + '%'
          : '0%',
        best_runtime: userStats.best_runtime ? parseFloat(userStats.best_runtime).toFixed(2) + ' ms' : null,
        best_memory: userStats.best_memory ? parseFloat(userStats.best_memory).toFixed(2) + ' MB' : null,
        solved: (parseInt(userStats.accepted_submissions) || 0) > 0
      },
      global_stats: {
        total_submissions: parseInt(globalStats.total_submissions) || 0,
        accepted_submissions: parseInt(globalStats.accepted_submissions) || 0,
        total_users: parseInt(globalStats.total_users) || 0,
        success_rate: globalStats.success_rate ? parseFloat(globalStats.success_rate).toFixed(1) + '%' : '0%'
      }
    });
  } catch (error) {
    console.error('Error retrieving submission statistics:', error);
    res.status(500).json({ 
      error: 'An error occurred while retrieving submission statistics',
      message: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
});

/**
 * Get leaderboard for a specific problem
 * @route GET /api/v1/submissions/leaderboard/:problem_id
 */
router.get('/leaderboard/:problem_id', async (req, res) => {
  const problem_id = parseInt(req.params.problem_id);
  
  if (isNaN(problem_id) || problem_id <= 0) {
    return res.status(400).json({ error: 'Invalid problem_id' });
  }
  
  try {
    // Check if problem exists
    const problemCheck = await req.app.locals.pool.query(
      'SELECT id, title FROM problems WHERE id = $1',
      [problem_id]
    );

    if (problemCheck.rows.length === 0) {
      return res.status(404).json({ error: 'Problem not found' });
    }
    
    const problemTitle = problemCheck.rows[0].title;
    
    // Get top 50 fastest accepted submissions
    const leaderboardQuery = `
      WITH RankedSubmissions AS (
        SELECT 
          s.id,
          s.user_id,
          u.username,
          s.language,
          (s.result_details_json->>'runtime_ms')::numeric as runtime_ms,
          (s.result_details_json->>'memory_mb')::numeric as memory_mb,
          s.submitted_at,
          ROW_NUMBER() OVER (PARTITION BY s.user_id ORDER BY (s.result_details_json->>'runtime_ms')::numeric ASC) as user_rank
        FROM 
          submissions s
          JOIN users u ON s.user_id = u.id
        WHERE 
          s.problem_id = $1
          AND s.status = 'accepted'
      )
      SELECT 
        id, user_id, username, language, runtime_ms, memory_mb, submitted_at
      FROM 
        RankedSubmissions
      WHERE 
        user_rank = 1
      ORDER BY 
        runtime_ms ASC, memory_mb ASC
      LIMIT 50
    `;
    
    const result = await req.app.locals.pool.query(leaderboardQuery, [problem_id]);
    
    // Format the leaderboard entries
    const leaderboard = result.rows.map((entry, index) => ({
      rank: index + 1,
      user_id: entry.user_id,
      username: entry.username,
      language: entry.language,
      runtime_ms: parseFloat(entry.runtime_ms).toFixed(2),
      memory_mb: parseFloat(entry.memory_mb).toFixed(2),
      submitted_at: entry.submitted_at
    }));
    
    res.json({
      problem_id,
      problem_title: problemTitle,
      leaderboard,
      total_entries: leaderboard.length
    });
  } catch (error) {
    console.error('Error retrieving leaderboard:', error);
    res.status(500).json({ 
      error: 'An error occurred while retrieving the leaderboard',
      message: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
});

module.exports = router;

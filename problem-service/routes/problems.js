const express = require('express');
const { authenticateJWT } = require('../middleware/auth');
const { Problem, validateProblem } = require('../models/problem');

const router = express.Router();

/**
 * Get all problems
 * GET /api/v1/problems
 */
router.get('/', async (req, res) => {
  try {
    // Parse query parameters
    const limit = parseInt(req.query.limit) || 10;
    const offset = parseInt(req.query.offset) || 0;
    const difficulty = req.query.difficulty;

    let query = `
      SELECT 
        p.id, 
        p.title, 
        p.description_text, 
        p.input_format, 
        p.output_format,
        p.constraints_json, 
        p.difficulty, 
        p.time_limit_ms, 
        p.memory_limit_mb, 
        p.created_by_user_id, 
        p.created_at, 
        p.source_type,
        u.username as created_by_username,
        COUNT(tc.id) as test_case_count
      FROM problems p
      LEFT JOIN users u ON p.created_by_user_id = u.id
      LEFT JOIN test_cases tc ON p.id = tc.problem_id
    `;

    const queryParams = [];
    let whereClause = '';

    // Add difficulty filter if provided
    if (difficulty && ['easy', 'medium', 'hard'].includes(difficulty.toLowerCase())) {
      whereClause = 'WHERE p.difficulty = $1';
      queryParams.push(difficulty.toLowerCase());
    }

    query += whereClause;
    query += ' GROUP BY p.id, u.username ORDER BY p.id DESC LIMIT $' + (queryParams.length + 1) + ' OFFSET $' + (queryParams.length + 2);
    queryParams.push(limit, offset);

    const result = await req.app.locals.pool.query(query, queryParams);

    // Also get total count for pagination
    const countQuery = `SELECT COUNT(*) FROM problems ${whereClause}`;
    const countResult = await req.app.locals.pool.query(
      countQuery,
      difficulty ? [difficulty.toLowerCase()] : []
    );

    const total = parseInt(countResult.rows[0].count);

    // Map results to Problem objects
    const problems = result.rows.map(row => {
      const problem = new Problem(row).toApiResponse();
      // Add additional fields
      problem.created_by_username = row.created_by_username;
      problem.test_case_count = parseInt(row.test_case_count);
      return problem;
    });

    res.json({
      problems,
      pagination: {
        total,
        limit,
        offset,
        page: Math.floor(offset / limit) + 1,
        pages: Math.ceil(total / limit)
      }
    });
  } catch (error) {
    console.error('Error retrieving problems:', error);
    res.status(500).json({ error: 'An error occurred while retrieving problems' });
  }
});

/**
 * Get a specific problem by ID
 * GET /api/v1/problems/:id
 */
router.get('/:id', async (req, res) => {
  try {
    const problemId = req.params.id;

    // Get problem details
    const problemResult = await req.app.locals.pool.query(
      `SELECT 
        p.id, 
        p.title, 
        p.description_text, 
        p.input_format, 
        p.output_format, 
        p.constraints_json, 
        p.difficulty, 
        p.time_limit_ms, 
        p.memory_limit_mb, 
        p.created_by_user_id, 
        p.created_at,
        p.source_type, 
        u.username as created_by_username
      FROM problems p
      LEFT JOIN users u ON p.created_by_user_id = u.id
      WHERE p.id = $1`,
      [problemId]
    );

    if (problemResult.rows.length === 0) {
      return res.status(404).json({ error: 'Problem not found' });
    }

    // Get sample test cases
    const testCasesResult = await req.app.locals.pool.query(
      `SELECT id, input_data, expected_output
      FROM test_cases
      WHERE problem_id = $1 AND is_sample = true`,
      [problemId]
    );

    // Create problem object
    const problem = new Problem(problemResult.rows[0]).toApiResponse();
    problem.created_by_username = problemResult.rows[0].created_by_username;
    problem.sample_test_cases = testCasesResult.rows;

    res.json(problem);
  } catch (error) {
    console.error('Error retrieving problem:', error);
    res.status(500).json({ error: 'An error occurred while retrieving the problem' });
  }
});

/**
 * Create a new problem
 * POST /api/v1/problems
 */
router.post('/', authenticateJWT, async (req, res) => {
  try {
    const {
      title,
      description,
      input_format,
      output_format,
      constraints,
      difficulty,
      time_limit_ms,
      memory_limit_mb,
      sample_test_cases
    } = req.body;

    // Validate problem data
    const problemData = {
      title,
      description_text: description,
      input_format,
      output_format,
      constraints_json: constraints,
      difficulty,
      time_limit_ms,
      memory_limit_mb
    };

    const errors = validateProblem(problemData);
    if (errors.length > 0) {
      return res.status(400).json({ error: 'Invalid problem data', errors });
    }

    // Create problem in database
    const client = await req.app.locals.pool.connect();
    try {
      await client.query('BEGIN');

      // Insert problem
      const constraintsJson = typeof constraints === 'string'
        ? constraints
        : JSON.stringify(constraints || {});

      const problemResult = await client.query(
        `INSERT INTO problems (
          title, 
          description_text, 
          input_format, 
          output_format, 
          constraints_json, 
          difficulty, 
          time_limit_ms, 
          memory_limit_mb, 
          created_by_user_id, 
          source_type
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10) 
        RETURNING *`,
        [
          title,
          description,
          input_format || '',
          output_format || '',
          constraintsJson,
          difficulty || 'medium',
          time_limit_ms || 1000,
          memory_limit_mb || 256,
          req.user.id,
          'manual'
        ]
      );

      const problem = new Problem(problemResult.rows[0]);

      // Add sample test cases if provided
      if (sample_test_cases && Array.isArray(sample_test_cases) && sample_test_cases.length > 0) {
        for (const testCase of sample_test_cases) {
          await client.query(
            `INSERT INTO test_cases (problem_id, input_data, expected_output, is_sample)
            VALUES ($1, $2, $3, $4)`,
            [problem.id, testCase.input, testCase.output, true]
          );
        }
      }

      await client.query('COMMIT');

      res.status(201).json({
        message: 'Problem created successfully',
        problem: problem.toApiResponse()
      });
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  } catch (error) {
    console.error('Error creating problem:', error);
    res.status(500).json({ error: 'An error occurred while creating the problem' });
  }
});

/**
 * Update a problem
 * PUT /api/v1/problems/:id
 */
router.put('/:id', authenticateJWT, async (req, res) => {
  try {
    const problemId = req.params.id;
    const {
      title,
      description,
      input_format,
      output_format,
      constraints,
      difficulty,
      time_limit_ms,
      memory_limit_mb
    } = req.body;

    // Check if problem exists and belongs to the user
    const problemCheck = await req.app.locals.pool.query(
      'SELECT * FROM problems WHERE id = $1',
      [problemId]
    );

    if (problemCheck.rows.length === 0) {
      return res.status(404).json({ error: 'Problem not found' });
    }

    const existingProblem = problemCheck.rows[0];
    if (existingProblem.created_by_user_id !== req.user.id) {
      return res.status(403).json({ error: 'You do not have permission to update this problem' });
    }

    // Validate problem data
    const problemData = {
      title: title || existingProblem.title,
      description_text: description || existingProblem.description_text,
      input_format: input_format !== undefined ? input_format : existingProblem.input_format,
      output_format: output_format !== undefined ? output_format : existingProblem.output_format,
      constraints_json: constraints || existingProblem.constraints_json,
      difficulty: difficulty || existingProblem.difficulty,
      time_limit_ms: time_limit_ms || existingProblem.time_limit_ms,
      memory_limit_mb: memory_limit_mb || existingProblem.memory_limit_mb
    };

    const errors = validateProblem(problemData);
    if (errors.length > 0) {
      return res.status(400).json({ error: 'Invalid problem data', errors });
    }

    // Update problem
    const constraintsJson = typeof constraints === 'string'
      ? constraints
      : JSON.stringify(constraints || JSON.parse(existingProblem.constraints_json));

    const result = await req.app.locals.pool.query(
      `UPDATE problems SET
        title = $1,
        description_text = $2,
        input_format = $3,
        output_format = $4,
        constraints_json = $5,
        difficulty = $6,
        time_limit_ms = $7,
        memory_limit_mb = $8
      WHERE id = $9
      RETURNING *`,
      [
        title || existingProblem.title,
        description || existingProblem.description_text,
        input_format !== undefined ? input_format : existingProblem.input_format,
        output_format !== undefined ? output_format : existingProblem.output_format,
        constraintsJson,
        difficulty || existingProblem.difficulty,
        time_limit_ms || existingProblem.time_limit_ms,
        memory_limit_mb || existingProblem.memory_limit_mb,
        problemId
      ]
    );

    const updatedProblem = new Problem(result.rows[0]);

    res.json({
      message: 'Problem updated successfully',
      problem: updatedProblem.toApiResponse()
    });
  } catch (error) {
    console.error('Error updating problem:', error);
    res.status(500).json({ error: 'An error occurred while updating the problem' });
  }
});

/**
 * Delete a problem
 * DELETE /api/v1/problems/:id
 */
router.delete('/:id', authenticateJWT, async (req, res) => {
  try {
    const problemId = req.params.id;

    // Check if problem exists and belongs to the user
    const problemCheck = await req.app.locals.pool.query(
      'SELECT * FROM problems WHERE id = $1',
      [problemId]
    );

    if (problemCheck.rows.length === 0) {
      return res.status(404).json({ error: 'Problem not found' });
    }

    const existingProblem = problemCheck.rows[0];
    if (existingProblem.created_by_user_id !== req.user.id) {
      return res.status(403).json({ error: 'You do not have permission to delete this problem' });
    }

    const client = await req.app.locals.pool.connect();
    try {
      await client.query('BEGIN');

      // Delete test cases first (foreign key constraint)
      await client.query(
        'DELETE FROM test_cases WHERE problem_id = $1',
        [problemId]
      );

      // Delete problem images if any
      await client.query(
        'DELETE FROM problem_images WHERE problem_id = $1',
        [problemId]
      );

      // Delete submissions
      await client.query(
        'DELETE FROM submissions WHERE problem_id = $1',
        [problemId]
      );

      // Delete problem
      await client.query(
        'DELETE FROM problems WHERE id = $1',
        [problemId]
      );

      await client.query('COMMIT');

      res.json({ message: 'Problem deleted successfully' });
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  } catch (error) {
    console.error('Error deleting problem:', error);
    res.status(500).json({ error: 'An error occurred while deleting the problem' });
  }
});

module.exports = router;

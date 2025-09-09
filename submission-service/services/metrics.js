/**
 * Submission metrics service
 * Provides methods for tracking and analyzing submission metrics
 */
const { Pool } = require('pg');

// Get database connection from environment
const pool = new Pool({
  connectionString: process.env.DATABASE_URL
});

/**
 * Track a new submission in metrics
 * @param {number} submission_id - ID of the submission
 * @param {number} problem_id - ID of the problem
 * @param {number} user_id - ID of the user
 * @param {string} language - Programming language used
 * @returns {Promise<boolean>} - Success status
 */
async function trackSubmission(submission_id, problem_id, user_id, language) {
  try {
    // We'll just log the event for now - in a real implementation,
    // this could insert into a metrics table or send to a metrics service
    console.log(`[METRICS] New submission: ${submission_id} | Problem: ${problem_id} | User: ${user_id} | Language: ${language}`);
    return true;
  } catch (error) {
    console.error('Error tracking submission metrics:', error);
    return false;
  }
}

/**
 * Track submission result
 * @param {number} submission_id - ID of the submission
 * @param {string} status - Result status
 * @param {Object} resultDetails - Detailed result information
 * @returns {Promise<boolean>} - Success status
 */
async function trackResult(submission_id, status, resultDetails) {
  try {
    // Log result metrics
    console.log(`[METRICS] Submission result: ${submission_id} | Status: ${status}`);
    
    if (resultDetails) {
      const runtime = resultDetails.runtime_ms;
      const memory = resultDetails.memory_mb;
      console.log(`[METRICS] Performance: ${submission_id} | Runtime: ${runtime}ms | Memory: ${memory}MB`);
    }
    
    return true;
  } catch (error) {
    console.error('Error tracking result metrics:', error);
    return false;
  }
}

/**
 * Get submission metrics for a problem
 * @param {number} problem_id - ID of the problem
 * @returns {Promise<Object>} - Metrics object
 */
async function getProblemMetrics(problem_id) {
  try {
    const query = `
      SELECT 
        COUNT(*) as total_submissions,
        SUM(CASE WHEN status = 'accepted' THEN 1 ELSE 0 END) as accepted_count,
        COUNT(DISTINCT user_id) as unique_users,
        AVG(CASE WHEN status = 'accepted' THEN (result_details_json->>'runtime_ms')::numeric ELSE NULL END) as avg_runtime,
        jsonb_object_agg(language, lang_count) as languages
      FROM 
        submissions s,
        LATERAL (
          SELECT COUNT(*) as lang_count 
          FROM submissions 
          WHERE problem_id = $1 AND language = s.language
        ) lang_counts
      WHERE 
        problem_id = $1
      GROUP BY 
        problem_id;
    `;
    
    const result = await pool.query(query, [problem_id]);
    
    if (result.rows.length === 0) {
      return {
        total_submissions: 0,
        accepted_count: 0,
        acceptance_rate: '0%',
        unique_users: 0,
        avg_runtime: null,
        languages: {}
      };
    }
    
    const metrics = result.rows[0];
    metrics.acceptance_rate = metrics.total_submissions > 0 
      ? `${((metrics.accepted_count / metrics.total_submissions) * 100).toFixed(2)}%`
      : '0%';
      
    return metrics;
  } catch (error) {
    console.error('Error getting problem metrics:', error);
    return null;
  }
}

/**
 * Get overall system metrics
 * @returns {Promise<Object>} - System metrics object
 */
async function getSystemMetrics() {
  try {
    const query = `
      SELECT
        COUNT(*) as total_submissions,
        COUNT(DISTINCT user_id) as active_users,
        COUNT(DISTINCT problem_id) as problems_attempted,
        SUM(CASE WHEN status = 'accepted' THEN 1 ELSE 0 END) as successful_submissions,
        AVG(CASE WHEN status = 'accepted' THEN (result_details_json->>'runtime_ms')::numeric ELSE NULL END) as avg_runtime
      FROM
        submissions
      WHERE
        submitted_at >= NOW() - INTERVAL '24 hours';
    `;
    
    const result = await pool.query(query);
    const metrics = result.rows[0];
    
    // Get language distribution
    const langQuery = `
      SELECT
        language,
        COUNT(*) as count,
        ROUND(COUNT(*)::numeric / (SELECT COUNT(*) FROM submissions WHERE submitted_at >= NOW() - INTERVAL '24 hours') * 100, 2) as percentage
      FROM
        submissions
      WHERE
        submitted_at >= NOW() - INTERVAL '24 hours'
      GROUP BY
        language
      ORDER BY
        count DESC;
    `;
    
    const langResult = await pool.query(langQuery);
    metrics.languages = langResult.rows;
    
    return metrics;
  } catch (error) {
    console.error('Error getting system metrics:', error);
    return null;
  }
}

module.exports = {
  trackSubmission,
  trackResult,
  getProblemMetrics,
  getSystemMetrics
};

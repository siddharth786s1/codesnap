const { isValidLanguage, allowedLanguages } = require('../models/submission');

/**
 * Middleware to validate submission request body
 * @param {Object} req - Express request object
 * @param {Object} res - Express response object
 * @param {Function} next - Express next middleware function
 */
function validateSubmission(req, res, next) {
  const errors = [];
  const { problem_id, language, source_code } = req.body;

  // Validate problem_id
  if (!problem_id) {
    errors.push('problem_id is required');
  } else if (isNaN(parseInt(problem_id)) || parseInt(problem_id) <= 0) {
    errors.push('problem_id must be a positive integer');
  }

  // Validate language
  if (!language) {
    errors.push('language is required');
  } else if (!isValidLanguage(language)) {
    errors.push(`language must be one of: ${allowedLanguages.join(', ')}`);
  }

  // Validate source_code
  if (!source_code) {
    errors.push('source_code is required');
  } else if (source_code.trim() === '') {
    errors.push('source_code cannot be empty');
  } else if (source_code.length > 65535) {
    errors.push('source_code exceeds maximum length (65535 characters)');
  }

  // Return all validation errors at once
  if (errors.length > 0) {
    return res.status(400).json({ 
      error: 'Validation failed', 
      details: errors 
    });
  }

  next();
}

/**
 * Middleware to validate pagination parameters
 * @param {Object} req - Express request object
 * @param {Object} res - Express response object
 * @param {Function} next - Express next middleware function
 */
function validatePaginationParams(req, res, next) {
  const errors = [];
  const { limit, offset } = req.query;
  
  // Validate limit
  if (limit !== undefined) {
    const limitNum = parseInt(limit);
    if (isNaN(limitNum) || limitNum <= 0) {
      errors.push('limit must be a positive integer');
    } else if (limitNum > 100) {
      errors.push('limit cannot exceed 100');
    }
  }
  
  // Validate offset
  if (offset !== undefined) {
    const offsetNum = parseInt(offset);
    if (isNaN(offsetNum) || offsetNum < 0) {
      errors.push('offset must be a non-negative integer');
    }
  }
  
  // Return all validation errors at once
  if (errors.length > 0) {
    return res.status(400).json({ 
      error: 'Validation failed', 
      details: errors 
    });
  }
  
  next();
}

/**
 * Middleware to validate problem_id parameter
 * @param {Object} req - Express request object
 * @param {Object} res - Express response object
 * @param {Function} next - Express next middleware function
 */
function validateProblemId(req, res, next) {
  const { problem_id } = req.query;
  
  if (problem_id !== undefined) {
    const problemIdNum = parseInt(problem_id);
    if (isNaN(problemIdNum) || problemIdNum <= 0) {
      return res.status(400).json({
        error: 'Validation failed',
        details: ['problem_id must be a positive integer']
      });
    }
  }
  
  next();
}

/**
 * Middleware to validate submission ID parameter
 * @param {Object} req - Express request object
 * @param {Object} res - Express response object
 * @param {Function} next - Express next middleware function
 */
function validateSubmissionId(req, res, next) {
  const { id } = req.params;
  
  if (!id) {
    return res.status(400).json({
      error: 'Validation failed',
      details: ['submission id is required']
    });
  }
  
  const submissionId = parseInt(id);
  if (isNaN(submissionId) || submissionId <= 0) {
    return res.status(400).json({
      error: 'Validation failed',
      details: ['submission id must be a positive integer']
    });
  }
  
  next();
}

module.exports = {
  validateSubmission,
  validatePaginationParams,
  validateProblemId,
  validateSubmissionId
};

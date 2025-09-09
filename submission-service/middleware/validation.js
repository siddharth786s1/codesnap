const { isValidLanguage, allowedLanguages } = require('../models/submission');

// Submission validation middleware
function validateSubmission(req, res, next) {
  const { problem_id, language, source_code } = req.body;

  if (!problem_id) {
    return res.status(400).json({ error: 'problem_id is required' });
  }

  if (!language) {
    return res.status(400).json({ error: 'language is required' });
  }

  if (!isValidLanguage(language)) {
    return res.status(400).json({ 
      error: `language must be one of: ${allowedLanguages.join(', ')}` 
    });
  }

  if (!source_code || source_code.trim() === '') {
    return res.status(400).json({ error: 'source_code cannot be empty' });
  }

  next();
}

module.exports = {
  validateSubmission
};

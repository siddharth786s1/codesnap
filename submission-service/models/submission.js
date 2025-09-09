// Submission model represents a code submission in the system
class Submission {
  constructor(data) {
    this.id = data.id;
    this.user_id = data.user_id;
    this.problem_id = data.problem_id;
    this.language = data.language;
    this.source_code = data.source_code;
    this.status = data.status;
    this.result_details_json = data.result_details_json;
    this.submitted_at = data.submitted_at;
  }

  // Get the parsed result details
  getResultDetails() {
    if (this.result_details_json) {
      return typeof this.result_details_json === 'string' 
        ? JSON.parse(this.result_details_json)
        : this.result_details_json;
    }
    return null;
  }

  // Sanitize the submission object for API responses
  sanitize() {
    const sanitized = { ...this };
    // Optionally truncate source code if it's very large
    if (sanitized.source_code && sanitized.source_code.length > 1000) {
      sanitized.source_code = sanitized.source_code.substring(0, 1000) + '... (truncated)';
    }
    return sanitized;
  }
}

// Define allowed languages and validation
const allowedLanguages = ['python', 'cpp', 'java', 'javascript'];

function isValidLanguage(language) {
  return allowedLanguages.includes(language);
}

module.exports = { 
  Submission,
  allowedLanguages,
  isValidLanguage
};

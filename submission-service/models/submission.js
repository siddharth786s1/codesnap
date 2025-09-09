/**
 * Submission model represents a code submission in the system
 */
class Submission {
  /**
   * Create a new Submission instance
   * @param {Object} data - The submission data
   */
  constructor(data) {
    // Required fields
    this.id = data.id;
    this.user_id = data.user_id;
    this.problem_id = data.problem_id;
    this.language = data.language;
    this.source_code = data.source_code;
    this.status = data.status || 'pending';
    
    // Optional fields
    this.result_details_json = data.result_details_json || null;
    this.submitted_at = data.submitted_at || new Date();
    
    // Validate required fields
    this.validate();
  }

  /**
   * Validate submission data
   */
  validate() {
    if (!this.user_id) throw new Error('user_id is required');
    if (!this.problem_id) throw new Error('problem_id is required');
    if (!this.language) throw new Error('language is required');
    if (!isValidLanguage(this.language)) throw new Error(`Invalid language: ${this.language}`);
    if (!this.source_code || this.source_code.trim() === '') throw new Error('source_code cannot be empty');
    if (!isValidStatus(this.status)) throw new Error(`Invalid status: ${this.status}`);
  }

  /**
   * Get the parsed result details
   * @returns {Object|null}
   */
  getResultDetails() {
    if (this.result_details_json) {
      try {
        return typeof this.result_details_json === 'string' 
          ? JSON.parse(this.result_details_json)
          : this.result_details_json;
      } catch (error) {
        console.error('Error parsing result_details_json:', error);
        return null;
      }
    }
    return null;
  }

  /**
   * Check if the submission is in a final state
   * @returns {boolean}
   */
  isFinal() {
    const finalStates = ['accepted', 'wrong_answer', 'tle', 'runtime_error'];
    return finalStates.includes(this.status);
  }

  /**
   * Check if the submission passed all test cases
   * @returns {boolean}
   */
  isPassed() {
    return this.status === 'accepted';
  }

  /**
   * Get submission runtime in milliseconds (if available)
   * @returns {number|null}
   */
  getRuntime() {
    const details = this.getResultDetails();
    return details && details.runtime_ms ? details.runtime_ms : null;
  }
  
  /**
   * Get submission memory usage in MB (if available)
   * @returns {number|null}
   */
  getMemoryUsage() {
    const details = this.getResultDetails();
    return details && details.memory_mb ? details.memory_mb : null;
  }

  /**
   * Sanitize the submission object for API responses
   * @returns {Object}
   */
  sanitize() {
    const sanitized = { 
      id: this.id,
      user_id: this.user_id,
      problem_id: this.problem_id,
      language: this.language,
      status: this.status,
      submitted_at: this.submitted_at
    };
    
    // Include result details if available
    const resultDetails = this.getResultDetails();
    if (resultDetails) {
      sanitized.result = resultDetails;
    }
    
    // Optionally include source code (truncated if very large)
    if (this.source_code) {
      if (this.source_code.length > 1000) {
        sanitized.source_code = this.source_code.substring(0, 1000) + '... (truncated)';
      } else {
        sanitized.source_code = this.source_code;
      }
    }
    
    return sanitized;
  }
  
  /**
   * Convert to database object (for insertion/update)
   * @returns {Object}
   */
  toDbObject() {
    return {
      user_id: this.user_id,
      problem_id: this.problem_id,
      language: this.language,
      source_code: this.source_code,
      status: this.status,
      result_details_json: this.result_details_json ? 
        (typeof this.result_details_json === 'string' ? 
          this.result_details_json : 
          JSON.stringify(this.result_details_json)) : 
        null
    };
  }
}

// Define allowed languages and validation
const allowedLanguages = ['python', 'cpp', 'java', 'javascript'];
const allowedStatuses = ['pending', 'judging', 'accepted', 'wrong_answer', 'tle', 'runtime_error'];

/**
 * Check if language is valid
 * @param {string} language 
 * @returns {boolean}
 */
function isValidLanguage(language) {
  return allowedLanguages.includes(language);
}

/**
 * Check if status is valid
 * @param {string} status 
 * @returns {boolean}
 */
function isValidStatus(status) {
  return allowedStatuses.includes(status);
}

module.exports = { 
  Submission,
  allowedLanguages,
  allowedStatuses,
  isValidLanguage,
  isValidStatus
};

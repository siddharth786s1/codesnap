// Problem model represents a coding problem in the system
class Problem {
  constructor(data) {
    this.id = data.id;
    this.title = data.title;
    this.description_text = data.description_text;
    this.input_format = data.input_format;
    this.output_format = data.output_format;
    this.constraints_json = data.constraints_json;
    this.difficulty = data.difficulty;
    this.time_limit_ms = data.time_limit_ms || 1000;
    this.memory_limit_mb = data.memory_limit_mb || 256;
    this.created_by_user_id = data.created_by_user_id;
    this.created_at = data.created_at;
    this.source_type = data.source_type || 'manual';
  }

  // Get the parsed constraints
  getConstraints() {
    if (this.constraints_json) {
      return typeof this.constraints_json === 'string' 
        ? JSON.parse(this.constraints_json)
        : this.constraints_json;
    }
    return {};
  }

  // Convert to a format suitable for API responses
  toApiResponse() {
    return {
      id: this.id,
      title: this.title,
      description: this.description_text,
      input_format: this.input_format || '',
      output_format: this.output_format || '',
      constraints: this.getConstraints(),
      difficulty: this.difficulty,
      time_limit_ms: this.time_limit_ms,
      memory_limit_mb: this.memory_limit_mb,
      created_by_user_id: this.created_by_user_id,
      created_at: this.created_at,
      source_type: this.source_type
    };
  }
}

// Valid problem difficulties
const validDifficulties = ['easy', 'medium', 'hard'];

// Validate problem data
function validateProblem(problemData) {
  const errors = [];

  if (!problemData.title) {
    errors.push('Title is required');
  }

  if (!problemData.description_text) {
    errors.push('Description is required');
  }

  if (problemData.difficulty && !validDifficulties.includes(problemData.difficulty)) {
    errors.push(`Difficulty must be one of: ${validDifficulties.join(', ')}`);
  }

  if (problemData.time_limit_ms && (isNaN(problemData.time_limit_ms) || problemData.time_limit_ms < 100)) {
    errors.push('Time limit must be a number greater than 100 ms');
  }

  if (problemData.memory_limit_mb && (isNaN(problemData.memory_limit_mb) || problemData.memory_limit_mb < 16)) {
    errors.push('Memory limit must be a number greater than 16 MB');
  }

  return errors;
}

module.exports = {
  Problem,
  validateProblem,
  validDifficulties
};

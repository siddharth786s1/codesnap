const { Problem, validateProblem, validDifficulties } = require('../models/problem');

describe('Problem Model', () => {
  const sampleProblemData = {
    id: 1,
    title: 'Test Problem',
    description_text: 'Test description',
    input_format: 'Test input format',
    output_format: 'Test output format',
    constraints_json: '{"min": 1, "max": 100}',
    difficulty: 'medium',
    time_limit_ms: 2000,
    memory_limit_mb: 512,
    created_by_user_id: 1,
    created_at: '2023-01-01T00:00:00Z',
    source_type: 'manual'
  };

  it('should create a problem object with correct properties', () => {
    const problem = new Problem(sampleProblemData);

    expect(problem.id).toBe(1);
    expect(problem.title).toBe('Test Problem');
    expect(problem.description_text).toBe('Test description');
    expect(problem.input_format).toBe('Test input format');
    expect(problem.output_format).toBe('Test output format');
    expect(problem.constraints_json).toBe('{"min": 1, "max": 100}');
    expect(problem.difficulty).toBe('medium');
    expect(problem.time_limit_ms).toBe(2000);
    expect(problem.memory_limit_mb).toBe(512);
    expect(problem.created_by_user_id).toBe(1);
    expect(problem.created_at).toBe('2023-01-01T00:00:00Z');
    expect(problem.source_type).toBe('manual');
  });

  it('should use default values when not provided', () => {
    const minimalData = {
      id: 2,
      title: 'Minimal Problem',
      description_text: 'Description'
    };

    const problem = new Problem(minimalData);
    
    expect(problem.time_limit_ms).toBe(1000); // Default
    expect(problem.memory_limit_mb).toBe(256); // Default
    expect(problem.source_type).toBe('manual'); // Default
  });

  it('should parse constraints JSON correctly', () => {
    const problem = new Problem(sampleProblemData);
    const constraints = problem.getConstraints();

    expect(constraints).toEqual({ min: 1, max: 100 });
  });

  it('should handle object constraints directly', () => {
    const data = { ...sampleProblemData };
    data.constraints_json = { min: 1, max: 100 };

    const problem = new Problem(data);
    const constraints = problem.getConstraints();

    expect(constraints).toEqual({ min: 1, max: 100 });
  });

  it('should return empty object for missing constraints', () => {
    const data = { ...sampleProblemData };
    data.constraints_json = null;

    const problem = new Problem(data);
    const constraints = problem.getConstraints();

    expect(constraints).toEqual({});
  });

  it('should format data for API response correctly', () => {
    const problem = new Problem(sampleProblemData);
    const apiResponse = problem.toApiResponse();

    expect(apiResponse).toEqual({
      id: 1,
      title: 'Test Problem',
      description: 'Test description',
      input_format: 'Test input format',
      output_format: 'Test output format',
      constraints: { min: 1, max: 100 },
      difficulty: 'medium',
      time_limit_ms: 2000,
      memory_limit_mb: 512,
      created_by_user_id: 1,
      created_at: '2023-01-01T00:00:00Z',
      source_type: 'manual'
    });
  });

  it('should handle empty input/output format in API response', () => {
    const data = { ...sampleProblemData };
    data.input_format = null;
    data.output_format = null;

    const problem = new Problem(data);
    const apiResponse = problem.toApiResponse();

    expect(apiResponse.input_format).toBe('');
    expect(apiResponse.output_format).toBe('');
  });
});

describe('Problem Validation', () => {
  const validProblem = {
    title: 'Test Problem',
    description_text: 'Test description',
    difficulty: 'medium',
    time_limit_ms: 2000,
    memory_limit_mb: 512
  };

  it('should validate a valid problem with no errors', () => {
    const errors = validateProblem(validProblem);
    expect(errors).toEqual([]);
  });

  it('should require a title', () => {
    const invalidProblem = { ...validProblem };
    invalidProblem.title = '';

    const errors = validateProblem(invalidProblem);
    expect(errors).toContain('Title is required');
  });

  it('should require a description', () => {
    const invalidProblem = { ...validProblem };
    invalidProblem.description_text = '';

    const errors = validateProblem(invalidProblem);
    expect(errors).toContain('Description is required');
  });

  it('should validate difficulty values', () => {
    const invalidProblem = { ...validProblem };
    invalidProblem.difficulty = 'invalid';

    const errors = validateProblem(invalidProblem);
    expect(errors).toContain(`Difficulty must be one of: ${validDifficulties.join(', ')}`);
  });

  it('should validate time limit', () => {
    const invalidProblem = { ...validProblem };
    invalidProblem.time_limit_ms = 50; // too low

    const errors = validateProblem(invalidProblem);
    expect(errors).toContain('Time limit must be a number greater than 100 ms');
  });

  it('should validate memory limit', () => {
    const invalidProblem = { ...validProblem };
    invalidProblem.memory_limit_mb = 8; // too low

    const errors = validateProblem(invalidProblem);
    expect(errors).toContain('Memory limit must be a number greater than 16 MB');
  });

  it('should handle NaN values for numeric fields', () => {
    const invalidProblem = { ...validProblem };
    invalidProblem.time_limit_ms = 'not a number';

    const errors = validateProblem(invalidProblem);
    expect(errors).toContain('Time limit must be a number greater than 100 ms');
  });
});

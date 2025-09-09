const request = require('supertest');
const express = require('express');
const jwt = require('jsonwebtoken');
const problemsRoutes = require('../routes/problems');
const { JWT_SECRET } = require('../middleware/auth');

// Mock database pool
const mockPool = {
  query: jest.fn(),
  connect: jest.fn()
};

// Mock client for transaction tests
const mockClient = {
  query: jest.fn(),
  release: jest.fn(),
  query: jest.fn()
};

// Setup express app for testing
const app = express();
app.use(express.json());
app.locals.pool = mockPool;
app.use('/api/v1/problems', problemsRoutes);

describe('Problems Routes', () => {
  let validToken;

  beforeEach(() => {
    jest.clearAllMocks();
    
    // Reset mock client behavior
    mockClient.query.mockReset();
    mockClient.release.mockReset();
    
    // Create a valid token for testing
    validToken = jwt.sign(
      { id: 1, username: 'testuser' },
      JWT_SECRET,
      { expiresIn: '1h' }
    );

    // Default mock for pool.connect()
    mockPool.connect.mockResolvedValue(mockClient);
    
    // Default transaction behavior
    mockClient.query.mockImplementation((query) => {
      if (query === 'BEGIN') return Promise.resolve();
      if (query === 'COMMIT') return Promise.resolve();
      if (query === 'ROLLBACK') return Promise.resolve();
      return Promise.resolve({ rows: [] });
    });
  });

  describe('GET /api/v1/problems', () => {
    it('should return a list of problems', async () => {
      const mockProblems = [
        {
          id: 1,
          title: 'Test Problem 1',
          description_text: 'Test description 1',
          input_format: 'Test input format 1',
          output_format: 'Test output format 1',
          constraints_json: '{"min": 1, "max": 100}',
          difficulty: 'easy',
          time_limit_ms: 1000,
          memory_limit_mb: 256,
          created_by_user_id: 1,
          created_at: '2023-01-01T00:00:00Z',
          created_by_username: 'testuser',
          test_case_count: '2'
        },
        {
          id: 2,
          title: 'Test Problem 2',
          description_text: 'Test description 2',
          input_format: 'Test input format 2',
          output_format: 'Test output format 2',
          constraints_json: '{"min": 10, "max": 200}',
          difficulty: 'medium',
          time_limit_ms: 2000,
          memory_limit_mb: 512,
          created_by_user_id: 1,
          created_at: '2023-01-02T00:00:00Z',
          created_by_username: 'testuser',
          test_case_count: '3'
        }
      ];

      // Mock database query for problems
      mockPool.query.mockImplementation((query) => {
        if (query.includes('COUNT(*)')) {
          return Promise.resolve({ rows: [{ count: '10' }] });
        } else {
          return Promise.resolve({ rows: mockProblems });
        }
      });

      const response = await request(app).get('/api/v1/problems');

      expect(response.statusCode).toBe(200);
      expect(response.body).toHaveProperty('problems');
      expect(response.body).toHaveProperty('pagination');
      expect(response.body.problems).toHaveLength(2);
      expect(response.body.problems[0]).toHaveProperty('id', 1);
      expect(response.body.problems[0]).toHaveProperty('title', 'Test Problem 1');
      expect(response.body.pagination).toHaveProperty('total', 10);
    });

    it('should filter problems by difficulty', async () => {
      // Mock database query for filtered problems
      mockPool.query.mockImplementation((query, params) => {
        if (query.includes('COUNT(*)')) {
          return Promise.resolve({ rows: [{ count: '5' }] });
        } else {
          expect(params).toContain('medium'); // Check that the filter is applied
          return Promise.resolve({ 
            rows: [
              {
                id: 2,
                title: 'Test Problem 2',
                description_text: 'Test description 2',
                difficulty: 'medium',
                constraints_json: '{}',
                test_case_count: '3'
              }
            ] 
          });
        }
      });

      const response = await request(app)
        .get('/api/v1/problems')
        .query({ difficulty: 'medium' });

      expect(response.statusCode).toBe(200);
      expect(response.body.problems).toHaveLength(1);
      expect(response.body.problems[0]).toHaveProperty('difficulty', 'medium');
    });

    it('should handle pagination parameters', async () => {
      // Mock database query with pagination
      mockPool.query.mockImplementation((query, params) => {
        if (query.includes('COUNT(*)')) {
          return Promise.resolve({ rows: [{ count: '20' }] });
        } else {
          expect(params).toContain(5); // limit
          expect(params).toContain(10); // offset
          return Promise.resolve({ rows: [] });
        }
      });

      const response = await request(app)
        .get('/api/v1/problems')
        .query({ limit: 5, offset: 10 });

      expect(response.statusCode).toBe(200);
      expect(response.body.pagination).toHaveProperty('limit', 5);
      expect(response.body.pagination).toHaveProperty('offset', 10);
      expect(response.body.pagination).toHaveProperty('page', 3); // 10/5 + 1 = 3
    });

    it('should handle database errors', async () => {
      // Mock database query throwing error
      mockPool.query.mockImplementationOnce(() => {
        throw new Error('Database error');
      });

      const response = await request(app).get('/api/v1/problems');

      expect(response.statusCode).toBe(500);
      expect(response.body).toHaveProperty('error', 'An error occurred while retrieving problems');
    });
  });

  describe('GET /api/v1/problems/:id', () => {
    it('should return a specific problem by ID', async () => {
      const mockProblem = {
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
        source_type: 'manual',
        created_by_username: 'testuser'
      };

      const mockTestCases = [
        {
          id: 1,
          input_data: 'test input 1',
          expected_output: 'test output 1'
        },
        {
          id: 2,
          input_data: 'test input 2',
          expected_output: 'test output 2'
        }
      ];

      // Mock database query for problem details
      mockPool.query.mockImplementationOnce(() => {
        return Promise.resolve({ rows: [mockProblem] });
      });

      // Mock database query for test cases
      mockPool.query.mockImplementationOnce(() => {
        return Promise.resolve({ rows: mockTestCases });
      });

      const response = await request(app).get('/api/v1/problems/1');

      expect(response.statusCode).toBe(200);
      expect(response.body).toHaveProperty('id', 1);
      expect(response.body).toHaveProperty('title', 'Test Problem');
      expect(response.body).toHaveProperty('sample_test_cases');
      expect(response.body.sample_test_cases).toHaveLength(2);
    });

    it('should return 404 when problem is not found', async () => {
      // Mock database query returning empty result
      mockPool.query.mockImplementationOnce(() => {
        return Promise.resolve({ rows: [] });
      });

      const response = await request(app).get('/api/v1/problems/999');

      expect(response.statusCode).toBe(404);
      expect(response.body).toHaveProperty('error', 'Problem not found');
    });

    it('should handle database errors', async () => {
      // Mock database query throwing error
      mockPool.query.mockImplementationOnce(() => {
        throw new Error('Database error');
      });

      const response = await request(app).get('/api/v1/problems/1');

      expect(response.statusCode).toBe(500);
      expect(response.body).toHaveProperty('error', 'An error occurred while retrieving the problem');
    });
  });

  describe('POST /api/v1/problems', () => {
    it('should create a new problem with valid data', async () => {
      const newProblem = {
        title: 'New Problem',
        description: 'New description',
        input_format: 'New input format',
        output_format: 'New output format',
        constraints: { min: 1, max: 100 },
        difficulty: 'medium',
        time_limit_ms: 2000,
        memory_limit_mb: 512,
        sample_test_cases: [
          { input: 'test input', output: 'test output' }
        ]
      };

      // Mock client query for inserting problem
      mockClient.query.mockImplementation((query, params) => {
        if (query.includes('INSERT INTO problems')) {
          return Promise.resolve({
            rows: [{
              id: 3,
              title: newProblem.title,
              description_text: newProblem.description,
              input_format: newProblem.input_format,
              output_format: newProblem.output_format,
              constraints_json: JSON.stringify(newProblem.constraints),
              difficulty: newProblem.difficulty,
              time_limit_ms: newProblem.time_limit_ms,
              memory_limit_mb: newProblem.memory_limit_mb,
              created_by_user_id: 1,
              created_at: '2023-01-03T00:00:00Z',
              source_type: 'manual'
            }]
          });
        }
        return Promise.resolve();
      });

      const response = await request(app)
        .post('/api/v1/problems')
        .set('Authorization', `Bearer ${validToken}`)
        .send(newProblem);

      expect(response.statusCode).toBe(201);
      expect(response.body).toHaveProperty('message', 'Problem created successfully');
      expect(response.body).toHaveProperty('problem');
      expect(response.body.problem).toHaveProperty('title', 'New Problem');
    });

    it('should return 400 with invalid problem data', async () => {
      const invalidProblem = {
        // Missing title and description
        difficulty: 'invalid', // Invalid difficulty
        time_limit_ms: 50, // Too low
        memory_limit_mb: 8 // Too low
      };

      const response = await request(app)
        .post('/api/v1/problems')
        .set('Authorization', `Bearer ${validToken}`)
        .send(invalidProblem);

      expect(response.statusCode).toBe(400);
      expect(response.body).toHaveProperty('error', 'Invalid problem data');
      expect(response.body).toHaveProperty('errors');
      expect(response.body.errors.length).toBeGreaterThan(0);
    });

    it('should return 401 when not authenticated', async () => {
      const response = await request(app)
        .post('/api/v1/problems')
        .send({ title: 'Test', description: 'Test' });

      expect(response.statusCode).toBe(401);
    });

    it('should handle database errors and rollback transaction', async () => {
      // Mock client query throwing error
      mockClient.query.mockImplementationOnce(() => Promise.resolve())  // BEGIN
        .mockImplementationOnce(() => {
          throw new Error('Database error');  // Problem insert fails
        });

      const response = await request(app)
        .post('/api/v1/problems')
        .set('Authorization', `Bearer ${validToken}`)
        .send({
          title: 'Test Problem',
          description: 'Test description',
          difficulty: 'medium'
        });

      expect(response.statusCode).toBe(500);
      expect(response.body).toHaveProperty('error', 'An error occurred while creating the problem');
      // Verify rollback was called
      expect(mockClient.query).toHaveBeenCalledWith('ROLLBACK');
    });
  });
});

const request = require('supertest');
const jwt = require('jsonwebtoken');
const { Pool } = require('pg');
const server = require('../server');

// Mock database connection
jest.mock('pg', () => {
  const mPool = {
    query: jest.fn(),
    connect: jest.fn(() => ({
      query: jest.fn(),
      release: jest.fn()
    }))
  };
  return { Pool: jest.fn(() => mPool) };
});

// Mock RabbitMQ service
jest.mock('../services/queue', () => ({
  connect: jest.fn(() => Promise.resolve()),
  publishSubmission: jest.fn(() => Promise.resolve())
}));

const pool = new Pool();
server.locals.pool = pool;

describe('Submission Service API', () => {
  let authToken;
  
  beforeEach(() => {
    // Create a test JWT token
    authToken = jwt.sign({ id: 1, username: 'testuser' }, process.env.JWT_SECRET);
    
    // Clear all mocks before each test
    jest.clearAllMocks();
  });
  
  describe('GET /health', () => {
    it('should return 200 OK with status information', async () => {
      const res = await request(server).get('/health');
      
      expect(res.statusCode).toEqual(200);
      expect(res.body).toHaveProperty('status');
      expect(res.body.status).toEqual('ok');
      expect(res.body).toHaveProperty('timestamp');
    });
  });
  
  describe('POST /api/v1/submissions', () => {
    it('should return 401 if not authenticated', async () => {
      const res = await request(server)
        .post('/api/v1/submissions')
        .send({
          problem_id: 1,
          language: 'python',
          code: 'print("Hello, World!")'
        });
      
      expect(res.statusCode).toEqual(401);
      expect(res.body).toHaveProperty('error');
    });
    
    it('should return 400 if request body is invalid', async () => {
      const res = await request(server)
        .post('/api/v1/submissions')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          // Missing required fields
          language: 'python'
        });
      
      expect(res.statusCode).toEqual(400);
      expect(res.body).toHaveProperty('error');
    });
    
    it('should create a submission and return 201 if request is valid', async () => {
      // Mock the database response for a successful submission
      pool.query.mockImplementationOnce(() => ({
        rows: [{ id: 1 }],
        rowCount: 1
      }));
      
      const res = await request(server)
        .post('/api/v1/submissions')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          problem_id: 1,
          language: 'python',
          code: 'print("Hello, World!")'
        });
      
      expect(res.statusCode).toEqual(201);
      expect(res.body).toHaveProperty('id');
      expect(res.body).toHaveProperty('message');
      expect(pool.query).toHaveBeenCalled();
    });
  });
  
  describe('GET /api/v1/submissions/:id', () => {
    it('should return 404 if submission is not found', async () => {
      // Mock the database response for a non-existent submission
      pool.query.mockImplementationOnce(() => ({
        rows: [],
        rowCount: 0
      }));
      
      const res = await request(server)
        .get('/api/v1/submissions/999')
        .set('Authorization', `Bearer ${authToken}`);
      
      expect(res.statusCode).toEqual(404);
      expect(res.body).toHaveProperty('error');
    });
    
    it('should return submission details if found', async () => {
      // Mock the database response for an existing submission
      pool.query.mockImplementationOnce(() => ({
        rows: [{
          id: 1,
          problem_id: 1,
          user_id: 1,
          language: 'python',
          code: 'print("Hello, World!")',
          status: 'completed',
          result: 'accepted',
          execution_time: 100,
          memory_used: 10,
          created_at: new Date().toISOString()
        }],
        rowCount: 1
      }));
      
      const res = await request(server)
        .get('/api/v1/submissions/1')
        .set('Authorization', `Bearer ${authToken}`);
      
      expect(res.statusCode).toEqual(200);
      expect(res.body).toHaveProperty('id');
      expect(res.body).toHaveProperty('problem_id');
      expect(res.body).toHaveProperty('status');
    });
  });
});

const request = require('supertest');
const express = require('express');
const bcrypt = require('bcryptjs');
const authRoutes = require('../routes/auth');
const { JWT_SECRET } = require('../middleware/auth');
const jwt = require('jsonwebtoken');

// Mock database pool
const mockPool = {
  query: jest.fn()
};

// Setup express app for testing
const app = express();
app.use(express.json());
app.locals.pool = mockPool;
app.use('/auth', authRoutes);

describe('Authentication Routes', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('POST /auth/register', () => {
    it('should register a new user and return a token', async () => {
      // Mock bcrypt functionality
      jest.spyOn(bcrypt, 'genSalt').mockResolvedValue('mocksalt');
      jest.spyOn(bcrypt, 'hash').mockResolvedValue('hashedpassword');
      
      // Mock database query for checking if user exists
      mockPool.query.mockImplementationOnce(() => {
        return { rows: [] }; // No existing user
      });

      // Mock database query for inserting new user
      mockPool.query.mockImplementationOnce(() => {
        return {
          rows: [{
            id: 1,
            username: 'testuser',
            email: 'test@example.com'
          }]
        };
      });

      const response = await request(app)
        .post('/auth/register')
        .send({
          username: 'testuser',
          email: 'test@example.com',
          password: 'password123'
        });

      expect(response.statusCode).toBe(201);
      expect(response.body).toHaveProperty('token');
      expect(response.body).toHaveProperty('user');
      expect(response.body.user).toHaveProperty('id', 1);
      expect(response.body.user).toHaveProperty('username', 'testuser');
      
      // Verify token
      const decoded = jwt.verify(response.body.token, JWT_SECRET);
      expect(decoded).toHaveProperty('id', 1);
      expect(decoded).toHaveProperty('username', 'testuser');
    });

    it('should return 400 when fields are missing', async () => {
      const response = await request(app)
        .post('/auth/register')
        .send({
          username: 'testuser'
          // Missing email and password
        });

      expect(response.statusCode).toBe(400);
      expect(response.body).toHaveProperty('error', 'All fields are required');
    });

    it('should return 409 when username already exists', async () => {
      // Mock database query showing the user already exists
      mockPool.query.mockImplementationOnce(() => {
        return {
          rows: [{
            id: 1,
            username: 'testuser',
            email: 'existing@example.com'
          }]
        };
      });

      const response = await request(app)
        .post('/auth/register')
        .send({
          username: 'testuser',
          email: 'test@example.com',
          password: 'password123'
        });

      expect(response.statusCode).toBe(409);
      expect(response.body).toHaveProperty('error', 'Username or email already exists');
    });

    it('should return 500 on server error', async () => {
      // Mock database query throwing an error
      mockPool.query.mockImplementationOnce(() => {
        throw new Error('Database error');
      });

      const response = await request(app)
        .post('/auth/register')
        .send({
          username: 'testuser',
          email: 'test@example.com',
          password: 'password123'
        });

      expect(response.statusCode).toBe(500);
      expect(response.body).toHaveProperty('error', 'Server error during registration');
    });
  });

  describe('POST /auth/login', () => {
    it('should login a user and return a token', async () => {
      // Mock database query finding the user
      mockPool.query.mockImplementationOnce(() => {
        return {
          rows: [{
            id: 1,
            username: 'testuser',
            email: 'test@example.com',
            password_hash: 'hashedpassword'
          }]
        };
      });

      // Mock bcrypt compare
      jest.spyOn(bcrypt, 'compare').mockResolvedValue(true);

      const response = await request(app)
        .post('/auth/login')
        .send({
          username: 'testuser',
          password: 'password123'
        });

      expect(response.statusCode).toBe(200);
      expect(response.body).toHaveProperty('token');
      expect(response.body).toHaveProperty('user');
      expect(response.body.user).toHaveProperty('id', 1);
      expect(response.body.user).toHaveProperty('username', 'testuser');
      
      // Verify token
      const decoded = jwt.verify(response.body.token, JWT_SECRET);
      expect(decoded).toHaveProperty('id', 1);
      expect(decoded).toHaveProperty('username', 'testuser');
    });

    it('should return 400 when fields are missing', async () => {
      const response = await request(app)
        .post('/auth/login')
        .send({
          username: 'testuser'
          // Missing password
        });

      expect(response.statusCode).toBe(400);
      expect(response.body).toHaveProperty('error', 'Username and password are required');
    });

    it('should return 401 when user is not found', async () => {
      // Mock database query not finding the user
      mockPool.query.mockImplementationOnce(() => {
        return { rows: [] };
      });

      const response = await request(app)
        .post('/auth/login')
        .send({
          username: 'nonexistent',
          password: 'password123'
        });

      expect(response.statusCode).toBe(401);
      expect(response.body).toHaveProperty('error', 'Invalid credentials');
    });

    it('should return 401 when password is incorrect', async () => {
      // Mock database query finding the user
      mockPool.query.mockImplementationOnce(() => {
        return {
          rows: [{
            id: 1,
            username: 'testuser',
            email: 'test@example.com',
            password_hash: 'hashedpassword'
          }]
        };
      });

      // Mock bcrypt compare returning false for wrong password
      jest.spyOn(bcrypt, 'compare').mockResolvedValue(false);

      const response = await request(app)
        .post('/auth/login')
        .send({
          username: 'testuser',
          password: 'wrongpassword'
        });

      expect(response.statusCode).toBe(401);
      expect(response.body).toHaveProperty('error', 'Invalid credentials');
    });

    it('should return 500 on server error', async () => {
      // Mock database query throwing an error
      mockPool.query.mockImplementationOnce(() => {
        throw new Error('Database error');
      });

      const response = await request(app)
        .post('/auth/login')
        .send({
          username: 'testuser',
          password: 'password123'
        });

      expect(response.statusCode).toBe(500);
      expect(response.body).toHaveProperty('error', 'Server error during login');
    });
  });
});

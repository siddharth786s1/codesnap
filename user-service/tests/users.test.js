const request = require('supertest');
const express = require('express');
const jwt = require('jsonwebtoken');
const usersRoutes = require('../routes/users');
const { JWT_SECRET } = require('../middleware/auth');

// Mock database pool
const mockPool = {
  query: jest.fn()
};

// Setup express app for testing
const app = express();
app.use(express.json());
app.locals.pool = mockPool;
app.use('/users', usersRoutes);

describe('User Routes', () => {
  let validToken;

  beforeEach(() => {
    jest.clearAllMocks();
    
    // Create a valid token for testing
    validToken = jwt.sign(
      { id: 1, username: 'testuser' },
      JWT_SECRET,
      { expiresIn: '1h' }
    );
  });

  describe('GET /users/profile', () => {
    it('should return the user profile with valid token', async () => {
      // Mock database query returning user profile
      mockPool.query.mockImplementationOnce(() => {
        return {
          rows: [{
            id: 1,
            username: 'testuser',
            email: 'test@example.com',
            created_at: '2023-01-01T00:00:00Z'
          }]
        };
      });

      const response = await request(app)
        .get('/users/profile')
        .set('Authorization', `Bearer ${validToken}`);

      expect(response.statusCode).toBe(200);
      expect(response.body).toHaveProperty('id', 1);
      expect(response.body).toHaveProperty('username', 'testuser');
      expect(response.body).toHaveProperty('email', 'test@example.com');
    });

    it('should return 401 with no token', async () => {
      const response = await request(app)
        .get('/users/profile');

      expect(response.statusCode).toBe(401);
      expect(response.body).toHaveProperty('error', 'No authentication token provided');
    });

    it('should return 403 with invalid token', async () => {
      const response = await request(app)
        .get('/users/profile')
        .set('Authorization', 'Bearer invalidtoken');

      expect(response.statusCode).toBe(403);
      expect(response.body).toHaveProperty('error', 'Invalid or expired token');
    });

    it('should return 404 when user not found', async () => {
      // Mock database query not finding the user
      mockPool.query.mockImplementationOnce(() => {
        return { rows: [] };
      });

      const response = await request(app)
        .get('/users/profile')
        .set('Authorization', `Bearer ${validToken}`);

      expect(response.statusCode).toBe(404);
      expect(response.body).toHaveProperty('error', 'User not found');
    });

    it('should return 500 on server error', async () => {
      // Mock database query throwing an error
      mockPool.query.mockImplementationOnce(() => {
        throw new Error('Database error');
      });

      const response = await request(app)
        .get('/users/profile')
        .set('Authorization', `Bearer ${validToken}`);

      expect(response.statusCode).toBe(500);
      expect(response.body).toHaveProperty('error', 'Server error while getting profile');
    });
  });

  describe('PUT /users/profile', () => {
    it('should update the user email', async () => {
      // Mock database query for checking if email is in use
      mockPool.query.mockImplementationOnce(() => {
        return { rows: [] }; // No user with this email
      });

      // Mock database query for updating the user
      mockPool.query.mockImplementationOnce(() => {
        return { rowCount: 1 }; // User updated
      });

      // Mock database query for getting updated user
      mockPool.query.mockImplementationOnce(() => {
        return {
          rows: [{
            id: 1,
            username: 'testuser',
            email: 'newemail@example.com',
            created_at: '2023-01-01T00:00:00Z'
          }]
        };
      });

      const response = await request(app)
        .put('/users/profile')
        .set('Authorization', `Bearer ${validToken}`)
        .send({
          email: 'newemail@example.com'
        });

      expect(response.statusCode).toBe(200);
      expect(response.body).toHaveProperty('message', 'Profile updated successfully');
      expect(response.body).toHaveProperty('user');
      expect(response.body.user).toHaveProperty('email', 'newemail@example.com');
    });

    it('should return 409 when email is already in use', async () => {
      // Mock database query finding another user with the same email
      mockPool.query.mockImplementationOnce(() => {
        return {
          rows: [{
            id: 2, // Different user ID
            email: 'existing@example.com'
          }]
        };
      });

      const response = await request(app)
        .put('/users/profile')
        .set('Authorization', `Bearer ${validToken}`)
        .send({
          email: 'existing@example.com'
        });

      expect(response.statusCode).toBe(409);
      expect(response.body).toHaveProperty('error', 'Email is already in use');
    });

    it('should return 500 on server error', async () => {
      // Mock database query throwing an error
      mockPool.query.mockImplementationOnce(() => {
        throw new Error('Database error');
      });

      const response = await request(app)
        .put('/users/profile')
        .set('Authorization', `Bearer ${validToken}`)
        .send({
          email: 'newemail@example.com'
        });

      expect(response.statusCode).toBe(500);
      expect(response.body).toHaveProperty('error', 'Server error while updating profile');
    });
  });
});

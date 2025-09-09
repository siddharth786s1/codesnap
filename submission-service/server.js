// Load environment variables
require('dotenv').config();

const express = require('express');
const bodyParser = require('body-parser');
const { Pool } = require('pg');
const cors = require('cors');
const helmet = require('helmet');

// Import modules
const submissionsRoutes = require('./routes/submissions');
const queueService = require('./services/queue');

// Initialize Express app
const app = express();
const port = process.env.PORT || 3002;

// Middleware for security
app.use(helmet());
app.use(cors());
app.use(bodyParser.json({ limit: '1mb' })); // Increase limit for larger code submissions

// Database connection pool
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  max: 20,               // Maximum number of clients in the pool
  idleTimeoutMillis: 30000, // How long a client is allowed to remain idle before being closed
  connectionTimeoutMillis: 2000, // How long to wait for a connection
});

// Make the pool available to routes
app.locals.pool = pool;

// API version prefix
const API_PREFIX = '/api/v1';

// Register routes
app.use(`${API_PREFIX}/submissions`, submissionsRoutes);

// Health check endpoint
app.get('/health', async (req, res) => {
  try {
    // Check database connection
    await pool.query('SELECT 1');
    
    // Check queue connection
    const queueStatus = queueService.isConnected() ? 'connected' : 'disconnected';
    
    res.json({ 
      status: 'healthy',
      database: 'connected',
      queue: queueStatus,
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    res.status(500).json({ 
      status: 'unhealthy',
      error: error.message
    });
  }
});

// API documentation endpoint
app.get(`${API_PREFIX}/docs`, (req, res) => {
  res.json({
    service: 'CodeSnap Submission Service',
    version: '1.0.0',
    endpoints: [
      {
        path: `${API_PREFIX}/submissions/submit`,
        method: 'POST',
        description: 'Submit code for evaluation',
        auth: 'JWT Required',
        body: {
          problem_id: 'number (required)',
          language: 'string (required)',
          source_code: 'string (required)'
        }
      },
      {
        path: `${API_PREFIX}/submissions/:id`,
        method: 'GET',
        description: 'Get submission details',
        auth: 'JWT Required',
        params: {
          id: 'number (submission id)'
        }
      },
      {
        path: `${API_PREFIX}/submissions`,
        method: 'GET',
        description: 'List user submissions',
        auth: 'JWT Required',
        query: {
          problem_id: 'number (optional)',
          limit: 'number (default: 10)',
          offset: 'number (default: 0)'
        }
      }
    ]
  });
});

// Generic 404 handler
app.use((req, res) => {
  res.status(404).json({ error: 'Endpoint not found' });
});

// Error handling middleware
app.use((err, req, res, next) => {
  console.error('Unhandled error:', err);
  res.status(500).json({ 
    error: 'Internal server error',
    message: process.env.NODE_ENV === 'development' ? err.message : undefined 
  });
});

// Export the app for testing purposes
module.exports = app;

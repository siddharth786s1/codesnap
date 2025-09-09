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
app.use(bodyParser.json());

// Database connection
const pool = new Pool({
  connectionString: process.env.DATABASE_URL || 'postgres://codesnap:codesnap@postgres:5432/codesnap'
});

// Make the pool available to routes
app.locals.pool = pool;

// Register routes
app.use('/api/v1/submissions', submissionsRoutes);

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({ status: 'ok' });
});

// Error handling middleware
app.use((err, req, res, next) => {
  console.error('Unhandled error:', err);
  res.status(500).json({ 
    error: 'Internal server error',
    message: process.env.NODE_ENV === 'development' ? err.message : undefined 
  });
});

// Connect to services and start server
async function startServer() {
  try {
    // Connect to RabbitMQ
    await queueService.connect();
    
    // Verify database connection
    await pool.query('SELECT NOW()');
    console.log('Successfully connected to PostgreSQL database');
    
    // Start the server
    app.listen(port, () => {
      console.log(`Submission service listening on port ${port}`);
      console.log(`Environment: ${process.env.NODE_ENV || 'development'}`);
    });
    
    // Handle graceful shutdown
    process.on('SIGTERM', async () => {
      console.log('SIGTERM received, shutting down gracefully');
      await queueService.closeConnection();
      await pool.end();
      process.exit(0);
    });
    
  } catch (error) {
    console.error('Failed to start server:', error);
    process.exit(1);
  }
}

// Start the server
startServer();

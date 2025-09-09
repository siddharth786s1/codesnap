// Load environment variables
require('dotenv').config();

const express = require('express');
const bodyParser = require('body-parser');
const { Pool } = require('pg');
const cors = require('cors');
const helmet = require('helmet');
const path = require('path');
const fs = require('fs');

// Import routes
const problemRoutes = require('./routes/problems');
const imageRoutes = require('./routes/images');

// Initialize Express app
const app = express();
const port = process.env.PORT || 3004;

// Create upload directory if it doesn't exist
const uploadDir = process.env.UPLOAD_DIR || path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

// Middleware for security
app.use(helmet());
app.use(cors());
app.use(bodyParser.json({ limit: '50mb' }));
app.use(bodyParser.urlencoded({ extended: true, limit: '50mb' }));

// Serve uploaded files statically (for development only)
if (process.env.NODE_ENV === 'development') {
  app.use('/uploads', express.static(uploadDir));
}

// Database connection
const pool = new Pool({
  connectionString: process.env.DATABASE_URL || 'postgres://codesnap:codesnap@postgres:5432/codesnap'
});

// Make the pool available to routes
app.locals.pool = pool;

// Register routes
app.use('/api/v1/problems', problemRoutes);
app.use('/api/v1/images', imageRoutes);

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

// Verify database connection on startup
async function verifyDatabaseConnection() {
  try {
    await pool.query('SELECT NOW()');
    console.log('Successfully connected to PostgreSQL database');
  } catch (err) {
    console.error('Database connection error:', err);
    process.exit(1);
  }
}

// Start the server
verifyDatabaseConnection().then(() => {
  app.listen(port, () => {
    console.log(`Problem service listening on port ${port}`);
    console.log(`Environment: ${process.env.NODE_ENV || 'development'}`);
  });
});

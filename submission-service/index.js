// Load the server module
const app = require('./server');
const queueService = require('./services/queue');
const port = process.env.PORT || 3002;

// Connect to services and start server
async function startServer() {
  try {
    // Connect to RabbitMQ
    await queueService.connect();
    
    // Verify database connection
    await app.locals.pool.query('SELECT NOW()');
    console.log('✅ Successfully connected to PostgreSQL database');
    
    // Start the server
    app.listen(port, () => {
      console.log(`🚀 Submission service listening on port ${port}`);
      console.log(`🔧 Environment: ${process.env.NODE_ENV || 'development'}`);
    });
    
    // Handle graceful shutdown
    process.on('SIGTERM', async () => {
      console.log('👋 SIGTERM received, shutting down gracefully');
      await queueService.closeConnection();
      await app.locals.pool.end();
      process.exit(0);
    });

    process.on('SIGINT', async () => {
      console.log('👋 SIGINT received, shutting down gracefully');
      await queueService.closeConnection();
      await app.locals.pool.end();
      process.exit(0);
    });
    
  } catch (error) {
    console.error('❌ Failed to start server:', error);
    process.exit(1);
  }
}

// Start the server
startServer();

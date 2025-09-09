const amqp = require('amqplib');

// Queue configuration
const QUEUE_NAME = 'submissions_queue';
const MAX_RETRIES = 5;
const RETRY_DELAY = 3000; // 3 seconds

let channel;
let connection;
let connected = false;
let retryCount = 0;

/**
 * Connect to RabbitMQ with retry logic
 * @returns {Promise<{connection: *, channel: *}>}
 */
async function connect() {
  try {
    connection = await amqp.connect(process.env.RABBITMQ_URL || 'amqp://guest:guest@rabbitmq:5672');
    channel = await connection.createChannel();
    
    // Create durable queue that will survive broker restarts
    await channel.assertQueue(QUEUE_NAME, { 
      durable: true,
      deadLetterExchange: 'dlx.submissions'  // Dead letter exchange for failed messages
    });
    
    // Create dead letter exchange and queue for failed messages
    await channel.assertExchange('dlx.submissions', 'direct', { durable: true });
    await channel.assertQueue('failed_submissions', { durable: true });
    await channel.bindQueue('failed_submissions', 'dlx.submissions', QUEUE_NAME);
    
    // Set prefetch to ensure even distribution if multiple instances are running
    await channel.prefetch(1);
    
    // Set up connection error handlers
    connection.on('error', handleConnectionError);
    connection.on('close', handleConnectionClosed);
    
    connected = true;
    retryCount = 0;
    console.log('✅ Connected to RabbitMQ');
    return { connection, channel };
  } catch (error) {
    console.error('❌ RabbitMQ connection error:', error);
    await handleConnectionError(error);
  }
}

/**
 * Handle connection errors with retry logic
 * @param {Error} error 
 */
async function handleConnectionError(error) {
  console.error(`RabbitMQ connection error: ${error.message}`);
  connected = false;
  
  if (retryCount < MAX_RETRIES) {
    retryCount++;
    console.log(`Attempting to reconnect (${retryCount}/${MAX_RETRIES}) in ${RETRY_DELAY/1000} seconds...`);
    
    setTimeout(async () => {
      try {
        await connect();
      } catch (err) {
        console.error('Reconnection attempt failed:', err);
      }
    }, RETRY_DELAY);
  } else {
    console.error(`Failed to reconnect after ${MAX_RETRIES} attempts. Giving up.`);
  }
}

/**
 * Handle connection closed events
 */
async function handleConnectionClosed() {
  if (connected) {
    console.log('RabbitMQ connection closed');
    connected = false;
    await handleConnectionError(new Error('Connection closed unexpectedly'));
  }
}

/**
 * Publish submission message to queue with error handling
 * @param {Object} submission 
 * @returns {Promise<boolean>}
 */
async function publishSubmission(submission) {
  if (!channel || !connected) {
    if (retryCount < MAX_RETRIES) {
      console.log('RabbitMQ channel not established, attempting to connect...');
      await connect();
    } else {
      throw new Error('RabbitMQ connection failed, cannot publish message');
    }
  }

  try {
    const message = JSON.stringify(submission);
    const options = { 
      persistent: true,  // Message will be saved to disk
      messageId: `submission_${submission.submission_id}`,
      timestamp: Date.now(),
      expiration: 3600000 // 1 hour TTL
    };
    
    const published = channel.sendToQueue(QUEUE_NAME, Buffer.from(message), options);
    
    if (!published) {
      // Queue buffer is full, wait for drain event
      await new Promise(resolve => channel.once('drain', resolve));
    }
    
    return true;
  } catch (error) {
    console.error('Failed to publish submission:', error);
    throw error;
  }
}

/**
 * Check if connection is established
 * @returns {boolean}
 */
function isConnected() {
  return connected;
}

/**
 * Gracefully close connection
 * @returns {Promise<void>}
 */
async function closeConnection() {
  try {
    if (channel) {
      console.log('Closing RabbitMQ channel...');
      await channel.close();
    }
    
    if (connection) {
      console.log('Closing RabbitMQ connection...');
      await connection.close();
    }
    
    connected = false;
    console.log('RabbitMQ connection closed successfully');
  } catch (error) {
    console.error('Error closing RabbitMQ connection:', error);
  }
}

module.exports = {
  connect,
  publishSubmission,
  closeConnection,
  isConnected,
  QUEUE_NAME
};

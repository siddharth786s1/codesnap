const amqp = require('amqplib');

// Queue configuration
const QUEUE_NAME = 'submissions_queue';

let channel;
let connection;

// Connect to RabbitMQ
async function connect() {
  try {
    connection = await amqp.connect(process.env.RABBITMQ_URL || 'amqp://guest:guest@rabbitmq:5672');
    channel = await connection.createChannel();
    await channel.assertQueue(QUEUE_NAME, { durable: true });
    console.log('Connected to RabbitMQ');
    return { connection, channel };
  } catch (error) {
    console.error('RabbitMQ connection error:', error);
    throw error;
  }
}

// Publish message to queue
async function publishSubmission(submission) {
  if (!channel) {
    throw new Error('RabbitMQ channel not established');
  }

  const message = JSON.stringify(submission);
  channel.sendToQueue(QUEUE_NAME, Buffer.from(message), { persistent: true });
}

// Gracefully close connection
async function closeConnection() {
  try {
    if (channel) await channel.close();
    if (connection) await connection.close();
  } catch (error) {
    console.error('Error closing RabbitMQ connection:', error);
  }
}

module.exports = {
  connect,
  publishSubmission,
  closeConnection
};

// Set a timeout for all tests
jest.setTimeout(30000);

// Mock environment variables
process.env.NODE_ENV = 'test';
process.env.PORT = 3002;
process.env.JWT_SECRET = 'test_jwt_secret';
process.env.DATABASE_URL = process.env.DATABASE_URL || 'postgres://codesnap:codesnap@localhost:5432/codesnap_test';
process.env.RABBITMQ_URL = process.env.RABBITMQ_URL || 'amqp://localhost:5672';

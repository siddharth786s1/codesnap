const amqp = require('amqplib');
const QueueService = require('../services/queue');

// Mock amqplib
jest.mock('amqplib', () => ({
  connect: jest.fn()
}));

describe('Queue Service', () => {
  let mockChannel;
  let mockConnection;
  
  beforeEach(() => {
    // Reset QueueService state
    QueueService.channel = null;
    QueueService.connection = null;
    
    // Setup mocks
    mockChannel = {
      assertQueue: jest.fn().mockResolvedValue({}),
      sendToQueue: jest.fn(),
      close: jest.fn()
    };
    
    mockConnection = {
      createChannel: jest.fn().mockResolvedValue(mockChannel),
      close: jest.fn()
    };
    
    amqp.connect.mockResolvedValue(mockConnection);
  });
  
  afterEach(() => {
    jest.clearAllMocks();
  });
  
  describe('connect', () => {
    it('should connect to RabbitMQ and create a channel', async () => {
      await QueueService.connect();
      
      expect(amqp.connect).toHaveBeenCalledWith(process.env.RABBITMQ_URL);
      expect(mockConnection.createChannel).toHaveBeenCalled();
      expect(mockChannel.assertQueue).toHaveBeenCalled();
      expect(QueueService.channel).toBe(mockChannel);
      expect(QueueService.connection).toBe(mockConnection);
    });
    
    it('should handle connection errors', async () => {
      amqp.connect.mockRejectedValueOnce(new Error('Connection failed'));
      
      await expect(QueueService.connect()).rejects.toThrow('Connection failed');
    });
    
    it('should not reconnect if already connected', async () => {
      // First connection
      await QueueService.connect();
      
      // Reset mocks
      amqp.connect.mockClear();
      mockConnection.createChannel.mockClear();
      
      // Second connection attempt
      await QueueService.connect();
      
      // Should not try to connect again
      expect(amqp.connect).not.toHaveBeenCalled();
      expect(mockConnection.createChannel).not.toHaveBeenCalled();
    });
  });
  
  describe('publishSubmission', () => {
    it('should publish a submission message to the queue', async () => {
      // Connect first
      await QueueService.connect();
      
      const submissionData = {
        id: 1,
        problem_id: 2,
        language: 'python',
        code: 'print("Hello")'
      };
      
      await QueueService.publishSubmission(submissionData);
      
      expect(mockChannel.sendToQueue).toHaveBeenCalledWith(
        'submissions_queue',
        expect.any(Buffer),
        { persistent: true }
      );
      
      // Verify the message content
      const bufferArg = mockChannel.sendToQueue.mock.calls[0][1];
      const messageContent = JSON.parse(bufferArg.toString());
      expect(messageContent).toEqual(submissionData);
    });
    
    it('should connect automatically if not connected', async () => {
      const submissionData = { id: 1 };
      
      await QueueService.publishSubmission(submissionData);
      
      expect(amqp.connect).toHaveBeenCalled();
      expect(mockChannel.sendToQueue).toHaveBeenCalled();
    });
    
    it('should handle publish errors', async () => {
      await QueueService.connect();
      
      // Simulate a publish error
      mockChannel.sendToQueue.mockImplementationOnce(() => {
        throw new Error('Failed to publish');
      });
      
      await expect(QueueService.publishSubmission({ id: 1 })).rejects.toThrow('Failed to publish');
    });
  });
  
  describe('disconnect', () => {
    it('should close the channel and connection', async () => {
      await QueueService.connect();
      await QueueService.disconnect();
      
      expect(mockChannel.close).toHaveBeenCalled();
      expect(mockConnection.close).toHaveBeenCalled();
      expect(QueueService.channel).toBeNull();
      expect(QueueService.connection).toBeNull();
    });
    
    it('should handle gracefully if not connected', async () => {
      await QueueService.disconnect();
      
      expect(mockChannel?.close).not.toHaveBeenCalled();
      expect(mockConnection?.close).not.toHaveBeenCalled();
    });
  });
});

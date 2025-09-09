const axios = require('axios');
const FormData = require('form-data');
const fs = require('fs');

const imageProcessorUrl = process.env.IMAGE_PROCESSOR_URL || 'http://image-processor:5000';

/**
 * Service to interact with the image processor microservice
 */
class ImageProcessorService {
  /**
   * Process an image containing a coding problem
   * @param {string} imagePath - Path to the image file
   * @returns {Promise<Object>} - Processed image data including problem details
   */
  static async processImage(imagePath) {
    try {
      const form = new FormData();
      form.append('image', fs.createReadStream(imagePath));

      const response = await axios.post(`${imageProcessorUrl}/process`, form, {
        headers: {
          ...form.getHeaders()
        }
      });

      return response.data;
    } catch (error) {
      console.error('Error processing image:', error.message);
      throw new Error('Failed to process image: ' + (error.response?.data?.error || error.message));
    }
  }

  /**
   * Check if the image processor service is healthy
   * @returns {Promise<boolean>} - True if the service is healthy
   */
  static async healthCheck() {
    try {
      const response = await axios.get(`${imageProcessorUrl}/health`);
      return response.data.status === 'ok';
    } catch (error) {
      console.error('Image processor health check failed:', error.message);
      return false;
    }
  }
}

module.exports = ImageProcessorService;

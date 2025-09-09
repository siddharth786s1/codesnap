// API utility functions for submissions
import { createAuthAxios } from './authService';

const API_BASE_URL = process.env.REACT_APP_API_URL || 'http://localhost:8000';

// Submit a solution for a problem
export const submitSolution = async (problemId, language, code) => {
  try {
    const response = await createAuthAxios().post(`${API_BASE_URL}/api/v1/submissions`, {
      problem_id: problemId,
      language,
      source_code: code
    });
    
    return response.data;
  } catch (error) {
    console.error('Error submitting solution:', error.response?.data || error.message);
    throw error;
  }
};

// Get the details of a specific submission
export const getSubmission = async (submissionId) => {
  try {
    const response = await createAuthAxios().get(`${API_BASE_URL}/api/v1/submissions/${submissionId}`);
    return response.data;
  } catch (error) {
    console.error('Error fetching submission:', error.response?.data || error.message);
    throw error;
  }
};

// Get all submissions for a problem
export const getProblemSubmissions = async (problemId) => {
  try {
    const response = await createAuthAxios().get(`${API_BASE_URL}/api/v1/submissions?problem_id=${problemId}`);
    return response.data;
  } catch (error) {
    console.error('Error fetching problem submissions:', error.response?.data || error.message);
    throw error;
  }
};

// Get all submissions by the current user
export const getUserSubmissions = async () => {
  try {
    const response = await createAuthAxios().get(`${API_BASE_URL}/api/v1/submissions/user`);
    return response.data;
  } catch (error) {
    console.error('Error fetching user submissions:', error.response?.data || error.message);
    throw error;
  }
};

// Poll submission status
export const pollSubmissionStatus = async (submissionId, intervalMs = 2000, maxAttempts = 30) => {
  return new Promise((resolve, reject) => {
    let attempts = 0;
    
    const checkStatus = async () => {
      try {
        const submission = await getSubmission(submissionId);
        
        if (submission.status !== 'pending' && submission.status !== 'judging') {
          // Status is final, resolve with the result
          return resolve(submission);
        }
        
        attempts++;
        
        if (attempts >= maxAttempts) {
          // Timeout, submission is taking too long
          return reject(new Error('Submission processing timeout'));
        }
        
        // Check again after the interval
        setTimeout(checkStatus, intervalMs);
      } catch (error) {
        reject(error);
      }
    };
    
    // Start polling
    checkStatus();
  });
};

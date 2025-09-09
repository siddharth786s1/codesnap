// API utility functions for problems
import { createAuthAxios } from './authService';

const API_BASE_URL = process.env.REACT_APP_API_URL || 'http://localhost:8000';

// Get a list of all problems
export const getProblems = async (page = 1, limit = 10, difficulty = '') => {
  try {
    const offset = (page - 1) * limit;
    let url = `${API_BASE_URL}/api/v1/problems?limit=${limit}&offset=${offset}`;
    
    if (difficulty) {
      url += `&difficulty=${difficulty}`;
    }
    
    const response = await createAuthAxios().get(url);
    return response.data;
  } catch (error) {
    console.error('Error fetching problems:', error.response?.data || error.message);
    throw error;
  }
};

// Get a specific problem by ID
export const getProblemById = async (problemId) => {
  try {
    const response = await createAuthAxios().get(`${API_BASE_URL}/api/v1/problems/${problemId}`);
    return response.data;
  } catch (error) {
    console.error('Error fetching problem:', error.response?.data || error.message);
    throw error;
  }
};

// Create a new problem
export const createProblem = async (problemData) => {
  try {
    const response = await createAuthAxios().post(`${API_BASE_URL}/api/v1/problems`, problemData);
    return response.data;
  } catch (error) {
    console.error('Error creating problem:', error.response?.data || error.message);
    throw error;
  }
};

// Update an existing problem
export const updateProblem = async (problemId, problemData) => {
  try {
    const response = await createAuthAxios().put(`${API_BASE_URL}/api/v1/problems/${problemId}`, problemData);
    return response.data;
  } catch (error) {
    console.error('Error updating problem:', error.response?.data || error.message);
    throw error;
  }
};

// Delete a problem
export const deleteProblem = async (problemId) => {
  try {
    const response = await createAuthAxios().delete(`${API_BASE_URL}/api/v1/problems/${problemId}`);
    return response.data;
  } catch (error) {
    console.error('Error deleting problem:', error.response?.data || error.message);
    throw error;
  }
};

// Upload a problem image
export const uploadProblemImage = async (imageFile) => {
  try {
    const formData = new FormData();
    formData.append('image', imageFile);
    
    const response = await createAuthAxios().post(`${API_BASE_URL}/api/v1/images/upload`, formData, {
      headers: {
        'Content-Type': 'multipart/form-data'
      }
    });
    
    return response.data;
  } catch (error) {
    console.error('Error uploading image:', error.response?.data || error.message);
    throw error;
  }
};

// API utility functions for authentication
import axios from 'axios';

const API_BASE_URL = process.env.REACT_APP_API_URL || 'http://localhost:8000';

// Configure axios to include credentials
axios.defaults.withCredentials = true;

// Create a reusable axios instance with auth token
export const createAuthAxios = () => {
  const token = localStorage.getItem('token');
  
  return axios.create({
    baseURL: API_BASE_URL,
    headers: {
      'Content-Type': 'application/json',
      'Authorization': token ? `Bearer ${token}` : undefined,
    }
  });
};

// Register a new user
export const register = async (username, email, password) => {
  try {
    const response = await axios.post(`${API_BASE_URL}/api/v1/auth/register`, {
      username,
      email,
      password
    });
    
    if (response.data && response.data.token) {
      localStorage.setItem('token', response.data.token);
      localStorage.setItem('user', JSON.stringify(response.data.user));
    }
    
    return response.data;
  } catch (error) {
    console.error('Registration error:', error.response?.data || error.message);
    throw error;
  }
};

// Log in a user
export const login = async (username, password) => {
  try {
    const response = await axios.post(`${API_BASE_URL}/api/v1/auth/login`, {
      username,
      password
    });
    
    if (response.data && response.data.token) {
      localStorage.setItem('token', response.data.token);
      localStorage.setItem('user', JSON.stringify(response.data.user));
    }
    
    return response.data;
  } catch (error) {
    console.error('Login error:', error.response?.data || error.message);
    throw error;
  }
};

// Log out a user
export const logout = () => {
  localStorage.removeItem('token');
  localStorage.removeItem('user');
};

// Get the current user from localStorage
export const getCurrentUser = () => {
  const userStr = localStorage.getItem('user');
  if (userStr) {
    return JSON.parse(userStr);
  }
  return null;
};

// Check if the user is logged in
export const isLoggedIn = () => {
  return !!localStorage.getItem('token');
};

// Get the user's profile from the API
export const getUserProfile = async () => {
  try {
    const authAxios = createAuthAxios();
    const response = await authAxios.get(`${API_BASE_URL}/api/v1/users/profile`);
    return response.data;
  } catch (error) {
    console.error('Error fetching user profile:', error.response?.data || error.message);
    throw error;
  }
};

// Update the user's profile
export const updateUserProfile = async (profileData) => {
  try {
    const authAxios = createAuthAxios();
    const response = await authAxios.put(`${API_BASE_URL}/api/v1/users/profile`, profileData);
    
    // Update the stored user data
    if (response.data && response.data.user) {
      localStorage.setItem('user', JSON.stringify(response.data.user));
    }
    
    return response.data;
  } catch (error) {
    console.error('Error updating profile:', error.response?.data || error.message);
    throw error;
  }
};

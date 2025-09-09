import React, { useState, useEffect } from 'react';
import { getUserProfile, updateUserProfile } from '../services/authService';
import './Profile.css';

const Profile = () => {
  const [user, setUser] = useState(null);
  const [email, setEmail] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [isUpdating, setIsUpdating] = useState(false);
  const [error, setError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  // Load user profile on component mount
  useEffect(() => {
    const fetchProfile = async () => {
      try {
        const userData = await getUserProfile();
        setUser(userData);
        setEmail(userData.email);
        setIsLoading(false);
      } catch (err) {
        setError('Failed to load profile data.');
        setIsLoading(false);
      }
    };

    fetchProfile();
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccessMessage('');
    setIsUpdating(true);

    try {
      const result = await updateUserProfile({ email });
      setUser(result.user);
      setSuccessMessage('Profile updated successfully!');
      setIsUpdating(false);
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to update profile.');
      setIsUpdating(false);
    }
  };

  if (isLoading) {
    return <div className="profile-loading">Loading profile...</div>;
  }

  return (
    <div className="profile-container">
      <h2>Your Profile</h2>
      
      {error && <div className="error-message">{error}</div>}
      {successMessage && <div className="success-message">{successMessage}</div>}
      
      <div className="profile-info">
        <div className="profile-field">
          <strong>Username:</strong>
          <span>{user?.username}</span>
        </div>
        
        <div className="profile-field">
          <strong>Member since:</strong>
          <span>{new Date(user?.created_at).toLocaleDateString()}</span>
        </div>
      </div>
      
      <form onSubmit={handleSubmit}>
        <div className="form-group">
          <label htmlFor="email">Email</label>
          <input
            type="email"
            id="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            disabled={isUpdating}
          />
        </div>
        
        <button type="submit" className="btn-primary" disabled={isUpdating}>
          {isUpdating ? 'Updating...' : 'Update Profile'}
        </button>
      </form>
      
      <div className="profile-stats">
        <h3>Your Activity</h3>
        <div className="stats-grid">
          <div className="stat-item">
            <div className="stat-value">0</div>
            <div className="stat-label">Problems Solved</div>
          </div>
          <div className="stat-item">
            <div className="stat-value">0</div>
            <div className="stat-label">Submissions</div>
          </div>
          <div className="stat-item">
            <div className="stat-value">0</div>
            <div className="stat-label">Problems Created</div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Profile;

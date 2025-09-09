import React, { useState, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import IdeView from './components/IdeView';
import ProblemUpload from './components/ProblemUpload';
import ProblemList from './components/ProblemList';
import ProblemDetail from './components/ProblemDetail';
import Login from './components/Login';
import Register from './components/Register';
import Profile from './components/Profile';
import Navbar from './components/Navbar';
import { isLoggedIn } from './services/authService';
import './App.css';

// Protected route component that redirects to login if not authenticated
const ProtectedRoute = ({ children }) => {
  if (!isLoggedIn()) {
    return <Navigate to="/login" replace />;
  }
  
  return children;
};

function App() {
  const [authenticated, setAuthenticated] = useState(isLoggedIn());
  
  // Update authenticated state when localStorage changes
  useEffect(() => {
    const checkAuth = () => {
      setAuthenticated(isLoggedIn());
    };
    
    // Check authentication status when the component mounts
    checkAuth();
    
    // Listen for storage events (logout in another tab)
    window.addEventListener('storage', checkAuth);
    
    return () => {
      window.removeEventListener('storage', checkAuth);
    };
  }, []);
  
  // Handle successful login or registration
  const handleAuthSuccess = () => {
    setAuthenticated(true);
    window.location.href = '/';
  };

  return (
    <Router>
      <div className="App">
        <Navbar />
        
        <main className="app-main">
          <Routes>
            <Route path="/login" element={
              authenticated ? 
                <Navigate to="/" replace /> : 
                <Login onLoginSuccess={handleAuthSuccess} />
            } />
            
            <Route path="/register" element={
              authenticated ? 
                <Navigate to="/" replace /> : 
                <Register onRegisterSuccess={handleAuthSuccess} />
            } />
            
            <Route path="/profile" element={
              <ProtectedRoute>
                <Profile />
              </ProtectedRoute>
            } />
            
            <Route path="/upload" element={
              <ProtectedRoute>
                <ProblemUpload />
              </ProtectedRoute>
            } />
            
            <Route path="/problems/:problemId/solve" element={<IdeView />} />
            <Route path="/problems/:problemId" element={<ProblemDetail />} />
            <Route path="/problems" element={<ProblemList />} />
            <Route path="/" element={<ProblemList />} />
          </Routes>
        </main>
      </div>
    </Router>
  );
}

export default App;

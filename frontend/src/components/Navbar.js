import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { isLoggedIn, logout, getCurrentUser } from '../services/authService';
import './Navbar.css';

const Navbar = () => {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const loggedIn = isLoggedIn();
  const currentUser = getCurrentUser();
  
  const handleLogout = () => {
    logout();
    // Refresh the page to reset the app state
    window.location.href = '/';
  };
  
  const toggleMenu = () => {
    setIsMenuOpen(!isMenuOpen);
  };

  return (
    <nav className="navbar">
      <div className="navbar-container">
        <div className="navbar-logo">
          <Link to="/">
            <span className="logo-text">CodeSnap</span>
          </Link>
        </div>
        
        <div className="navbar-menu-icon" onClick={toggleMenu}>
          <i className={isMenuOpen ? 'fas fa-times' : 'fas fa-bars'} />
        </div>
        
        <ul className={`navbar-menu ${isMenuOpen ? 'active' : ''}`}>
          <li className="navbar-item">
            <Link to="/" className="navbar-link" onClick={() => setIsMenuOpen(false)}>
              Problems
            </Link>
          </li>
          <li className="navbar-item">
            <Link to="/upload" className="navbar-link" onClick={() => setIsMenuOpen(false)}>
              Upload
            </Link>
          </li>
          {loggedIn ? (
            <>
              <li className="navbar-item">
                <Link to="/profile" className="navbar-link" onClick={() => setIsMenuOpen(false)}>
                  {currentUser ? currentUser.username : 'Profile'}
                </Link>
              </li>
              <li className="navbar-item">
                <button className="navbar-button logout-button" onClick={handleLogout}>
                  Logout
                </button>
              </li>
            </>
          ) : (
            <>
              <li className="navbar-item">
                <Link to="/login" className="navbar-link" onClick={() => setIsMenuOpen(false)}>
                  Login
                </Link>
              </li>
              <li className="navbar-item">
                <Link to="/register" className="navbar-button" onClick={() => setIsMenuOpen(false)}>
                  Register
                </Link>
              </li>
            </>
          )}
        </ul>
      </div>
    </nav>
  );
};

export default Navbar;

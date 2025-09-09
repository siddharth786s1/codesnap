const express = require('express');
const { authenticateJWT } = require('../middleware/auth');
const { User } = require('../models/user');

const router = express.Router();

// Get user profile endpoint
router.get('/profile', authenticateJWT, async (req, res) => {
  try {
    const result = await req.app.locals.pool.query(
      'SELECT id, username, email, created_at FROM users WHERE id = $1',
      [req.user.id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'User not found' });
    }

    const user = new User(result.rows[0]);
    res.json(user.sanitize());
  } catch (error) {
    console.error('Profile error:', error);
    res.status(500).json({ error: 'Server error while getting profile' });
  }
});

// Update user profile
router.put('/profile', authenticateJWT, async (req, res) => {
  const { email } = req.body;
  
  try {
    if (email) {
      // Check if email is already used by another user
      const emailCheck = await req.app.locals.pool.query(
        'SELECT id FROM users WHERE email = $1 AND id != $2',
        [email, req.user.id]
      );

      if (emailCheck.rows.length > 0) {
        return res.status(409).json({ error: 'Email is already in use' });
      }

      // Update the email
      await req.app.locals.pool.query(
        'UPDATE users SET email = $1 WHERE id = $2',
        [email, req.user.id]
      );
    }

    // Get updated user data
    const result = await req.app.locals.pool.query(
      'SELECT id, username, email, created_at FROM users WHERE id = $1',
      [req.user.id]
    );

    const user = new User(result.rows[0]);
    res.json({
      message: 'Profile updated successfully',
      user: user.sanitize()
    });
  } catch (error) {
    console.error('Profile update error:', error);
    res.status(500).json({ error: 'Server error while updating profile' });
  }
});

module.exports = router;

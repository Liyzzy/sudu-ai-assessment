const express = require('express');
const jwt = require('jsonwebtoken');
const { getJwtSecret, requireAuth } = require('../middleware/authMiddleware');


// Reads the demo manager login credentials from env vars (or clean defaults).
function getDemoCredentials() {
  let email = 'manager@sudu.ai';
  let password = 'sudu2026';

  if (process.env.DEMO_USER_EMAIL && process.env.DEMO_USER_EMAIL.trim().length > 0) {
    email = process.env.DEMO_USER_EMAIL.trim();
  }

  if (process.env.DEMO_USER_PASSWORD && process.env.DEMO_USER_PASSWORD.trim().length > 0) {
    password = process.env.DEMO_USER_PASSWORD.trim();
  }

  return {
    email: email,
    password: password,
    name: 'Plant Manager',
    role: 'Production Manager',
  };
}

function createAuthRoutes() {
  const router = express.Router();

  // Verifies email + password and returns a signed JWT token valid for 8 hours.
  router.post('/login', function (req, res) {
    if (!req.body || typeof req.body !== 'object') {
      return res.status(400).json({
        error: 'Email and password are required.',
      });
    }

    const rawEmail = req.body.email;
    const rawPassword = req.body.password;

    if (typeof rawEmail !== 'string' || typeof rawPassword !== 'string') {
      return res.status(400).json({
        error: 'Email and password are required.',
      });
    }

    const cleanedEmail = rawEmail.trim().toLowerCase();
    const demoUser = getDemoCredentials();

    if (cleanedEmail !== demoUser.email.toLowerCase() || rawPassword !== demoUser.password) {
      return res.status(401).json({
        error: 'Invalid email or password.',
      });
    }

    const userPayload = {
      email: demoUser.email,
      name: demoUser.name,
      role: demoUser.role,
    };

    const token = jwt.sign(userPayload, getJwtSecret(), {
      expiresIn: '8h',
    });

    return res.status(200).json({
      message: 'Login successful.',
      token: token,
      user: userPayload,
    });
  });

  // GET /api/auth/me
  // Returns the currently signed-in user (verifies saved token on page reload).
  router.get('/me', requireAuth, function (req, res) {
    return res.status(200).json({
      user: {
        email: req.user.email,
        name: req.user.name,
        role: req.user.role,
      },
    });
  });

  return router;
}

module.exports = {
  createAuthRoutes,
};
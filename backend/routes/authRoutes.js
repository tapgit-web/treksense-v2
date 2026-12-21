const express = require('express');
const router = express.Router();
const { login, register, getMe, changePassword, logout } = require('../controllers/authController');
const { requireAuth } = require('../middleware/auth');

router.post('/login', login);
router.post('/register', register);
router.get('/me', requireAuth, getMe);
router.post('/change-password', requireAuth, changePassword);
router.post('/logout', requireAuth, logout);

module.exports = router;

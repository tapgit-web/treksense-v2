const User = require('../models/User');
const { generateToken } = require('../middleware/auth');
const { DEFAULT_ADMIN_EMAIL, ROLES } = require('../config/constants');
const { logUserActivity } = require('../utils/auditLogger');

const ALL_TRUE_PERMISSIONS = {
  dashboard: true,
  liveLog: true,
  viewData: true,
  approvedData: true,
  auditLog: true,
  exportDownload: true,
  historicTrends: true,
  emailConfig: true,
  smsAlert: true,
  deviceManager: true,
  systemUsers: true,
  companyDetails: true,
  backupRestore: true,
  changePassword: true,
};

const buildUserPayload = (user) => {
  const isAdmin = user.role === ROLES.ADMIN || user.isSuperAdmin;
  const permissions = isAdmin
    ? { ...ALL_TRUE_PERMISSIONS }
    : { ...User.DEFAULT_PERMISSIONS, ...(user.permissions || {}) };

  const expiryDays = user.passwordExpiryDays || 90;
  const changedAt = user.passwordChangedAt ? new Date(user.passwordChangedAt).getTime() : Date.now();
  const isExpired = expiryDays > 0 && Date.now() - changedAt > expiryDays * 86400000;

  return {
    id: user._id,
    email: user.email,
    username: user.username || user.email.split('@')[0].toUpperCase(),
    role: user.role,
    isSuperAdmin: Boolean(user.isSuperAdmin || user.email === DEFAULT_ADMIN_EMAIL),
    isActive: user.isActive !== false,
    mustChangePassword: Boolean(user.mustChangePassword || isExpired),
    passwordExpired: isExpired,
    passwordExpiryDays: expiryDays,
    permissions,
    assignedMachines: user.assignedMachines || [],
    allMachines: Boolean(user.allMachines || isAdmin),
  };
};

// Login endpoint: POST /api/auth/login
const login = async (req, res) => {
  try {
    const { email, username, password } = req.body;
    const identifier = (email || username || '').trim().toLowerCase();

    if (!identifier || !password) {
      return res.status(400).json({ error: 'Username/Email and password are required' });
    }

    // Find user by email or username
    let user = await User.findOne({
      $or: [{ email: identifier }, { username: identifier.toUpperCase() }, { username: identifier }],
    });

    // Seed default super admin if it doesn't exist yet
    if (!user && (identifier === DEFAULT_ADMIN_EMAIL || identifier === 'tapcloud10')) {
      const defaultPassword = process.env.ADMIN_INITIAL_PASSWORD || 'admin123';
      if (password === defaultPassword) {
        const passwordHash = await User.hashPassword(defaultPassword);
        user = await User.create({
          email: DEFAULT_ADMIN_EMAIL,
          username: 'TAPCLOUD10',
          passwordHash,
          role: ROLES.ADMIN,
          isSuperAdmin: true,
          isActive: true,
          mustChangePassword: false,
          permissions: { ...ALL_TRUE_PERMISSIONS },
          allMachines: true,
          assignedMachines: ['TAP001'],
        });
        console.log(`👑 [Auth] Default super admin created: ${DEFAULT_ADMIN_EMAIL}`);
      }
    }

    if (!user) {
      await logUserActivity({
        req,
        userEmail: identifier,
        userRole: 'unknown',
        action: 'LOGIN_FAILED',
        target: identifier,
        details: 'Failed login attempt (unknown user)',
      });
      return res.status(401).json({ error: 'Invalid username/email or password' });
    }

    if (user.isActive === false) {
      await logUserActivity({
        req,
        userEmail: user.email,
        userRole: user.role,
        action: 'LOGIN_BLOCKED',
        target: user.email,
        details: 'Login blocked: account is deactivated',
      });
      return res.status(403).json({ error: 'Account is deactivated. Please contact your administrator.' });
    }

    // Verify password
    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      await logUserActivity({
        req,
        userEmail: user.email,
        userRole: user.role,
        action: 'LOGIN_FAILED',
        target: user.email,
        details: 'Failed login attempt (invalid password)',
      });
      return res.status(401).json({ error: 'Invalid username/email or password' });
    }

    // Generate JWT
    const token = generateToken(user);

    await logUserActivity({
      req,
      userEmail: user.email,
      userRole: user.role,
      action: 'LOGIN',
      target: user.email,
      details: 'Signed in successfully',
    });

    return res.status(200).json({
      message: 'Login successful',
      token,
      user: buildUserPayload(user),
    });
  } catch (error) {
    console.error('Login error:', error);
    return res.status(500).json({ error: 'Internal server error during login' });
  }
};

// Registration endpoint: POST /api/auth/register
const register = async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required' });
    }

    if (password.length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters' });
    }

    const normalizedEmail = email.trim().toLowerCase();

    // Check if user already exists
    const existingUser = await User.findOne({ email: normalizedEmail });
    if (existingUser) {
      return res.status(400).json({ error: 'An account with this email already exists' });
    }

    const isAdmin = normalizedEmail === DEFAULT_ADMIN_EMAIL;
    const passwordHash = await User.hashPassword(password);

    const user = await User.create({
      email: normalizedEmail,
      passwordHash,
      role: isAdmin ? ROLES.ADMIN : ROLES.USER,
      allMachines: isAdmin,
      assignedMachines: [],
    });

    console.log(`👤 [Auth] New user registered: ${normalizedEmail} (Role: ${user.role})`);

    const token = generateToken(user);

    await logUserActivity({
      req,
      userEmail: user.email,
      userRole: user.role,
      action: 'REGISTER',
      target: user.email,
      details: 'Registered new user account',
    });

    return res.status(201).json({
      message: 'Registration successful',
      token,
      user: {
        id: user._id,
        email: user.email,
        role: user.role,
        assignedMachines: user.assignedMachines,
        allMachines: user.allMachines,
      },
    });
  } catch (error) {
    console.error('Registration error:', error);
    return res.status(500).json({ error: 'Internal server error during registration' });
  }
};

// Current user profile: GET /api/auth/me
const getMe = async (req, res) => {
  try {
    const user = await User.findById(req.user.id).select('-passwordHash');
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }
    return res.status(200).json({ user: buildUserPayload(user) });
  } catch (error) {
    return res.status(500).json({ error: 'Failed to fetch user profile' });
  }
};

// Change password endpoint: POST /api/auth/change-password
const changePassword = async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;
    if (!currentPassword || !newPassword) {
      return res.status(400).json({ error: 'Current password and new password are required' });
    }
    if (String(newPassword).length < 12) {
      return res.status(400).json({ error: 'New password must be at least 12 characters long (FDA 21 CFR policy)' });
    }

    const user = await User.findById(req.user.id);
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    const isMatch = await user.comparePassword(currentPassword);
    if (!isMatch) {
      return res.status(401).json({ error: 'Current password is incorrect' });
    }

    user.passwordHash = await User.hashPassword(newPassword);
    user.mustChangePassword = false;
    user.passwordChangedAt = new Date();
    await user.save();

    await logUserActivity({
      req,
      userEmail: user.email,
      userRole: user.role,
      action: 'CHANGE_PASSWORD',
      target: user.email,
      details: 'Password changed (PBKDF2-SHA256)',
    });

    return res.status(200).json({
      message: 'Password updated successfully',
      user: buildUserPayload(user),
    });
  } catch (error) {
    console.error('Change password error:', error);
    return res.status(500).json({ error: 'Failed to update password' });
  }
};

// Logout audit endpoint: POST /api/auth/logout
const logout = async (req, res) => {
  await logUserActivity({
    req,
    action: 'LOGOUT',
    target: req.user?.email || '',
    details: 'Signed out of dashboard',
  });
  return res.status(200).json({ message: 'Logged out successfully' });
};

module.exports = {
  login,
  register,
  getMe,
  changePassword,
  logout,
};

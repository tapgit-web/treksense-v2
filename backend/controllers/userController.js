const User = require('../models/User');
const UserLog = require('../models/UserLog');
const { ROLES, DEFAULT_ADMIN_EMAIL } = require('../config/constants');
const { logUserActivity } = require('../utils/auditLogger');

// List all users: GET /api/admin/users
const listUsers = async (req, res) => {
  try {
    const users = await User.find().select('-passwordHash').sort({ createdAt: -1 });
    return res.status(200).json({ users });
  } catch (error) {
    return res.status(500).json({ error: 'Failed to retrieve user list' });
  }
};

// Create a new user: POST /api/admin/users
const createUser = async (req, res) => {
  try {
    const {
      email,
      username,
      password,
      role,
      isSuperAdmin,
      isActive,
      mustChangePassword,
      passwordExpiryDays,
      permissions,
      assignedMachines,
      allMachines,
    } = req.body;

    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required' });
    }

    if (String(password).length < 12) {
      return res.status(400).json({ error: 'Password must be at least 12 characters long' });
    }

    const normalizedEmail = email.trim().toLowerCase();

    // Check if user already exists
    const existingUser = await User.findOne({ email: normalizedEmail });
    if (existingUser) {
      return res.status(409).json({ error: 'A user with this email already exists' });
    }

    const validRole = [ROLES.ADMIN, ROLES.USER_EDITOR, ROLES.USER].includes(role)
      ? role
      : ROLES.USER;

    const isAll = Boolean(allMachines || validRole === ROLES.ADMIN || isSuperAdmin);
    const assigned = isAll ? [] : Array.isArray(assignedMachines) ? assignedMachines : [];

    const passwordHash = await User.hashPassword(password);
    const newUser = await User.create({
      email: normalizedEmail,
      username: (username || normalizedEmail.split('@')[0]).trim().toUpperCase(),
      passwordHash,
      role: validRole,
      isSuperAdmin: Boolean(isSuperAdmin),
      isActive: isActive !== false,
      mustChangePassword: mustChangePassword !== false,
      passwordExpiryDays: Number(passwordExpiryDays) || 90,
      permissions: { ...User.DEFAULT_PERMISSIONS, ...(permissions || {}) },
      assignedMachines: assigned,
      allMachines: isAll,
    });

    await logUserActivity({
      req,
      action: 'CREATE_USER',
      target: newUser.email,
      details: `Created user ${newUser.email} (role: ${newUser.role}, ${isAll ? 'all machines' : `${assigned.length} machines`})`,
    });

    return res.status(201).json({
      message: 'User created successfully',
      user: {
        id: newUser._id,
        email: newUser.email,
        username: newUser.username,
        role: newUser.role,
        isSuperAdmin: newUser.isSuperAdmin,
        isActive: newUser.isActive,
        mustChangePassword: newUser.mustChangePassword,
        passwordExpiryDays: newUser.passwordExpiryDays,
        permissions: newUser.permissions,
        assignedMachines: newUser.assignedMachines,
        allMachines: newUser.allMachines,
        createdAt: newUser.createdAt,
      },
    });
  } catch (error) {
    console.error('Create user error:', error);
    return res.status(500).json({ error: 'Failed to create user' });
  }
};

// Update user permissions or role: PUT /api/admin/users/:id
const updateUser = async (req, res) => {
  try {
    const { id } = req.params;
    const {
      username,
      role,
      isSuperAdmin,
      isActive,
      mustChangePassword,
      passwordExpiryDays,
      permissions,
      assignedMachines,
      allMachines,
    } = req.body;

    const user = await User.findById(id);
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    // Protect primary admin from losing admin rights or being deactivated
    if (user.email === DEFAULT_ADMIN_EMAIL && role && role !== ROLES.ADMIN) {
      return res.status(400).json({ error: 'Cannot demote the primary administrator account' });
    }
    if (user.email === DEFAULT_ADMIN_EMAIL && isActive === false) {
      return res.status(400).json({ error: 'Cannot deactivate the primary administrator account' });
    }

    if (username !== undefined) user.username = String(username).trim().toUpperCase();
    if (role && [ROLES.ADMIN, ROLES.USER_EDITOR, ROLES.USER].includes(role)) {
      user.role = role;
    }
    if (isSuperAdmin !== undefined && user.email !== DEFAULT_ADMIN_EMAIL) {
      user.isSuperAdmin = Boolean(isSuperAdmin);
    }
    if (isActive !== undefined) user.isActive = Boolean(isActive);
    if (mustChangePassword !== undefined) user.mustChangePassword = Boolean(mustChangePassword);
    if (passwordExpiryDays !== undefined) user.passwordExpiryDays = Number(passwordExpiryDays) || 90;
    if (permissions && typeof permissions === 'object') {
      user.permissions = { ...User.DEFAULT_PERMISSIONS, ...(user.permissions || {}), ...permissions };
      user.markModified('permissions');
    }

    const isAll = Boolean(allMachines || user.role === ROLES.ADMIN || user.isSuperAdmin);
    user.allMachines = isAll;
    user.assignedMachines = isAll
      ? []
      : Array.isArray(assignedMachines)
      ? assignedMachines
      : user.assignedMachines;

    await user.save();

    await logUserActivity({
      req,
      action: 'UPDATE_USER',
      target: user.email,
      details: `Updated permissions for ${user.email} (role: ${user.role}, active: ${user.isActive})`,
    });

    return res.status(200).json({
      message: 'User updated successfully',
      user: {
        id: user._id,
        email: user.email,
        username: user.username,
        role: user.role,
        isSuperAdmin: user.isSuperAdmin,
        isActive: user.isActive,
        mustChangePassword: user.mustChangePassword,
        passwordExpiryDays: user.passwordExpiryDays,
        permissions: user.permissions,
        assignedMachines: user.assignedMachines,
        allMachines: user.allMachines,
      },
    });
  } catch (error) {
    return res.status(500).json({ error: 'Failed to update user' });
  }
};

// Delete user: DELETE /api/admin/users/:id
const deleteUser = async (req, res) => {
  try {
    const { id } = req.params;

    const user = await User.findById(id);
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    // Prevent deletion of primary admin
    if (user.email === DEFAULT_ADMIN_EMAIL) {
      return res.status(400).json({ error: 'Cannot delete the primary administrator account' });
    }

    await User.findByIdAndDelete(id);

    await logUserActivity({
      req,
      action: 'DELETE_USER',
      target: user.email,
      details: `Deleted user account ${user.email}`,
    });

    return res.status(200).json({ message: `User "${user.email}" deleted successfully` });
  } catch (error) {
    return res.status(500).json({ error: 'Failed to delete user' });
  }
};

// Query user audit logs: GET /api/admin/users/logs
const getUserLogs = async (req, res) => {
  try {
    const { email, action, limit = 100 } = req.query;
    const query = {};
    if (email && email.trim()) {
      query.userEmail = { $regex: email.trim(), $options: 'i' };
    }
    if (action && action.trim() && action !== 'ALL') {
      query.action = action.trim();
    }

    const logs = await UserLog.find(query)
      .sort({ timestamp: -1 })
      .limit(Math.min(parseInt(limit, 10) || 100, 500));

    return res.status(200).json({
      count: logs.length,
      logs,
    });
  } catch (error) {
    return res.status(500).json({ error: 'Failed to fetch user activity logs' });
  }
};

module.exports = {
  listUsers,
  createUser,
  updateUser,
  deleteUser,
  getUserLogs,
};

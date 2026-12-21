const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const { ROLES } = require('../config/constants');
const { hashPasswordPBKDF2, verifyPasswordPBKDF2 } = require('../utils/cryptoUtils');

const DEFAULT_PERMISSIONS = {
  dashboard: true,
  liveLog: true,
  viewData: true,
  approvedData: true,
  auditLog: false,
  exportDownload: true,
  historicTrends: true,
  emailConfig: false,
  smsAlert: false,
  deviceManager: false,
  systemUsers: false,
  companyDetails: false,
  backupRestore: false,
  changePassword: true,
};

const userSchema = new mongoose.Schema(
  {
    email: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      lowercase: true,
    },
    username: {
      type: String,
      trim: true,
      default: '',
    },
    passwordHash: {
      type: String,
      required: true,
    },
    role: {
      type: String,
      enum: [ROLES.ADMIN, ROLES.USER_EDITOR, ROLES.USER],
      default: ROLES.USER,
    },
    isSuperAdmin: {
      type: Boolean,
      default: false,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    mustChangePassword: {
      type: Boolean,
      default: false,
    },
    passwordChangedAt: {
      type: Date,
      default: Date.now,
    },
    passwordExpiryDays: {
      type: Number,
      default: 90,
    },
    permissions: {
      type: mongoose.Schema.Types.Mixed,
      default: () => ({ ...DEFAULT_PERMISSIONS }),
    },
    assignedMachines: {
      type: [String], // Array of machineId strings (e.g. ["SAFC_M33", "MC_001"])
      default: [],
    },
    allMachines: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
  }
);

// Verify password against PBKDF2-SHA256 or legacy bcrypt
userSchema.methods.comparePassword = async function (candidatePassword) {
  if (this.passwordHash && this.passwordHash.startsWith('pbkdf2_sha256$')) {
    return verifyPasswordPBKDF2(candidatePassword, this.passwordHash);
  }
  return bcrypt.compare(candidatePassword, this.passwordHash);
};

// Static helper using salted PBKDF2-SHA256
userSchema.statics.hashPassword = async function (plainPassword) {
  return hashPasswordPBKDF2(plainPassword);
};

userSchema.statics.DEFAULT_PERMISSIONS = DEFAULT_PERMISSIONS;

module.exports = mongoose.model('User', userSchema);

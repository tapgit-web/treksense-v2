const mongoose = require('mongoose');

const notificationLogSchema = new mongoose.Schema(
  {
    channel: {
      type: String,
      enum: ['email', 'sms'],
      required: true,
      index: true,
    },
    recipient: {
      type: String,
      required: true,
    },
    subject: {
      type: String,
      default: '',
    },
    message: {
      type: String,
      required: true,
    },
    status: {
      type: String,
      enum: ['sent', 'failed', 'simulated'],
      default: 'sent',
    },
    error: {
      type: String,
      default: '',
    },
    machineId: {
      type: String,
      default: '',
    },
    triggeredBy: {
      type: String,
      default: 'system',
    },
    timestamp: {
      type: Date,
      default: Date.now,
      index: true,
    },
  },
  {
    timestamps: false,
    versionKey: false,
  }
);

module.exports = mongoose.model('NotificationLog', notificationLogSchema);

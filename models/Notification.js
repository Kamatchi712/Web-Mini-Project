const mongoose = require('mongoose');

const notificationSchema = new mongoose.Schema(
  {
    recipient: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    title: {
      type: String,
      required: true
    },
    message: {
      type: String,
      required: true
    },
    type: {
      type: String,
      enum: ['EMERGENCY_SOS', 'REQUEST_UPDATE', 'DONATION_REMINDER', 'CAMP_ALERT', 'BADGE_EARNED', 'SYSTEM_BROADCAST'],
      default: 'EMERGENCY_SOS'
    },
    urgency: {
      type: String,
      enum: ['low', 'medium', 'high', 'critical'],
      default: 'high'
    },
    relatedRequest: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'BloodRequest'
    },
    relatedCamp: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Camp'
    },
    isRead: {
      type: Boolean,
      default: false
    },
    metadata: {
      patientName: String,
      bloodGroup: String,
      hospitalName: String,
      contactPhone: String,
      city: String
    }
  },
  {
    timestamps: true
  }
);

const Notification = mongoose.model('Notification', notificationSchema);
module.exports = Notification;

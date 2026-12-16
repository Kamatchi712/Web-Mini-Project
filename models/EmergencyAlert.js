const mongoose = require('mongoose');

const emergencyAlertSchema = new mongoose.Schema(
  {
    relatedRequest: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'BloodRequest',
      required: true,
      unique: true
    },
    hospital: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    hospitalFacilityName: {
      type: String,
      default: ''
    },
    bloodGroup: {
      type: String,
      required: true,
      enum: ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-']
    },
    componentType: {
      type: String,
      default: 'Whole Blood'
    },
    requiredUnits: {
      type: Number,
      required: true
    },
    usableStockAtAlert: {
      type: Number,
      default: 0
    },
    shortageUnits: {
      type: Number,
      required: true
    },
    urgencyLevel: {
      type: String,
      enum: ['Normal', 'Urgent', 'Critical - Immediate SOS'],
      default: 'Critical - Immediate SOS'
    },
    status: {
      type: String,
      enum: ['OPEN', 'COORDINATING', 'PARTIALLY_RESOLVED', 'RESOLVED', 'CANCELLED'],
      default: 'OPEN'
    },
    notifiedDonorsCount: {
      type: Number,
      default: 0
    },
    alertCount: {
      type: Number,
      default: 1
    },
    lastAlertSentAt: {
      type: Date,
      default: Date.now
    },
    notes: {
      type: String,
      default: ''
    },
    coordinationHistory: [
      {
        action: String,
        note: String,
        recordedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        timestamp: { type: Date, default: Date.now }
      }
    ]
  },
  {
    timestamps: true
  }
);

emergencyAlertSchema.index({ hospital: 1, status: 1 });
emergencyAlertSchema.index({ bloodGroup: 1, status: 1 });

const EmergencyAlert = mongoose.model('EmergencyAlert', emergencyAlertSchema);
module.exports = EmergencyAlert;


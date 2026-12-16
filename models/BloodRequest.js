const mongoose = require('mongoose');

const bloodRequestSchema = new mongoose.Schema(
  {
    patientName: {
      type: String,
      required: [true, 'Please provide patient name'],
      trim: true
    },
    patientAge: {
      type: Number,
      min: 0,
      max: 120
    },
    patientGender: {
      type: String,
      enum: ['Male', 'Female', 'Other', 'Not Specified'],
      default: 'Not Specified'
    },
    bloodGroup: {
      type: String,
      required: [true, 'Please specify required blood group'],
      enum: ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-']
    },
    componentType: {
      type: String,
      enum: ['Whole Blood', 'Packed Red Blood Cells (PRBC)', 'Platelets (Single Donor / RDP)', 'Fresh Frozen Plasma (FFP)', 'Cryoprecipitate'],
      default: 'Whole Blood'
    },
    unitsRequired: {
      type: Number,
      required: [true, 'Please specify required units'],
      min: [1, 'At least 1 unit is required'],
      default: 1
    },
    unitsFulfilled: {
      type: Number,
      default: 0
    },
    unitsReserved: {
      type: Number,
      default: 0
    },
    unitsIssued: {
      type: Number,
      default: 0
    },
    inventoryReservation: {
      inventoryRef: { type: mongoose.Schema.Types.ObjectId, ref: 'Inventory' },
      bloodBankRef: { type: mongoose.Schema.Types.ObjectId, ref: 'BloodBank' },
      reservedUnits: { type: Number, default: 0 },
      reservedAt: { type: Date }
    },
    urgencyLevel: {
      type: String,
      enum: ['Normal', 'Urgent', 'Critical - Immediate SOS'],
      default: 'Urgent'
    },
    hospitalName: {
      type: String,
      required: [true, 'Please provide hospital name'],
      trim: true
    },
    hospitalAddress: {
      type: String,
      default: ''
    },
    city: {
      type: String,
      required: [true, 'Please provide hospital city'],
      trim: true
    },
    state: {
      type: String,
      default: ''
    },
    pincode: {
      type: String,
      default: ''
    },
    lat: {
      type: Number,
      default: 28.6139
    },
    lng: {
      type: Number,
      default: 77.2090
    },
    contactPerson: {
      type: String,
      required: [true, 'Please provide contact person name'],
      trim: true
    },
    contactPhone: {
      type: String,
      required: [true, 'Please provide contact phone number'],
      trim: true
    },
    alternatePhone: {
      type: String,
      default: ''
    },
    doctorName: {
      type: String,
      default: ''
    },
    caseDetails: {
      type: String,
      default: ''
    },
    status: {
      type: String,
      enum: ['Pending', 'Approved', 'Rejected', 'Completed', 'Matched', 'In Progress', 'Fulfilled', 'Cancelled'],
      default: 'Pending'
    },
    requester: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    matchedDonors: [
      {
        donor: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        notifiedAt: { type: Date, default: Date.now },
        status: {
          type: String,
          enum: ['Notified', 'Accepted', 'Declined', 'Donated'],
          default: 'Notified'
        },
        responseDate: { type: Date }
      }
    ],
    fulfilledDonors: [
      {
        donor: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        unitsDonated: { type: Number, default: 1 },
        fulfilledAt: { type: Date, default: Date.now },
        certificateId: { type: String }
      }
    ],
    sosBroadcastSent: {
      type: Boolean,
      default: false
    },
    requiredByDate: {
      type: Date,
      default: () => new Date(Date.now() + 24 * 60 * 60 * 1000) // Default 24 hours
    }
  },
  {
    timestamps: true
  }
);

// Virtual for remaining units
bloodRequestSchema.virtual('remainingUnits').get(function () {
  return Math.max(0, this.unitsRequired - this.unitsFulfilled);
});

// Index for query optimizations
bloodRequestSchema.index({ bloodGroup: 1, city: 1, status: 1 });

const BloodRequest = mongoose.model('BloodRequest', bloodRequestSchema);
module.exports = BloodRequest;

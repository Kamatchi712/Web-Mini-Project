const mongoose = require('mongoose');

const donationRecordSchema = new mongoose.Schema(
  {
    donor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    bloodBank: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'BloodBank'
    },
    facilityName: {
      type: String,
      default: 'City Blood Center'
    },
    requestRef: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'BloodRequest'
    },
    campRef: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Camp'
    },
    bloodGroup: {
      type: String,
      required: true,
      enum: ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-']
    },
    componentDonated: {
      type: String,
      default: 'Whole Blood'
    },
    units: {
      type: Number,
      default: 1
    },
    donationDate: {
      type: Date,
      default: Date.now
    },
    certificateNumber: {
      type: String,
      unique: true,
      required: true
    },
    livesImpacted: {
      type: Number,
      default: 3
    },
    verifiedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },
    status: {
      type: String,
      enum: ['Completed', 'Verified', 'Processing'],
      default: 'Verified'
    },
    remarks: {
      type: String,
      default: 'Thank you for your life-saving contribution!'
    }
  },
  {
    timestamps: true
  }
);

const DonationRecord = mongoose.model('DonationRecord', donationRecordSchema);
module.exports = DonationRecord;

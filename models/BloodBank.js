const mongoose = require('mongoose');

const bloodBankSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Please provide blood bank name'],
      trim: true
    },
    licenseNumber: {
      type: String,
      required: [true, 'Please provide government license number'],
      unique: true,
      trim: true
    },
    category: {
      type: String,
      enum: ['Government', 'Red Cross Society', 'Charitable Trust', 'Private Hospital Blood Bank'],
      default: 'Government'
    },
    phone: {
      type: String,
      required: [true, 'Please provide contact number'],
      trim: true
    },
    emergencyContact: {
      type: String,
      required: true
    },
    email: {
      type: String,
      lowercase: true,
      trim: true
    },
    website: {
      type: String,
      default: ''
    },
    location: {
      address: { type: String, required: true },
      city: { type: String, required: true },
      state: { type: String, required: true },
      pincode: { type: String, required: true },
      lat: { type: Number, default: 28.6139 },
      lng: { type: Number, default: 77.2090 }
    },
    operatingHours: {
      type: String,
      default: '24 Hours / 7 Days'
    },
    hasComponentSeparation: {
      type: Boolean,
      default: true
    },
    isVerified: {
      type: Boolean,
      default: true
    },
    managerName: {
      type: String,
      default: 'Chief Medical Officer'
    }
  },
  {
    timestamps: true
  }
);

const BloodBank = mongoose.model('BloodBank', bloodBankSchema);
module.exports = BloodBank;

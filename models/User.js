const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Please provide full name'],
      trim: true
    },
    email: {
      type: String,
      required: [true, 'Please provide email address'],
      unique: true,
      lowercase: true,
      trim: true,
      match: [
        /^\w+([.-]?\w+)*@\w+([.-]?\w+)*(\.\w{2,3})+$/,
        'Please provide a valid email address'
      ]
    },
    password: {
      type: String,
      required: [true, 'Please provide password'],
      minlength: [6, 'Password must be at least 6 characters'],
      select: false
    },
    phone: {
      type: String,
      required: [true, 'Please provide contact phone number'],
      trim: true
    },
    role: {
      type: String,
      enum: ['donor', 'recipient', 'hospital', 'admin'],
      default: 'donor'
    },
    isActive: {
      type: Boolean,
      default: true
    },
    isVerified: {
      type: Boolean,
      default: true
    },
    // Donor specific fields
    bloodGroup: {
      type: String,
      enum: ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-', 'Unknown'],
      default: 'Unknown'
    },
    gender: {
      type: String,
      enum: ['Male', 'Female', 'Other', 'Not Specified'],
      default: 'Not Specified'
    },
    age: {
      type: Number,
      min: 18,
      max: 65
    },
    weight: {
      type: Number,
      min: 45
    },
    availableToDonate: {
      type: Boolean,
      default: true
    },
    lastDonationDate: {
      type: Date,
      default: null
    },
    location: {
      address: { type: String, default: '' },
      city: { type: String, required: true, default: 'Central City' },
      state: { type: String, default: 'State' },
      pincode: { type: String, default: '' },
      lat: { type: Number, default: 28.6139 },
      lng: { type: Number, default: 77.2090 }
    },
    medicalEligibility: {
      isEligible: { type: Boolean, default: true },
      hasChronicIllness: { type: Boolean, default: false },
      recentTattooOrPiercing: { type: Boolean, default: false },
      takingMedication: { type: Boolean, default: false },
      lastScreenedDate: { type: Date, default: Date.now }
    },
    donationCount: {
      type: Number,
      default: 0
    },
    totalUnitsDonated: {
      type: Number,
      default: 0
    },
    rewardPoints: {
      type: Number,
      default: 0
    },
    badge: {
      type: String,
      enum: ['Newbie Donor', 'Bronze Life Saver', 'Silver Hero', 'Gold Guardian', 'Platinum Legend'],
      default: 'Newbie Donor'
    },
    // Hospital / Blood Bank specific fields
    hospitalInfo: {
      facilityName: { type: String, default: '' },
      licenseNumber: { type: String, default: '' },
      facilityType: { 
        type: String, 
        enum: ['Government Hospital', 'Private Hospital', 'Red Cross Blood Center', 'NGO Blood Bank', 'Other'],
        default: 'Other'
      },
      emergencyPhone: { type: String, default: '' },
      operatingHours: { type: String, default: '24/7' },
      bloodBankRef: { type: mongoose.Schema.Types.ObjectId, ref: 'BloodBank' }
    }
  },
  {
    timestamps: true
  }
);

// Hash password before save
userSchema.pre('save', async function (next) {
  if (!this.isModified('password')) {
    return next();
  }
  const salt = await bcrypt.genSalt(10);
  this.password = await bcrypt.hash(this.password, salt);
  next();
});

// Compare password method
userSchema.methods.matchPassword = async function (enteredPassword) {
  return await bcrypt.compare(enteredPassword, this.password);
};

// Update badge based on donation count
userSchema.methods.updateBadge = function () {
  if (this.donationCount >= 10) {
    this.badge = 'Platinum Legend';
  } else if (this.donationCount >= 5) {
    this.badge = 'Gold Guardian';
  } else if (this.donationCount >= 3) {
    this.badge = 'Silver Hero';
  } else if (this.donationCount >= 1) {
    this.badge = 'Bronze Life Saver';
  } else {
    this.badge = 'Newbie Donor';
  }
};

const User = mongoose.model('User', userSchema);
module.exports = User;

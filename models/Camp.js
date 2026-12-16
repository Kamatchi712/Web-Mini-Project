const mongoose = require('mongoose');

const campSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Please provide camp title'],
      trim: true
    },
    organizedBy: {
      type: String,
      required: [true, 'Please provide organizing authority / NGO'],
      trim: true
    },
    bloodBankRef: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'BloodBank'
    },
    venue: {
      type: String,
      required: [true, 'Please provide venue address']
    },
    city: {
      type: String,
      required: true
    },
    state: {
      type: String,
      required: true
    },
    lat: {
      type: Number,
      default: 28.6139
    },
    lng: {
      type: Number,
      default: 77.2090
    },
    startDate: {
      type: Date,
      required: true
    },
    endDate: {
      type: Date,
      required: true
    },
    startTime: {
      type: String,
      default: '09:00 AM'
    },
    endTime: {
      type: String,
      default: '05:00 PM'
    },
    contactPhone: {
      type: String,
      required: true
    },
    targetUnits: {
      type: Number,
      default: 100
    },
    unitsCollected: {
      type: Number,
      default: 0
    },
    status: {
      type: String,
      enum: ['Upcoming', 'Ongoing', 'Completed', 'Cancelled'],
      default: 'Upcoming'
    },
    description: {
      type: String,
      default: ''
    },
    registeredDonors: [
      {
        donor: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        registeredAt: { type: Date, default: Date.now },
        timeSlot: { type: String, default: '10:00 AM - 11:00 AM' },
        hasAttended: { type: Boolean, default: false }
      }
    ]
  },
  {
    timestamps: true
  }
);

const Camp = mongoose.model('Camp', campSchema);
module.exports = Camp;

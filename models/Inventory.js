const mongoose = require('mongoose');

const inventorySchema = new mongoose.Schema(
  {
    bloodBank: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'BloodBank',
      required: true
    },
    bloodGroup: {
      type: String,
      required: true,
      enum: ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-']
    },
    componentType: {
      type: String,
      required: true,
      enum: ['Whole Blood', 'Packed Red Blood Cells (PRBC)', 'Platelets (Single Donor / RDP)', 'Fresh Frozen Plasma (FFP)', 'Cryoprecipitate'],
      default: 'Whole Blood'
    },
    unitsAvailable: {
      type: Number,
      required: true,
      min: 0,
      default: 0
    },
    unitsReserved: {
      type: Number,
      default: 0,
      min: 0
    },
    lowStockThreshold: {
      type: Number,
      default: 5
    },
    batches: [
      {
        batchNumber: { type: String, required: true },
        collectedDate: { type: Date, default: Date.now },
        expiryDate: { type: Date, required: true },
        unitsCount: { type: Number, default: 1 },
        donorRef: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        status: {
          type: String,
          enum: ['Available', 'Reserved', 'Used', 'Expired', 'Discarded'],
          default: 'Available'
        }
      }
    ],
    lastUpdatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    }
  },
  {
    timestamps: true
  }
);

// Compound index to ensure uniqueness per blood bank, blood group and component
inventorySchema.index({ bloodBank: 1, bloodGroup: 1, componentType: 1 }, { unique: true });

const Inventory = mongoose.model('Inventory', inventorySchema);
module.exports = Inventory;

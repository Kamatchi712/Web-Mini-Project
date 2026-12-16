const mongoose = require('mongoose');

const inventoryTransactionSchema = new mongoose.Schema(
  {
    bloodBank: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'BloodBank',
      required: true
    },
    inventoryRef: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Inventory'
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
    transactionType: {
      type: String,
      required: true,
      enum: ['RECEIVE', 'ADJUST_ADD', 'ADJUST_DEDUCT', 'RESERVE', 'UNRESERVE', 'ISSUE', 'EXPIRE_DISCARD'],
      default: 'ADJUST_ADD'
    },
    units: {
      type: Number,
      required: true,
      min: 1
    },
    batchNumber: {
      type: String,
      default: ''
    },
    expiryDate: {
      type: Date
    },
    reason: {
      type: String,
      default: ''
    },
    relatedRequest: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'BloodRequest'
    },
    performedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    stockSnapshotAfter: {
      unitsAvailable: Number,
      unitsReserved: Number
    }
  },
  {
    timestamps: true
  }
);

inventoryTransactionSchema.index({ bloodBank: 1, createdAt: -1 });

const InventoryTransaction = mongoose.model('InventoryTransaction', inventoryTransactionSchema);
module.exports = InventoryTransaction;


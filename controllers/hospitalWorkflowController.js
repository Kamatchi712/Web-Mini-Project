const BloodBank = require('../models/BloodBank');
const Inventory = require('../models/Inventory');
const BloodRequest = require('../models/BloodRequest');
const InventoryTransaction = require('../models/InventoryTransaction');
const EmergencyAlert = require('../models/EmergencyAlert');
const Notification = require('../models/Notification');
const User = require('../models/User');
const { getCompatibleDonorGroups, isCompatible } = require('../utils/bloodCompatibility');

const normalizeBloodGroup = (bg) => {
  if (!bg) return bg;
  return bg.replace(/ /g, '+').trim();
};

/**
 * Helper: Resolve the BloodBank document associated with this hospital user.
 * 1. Checks req.user.hospitalInfo.bloodBankRef.
 * 2. If missing, checks if a BloodBank matches by name or phone.
 * 3. Fallback: links to first existing BloodBank, or auto-creates one.
 */
async function resolveHospitalBloodBank(user) {
  if (user.hospitalInfo && user.hospitalInfo.bloodBankRef) {
    const existing = await BloodBank.findById(user.hospitalInfo.bloodBankRef);
    if (existing) return existing;
  }

  // Try matching by facility name or email
  const facilityName = (user.hospitalInfo && user.hospitalInfo.facilityName) || user.name || 'Hospital Blood Bank';
  let bank = await BloodBank.findOne({
    $or: [{ name: facilityName }, { email: user.email }]
  });

  if (!bank) {
    // Pick the primary blood bank if available, otherwise create a new dedicated record
    const allBanks = await BloodBank.find().sort({ createdAt: 1 }).limit(1);
    if (allBanks.length > 0) {
      bank = allBanks[0];
    } else {
      bank = await BloodBank.create({
        name: facilityName,
        licenseNumber: (user.hospitalInfo && user.hospitalInfo.licenseNumber) || `BB-LIC-${Date.now().toString().slice(-6)}`,
        category: 'Private Hospital Blood Bank',
        phone: user.phone || '+1 (555) 000-0000',
        emergencyContact: (user.hospitalInfo && user.hospitalInfo.emergencyPhone) || user.phone || '+1 (555) 000-0000',
        email: user.email,
        location: {
          address: (user.location && user.location.address) || 'Medical Center Drive',
          city: (user.location && user.location.city) || 'New York',
          state: (user.location && user.location.state) || 'NY',
          pincode: (user.location && user.location.pincode) || '10001'
        },
        managerName: user.name
      });
    }
  }

  // Cache reference back to user profile for future queries
  if (!user.hospitalInfo) user.hospitalInfo = {};
  user.hospitalInfo.bloodBankRef = bank._id;
  await User.findByIdAndUpdate(user._id, { 'hospitalInfo.bloodBankRef': bank._id });

  return bank;
}

/**
 * @desc    Get Hospital Dashboard Live Statistics & Summary Cards
 * @route   GET /api/blood-banks/hospital/dashboard-stats
 * @access  Private (Hospital, Admin)
 */
exports.getHospitalDashboardStats = async (req, res, next) => {
  try {
    const bank = await resolveHospitalBloodBank(req.user);
    const now = new Date();
    const soonThreshold = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000); // 7 days

    // 1. Live Inventory Units for this hospital's blood bank
    const inventory = await Inventory.find({ bloodBank: bank._id });
    let totalUnitsAvailable = 0;
    let totalUnitsReserved = 0;
    let lowStockCount = 0;
    let expiringUnitsCount = 0;
    const lowStockGroups = [];

    const bloodGroups = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];
    const stockByGroup = {};
    bloodGroups.forEach(bg => { stockByGroup[bg] = { available: 0, reserved: 0 }; });

    inventory.forEach((item) => {
      // Calculate active, usable batches (non-expired)
      let usableInItem = 0;
      if (item.batches && item.batches.length > 0) {
        item.batches.forEach((b) => {
          if (b.status === 'Available') {
            if (b.expiryDate && new Date(b.expiryDate) < now) {
              b.status = 'Expired'; // Auto-flag
            } else {
              usableInItem += (b.unitsCount || 1);
              if (b.expiryDate && new Date(b.expiryDate) <= soonThreshold) {
                expiringUnitsCount += (b.unitsCount || 1);
              }
            }
          }
        });
      } else {
        usableInItem = item.unitsAvailable;
      }

      const available = Math.max(0, usableInItem);
      const reserved = item.unitsReserved || 0;
      totalUnitsAvailable += available;
      totalUnitsReserved += reserved;

      if (!stockByGroup[item.bloodGroup]) {
        stockByGroup[item.bloodGroup] = { available: 0, reserved: 0 };
      }
      stockByGroup[item.bloodGroup].available += available;
      stockByGroup[item.bloodGroup].reserved += reserved;

      if (available <= (item.lowStockThreshold || 5)) {
        if (!lowStockGroups.includes(item.bloodGroup)) {
          lowStockGroups.push(item.bloodGroup);
          lowStockCount++;
        }
      }
    });

    // 2. Incoming and Outgoing Request Counts
    const city = (req.user.location && req.user.location.city) || '';
    const cityRegex = city ? new RegExp(city.trim(), 'i') : null;

    // Requests assigned to or requested by or matching this hospital
    const pendingRequests = await BloodRequest.countDocuments({
      status: 'Pending',
      $or: [
        { requester: req.user._id },
        ...(cityRegex ? [{ city: cityRegex }] : []),
        { hospitalName: new RegExp(bank.name, 'i') }
      ]
    });

    const urgentRequests = await BloodRequest.countDocuments({
      status: { $in: ['Pending', 'Approved', 'Matched', 'In Progress'] },
      urgencyLevel: { $in: ['Urgent', 'Critical - Immediate SOS'] },
      $or: [
        { requester: req.user._id },
        ...(cityRegex ? [{ city: cityRegex }] : []),
        { hospitalName: new RegExp(bank.name, 'i') }
      ]
    });

    const approvedRequests = await BloodRequest.countDocuments({
      status: 'Approved',
      $or: [
        { requester: req.user._id },
        { hospitalName: new RegExp(bank.name, 'i') }
      ]
    });

    const coordinatingRequests = await BloodRequest.countDocuments({
      status: { $in: ['Matched', 'In Progress'] },
      $or: [
        { requester: req.user._id },
        { hospitalName: new RegExp(bank.name, 'i') }
      ]
    });

    const activeEmergencyAlerts = await EmergencyAlert.countDocuments({
      hospital: req.user._id,
      status: { $in: ['OPEN', 'COORDINATING'] }
    });

    res.status(200).json({
      success: true,
      bank: {
        _id: bank._id,
        name: bank.name,
        city: bank.location.city,
        licenseNumber: bank.licenseNumber
      },
      stats: {
        totalUnitsAvailable,
        totalUnitsReserved,
        pendingRequests,
        urgentRequests,
        approvedRequests,
        coordinatingRequests,
        lowStockCount: lowStockGroups.length,
        lowStockGroups,
        expiringUnitsCount,
        activeEmergencyAlerts,
        stockByGroup
      }
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Get Detailed Blood Inventory for Hospital
 * @route   GET /api/blood-banks/hospital/inventory
 * @access  Private (Hospital, Admin)
 */
exports.getHospitalInventory = async (req, res, next) => {
  try {
    const bank = await resolveHospitalBloodBank(req.user);
    const { bloodGroup, status } = req.query;
    const query = { bloodBank: bank._id };

    if (bloodGroup && bloodGroup !== 'All') {
      query.bloodGroup = normalizeBloodGroup(bloodGroup);
    }

    const items = await Inventory.find(query).sort({ bloodGroup: 1, componentType: 1 });
    const now = new Date();

    // Enrich items with usable counts and check batch expirations
    const enriched = items.map((item) => {
      let expiredCount = 0;
      let soonExpiringCount = 0;
      const weekFromNow = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

      (item.batches || []).forEach((b) => {
        if (b.expiryDate) {
          const exp = new Date(b.expiryDate);
          if (exp < now) {
            expiredCount += (b.unitsCount || 1);
          } else if (exp <= weekFromNow) {
            soonExpiringCount += (b.unitsCount || 1);
          }
        }
      });

      return {
        _id: item._id,
        bloodBank: item.bloodBank,
        bloodGroup: item.bloodGroup,
        componentType: item.componentType,
        unitsAvailable: Math.max(0, item.unitsAvailable),
        unitsReserved: item.unitsReserved || 0,
        lowStockThreshold: item.lowStockThreshold || 5,
        isLowStock: item.unitsAvailable <= (item.lowStockThreshold || 5),
        expiredUnits: expiredCount,
        soonExpiringUnits: soonExpiringCount,
        batches: item.batches,
        updatedAt: item.updatedAt
      };
    });

    res.status(200).json({
      success: true,
      bloodBankId: bank._id,
      bloodBankName: bank.name,
      inventory: enriched
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Get Inventory Transaction Audit Trail
 * @route   GET /api/blood-banks/hospital/transactions
 * @access  Private (Hospital, Admin)
 */
exports.getInventoryTransactions = async (req, res, next) => {
  try {
    const bank = await resolveHospitalBloodBank(req.user);
    const { bloodGroup, transactionType, limit = 50 } = req.query;
    const query = { bloodBank: bank._id };

    if (bloodGroup && bloodGroup !== 'All') {
      query.bloodGroup = normalizeBloodGroup(bloodGroup);
    }
    if (transactionType && transactionType !== 'All') {
      query.transactionType = transactionType;
    }

    const transactions = await InventoryTransaction.find(query)
      .populate('performedBy', 'name email role')
      .populate('relatedRequest', 'patientName hospitalName urgencyLevel status')
      .sort({ createdAt: -1 })
      .limit(Number(limit));

    res.status(200).json({
      success: true,
      count: transactions.length,
      transactions
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Record Inventory Stock Addition or Deduction with Audit Entry
 * @route   POST /api/blood-banks/hospital/inventory/adjust
 * @access  Private (Hospital, Admin)
 */
exports.hospitalAdjustStock = async (req, res, next) => {
  try {
    const bank = await resolveHospitalBloodBank(req.user);
    let { bloodGroup, componentType = 'Whole Blood', action, units, batchNumber, expiryDays = 35, reason } = req.body;
    bloodGroup = normalizeBloodGroup(bloodGroup);

    if (!bloodGroup || !action || !units || Number(units) <= 0) {
      return res.status(400).json({
        success: false,
        message: 'Please provide valid blood group, action (add/deduct), and positive units.'
      });
    }

    const numUnits = Number(units);
    let item = await Inventory.findOne({
      bloodBank: bank._id,
      bloodGroup,
      componentType
    });

    if (!item) {
      item = new Inventory({
        bloodBank: bank._id,
        bloodGroup,
        componentType,
        unitsAvailable: 0,
        unitsReserved: 0,
        lowStockThreshold: 5,
        batches: []
      });
    }

    const now = new Date();
    let transactionType = 'ADJUST_ADD';

    if (action === 'add') {
      const expiry = new Date();
      expiry.setDate(expiry.getDate() + Number(expiryDays));
      const generatedBatch = batchNumber || `BATCH-${Date.now().toString().slice(-6)}`;

      item.unitsAvailable += numUnits;
      item.batches.push({
        batchNumber: generatedBatch,
        collectedDate: now,
        expiryDate: expiry,
        unitsCount: numUnits,
        status: 'Available'
      });
      transactionType = 'ADJUST_ADD';
    } else if (action === 'deduct') {
      if (item.unitsAvailable < numUnits) {
        return res.status(400).json({
          success: false,
          message: `Cannot deduct! Only ${item.unitsAvailable} available units in stock for ${bloodGroup} (${componentType}).`
        });
      }
      item.unitsAvailable -= numUnits;
      transactionType = 'ADJUST_DEDUCT';
    } else {
      return res.status(400).json({ success: false, message: 'Invalid action specified. Must be add or deduct.' });
    }

    item.lastUpdatedBy = req.user.id;
    await item.save();

    // Create Audit Record
    await InventoryTransaction.create({
      bloodBank: bank._id,
      inventoryRef: item._id,
      bloodGroup,
      componentType,
      transactionType,
      units: numUnits,
      batchNumber: batchNumber || '',
      reason: reason || `Manual adjustment: ${action.toUpperCase()}`,
      performedBy: req.user.id,
      stockSnapshotAfter: {
        unitsAvailable: item.unitsAvailable,
        unitsReserved: item.unitsReserved || 0
      }
    });

    // Check if stock is now low to generate internal notification
    if (item.unitsAvailable <= (item.lowStockThreshold || 5)) {
      await Notification.create({
        recipient: req.user._id,
        title: `⚠️ Low Stock Warning: ${bloodGroup}`,
        message: `Inventory for ${bloodGroup} (${componentType}) at ${bank.name} has fallen to ${item.unitsAvailable} unit(s).`,
        type: 'REQUEST_UPDATE',
        urgency: 'high'
      });
    }

    res.status(200).json({
      success: true,
      message: `Stock successfully updated: ${action.toUpperCase()} ${numUnits} units for ${bloodGroup} (${componentType}).`,
      inventoryItem: item
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Get Incoming Recipient Blood Requests for Hospital
 * @route   GET /api/blood-banks/hospital/incoming-requests
 * @access  Private (Hospital, Admin)
 */
exports.getHospitalIncomingRequests = async (req, res, next) => {
  try {
    const bank = await resolveHospitalBloodBank(req.user);
    const { bloodGroup, urgencyLevel, status, search } = req.query;
    const query = {};

    if (status && status !== 'All') {
      query.status = status;
    }

    if (bloodGroup && bloodGroup !== 'All') {
      query.bloodGroup = normalizeBloodGroup(bloodGroup);
    }

    if (urgencyLevel && urgencyLevel !== 'All') {
      query.urgencyLevel = urgencyLevel;
    }

    const city = (req.user.location && req.user.location.city) || '';
    const cityRegex = city ? new RegExp(city.trim(), 'i') : null;

    // Scoped matching: requests directed to this hospital facility, in this city, or submitted by this hospital
    query.$or = [
      { hospitalName: new RegExp(bank.name, 'i') },
      { requester: req.user._id },
      ...(cityRegex ? [{ city: cityRegex }] : [])
    ];

    if (search && search.trim() !== '') {
      const sReg = new RegExp(search.trim(), 'i');
      query.$and = [
        {
          $or: [{ patientName: sReg }, { hospitalName: sReg }, { contactPerson: sReg }, { city: sReg }]
        }
      ];
    }

    const requests = await BloodRequest.find(query)
      .populate('requester', 'name email phone role')
      .populate('matchedDonors.donor', 'name bloodGroup phone availableToDonate')
      .populate('fulfilledDonors.donor', 'name bloodGroup')
      .sort({ createdAt: -1 })
      .limit(50);

    // Attach usable inventory check for each request against this bank
    const enrichedRequests = await Promise.all(
      requests.map(async (br) => {
        const inv = await Inventory.findOne({
          bloodBank: bank._id,
          bloodGroup: br.bloodGroup,
          componentType: br.componentType || 'Whole Blood'
        });

        const available = inv ? Math.max(0, inv.unitsAvailable) : 0;
        const remainingNeeded = Math.max(0, br.unitsRequired - (br.unitsFulfilled || 0));
        const shortage = Math.max(0, remainingNeeded - available);

        return {
          ...br.toObject(),
          hospitalInventoryAvailable: available,
          hospitalInventoryShortage: shortage,
          hasSufficientStock: available >= remainingNeeded
        };
      })
    );

    res.status(200).json({
      success: true,
      count: enrichedRequests.length,
      requests: enrichedRequests
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Check Stock for a Specific Blood Request (Check Stock First Workflow)
 * @route   GET /api/blood-banks/hospital/check-stock/:requestId
 * @access  Private (Hospital, Admin)
 */
exports.checkStockForRequest = async (req, res, next) => {
  try {
    const bank = await resolveHospitalBloodBank(req.user);
    const request = await BloodRequest.findById(req.params.requestId);

    if (!request) {
      return res.status(404).json({ success: false, message: 'Blood request not found.' });
    }

    const bloodGroup = request.bloodGroup;
    const componentType = request.componentType || 'Whole Blood';

    // Direct match inventory
    const directInventory = await Inventory.findOne({
      bloodBank: bank._id,
      bloodGroup,
      componentType
    });

    const directAvailable = directInventory ? Math.max(0, directInventory.unitsAvailable) : 0;
    const remainingUnits = Math.max(0, request.unitsRequired - (request.unitsFulfilled || 0));
    const directShortage = Math.max(0, remainingUnits - directAvailable);

    // Compatible blood groups inventory check
    const compatibleGroups = getCompatibleDonorGroups(bloodGroup, componentType);
    const compatibleInventories = await Inventory.find({
      bloodBank: bank._id,
      bloodGroup: { $in: compatibleGroups },
      componentType
    });

    const compatibleStockBreakdown = compatibleInventories.map((ci) => ({
      bloodGroup: ci.bloodGroup,
      unitsAvailable: ci.unitsAvailable,
      unitsReserved: ci.unitsReserved || 0
    }));

    // Check if an emergency alert already exists for this request
    const existingAlert = await EmergencyAlert.findOne({ relatedRequest: request._id });

    res.status(200).json({
      success: true,
      requestId: request._id,
      patientName: request.patientName,
      requestedBloodGroup: bloodGroup,
      componentType,
      unitsRequired: request.unitsRequired,
      unitsFulfilled: request.unitsFulfilled || 0,
      unitsReserved: request.unitsReserved || 0,
      remainingUnits,
      directAvailable,
      directShortage,
      hasSufficientDirectStock: directAvailable >= remainingUnits,
      compatibleGroups,
      compatibleStockBreakdown,
      emergencyAlert: existingAlert
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Approve Request & Safely Reserve Stock (Scenario A)
 * @route   POST /api/blood-banks/hospital/requests/:id/approve-reserve
 * @access  Private (Hospital, Admin)
 */
exports.approveAndReserveStock = async (req, res, next) => {
  try {
    const bank = await resolveHospitalBloodBank(req.user);
    const { unitsToReserve, remarks } = req.body;
    const bloodRequest = await BloodRequest.findById(req.params.id);

    if (!bloodRequest) {
      return res.status(404).json({ success: false, message: 'Blood request not found.' });
    }

    const bloodGroup = bloodRequest.bloodGroup;
    const componentType = bloodRequest.componentType || 'Whole Blood';
    const reserveQty = Number(unitsToReserve) || Math.max(1, bloodRequest.unitsRequired - (bloodRequest.unitsFulfilled || 0));

    // ATOMIC SAFE RESERVATION QUERY:
    // Only reserve if unitsAvailable >= reserveQty, decrement unitsAvailable and increment unitsReserved
    const updatedInventory = await Inventory.findOneAndUpdate(
      {
        bloodBank: bank._id,
        bloodGroup,
        componentType,
        unitsAvailable: { $gte: reserveQty }
      },
      {
        $inc: { unitsAvailable: -reserveQty, unitsReserved: reserveQty },
        $set: { lastUpdatedBy: req.user._id }
      },
      { new: true }
    );

    if (!updatedInventory) {
      return res.status(400).json({
        success: false,
        message: `Insufficient usable stock! Could not reserve ${reserveQty} unit(s) of ${bloodGroup} (${componentType}).`
      });
    }

    // Update BloodRequest with reservation details
    bloodRequest.status = 'Approved';
    bloodRequest.unitsReserved = (bloodRequest.unitsReserved || 0) + reserveQty;
    bloodRequest.inventoryReservation = {
      inventoryRef: updatedInventory._id,
      bloodBankRef: bank._id,
      reservedUnits: bloodRequest.unitsReserved,
      reservedAt: new Date()
    };
    await bloodRequest.save();

    // Log Inventory Transaction
    await InventoryTransaction.create({
      bloodBank: bank._id,
      inventoryRef: updatedInventory._id,
      bloodGroup,
      componentType,
      transactionType: 'RESERVE',
      units: reserveQty,
      relatedRequest: bloodRequest._id,
      reason: remarks || `Units reserved for approved request #${bloodRequest._id.toString().slice(-6)} (Patient: ${bloodRequest.patientName})`,
      performedBy: req.user._id,
      stockSnapshotAfter: {
        unitsAvailable: updatedInventory.unitsAvailable,
        unitsReserved: updatedInventory.unitsReserved
      }
    });

    // Notify Recipient
    if (bloodRequest.requester) {
      await Notification.create({
        recipient: bloodRequest.requester,
        title: `✅ Blood Request Approved & Units Reserved!`,
        message: `Your request for ${bloodRequest.patientName} (${bloodGroup}) has been approved by ${bank.name}. ${reserveQty} unit(s) are securely reserved.`,
        type: 'REQUEST_UPDATE',
        urgency: 'high',
        relatedRequest: bloodRequest._id
      });
    }

    res.status(200).json({
      success: true,
      message: `Request approved! ${reserveQty} unit(s) of ${bloodGroup} atomically reserved in inventory.`,
      request: bloodRequest,
      inventory: updatedInventory
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Issue Reserved Blood Units (Scenario A final issuance)
 * @route   POST /api/blood-banks/hospital/requests/:id/issue
 * @access  Private (Hospital, Admin)
 */
exports.issueBloodUnits = async (req, res, next) => {
  try {
    const bank = await resolveHospitalBloodBank(req.user);
    const { unitsToIssue, recipientName, nurseStaff, remarks } = req.body;
    const bloodRequest = await BloodRequest.findById(req.params.id);

    if (!bloodRequest) {
      return res.status(404).json({ success: false, message: 'Blood request not found.' });
    }

    const bloodGroup = bloodRequest.bloodGroup;
    const componentType = bloodRequest.componentType || 'Whole Blood';
    const issueQty = Number(unitsToIssue) || bloodRequest.unitsReserved || 1;

    if (issueQty <= 0) {
      return res.status(400).json({ success: false, message: 'Invalid units count to issue.' });
    }

    // ATOMIC SAFE ISSUANCE:
    // Decrement from unitsReserved
    const updatedInventory = await Inventory.findOneAndUpdate(
      {
        bloodBank: bank._id,
        bloodGroup,
        componentType,
        unitsReserved: { $gte: issueQty }
      },
      {
        $inc: { unitsReserved: -issueQty },
        $set: { lastUpdatedBy: req.user._id }
      },
      { new: true }
    );

    if (!updatedInventory) {
      return res.status(400).json({
        success: false,
        message: `Cannot issue! There are fewer than ${issueQty} reserved unit(s) in inventory.`
      });
    }

    // Update BloodRequest records
    bloodRequest.unitsReserved = Math.max(0, (bloodRequest.unitsReserved || 0) - issueQty);
    bloodRequest.unitsIssued = (bloodRequest.unitsIssued || 0) + issueQty;
    bloodRequest.unitsFulfilled = (bloodRequest.unitsFulfilled || 0) + issueQty;

    if (bloodRequest.unitsFulfilled >= bloodRequest.unitsRequired) {
      bloodRequest.status = 'Completed';
    } else {
      bloodRequest.status = 'In Progress';
    }
    await bloodRequest.save();

    // Log Inventory Transaction
    await InventoryTransaction.create({
      bloodBank: bank._id,
      inventoryRef: updatedInventory._id,
      bloodGroup,
      componentType,
      transactionType: 'ISSUE',
      units: issueQty,
      relatedRequest: bloodRequest._id,
      reason: remarks || `Issued ${issueQty} units to ${recipientName || bloodRequest.patientName} (Handled by: ${nurseStaff || req.user.name})`,
      performedBy: req.user._id,
      stockSnapshotAfter: {
        unitsAvailable: updatedInventory.unitsAvailable,
        unitsReserved: updatedInventory.unitsReserved
      }
    });

    // Notify Recipient
    if (bloodRequest.requester) {
      await Notification.create({
        recipient: bloodRequest.requester,
        title: `🩸 Blood Issued: ${issueQty} Unit(s) Ready`,
        message: `${issueQty} unit(s) of ${bloodGroup} have been officially issued for patient ${bloodRequest.patientName} at ${bank.name}. Request status: ${bloodRequest.status}.`,
        type: 'REQUEST_UPDATE',
        urgency: 'high',
        relatedRequest: bloodRequest._id
      });
    }

    res.status(200).json({
      success: true,
      message: `Successfully issued ${issueQty} unit(s). Request status updated to ${bloodRequest.status}.`,
      request: bloodRequest,
      inventory: updatedInventory
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Reject Blood Request with Reason
 * @route   POST /api/blood-banks/hospital/requests/:id/reject
 * @access  Private (Hospital, Admin)
 */
exports.rejectHospitalRequest = async (req, res, next) => {
  try {
    const { reason } = req.body;
    const bloodRequest = await BloodRequest.findById(req.params.id);

    if (!bloodRequest) {
      return res.status(404).json({ success: false, message: 'Blood request not found.' });
    }

    // If units were previously reserved, unreserve them safely
    if (bloodRequest.unitsReserved > 0 && bloodRequest.inventoryReservation && bloodRequest.inventoryReservation.inventoryRef) {
      await Inventory.findByIdAndUpdate(bloodRequest.inventoryReservation.inventoryRef, {
        $inc: {
          unitsAvailable: bloodRequest.unitsReserved,
          unitsReserved: -bloodRequest.unitsReserved
        }
      });

      await InventoryTransaction.create({
        bloodBank: bloodRequest.inventoryReservation.bloodBankRef,
        inventoryRef: bloodRequest.inventoryReservation.inventoryRef,
        bloodGroup: bloodRequest.bloodGroup,
        componentType: bloodRequest.componentType || 'Whole Blood',
        transactionType: 'UNRESERVE',
        units: bloodRequest.unitsReserved,
        relatedRequest: bloodRequest._id,
        reason: `Unreserved due to rejection: ${reason || 'Request rejected'}`,
        performedBy: req.user._id
      });

      bloodRequest.unitsReserved = 0;
    }

    bloodRequest.status = 'Rejected';
    await bloodRequest.save();

    // Notify Recipient
    if (bloodRequest.requester) {
      await Notification.create({
        recipient: bloodRequest.requester,
        title: `❌ Blood Request Rejected`,
        message: `Your blood request for ${bloodRequest.patientName} was rejected by hospital staff. Reason: ${reason || 'Capacity / verification constraints'}.`,
        type: 'REQUEST_UPDATE',
        urgency: 'high',
        relatedRequest: bloodRequest._id
      });
    }

    res.status(200).json({
      success: true,
      message: 'Blood request has been rejected.',
      request: bloodRequest
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Create Emergency Alert & Donor Coordination (Scenario B)
 * @route   POST /api/blood-banks/hospital/emergency-alerts
 * @access  Private (Hospital, Admin)
 */
exports.createEmergencyAlert = async (req, res, next) => {
  try {
    const bank = await resolveHospitalBloodBank(req.user);
    const { requestId, notes, reAlert = false } = req.body;

    const bloodRequest = await BloodRequest.findById(requestId);
    if (!bloodRequest) {
      return res.status(404).json({ success: false, message: 'Blood request not found.' });
    }

    // Check usable stock
    const inv = await Inventory.findOne({
      bloodBank: bank._id,
      bloodGroup: bloodRequest.bloodGroup,
      componentType: bloodRequest.componentType || 'Whole Blood'
    });
    const usableStock = inv ? Math.max(0, inv.unitsAvailable) : 0;
    const remainingUnits = Math.max(0, bloodRequest.unitsRequired - (bloodRequest.unitsFulfilled || 0));
    const shortage = Math.max(0, remainingUnits - usableStock);

    // Prevent duplicate active alerts unless reAlert flag is explicitly true
    let alert = await EmergencyAlert.findOne({ relatedRequest: bloodRequest._id });

    if (alert && !reAlert) {
      return res.status(200).json({
        success: true,
        message: 'Active emergency coordination alert already exists for this request.',
        alert,
        isExisting: true
      });
    }

    // Search eligible compatible donors in the city
    const compatibleGroups = getCompatibleDonorGroups(bloodRequest.bloodGroup, bloodRequest.componentType);
    const donors = await User.find({
      role: 'donor',
      isActive: true,
      availableToDonate: true,
      bloodGroup: { $in: compatibleGroups },
      'location.city': { $regex: new RegExp(bloodRequest.city.trim(), 'i') }
    }).select('name phone email bloodGroup location badge lastDonationDate');

    // Create notifications for matching donors
    const notifPromises = donors.map((d) => {
      // Add to matchedDonors array if not already present
      const alreadyMatched = bloodRequest.matchedDonors.some(
        (m) => m.donor && m.donor.toString() === d._id.toString()
      );
      if (!alreadyMatched) {
        bloodRequest.matchedDonors.push({
          donor: d._id,
          status: 'Notified',
          notifiedAt: new Date()
        });
      }

      return Notification.create({
        recipient: d._id,
        title: `🚨 CRITICAL EMERGENCY SOS: ${bloodRequest.bloodGroup} Needed at ${bank.name}`,
        message: `Urgent shortage of ${shortage} unit(s) for patient ${bloodRequest.patientName}. Hospital ${bank.name} (${bloodRequest.city}) needs immediate donor support. Can you help?`,
        type: 'EMERGENCY_SOS',
        urgency: 'critical',
        relatedRequest: bloodRequest._id,
        metadata: {
          patientName: bloodRequest.patientName,
          bloodGroup: bloodRequest.bloodGroup,
          hospitalName: bank.name,
          contactPhone: bloodRequest.contactPhone,
          city: bloodRequest.city
        }
      });
    });

    await Promise.all(notifPromises);

    if (alert) {
      alert.alertCount += 1;
      alert.lastAlertSentAt = new Date();
      alert.shortageUnits = shortage;
      alert.usableStockAtAlert = usableStock;
      alert.status = 'COORDINATING';
      alert.notifiedDonorsCount = donors.length;
      alert.coordinationHistory.push({
        action: 'RE_ALERT_SENT',
        note: notes || `Re-dispatched emergency alert to ${donors.length} donors.`,
        recordedBy: req.user._id,
        timestamp: new Date()
      });
      await alert.save();
    } else {
      alert = await EmergencyAlert.create({
        relatedRequest: bloodRequest._id,
        hospital: req.user._id,
        hospitalFacilityName: bank.name,
        bloodGroup: bloodRequest.bloodGroup,
        componentType: bloodRequest.componentType || 'Whole Blood',
        requiredUnits: bloodRequest.unitsRequired,
        usableStockAtAlert: usableStock,
        shortageUnits: shortage,
        urgencyLevel: bloodRequest.urgencyLevel,
        status: 'COORDINATING',
        notifiedDonorsCount: donors.length,
        notes: notes || `Hospital stock insufficient: ${usableStock} available vs ${bloodRequest.unitsRequired} needed.`,
        coordinationHistory: [
          {
            action: 'ALERT_INITIATED',
            note: `Dispatched SOS to ${donors.length} compatible nearby donors.`,
            recordedBy: req.user._id,
            timestamp: new Date()
          }
        ]
      });
    }

    bloodRequest.status = 'Matched';
    bloodRequest.sosBroadcastSent = true;
    await bloodRequest.save();

    // Notify Recipient about coordination
    if (bloodRequest.requester) {
      await Notification.create({
        recipient: bloodRequest.requester,
        title: `🚨 Emergency Donor Matching Initiated`,
        message: `Hospital inventory had insufficient units, so ${bank.name} has dispatched an emergency alert to ${donors.length} compatible donors nearby. We are actively tracking donor responses.`,
        type: 'REQUEST_UPDATE',
        urgency: 'high',
        relatedRequest: bloodRequest._id
      });
    }

    res.status(201).json({
      success: true,
      message: `Emergency alert initiated! ${donors.length} compatible donors notified in ${bloodRequest.city}.`,
      alert,
      donorsCount: donors.length,
      shortage
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Get Emergency Alerts for Hospital
 * @route   GET /api/blood-banks/hospital/emergency-alerts
 * @access  Private (Hospital, Admin)
 */
exports.getHospitalEmergencyAlerts = async (req, res, next) => {
  try {
    const { status } = req.query;
    const query = { hospital: req.user._id };

    if (status && status !== 'All') {
      query.status = status;
    }

    const alerts = await EmergencyAlert.find(query)
      .populate('relatedRequest')
      .populate('coordinationHistory.recordedBy', 'name role')
      .sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      count: alerts.length,
      alerts
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Update Emergency Alert Status & Coordination Note
 * @route   PATCH /api/blood-banks/hospital/emergency-alerts/:id
 * @access  Private (Hospital, Admin)
 */
exports.updateEmergencyAlertStatus = async (req, res, next) => {
  try {
    const { status, note } = req.body;
    const alert = await EmergencyAlert.findOne({ _id: req.params.id, hospital: req.user._id });

    if (!alert) {
      return res.status(404).json({ success: false, message: 'Emergency alert record not found.' });
    }

    if (status) alert.status = status;
    if (note) {
      alert.coordinationHistory.push({
        action: `STATUS_${status || alert.status}`,
        note,
        recordedBy: req.user._id,
        timestamp: new Date()
      });
    }

    await alert.save();

    res.status(200).json({
      success: true,
      message: 'Emergency alert updated successfully.',
      alert
    });
  } catch (error) {
    next(error);
  }
};


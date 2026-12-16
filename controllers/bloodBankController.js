const BloodBank = require('../models/BloodBank');
const Inventory = require('../models/Inventory');

// @desc    Get all blood banks with optional city filter
// @route   GET /api/blood-banks
// @access  Public
exports.getBloodBanks = async (req, res, next) => {
  try {
    const { city, category, search } = req.query;
    const query = {};

    if (city && city.trim() !== '') {
      query['location.city'] = { $regex: new RegExp(city.trim(), 'i') };
    }
    if (category && category !== 'All') {
      query.category = category;
    }
    if (search && search.trim() !== '') {
      const regex = new RegExp(search.trim(), 'i');
      query.$or = [{ name: regex }, { 'location.city': regex }, { 'location.address': regex }];
    }

    const bloodBanks = await BloodBank.find(query).sort({ name: 1 });

    res.status(200).json({
      success: true,
      count: bloodBanks.length,
      bloodBanks
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get blood bank details and live inventory
// @route   GET /api/blood-banks/:id
// @access  Public
exports.getBloodBankById = async (req, res, next) => {
  try {
    const bloodBank = await BloodBank.findById(req.params.id);
    if (!bloodBank) {
      return res.status(404).json({ success: false, message: 'Blood bank not found' });
    }

    const inventory = await Inventory.find({ bloodBank: bloodBank._id });

    res.status(200).json({
      success: true,
      bloodBank,
      inventory
    });
  } catch (error) {
    next(error);
  }
};

const normalizeBloodGroup = (bg) => {
  if (!bg) return bg;
  return bg.replace(/ /g, '+').trim();
};

// @desc    Get consolidated global inventory summary by blood group & component
// @route   GET /api/blood-banks/inventory/summary
// @access  Public
exports.getInventorySummary = async (req, res, next) => {
  try {
    let { city, bloodGroup, componentType } = req.query;
    bloodGroup = normalizeBloodGroup(bloodGroup);

    const matchStage = {};
    if (bloodGroup && bloodGroup !== 'All') {
      matchStage.bloodGroup = bloodGroup;
    }
    if (componentType && componentType !== 'All') {
      matchStage.componentType = componentType;
    }

    const summary = await Inventory.aggregate([
      { $match: matchStage },
      {
        $group: {
          _id: { bloodGroup: '$bloodGroup', componentType: '$componentType' },
          totalAvailable: { $sum: '$unitsAvailable' },
          totalReserved: { $sum: '$unitsReserved' },
          banksCount: { $sum: 1 }
        }
      },
      { $sort: { '_id.bloodGroup': 1 } }
    ]);

    // Format summary for easy UI chart / table consumption
    const groups = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];
    const formatted = groups.map((grp) => {
      const items = summary.filter((s) => s._id.bloodGroup === grp);
      const totalUnits = items.reduce((acc, curr) => acc + curr.totalAvailable, 0);
      let status = 'Sufficient';
      if (totalUnits < 15) status = 'Critical Low';
      else if (totalUnits < 30) status = 'Moderate';

      return {
        bloodGroup: grp,
        totalUnits,
        status,
        components: items.map((i) => ({
          component: i._id.componentType,
          units: i.totalAvailable
        }))
      };
    });

    res.status(200).json({
      success: true,
      summary: formatted
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Update / Adjust stock units in blood bank inventory
// @route   POST /api/blood-banks/:id/inventory/adjust
// @access  Private (Hospital, Admin)
exports.adjustInventoryStock = async (req, res, next) => {
  try {
    const { bloodGroup, componentType = 'Whole Blood', action, units, batchNumber, expiryDays = 35 } = req.body;
    const bloodBankId = req.params.id;

    if (!bloodGroup || !action || !units || Number(units) <= 0) {
      return res.status(400).json({
        success: false,
        message: 'Please provide valid blood group, action (add/deduct), and positive units count.'
      });
    }

    let item = await Inventory.findOne({
      bloodBank: bloodBankId,
      bloodGroup,
      componentType
    });

    if (!item) {
      item = new Inventory({
        bloodBank: bloodBankId,
        bloodGroup,
        componentType,
        unitsAvailable: 0,
        lowStockThreshold: 5,
        batches: []
      });
    }

    const numUnits = Number(units);

    if (action === 'add') {
      item.unitsAvailable += numUnits;
      const expiry = new Date();
      expiry.setDate(expiry.getDate() + Number(expiryDays));

      item.batches.push({
        batchNumber: batchNumber || `BATCH-${Date.now().toString().slice(-6)}`,
        collectedDate: new Date(),
        expiryDate: expiry,
        unitsCount: numUnits,
        status: 'Available'
      });
    } else if (action === 'deduct') {
      if (item.unitsAvailable < numUnits) {
        return res.status(400).json({
          success: false,
          message: `Insufficient stock! Only ${item.unitsAvailable} unit(s) available for ${bloodGroup} (${componentType}).`
        });
      }
      item.unitsAvailable -= numUnits;
    }

    item.lastUpdatedBy = req.user.id;
    await item.save();

    res.status(200).json({
      success: true,
      message: `Stock successfully updated: ${action.toUpperCase()} ${numUnits} units for ${bloodGroup} (${componentType}).`,
      inventoryItem: item
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Create Blood Bank facility
// @route   POST /api/blood-banks
// @access  Private (Admin)
exports.createBloodBank = async (req, res, next) => {
  try {
    const bloodBank = await BloodBank.create(req.body);
    res.status(201).json({
      success: true,
      message: 'Blood Bank facility registered successfully.',
      bloodBank
    });
  } catch (error) {
    next(error);
  }
};

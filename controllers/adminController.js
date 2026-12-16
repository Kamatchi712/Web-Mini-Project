const User = require('../models/User');
const BloodRequest = require('../models/BloodRequest');
const BloodBank = require('../models/BloodBank');
const Inventory = require('../models/Inventory');
const Camp = require('../models/Camp');
const DonationRecord = require('../models/DonationRecord');
const Notification = require('../models/Notification');

// @desc    Get complete system analytics and KPIs
// @route   GET /api/admin/stats
// @access  Private (Admin)
exports.getDashboardStats = async (req, res, next) => {
  try {
    const totalDonors = await User.countDocuments({ role: 'donor' });
    const activeDonors = await User.countDocuments({ role: 'donor', availableToDonate: true, isActive: true });
    const totalRecipients = await User.countDocuments({ role: 'recipient' });
    const totalHospitals = await User.countDocuments({ role: 'hospital' });
    
    const totalRequests = await BloodRequest.countDocuments();
    const activeEmergencies = await BloodRequest.countDocuments({
      status: { $in: ['Pending', 'Matched', 'In Progress'] }
    });
    const fulfilledRequests = await BloodRequest.countDocuments({ status: 'Fulfilled' });
    const criticalSOSCount = await BloodRequest.countDocuments({
      urgencyLevel: 'Critical - Immediate SOS',
      status: { $in: ['Pending', 'Matched', 'In Progress'] }
    });

    const totalCamps = await Camp.countDocuments();
    const upcomingCamps = await Camp.countDocuments({ status: 'Upcoming' });

    const totalDonations = await DonationRecord.countDocuments();
    
    // Aggregation: Units collected and lives impacted
    const donationStats = await DonationRecord.aggregate([
      {
        $group: {
          _id: null,
          totalUnits: { $sum: '$units' },
          totalLivesImpacted: { $sum: '$livesImpacted' }
        }
      }
    ]);

    // Blood Stock breakdown by Blood Group
    const inventoryByGroup = await Inventory.aggregate([
      {
        $group: {
          _id: '$bloodGroup',
          totalUnits: { $sum: '$unitsAvailable' }
        }
      },
      { $sort: { _id: 1 } }
    ]);

    // Donors breakdown by Blood Group
    const donorsByGroup = await User.aggregate([
      { $match: { role: 'donor' } },
      {
        $group: {
          _id: '$bloodGroup',
          count: { $sum: 1 }
        }
      },
      { $sort: { _id: 1 } }
    ]);

    res.status(200).json({
      success: true,
      stats: {
        totalDonors,
        activeDonors,
        totalRecipients,
        totalHospitals,
        totalRequests,
        activeEmergencies,
        criticalSOSCount,
        fulfilledRequests,
        totalCamps,
        upcomingCamps,
        totalDonations,
        totalUnitsCollected: donationStats[0] ? donationStats[0].totalUnits : 0,
        totalLivesImpacted: donationStats[0] ? donationStats[0].totalLivesImpacted : 0,
        inventoryByGroup,
        donorsByGroup
      }
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get all users list with role & status filters
// @route   GET /api/admin/users
// @access  Private (Admin)
exports.getAllUsers = async (req, res, next) => {
  try {
    const { role, search, isActive, page = 1, limit = 50 } = req.query;
    const query = {};

    if (role && role !== 'All') {
      query.role = role;
    }
    if (isActive !== undefined && isActive !== 'All') {
      query.isActive = isActive === 'true';
    }
    if (search && search.trim() !== '') {
      const reg = new RegExp(search.trim(), 'i');
      query.$or = [{ name: reg }, { email: reg }, { phone: reg }, { 'location.city': reg }];
    }

    const skip = (Number(page) - 1) * Number(limit);
    const total = await User.countDocuments(query);
    const users = await User.find(query)
      .select('-password')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(Number(limit));

    res.status(200).json({
      success: true,
      count: users.length,
      total,
      users
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Toggle user status (activate / deactivate)
// @route   PATCH /api/admin/users/:id/status
// @access  Private (Admin)
exports.toggleUserStatus = async (req, res, next) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    user.isActive = !user.isActive;
    await user.save();

    res.status(200).json({
      success: true,
      message: `User ${user.name} is now ${user.isActive ? 'ACTIVE' : 'DEACTIVATED'}`,
      user
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Verify hospital / user credentials
// @route   PATCH /api/admin/users/:id/verify
// @access  Private (Admin)
exports.verifyUser = async (req, res, next) => {
  try {
    const user = await User.findByIdAndUpdate(
      req.params.id,
      { isVerified: true },
      { new: true }
    );

    res.status(200).json({
      success: true,
      message: `User ${user.name} verified successfully.`,
      user
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Broadcast global alert to all users
// @route   POST /api/admin/broadcast
// @access  Private (Admin)
exports.broadcastGlobalAlert = async (req, res, next) => {
  try {
    const { title, message, urgency = 'high', targetRole = 'All' } = req.body;

    const query = { isActive: true };
    if (targetRole && targetRole !== 'All') {
      query.role = targetRole;
    }

    const users = await User.find(query).select('_id');

    const notifs = users.map((u) =>
      Notification.create({
        recipient: u._id,
        title: title || '📢 Official Blood Network Announcement',
        message,
        type: 'SYSTEM_BROADCAST',
        urgency
      })
    );

    await Promise.all(notifs);

    res.status(200).json({
      success: true,
      message: `Announcement broadcast sent to ${users.length} users.`
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get all blood requests for admin governance
// @route   GET /api/admin/requests
// @access  Private (Admin)
exports.getAllRequests = async (req, res, next) => {
  try {
    const { status, bloodGroup, search, page = 1, limit = 50 } = req.query;
    const query = {};

    if (status && status !== 'All') {
      query.status = status;
    }
    if (bloodGroup && bloodGroup !== 'All') {
      query.bloodGroup = bloodGroup.replace(/ /g, '+').trim();
    }
    if (search && search.trim() !== '') {
      const reg = new RegExp(search.trim(), 'i');
      query.$or = [{ patientName: reg }, { hospitalName: reg }, { city: reg }, { contactPerson: reg }];
    }

    const skip = (Number(page) - 1) * Number(limit);
    const total = await BloodRequest.countDocuments(query);
    const requests = await BloodRequest.find(query)
      .populate('requester', 'name email phone role hospitalInfo')
      .populate('matchedDonors.donor', 'name bloodGroup phone badge')
      .populate('fulfilledDonors.donor', 'name bloodGroup')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(Number(limit));

    res.status(200).json({
      success: true,
      count: requests.length,
      total,
      requests
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get all completed donations and system transfusion history
// @route   GET /api/admin/donations
// @access  Private (Admin)
exports.getAllDonations = async (req, res, next) => {
  try {
    const { search, page = 1, limit = 50 } = req.query;
    const query = {};

    const skip = (Number(page) - 1) * Number(limit);
    const total = await DonationRecord.countDocuments(query);
    const donations = await DonationRecord.find(query)
      .populate('donor', 'name email phone bloodGroup badge location')
      .populate('bloodBank', 'name location managerName phone')
      .populate('requestRef', 'patientName hospitalName urgencyLevel')
      .sort({ donationDate: -1 })
      .skip(skip)
      .limit(Number(limit));

    res.status(200).json({
      success: true,
      count: donations.length,
      total,
      donations
    });
  } catch (error) {
    next(error);
  }
};


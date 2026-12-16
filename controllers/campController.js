const Camp = require('../models/Camp');
const Notification = require('../models/Notification');
const User = require('../models/User');

// @desc    Get all donation camps with filters
// @route   GET /api/camps
// @access  Public
exports.getCamps = async (req, res, next) => {
  try {
    const { city, status, upcomingOnly } = req.query;
    const query = {};

    if (city && city.trim() !== '') {
      query.city = { $regex: new RegExp(city.trim(), 'i') };
    }

    if (status && status !== 'All') {
      query.status = status;
    } else if (upcomingOnly === 'true') {
      query.status = { $in: ['Upcoming', 'Ongoing'] };
    }

    const camps = await Camp.find(query)
      .populate('bloodBankRef', 'name location phone')
      .sort({ startDate: 1 });

    res.status(200).json({
      success: true,
      count: camps.length,
      camps
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get single camp details
// @route   GET /api/camps/:id
// @access  Public
exports.getCampById = async (req, res, next) => {
  try {
    const camp = await Camp.findById(req.params.id)
      .populate('bloodBankRef', 'name location phone email')
      .populate('registeredDonors.donor', 'name bloodGroup phone email badge');

    if (!camp) {
      return res.status(404).json({ success: false, message: 'Camp not found' });
    }

    res.status(200).json({
      success: true,
      camp
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Create new blood donation camp
// @route   POST /api/camps
// @access  Private (Hospital, Admin)
exports.createCamp = async (req, res, next) => {
  try {
    const camp = await Camp.create(req.body);

    // Notify nearby donors about the new blood camp
    const nearbyDonors = await User.find({
      role: 'donor',
      isActive: true,
      'location.city': { $regex: new RegExp(camp.city.trim(), 'i') }
    }).select('_id');

    const notifs = nearbyDonors.map((d) =>
      Notification.create({
        recipient: d._id,
        title: `🩸 Upcoming Blood Donation Camp: ${camp.title}`,
        message: `A blood donation camp is scheduled on ${new Date(camp.startDate).toLocaleDateString()} at ${camp.venue}, ${camp.city}. Pre-register now!`,
        type: 'CAMP_ALERT',
        urgency: 'medium',
        relatedCamp: camp._id
      })
    );
    await Promise.all(notifs);

    res.status(201).json({
      success: true,
      message: 'Blood donation camp scheduled and nearby donors notified!',
      camp
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Donor registers for blood donation camp
// @route   POST /api/camps/:id/register
// @access  Private (Donor)
exports.registerForCamp = async (req, res, next) => {
  try {
    const { timeSlot } = req.body;
    const camp = await Camp.findById(req.params.id);

    if (!camp) {
      return res.status(404).json({ success: false, message: 'Camp not found' });
    }

    // Check if already registered
    const isAlreadyRegistered = camp.registeredDonors.some(
      (r) => r.donor && r.donor.toString() === req.user.id
    );

    if (isAlreadyRegistered) {
      return res.status(400).json({
        success: false,
        message: 'You have already registered for this blood donation camp.'
      });
    }

    camp.registeredDonors.push({
      donor: req.user.id,
      timeSlot: timeSlot || '10:00 AM - 11:00 AM',
      registeredAt: new Date()
    });

    await camp.save();

    // Send confirmation notification
    await Notification.create({
      recipient: req.user.id,
      title: '✅ Camp Registration Confirmed',
      message: `You are booked for "${camp.title}" on ${new Date(camp.startDate).toLocaleDateString()} (${timeSlot || '10:00 AM - 11:00 AM'}). Venue: ${camp.venue}.`,
      type: 'CAMP_ALERT',
      urgency: 'low',
      relatedCamp: camp._id
    });

    res.status(200).json({
      success: true,
      message: 'Successfully registered for donation camp!',
      camp
    });
  } catch (error) {
    next(error);
  }
};

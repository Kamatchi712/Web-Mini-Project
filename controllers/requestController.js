const BloodRequest = require('../models/BloodRequest');
const User = require('../models/User');
const Notification = require('../models/Notification');
const DonationRecord = require('../models/DonationRecord');
const { getCompatibleDonorGroups, calculateDistance } = require('../utils/bloodCompatibility');

// Generate unique certificate ID
const generateCertNumber = () => {
  const prefix = 'BDEMS';
  const year = new Date().getFullYear();
  const random = Math.floor(100000 + Math.random() * 900000);
  return `${prefix}-${year}-${random}`;
};

// @desc    Create Emergency Blood Request & Trigger Smart Matching SOS
// @route   POST /api/requests
// @access  Private
exports.createRequest = async (req, res, next) => {
  try {
    const {
      patientName,
      patientAge,
      patientGender,
      bloodGroup,
      componentType,
      unitsRequired,
      urgencyLevel,
      hospitalName,
      hospitalAddress,
      city,
      state,
      pincode,
      contactPerson,
      contactPhone,
      alternatePhone,
      doctorName,
      caseDetails,
      requiredByDate
    } = req.body;

    const bloodRequest = await BloodRequest.create({
      patientName,
      patientAge,
      patientGender,
      bloodGroup,
      componentType: componentType || 'Whole Blood',
      unitsRequired: unitsRequired || 1,
      urgencyLevel: urgencyLevel || 'Urgent',
      hospitalName,
      hospitalAddress,
      city,
      state,
      pincode,
      contactPerson,
      contactPhone,
      alternatePhone,
      doctorName,
      caseDetails,
      requiredByDate: requiredByDate || new Date(Date.now() + 24 * 60 * 60 * 1000),
      requester: req.user.id
    });

    // Run Smart Donor Matching Algorithm
    const compatibleGroups = getCompatibleDonorGroups(bloodGroup, componentType || 'Whole Blood');
    const matchedDonors = await User.find({
      role: 'donor',
      isActive: true,
      availableToDonate: true,
      bloodGroup: { $in: compatibleGroups },
      'location.city': { $regex: new RegExp(city.trim(), 'i') }
    }).select('name email phone bloodGroup location');

    // Create In-App Notifications and attach matched donors to request
    const notificationPromises = matchedDonors.map(async (donor) => {
      bloodRequest.matchedDonors.push({
        donor: donor._id,
        status: 'Notified',
        notifiedAt: new Date()
      });

      return Notification.create({
        recipient: donor._id,
        title: `🚨 EMERGENCY SOS: ${bloodGroup} Blood Needed Urgently!`,
        message: `Patient ${patientName} urgently needs ${unitsRequired} unit(s) of ${bloodGroup} at ${hospitalName}, ${city}. Your blood group is compatible. Please help save a life!`,
        type: 'EMERGENCY_SOS',
        urgency: urgencyLevel === 'Critical - Immediate SOS' ? 'critical' : 'high',
        relatedRequest: bloodRequest._id,
        metadata: {
          patientName,
          bloodGroup,
          hospitalName,
          contactPhone,
          city
        }
      });
    });

    bloodRequest.sosBroadcastSent = true;
    await bloodRequest.save();
    await Promise.all(notificationPromises);

    res.status(201).json({
      success: true,
      message: `Emergency blood request posted successfully! ${matchedDonors.length} matching donors in ${city} notified.`,
      request: bloodRequest,
      matchedDonorsCount: matchedDonors.length
    });
  } catch (error) {
    next(error);
  }
};

const normalizeBloodGroup = (bg) => {
  if (!bg) return bg;
  return bg.replace(/ /g, '+').trim();
};

// @desc    Get all active/emergency blood requests with filters
// @route   GET /api/requests
// @access  Public
exports.getRequests = async (req, res, next) => {
  try {
    let { bloodGroup, city, urgencyLevel, status, page = 1, limit = 20 } = req.query;
    bloodGroup = normalizeBloodGroup(bloodGroup);

    const query = {};

    if (status && status !== 'All') {
      query.status = status;
    } else {
      query.status = { $in: ['Pending', 'Matched', 'In Progress'] };
    }

    if (bloodGroup && bloodGroup !== 'All') {
      query.bloodGroup = bloodGroup;
    }

    if (city && city.trim() !== '') {
      query.city = { $regex: new RegExp(city.trim(), 'i') };
    }

    if (urgencyLevel && urgencyLevel !== 'All') {
      query.urgencyLevel = urgencyLevel;
    }

    const skip = (Number(page) - 1) * Number(limit);
    const total = await BloodRequest.countDocuments(query);
    const requests = await BloodRequest.find(query)
      .populate('requester', 'name phone email')
      .populate('matchedDonors.donor', 'name bloodGroup phone location availableToDonate badge')
      .sort({
        urgencyLevel: -1, // Critical first
        createdAt: -1
      })
      .skip(skip)
      .limit(Number(limit));

    res.status(200).json({
      success: true,
      count: requests.length,
      total,
      totalPages: Math.ceil(total / limit),
      currentPage: Number(page),
      requests
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get request details by ID
// @route   GET /api/requests/:id
// @access  Public
exports.getRequestById = async (req, res, next) => {
  try {
    const bloodRequest = await BloodRequest.findById(req.params.id)
      .populate('requester', 'name phone email role')
      .populate('matchedDonors.donor', 'name bloodGroup phone location availableToDonate badge donationCount')
      .populate('fulfilledDonors.donor', 'name bloodGroup phone location badge');

    if (!bloodRequest) {
      return res.status(404).json({
        success: false,
        message: 'Blood request not found.'
      });
    }

    // Find compatible donors actively available
    const compatibleGroups = getCompatibleDonorGroups(bloodRequest.bloodGroup, bloodRequest.componentType);
    const availableDonors = await User.find({
      role: 'donor',
      isActive: true,
      availableToDonate: true,
      bloodGroup: { $in: compatibleGroups },
      'location.city': { $regex: new RegExp(bloodRequest.city.trim(), 'i') }
    }).select('name bloodGroup phone location badge donationCount lastDonationDate');

    res.status(200).json({
      success: true,
      request: bloodRequest,
      compatibleAvailableDonors: availableDonors
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get logged in user's requests
// @route   GET /api/requests/my/list
// @access  Private
exports.getMyRequests = async (req, res, next) => {
  try {
    const requests = await BloodRequest.find({ requester: req.user.id })
      .populate('matchedDonors.donor', 'name bloodGroup phone badge')
      .populate('fulfilledDonors.donor', 'name bloodGroup')
      .sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      count: requests.length,
      requests
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Donor responds to SOS request (Accept/Decline)
// @route   POST /api/requests/:id/respond
// @access  Private (Donor)
exports.respondToRequest = async (req, res, next) => {
  try {
    const { status } = req.body; // 'Accepted' or 'Declined'
    const bloodRequest = await BloodRequest.findById(req.params.id);

    if (!bloodRequest) {
      return res.status(404).json({ success: false, message: 'Request not found.' });
    }

    let donorEntry = bloodRequest.matchedDonors.find(
      (m) => m.donor && m.donor.toString() === req.user.id
    );

    if (donorEntry) {
      donorEntry.status = status || 'Accepted';
      donorEntry.responseDate = new Date();
    } else {
      bloodRequest.matchedDonors.push({
        donor: req.user.id,
        status: status || 'Accepted',
        responseDate: new Date()
      });
    }

    if (status === 'Accepted' && bloodRequest.status === 'Pending') {
      bloodRequest.status = 'Matched';
    }

    await bloodRequest.save();

    // Notify requester
    await Notification.create({
      recipient: bloodRequest.requester,
      title: `Hero Donor ${req.user.name} accepted your blood request!`,
      message: `Donor ${req.user.name} (${req.user.bloodGroup}) has accepted your request for ${bloodRequest.patientName}. Contact: ${req.user.phone}`,
      type: 'REQUEST_UPDATE',
      urgency: 'high',
      relatedRequest: bloodRequest._id,
      metadata: {
        patientName: bloodRequest.patientName,
        bloodGroup: req.user.bloodGroup,
        contactPhone: req.user.phone
      }
    });

    res.status(200).json({
      success: true,
      message: `Response recorded: ${status}`,
      request: bloodRequest
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Fulfill / record unit donation for request
// @route   POST /api/requests/:id/fulfill
// @access  Private (Hospital / Admin / Requester)
exports.fulfillRequestUnit = async (req, res, next) => {
  try {
    const { donorId, unitsDonated = 1, remarks } = req.body;
    const bloodRequest = await BloodRequest.findById(req.params.id);

    if (!bloodRequest) {
      return res.status(404).json({ success: false, message: 'Request not found.' });
    }

    const donor = await User.findById(donorId);
    if (!donor) {
      return res.status(404).json({ success: false, message: 'Donor not found.' });
    }

    const certNumber = generateCertNumber();

    // Create donation history record
    const donationRecord = await DonationRecord.create({
      donor: donor._id,
      facilityName: bloodRequest.hospitalName,
      requestRef: bloodRequest._id,
      bloodGroup: donor.bloodGroup,
      componentDonated: bloodRequest.componentType,
      units: Number(unitsDonated),
      donationDate: new Date(),
      certificateNumber: certNumber,
      verifiedBy: req.user.id,
      livesImpacted: Number(unitsDonated) * 3,
      remarks: remarks || `Donated for patient ${bloodRequest.patientName} at ${bloodRequest.hospitalName}`
    });

    // Update donor profile stats
    donor.donationCount = (donor.donationCount || 0) + 1;
    donor.totalUnitsDonated = (donor.totalUnitsDonated || 0) + Number(unitsDonated);
    donor.rewardPoints = (donor.rewardPoints || 0) + (100 * Number(unitsDonated));
    donor.lastDonationDate = new Date();
    donor.updateBadge();
    await donor.save();

    // Update Blood Request stats
    bloodRequest.unitsFulfilled = (bloodRequest.unitsFulfilled || 0) + Number(unitsDonated);
    bloodRequest.fulfilledDonors.push({
      donor: donor._id,
      unitsDonated: Number(unitsDonated),
      fulfilledAt: new Date(),
      certificateId: certNumber
    });

    if (bloodRequest.unitsFulfilled >= bloodRequest.unitsRequired) {
      bloodRequest.status = 'Fulfilled';
    } else {
      bloodRequest.status = 'In Progress';
    }

    await bloodRequest.save();

    // Notify Donor with certificate and reward
    await Notification.create({
      recipient: donor._id,
      title: '🎖️ Donation Confirmed & Life-Saver Certificate Issued!',
      message: `Thank you ${donor.name}! Your donation of ${unitsDonated} unit(s) for ${bloodRequest.patientName} was recorded. You earned 100 points! Certificate #${certNumber}`,
      type: 'BADGE_EARNED',
      urgency: 'medium',
      relatedRequest: bloodRequest._id
    });

    res.status(200).json({
      success: true,
      message: 'Donation successfully verified and recorded!',
      certificateNumber: certNumber,
      donationRecord,
      request: bloodRequest
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Re-broadcast SOS alert to compatible donors
// @route   POST /api/requests/:id/broadcast
// @access  Private (Requester / Admin / Hospital)
exports.broadcastSOS = async (req, res, next) => {
  try {
    const bloodRequest = await BloodRequest.findById(req.params.id);
    if (!bloodRequest) {
      return res.status(404).json({ success: false, message: 'Request not found.' });
    }

    const compatibleGroups = getCompatibleDonorGroups(bloodRequest.bloodGroup, bloodRequest.componentType);
    const donors = await User.find({
      role: 'donor',
      isActive: true,
      availableToDonate: true,
      bloodGroup: { $in: compatibleGroups }
    });

    const promises = donors.map((donor) => {
      return Notification.create({
        recipient: donor._id,
        title: `🚨 HIGH URGENCY RED ALERT: ${bloodRequest.bloodGroup} Blood Needed!`,
        message: `CRITICAL SOS: Patient ${bloodRequest.patientName} at ${bloodRequest.hospitalName}, ${bloodRequest.city}. Units needed: ${bloodRequest.unitsRequired - bloodRequest.unitsFulfilled}. Hotline: ${bloodRequest.contactPhone}`,
        type: 'EMERGENCY_SOS',
        urgency: 'critical',
        relatedRequest: bloodRequest._id,
        metadata: {
          patientName: bloodRequest.patientName,
          bloodGroup: bloodRequest.bloodGroup,
          hospitalName: bloodRequest.hospitalName,
          contactPhone: bloodRequest.contactPhone,
          city: bloodRequest.city
        }
      });
    });

    await Promise.all(promises);

    res.status(200).json({
      success: true,
      message: `SOS Broadcast dispatched to ${donors.length} compatible donors!`
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Update request status (Approve / Reject / Cancel)
// @route   PATCH /api/requests/:id/status
// @access  Private (Admin or Hospital Requester)
exports.updateRequestStatus = async (req, res, next) => {
  try {
    const { status, remarks } = req.body;
    const bloodRequest = await BloodRequest.findById(req.params.id);

    if (!bloodRequest) {
      return res.status(404).json({ success: false, message: 'Request not found.' });
    }

    // Role check: Only admin can Approve or Reject
    // Hospital/requester can Cancel their own request
    const isOwner = bloodRequest.requester && bloodRequest.requester.toString() === req.user.id;
    const isAdmin = req.user.role === 'admin';

    if (!isAdmin && !isOwner) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to change status of this request.'
      });
    }

    if (!isAdmin && (status === 'Approved' || status === 'Rejected')) {
      return res.status(403).json({
        success: false,
        message: 'Only administrators can Approve or Reject requests.'
      });
    }

    bloodRequest.status = status;
    await bloodRequest.save();

    // Create notification for requester if updated by admin
    if (bloodRequest.requester && bloodRequest.requester.toString() !== req.user.id) {
      await Notification.create({
        recipient: bloodRequest.requester,
        title: `Request Status Update: ${status}`,
        message: `Your blood request for ${bloodRequest.patientName} (${bloodRequest.bloodGroup}) has been marked as ${status}.${remarks ? ' Reason: ' + remarks : ''}`,
        type: 'REQUEST_UPDATE',
        urgency: status === 'Approved' ? 'high' : 'medium',
        relatedRequest: bloodRequest._id
      });
    }

    res.status(200).json({
      success: true,
      message: `Request status updated to ${status}.`,
      request: bloodRequest
    });
  } catch (error) {
    next(error);
  }
};


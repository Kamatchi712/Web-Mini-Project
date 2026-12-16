const User = require('../models/User');
const BloodRequest = require('../models/BloodRequest');
const DonationRecord = require('../models/DonationRecord');
const { getCompatibleDonorGroups, isCompatible } = require('../utils/bloodCompatibility');

const normalizeBloodGroup = (bg) => {
  if (!bg) return bg;
  return bg.replace(/ /g, '+').trim();
};

// @desc    Search donors with blood compatibility and location filter
// @route   GET /api/donors
// @access  Public
exports.searchDonors = async (req, res, next) => {
  try {
    let {
      bloodGroup,
      city,
      state,
      availableOnly,
      includeCompatible,
      search,
      page = 1,
      limit = 20
    } = req.query;

    bloodGroup = normalizeBloodGroup(bloodGroup);

    const query = { role: 'donor', isActive: true };

    // Availability filter (default true unless explicitly requested otherwise)
    if (availableOnly !== 'false') {
      query.availableToDonate = true;
    }

    // Blood group filter
    if (bloodGroup && bloodGroup !== 'All') {
      if (includeCompatible === 'true') {
        const compatibleGroups = getCompatibleDonorGroups(bloodGroup);
        query.bloodGroup = { $in: compatibleGroups };
      } else {
        query.bloodGroup = bloodGroup;
      }
    }

    // City / State filter
    if (city && city.trim() !== '') {
      query['location.city'] = { $regex: new RegExp(city.trim(), 'i') };
    }
    if (state && state.trim() !== '') {
      query['location.state'] = { $regex: new RegExp(state.trim(), 'i') };
    }

    // General text search
    if (search && search.trim() !== '') {
      const searchRegex = new RegExp(search.trim(), 'i');
      query.$or = [
        { name: searchRegex },
        { 'location.city': searchRegex },
        { 'location.address': searchRegex },
        { phone: searchRegex }
      ];
    }

    const skip = (Number(page) - 1) * Number(limit);
    const total = await User.countDocuments(query);
    const donors = await User.find(query)
      .select('name bloodGroup gender age location availableToDonate lastDonationDate donationCount badge rewardPoints createdAt')
      .sort({ availableToDonate: -1, donationCount: -1, createdAt: -1 })
      .skip(skip)
      .limit(Number(limit));

    res.status(200).json({
      success: true,
      count: donors.length,
      total,
      totalPages: Math.ceil(total / limit),
      currentPage: Number(page),
      donors
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get donor profile details by ID
// @route   GET /api/donors/:id
// @access  Public
exports.getDonorById = async (req, res, next) => {
  try {
    const donor = await User.findOne({ _id: req.params.id, role: 'donor' })
      .select('name bloodGroup gender age weight location availableToDonate lastDonationDate donationCount totalUnitsDonated badge rewardPoints createdAt');

    if (!donor) {
      return res.status(404).json({
        success: false,
        message: 'Donor not found.'
      });
    }

    // Also fetch completed donation records
    const donations = await DonationRecord.find({ donor: donor._id, status: 'Verified' })
      .sort({ donationDate: -1 })
      .limit(10);

    res.status(200).json({
      success: true,
      donor,
      recentDonations: donations
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Update donor availability toggle
// @route   PATCH /api/donors/availability
// @access  Private (Donor only)
exports.toggleAvailability = async (req, res, next) => {
  try {
    const { availableToDonate } = req.body;
    const user = await User.findByIdAndUpdate(
      req.user.id,
      { availableToDonate: Boolean(availableToDonate) },
      { new: true }
    );

    res.status(200).json({
      success: true,
      message: `Availability updated to ${user.availableToDonate ? 'AVAILABLE' : 'UNAVAILABLE'}`,
      availableToDonate: user.availableToDonate
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Evaluate donor medical eligibility assessment
// @route   POST /api/donors/eligibility-check
// @access  Private
exports.evaluateEligibility = async (req, res, next) => {
  try {
    const {
      age,
      weight,
      gender,
      lastDonatedMonthsAgo,
      hadTattooLast6Months,
      hasChronicDisease,
      isTakingAntibiotics,
      isPregnantOrLactating
    } = req.body;

    const reasons = [];
    let isEligible = true;

    if (age < 18 || age > 65) {
      isEligible = false;
      reasons.push('Donor age must be between 18 and 65 years.');
    }

    if (weight < 45) {
      isEligible = false;
      reasons.push('Donor weight must be at least 45 kg (50 kg recommended for 450ml donation).');
    }

    const minMonths = gender === 'Female' ? 4 : 3;
    if (lastDonatedMonthsAgo !== undefined && lastDonatedMonthsAgo !== null && lastDonatedMonthsAgo < minMonths) {
      isEligible = false;
      reasons.push(`Minimum gap between donations is ${minMonths} months for ${gender || 'all'} donors.`);
    }

    if (hadTattooLast6Months) {
      isEligible = false;
      reasons.push('Temporary deferral: Recent tattoo or body piercing within the last 6 months.');
    }

    if (hasChronicDisease) {
      isEligible = false;
      reasons.push('Medical deferral: History of chronic cardiovascular, renal, or infectious disease.');
    }

    if (isTakingAntibiotics) {
      isEligible = false;
      reasons.push('Temporary deferral: Currently on active course of antibiotics/medications.');
    }

    if (isPregnantOrLactating) {
      isEligible = false;
      reasons.push('Temporary deferral: Pregnancy or lactation period requires rest.');
    }

    // If user is authenticated, update their profile
    if (req.user) {
      await User.findByIdAndUpdate(req.user.id, {
        'medicalEligibility.isEligible': isEligible,
        'medicalEligibility.hasChronicIllness': Boolean(hasChronicDisease),
        'medicalEligibility.recentTattooOrPiercing': Boolean(hadTattooLast6Months),
        'medicalEligibility.takingMedication': Boolean(isTakingAntibiotics),
        'medicalEligibility.lastScreenedDate': new Date()
      });
    }

    res.status(200).json({
      success: true,
      isEligible,
      reasons,
      summary: isEligible
        ? 'Congratulations! You are medically eligible to donate blood and save lives.'
        : 'Currently deferred from blood donation. Please review the criteria below.',
      nextCheckRecommendation: isEligible ? 'You can donate today!' : 'Review health checklist after deferral period.'
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get donor donation records and certificates
// @route   GET /api/donors/my/donations
// @access  Private (Donor)
exports.getMyDonations = async (req, res, next) => {
  try {
    const donations = await DonationRecord.find({ donor: req.user.id })
      .populate('bloodBank', 'name location phone')
      .populate('requestRef', 'patientName hospitalName urgencyLevel')
      .populate('campRef', 'title venue')
      .sort({ donationDate: -1 });

    res.status(200).json({
      success: true,
      count: donations.length,
      donations
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get donor digital certificate by Certificate ID
// @route   GET /api/donors/certificate/:certId
// @access  Public
exports.getCertificate = async (req, res, next) => {
  try {
    const record = await DonationRecord.findOne({ certificateNumber: req.params.certId })
      .populate('donor', 'name bloodGroup phone email location badge donationCount')
      .populate('bloodBank', 'name location managerName licenseNumber');

    if (!record) {
      return res.status(404).json({
        success: false,
        message: 'Certificate not found. Please verify the certificate number.'
      });
    }

    res.status(200).json({
      success: true,
      certificate: {
        certificateNumber: record.certificateNumber,
        donorName: record.donor ? record.donor.name : 'Valued Donor',
        bloodGroup: record.bloodGroup,
        componentDonated: record.componentDonated,
        units: record.units,
        donationDate: record.donationDate,
        facilityName: record.bloodBank ? record.bloodBank.name : record.facilityName,
        facilityLocation: record.bloodBank ? `${record.bloodBank.location.city}, ${record.bloodBank.location.state}` : 'City Blood Center',
        authorizedSignatory: record.bloodBank ? record.bloodBank.managerName : 'Chief Medical Director',
        livesImpacted: record.livesImpacted || 3,
        remarks: record.remarks
      }
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get Top Donors Leaderboard
// @route   GET /api/donors/leaderboard
// @access  Public
exports.getLeaderboard = async (req, res, next) => {
  try {
    const leaders = await User.find({ role: 'donor', donationCount: { $gt: 0 } })
      .select('name bloodGroup location donationCount totalUnitsDonated rewardPoints badge')
      .sort({ donationCount: -1, rewardPoints: -1 })
      .limit(10);

    res.status(200).json({
      success: true,
      leaderboard: leaders
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get blood requests relevant to the logged-in donor
// @route   GET /api/donors/my/relevant-requests
// @access  Private (Donor)
exports.getRelevantRequests = async (req, res, next) => {
  try {
    const donor = await User.findById(req.user.id);
    if (!donor) {
      return res.status(404).json({ success: false, message: 'Donor not found.' });
    }

    // Find active blood requests (Pending, Approved, Matched, In Progress)
    const activeRequests = await BloodRequest.find({
      status: { $in: ['Pending', 'Approved', 'Matched', 'In Progress'] }
    })
      .populate('requester', 'name phone email role')
      .sort({ createdAt: -1 });

    // Filter requests that are relevant to this donor (matching/compatible blood type or already matched)
    const relevant = activeRequests.filter((br) => {
      const isDirectlyMatched = br.matchedDonors && br.matchedDonors.some(
        (m) => m.donor && m.donor.toString() === req.user.id
      );
      if (isDirectlyMatched) return true;
      if (!donor.bloodGroup || donor.bloodGroup === 'Unknown') return true;
      return isCompatible(donor.bloodGroup, br.bloodGroup, br.componentType);
    });

    res.status(200).json({
      success: true,
      count: relevant.length,
      requests: relevant
    });
  } catch (error) {
    next(error);
  }
};


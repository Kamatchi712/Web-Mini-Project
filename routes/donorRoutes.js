const express = require('express');
const router = express.Router();
const {
  searchDonors,
  getDonorById,
  toggleAvailability,
  evaluateEligibility,
  getMyDonations,
  getCertificate,
  getLeaderboard,
  getRelevantRequests
} = require('../controllers/donorController');
const { protect, optionalAuth } = require('../middleware/auth');

router.get('/', searchDonors);
router.get('/leaderboard', getLeaderboard);
router.get('/certificate/:certId', getCertificate);
router.get('/my/donations', protect, getMyDonations);
router.get('/my/relevant-requests', protect, getRelevantRequests);
router.patch('/availability', protect, toggleAvailability);
router.post('/eligibility-check', optionalAuth, evaluateEligibility);
router.get('/:id', getDonorById);

module.exports = router;

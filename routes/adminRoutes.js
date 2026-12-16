const express = require('express');
const router = express.Router();
const {
  getDashboardStats,
  getAllUsers,
  toggleUserStatus,
  verifyUser,
  broadcastGlobalAlert,
  getAllRequests,
  getAllDonations
} = require('../controllers/adminController');
const { protect, authorize } = require('../middleware/auth');

// All admin routes require admin privileges
router.use(protect);
router.use(authorize('admin'));

router.get('/stats', getDashboardStats);
router.get('/users', getAllUsers);
router.patch('/users/:id/status', toggleUserStatus);
router.patch('/users/:id/verify', verifyUser);
router.post('/broadcast', broadcastGlobalAlert);
router.get('/requests', getAllRequests);
router.get('/donations', getAllDonations);

module.exports = router;

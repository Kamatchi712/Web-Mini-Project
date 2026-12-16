const express = require('express');
const router = express.Router();
const {
  getBloodBanks,
  getBloodBankById,
  getInventorySummary,
  adjustInventoryStock,
  createBloodBank
} = require('../controllers/bloodBankController');

const {
  getHospitalDashboardStats,
  getHospitalInventory,
  getInventoryTransactions,
  hospitalAdjustStock,
  getHospitalIncomingRequests,
  checkStockForRequest,
  approveAndReserveStock,
  issueBloodUnits,
  rejectHospitalRequest,
  createEmergencyAlert,
  getHospitalEmergencyAlerts,
  updateEmergencyAlertStatus
} = require('../controllers/hospitalWorkflowController');

const { protect, authorize } = require('../middleware/auth');

// Public endpoints
router.get('/inventory/summary', getInventorySummary);
router.get('/', getBloodBanks);
router.get('/:id', getBloodBankById);

// Admin-only endpoints
router.post('/', protect, authorize('admin'), createBloodBank);

// Hospital & Admin scoped Workflow APIs
router.get('/hospital/dashboard-stats', protect, authorize('hospital', 'admin'), getHospitalDashboardStats);
router.get('/hospital/inventory', protect, authorize('hospital', 'admin'), getHospitalInventory);
router.get('/hospital/transactions', protect, authorize('hospital', 'admin'), getInventoryTransactions);
router.post('/hospital/inventory/adjust', protect, authorize('hospital', 'admin'), hospitalAdjustStock);

router.get('/hospital/incoming-requests', protect, authorize('hospital', 'admin'), getHospitalIncomingRequests);
router.get('/hospital/check-stock/:requestId', protect, authorize('hospital', 'admin'), checkStockForRequest);
router.post('/hospital/requests/:id/approve-reserve', protect, authorize('hospital', 'admin'), approveAndReserveStock);
router.post('/hospital/requests/:id/issue', protect, authorize('hospital', 'admin'), issueBloodUnits);
router.post('/hospital/requests/:id/reject', protect, authorize('hospital', 'admin'), rejectHospitalRequest);

router.get('/hospital/emergency-alerts', protect, authorize('hospital', 'admin'), getHospitalEmergencyAlerts);
router.post('/hospital/emergency-alerts', protect, authorize('hospital', 'admin'), createEmergencyAlert);
router.patch('/hospital/emergency-alerts/:id', protect, authorize('hospital', 'admin'), updateEmergencyAlertStatus);

// Backward-compatible stock adjust endpoint
router.post('/:id/inventory/adjust', protect, authorize('hospital', 'admin'), adjustInventoryStock);

module.exports = router;


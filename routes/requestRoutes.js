const express = require('express');
const router = express.Router();
const {
  createRequest,
  getRequests,
  getRequestById,
  getMyRequests,
  respondToRequest,
  fulfillRequestUnit,
  broadcastSOS,
  updateRequestStatus
} = require('../controllers/requestController');
const { protect } = require('../middleware/auth');

router.route('/')
  .post(protect, createRequest)
  .get(getRequests);

router.get('/my/list', protect, getMyRequests);
router.get('/:id', getRequestById);
router.patch('/:id/status', protect, updateRequestStatus);
router.post('/:id/respond', protect, respondToRequest);
router.post('/:id/fulfill', protect, fulfillRequestUnit);
router.post('/:id/broadcast', protect, broadcastSOS);

module.exports = router;

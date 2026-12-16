const express = require('express');
const router = express.Router();
const { getCamps, getCampById, createCamp, registerForCamp } = require('../controllers/campController');
const { protect, authorize } = require('../middleware/auth');

router.get('/', getCamps);
router.post('/', protect, authorize('hospital', 'admin'), createCamp);
router.get('/:id', getCampById);
router.post('/:id/register', protect, registerForCamp);

module.exports = router;

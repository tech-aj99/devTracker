const express = require('express');
const asyncHandler = require('../utils/asyncHandler');
const { protect, requireRole } = require('../middleware/auth');
const User = require('../models/User');

const router = express.Router();

router.use(protect, requireRole('admin'));

// Admin-only active user list for member / assignee pickers
router.get(
  '/',
  asyncHandler(async (req, res) => {
    const users = await User.find({ status: { $ne: 'inactive' } })
      .select('name email role')
      .sort({ name: 1 });
    res.set('Cache-Control', 'no-store');
    res.json({ users });
  })
);

module.exports = router;

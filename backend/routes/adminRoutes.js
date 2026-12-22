const express = require('express');
const router = express.Router();
const adminController = require('../controllers/adminController');
const { protect, adminOnly } = require('../middleware/authMiddleware');

// Signed one-click email action for Admin (Approve/Deny Cancel, Confirm Reschedule)
router.get('/email-action', adminController.handleEmailAction);

// Guard all admin routes with auth and admin role check
router.use(protect);
router.use(adminOnly);

// Metrics
router.get('/metrics', adminController.getMetrics);

// Bookings management
router.get('/bookings', adminController.getAllBookings);
router.put('/bookings/:id/status', adminController.updateBookingStatus);
router.post('/send-reminders', adminController.sendShootReminders);

// Customers
router.get('/customers', adminController.getCustomers);

// Gallery
router.post('/gallery', adminController.addGalleryItem);
router.delete('/gallery/:id', adminController.deleteGalleryItem);

// Reviews Moderation
router.get('/reviews', adminController.getAllReviews);
router.put('/reviews/:id/status', adminController.updateReviewStatus);
router.delete('/reviews/:id', adminController.deleteReview);

// Audit Logs & Settings
router.get('/logs', adminController.getAuditLogs);
router.get('/settings', adminController.getSettings);
router.put('/settings', adminController.updateSettings);

module.exports = router;


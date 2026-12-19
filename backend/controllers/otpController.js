const crypto = require('crypto');
const bcrypt = require('bcrypt');
const db = require('../config/db');
const { sendEmailOtp } = require('../config/mailer');

// Send Email OTP Endpoint
exports.sendOtp = async (req, res) => {
  try {
    const { destinationType = 'email', destination, purpose = 'registration' } = req.body;

    if (!destination) {
      return res.status(400).json({
        success: false,
        message: 'Email destination is required.',
      });
    }

    const type = String(destinationType).toLowerCase();
    if (type !== 'email') {
      return res.status(400).json({
        success: false,
        message: 'Only email OTP verification is supported.',
      });
    }

    const dest = destination.trim().toLowerCase();

    // 1. Validate email format and registration uniqueness
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(dest)) {
      return res.status(400).json({ success: false, message: 'Invalid email address format.' });
    }

    if (purpose === 'registration') {
      const userExists = await db.query('SELECT id FROM users WHERE email = $1', [dest]);
      if (userExists.rows.length > 0) {
        return res.status(400).json({
          success: false,
          message: 'This email address is already registered. Please login instead.',
        });
      }
    }

    // 2. Rate limiting check per destination (max 4 per 10 mins)
    const recentOtps = await db.query(
      `SELECT count(*) FROM otp_verifications 
       WHERE destination = $1 AND created_at > (NOW() - INTERVAL '10 minutes')`,
      [dest]
    );

    if (parseInt(recentOtps.rows[0].count, 10) >= 4) {
      return res.status(429).json({
        success: false,
        message: 'Too many OTP requests for this destination. Please wait 10 minutes before requesting again.',
      });
    }

    // 3. Generate cryptographically random 4-digit numeric OTP
    const rawOtp = crypto.randomInt(1000, 10000).toString();
    const otpHash = await bcrypt.hash(rawOtp, 10);
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes

    // Invalidate previous unverified OTPs for this destination and purpose
    await db.query(
      `UPDATE otp_verifications SET expires_at = NOW() 
       WHERE destination = $1 AND purpose = $2 AND is_verified = FALSE`,
      [dest, purpose]
    );

    // 4. Save to PostgreSQL
    await db.query(
      `INSERT INTO otp_verifications (destination_type, destination, otp_hash, purpose, expires_at)
       VALUES ($1, $2, $3, $4, $5)`,
      [type, dest, otpHash, purpose, expiresAt]
    );

    // 5. Send via Email
    const deliveryInfo = await sendEmailOtp({
      to: dest,
      otpCode: rawOtp,
      purpose: purpose === 'registration' ? 'Account Registration' : 'Password Reset',
    });

    return res.json({
      success: true,
      message: 'OTP sent successfully to your email. Code expires in 10 minutes.',
      destinationType: 'email',
      destination: dest,
      method: deliveryInfo.method,
      note: deliveryInfo.note || null,
      countdownSeconds: 90,
    });
  } catch (err) {
    console.error('Error sending OTP:', err);
    return res.status(500).json({ success: false, message: 'Failed to dispatch OTP. Please try again.' });
  }
};

// Verify Email OTP Endpoint
exports.verifyOtp = async (req, res) => {
  try {
    const { destinationType = 'email', destination, otpCode, purpose = 'registration' } = req.body;

    if (!destination || !otpCode) {
      return res.status(400).json({
        success: false,
        message: 'Email destination and 4-digit OTP code are required.',
      });
    }

    if (String(destinationType).toLowerCase() !== 'email') {
      return res.status(400).json({
        success: false,
        message: 'Only email OTP verification is supported.',
      });
    }

    const dest = destination.trim().toLowerCase();
    const cleanOtp = otpCode.trim();

    if (!/^\d{4}$/.test(cleanOtp)) {
      return res.status(400).json({ success: false, message: 'OTP must be exactly 4 digits.' });
    }

    // Find latest active OTP record
    const otpRecord = await db.query(
      `SELECT * FROM otp_verifications 
       WHERE destination = $1 AND purpose = $2 AND is_verified = FALSE 
       ORDER BY created_at DESC LIMIT 1`,
      [dest, purpose]
    );

    if (otpRecord.rows.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'No active OTP request found. Please request a new OTP.',
      });
    }

    const record = otpRecord.rows[0];

    // Check expiration
    if (new Date(record.expires_at) < new Date()) {
      return res.status(400).json({
        success: false,
        message: 'This OTP has expired. Please request a new code.',
      });
    }

    // Check attempts limit
    if (record.attempts >= 5) {
      return res.status(400).json({
        success: false,
        message: 'Maximum verification attempts exceeded. Please request a new OTP.',
      });
    }

    // Increment attempts
    await db.query(
      'UPDATE otp_verifications SET attempts = attempts + 1 WHERE id = $1',
      [record.id]
    );

    // Verify hash with bcrypt
    const isMatch = await bcrypt.compare(cleanOtp, record.otp_hash);
    if (!isMatch) {
      const remaining = 5 - (record.attempts + 1);
      return res.status(400).json({
        success: false,
        message: `Incorrect OTP code. ${remaining > 0 ? `${remaining} attempts remaining.` : 'Please request a new code.'}`,
      });
    }

    // Mark as verified
    await db.query(
      'UPDATE otp_verifications SET is_verified = TRUE WHERE id = $1',
      [record.id]
    );

    return res.json({
      success: true,
      message: 'OTP verified successfully! You can now proceed.',
      verifiedDestination: dest,
      destinationType: record.destination_type,
    });
  } catch (err) {
    console.error('Error verifying OTP:', err);
    return res.status(500).json({ success: false, message: 'Verification error. Please try again.' });
  }
};

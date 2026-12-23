const jwt = require('jsonwebtoken');
const db = require('../config/db');
const { logAudit } = require('../services/auditService');
const { createNotification } = require('../services/notificationService');
const { sendStatusEmail } = require('../config/mailer');

const JWT_SECRET = process.env.JWT_SECRET || 'elite_drone_super_secure_jwt_secret_key_2026_antigravity';

// 1. Dashboard Metrics & Revenue Analytics
exports.getMetrics = async (req, res) => {
  try {
    const customersCount = await db.query('SELECT count(*) FROM users');
    const bookingsCount = await db.query('SELECT count(*) FROM bookings');
    const pendingCount = await db.query("SELECT count(*) FROM bookings WHERE status = 'Pending'");
    const confirmedCount = await db.query("SELECT count(*) FROM bookings WHERE status = 'Confirmed'");
    const completedCount = await db.query("SELECT count(*) FROM bookings WHERE status = 'Completed'");
    const rejectedCount = await db.query("SELECT count(*) FROM bookings WHERE status = 'Rejected'");
    const cancelledCount = await db.query("SELECT count(*) FROM bookings WHERE status = 'Cancelled'");

    // Revenue calculation from database
    const revenueRes = await db.query(`
      SELECT COALESCE(SUM(total_amount), 0) AS total_revenue
      FROM bookings
      WHERE status IN ('Confirmed', 'Completed') OR payment_status = 'Paid';
    `);

    // Recent activities
    const recentActivity = await db.query(`
      SELECT 
        b.id, b.booking_reference, b.customer_name, b.status, b.created_at, b.event_date,
        b.total_amount, b.payment_status,
        s.name AS service_name
      FROM bookings b
      LEFT JOIN services s ON b.service_id = s.id
      ORDER BY b.created_at DESC
      LIMIT 8;
    `);

    res.json({
      success: true,
      metrics: {
        totalCustomers: parseInt(customersCount.rows[0].count, 10),
        totalBookings: parseInt(bookingsCount.rows[0].count, 10),
        pendingBookings: parseInt(pendingCount.rows[0].count, 10),
        confirmedBookings: parseInt(confirmedCount.rows[0].count, 10),
        completedBookings: parseInt(completedCount.rows[0].count, 10),
        rejectedBookings: parseInt(rejectedCount.rows[0].count, 10),
        cancelledBookings: parseInt(cancelledCount.rows[0].count, 10),
        totalRevenue: parseFloat(revenueRes.rows[0].total_revenue || 0),
        activeFleet: 8
      },
      recentActivity: recentActivity.rows,
    });
  } catch (err) {
    console.error('Error fetching admin metrics:', err);
    res.status(500).json({ success: false, message: 'Failed to retrieve administrative metrics' });
  }
};

// 2. Manage Bookings (List All with filter)
exports.getAllBookings = async (req, res) => {
  try {
    const { status } = req.query;
    let query = `
      SELECT 
        b.*,
        s.name AS service_name,
        p.name AS package_name,
        p.price AS package_price
      FROM bookings b
      LEFT JOIN services s ON b.service_id = s.id
      LEFT JOIN packages p ON b.package_id = p.id
    `;
    const params = [];

    if (status && status !== 'all') {
      params.push(status);
      query += ` WHERE b.status = $1`;
    }

    query += ` ORDER BY b.created_at DESC`;

    const result = await db.query(query, params);

    res.json({
      success: true,
      count: result.rows.length,
      bookings: result.rows,
    });
  } catch (err) {
    console.error('Error fetching admin bookings:', err);
    res.status(500).json({ success: false, message: 'Failed to retrieve bookings list' });
  }
};

// 3. Update Booking Status & Payment Management
exports.updateBookingStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status, admin_notes, payment_status } = req.body;

    const allowed = ['Pending', 'Confirmed', 'Rejected', 'Completed', 'Cancelled', 'Cancellation Requested'];
    if (status && !allowed.includes(status)) {
      return res.status(400).json({ success: false, message: 'Invalid booking status.' });
    }

    const check = await db.query('SELECT * FROM bookings WHERE id = $1', [id]);
    if (check.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Booking not found.' });
    }

    const updated = await db.query(
      `UPDATE bookings 
       SET status = COALESCE($1, status),
           admin_notes = COALESCE($2, admin_notes),
           payment_status = COALESCE($3, payment_status),
           updated_at = NOW()
       WHERE id = $4
       RETURNING *`,
      [status || null, admin_notes || null, payment_status || null, id]
    );

    // Record audit log
    await logAudit({
      adminId: req.user.id,
      action: 'BOOKING_STATUS_UPDATE',
      details: `Booking ${check.rows[0].booking_reference} status changed to ${status || check.rows[0].status}`,
      ipAddress: req.ip,
    });

    // Notify customer in-app & via email
    const targetUserId = check.rows[0].user_id;
    const prevStatus = check.rows[0].status;
    if (targetUserId && status) {
      const notifType = status === 'Confirmed' ? 'success' : (status === 'Cancelled' || status === 'Rejected' ? 'warning' : 'info');
      let notifTitle = `Flight Mission ${status}`;
      let notifMsg = `Your booking ${check.rows[0].booking_reference} has been marked as ${status}.${admin_notes ? ` Note: ${admin_notes}` : ''}`;

      if (prevStatus === 'Cancellation Requested' && status === 'Cancelled') {
        notifTitle = 'Cancellation Approved';
        notifMsg = `Admin approved your cancellation request for ${check.rows[0].booking_reference}. Your booking is now Cancelled.`;
      } else if (prevStatus === 'Cancellation Requested' && status === 'Confirmed') {
        notifTitle = 'Cancellation Denied';
        notifMsg = `Admin reviewed your cancellation request for ${check.rows[0].booking_reference} and kept your booking Confirmed (not cancelled).${admin_notes ? ` Note: ${admin_notes}` : ''}`;
      }

      await createNotification({
        userId: targetUserId,
        title: notifTitle,
        message: notifMsg,
        type: notifType,
        actionUrl: '/dashboard.html',
      });

      if (check.rows[0].email && (prevStatus === 'Cancellation Requested' || status === 'Confirmed' || status === 'Cancelled')) {
        sendStatusEmail({
          to: check.rows[0].email,
          subject: `${notifTitle}: ${check.rows[0].booking_reference} - Elite Drone Service`,
          heading: notifTitle.toUpperCase(),
          message: notifMsg,
          booking: updated.rows[0],
        }).catch(() => null);
      }

      if (prevStatus === 'Cancellation Requested' || status === 'Cancelled') {
        let adminEmail = 'elitedrones.collab@gmail.com';
        try {
          const emailSetting = await db.query("SELECT value FROM settings WHERE key = 'emergency_email'");
          if (emailSetting.rows.length > 0 && emailSetting.rows[0].value) adminEmail = emailSetting.rows[0].value;
        } catch (e) {}
        sendStatusEmail({
          to: adminEmail,
          subject: `${notifTitle}: ${check.rows[0].booking_reference} (Synced)`,
          heading: `${notifTitle.toUpperCase()} — SYNCED`,
          message: `Action completed from Admin Panel: ${notifMsg}`,
          booking: updated.rows[0],
        }).catch(() => null);
      }
    }

    res.json({
      success: true,
      message: `Booking ${updated.rows[0].booking_reference} updated to ${updated.rows[0].status}.`,
      booking: updated.rows[0],
    });
  } catch (err) {
    console.error('Error updating booking status:', err);
    res.status(500).json({ success: false, message: 'Failed to update booking status' });
  }
};

// 3b. Handle Signed Email Action Links (Approve/Deny Cancel, Confirm Reschedule)
exports.handleEmailAction = async (req, res) => {
  const renderHtml = (title, msg, isError = false) => `
    <!DOCTYPE html><html><head><title>${title} - Elite Drone</title></head>
    <body style="margin:0;background:#071426;color:#f8fafc;font-family:Arial,sans-serif;display:flex;align-items:center;justify-content:center;min-height:100vh;padding:20px;">
      <div style="max-width:480px;width:100%;background:#0f172a;border:1px solid ${isError ? '#ef4444' : '#0284c7'};border-radius:14px;padding:28px;text-align:center;">
        <h2 style="color:${isError ? '#f87171' : '#38bdf8'};margin-top:0;">${title}</h2>
        <p style="color:#cbd5e1;font-size:15px;line-height:1.6;">${msg}</p>
        <a href="/admin.html" style="display:inline-block;margin-top:16px;padding:10px 20px;border-radius:8px;background:#0284c7;color:#fff;text-decoration:none;font-weight:bold;">Open Admin Portal</a>
      </div>
    </body></html>
  `;

  try {
    const { token } = req.query;
    if (!token) return res.status(400).send(renderHtml('Invalid Link', 'Missing action token.', true));

    const decoded = jwt.verify(token, JWT_SECRET);
    if (!decoded || decoded.purpose !== 'admin_email_action' || !decoded.bookingId) {
      return res.status(400).send(renderHtml('Invalid Link', 'This email action link is invalid.', true));
    }

    const check = await db.query('SELECT * FROM bookings WHERE id = $1', [decoded.bookingId]);
    if (check.rows.length === 0) {
      return res.status(404).send(renderHtml('Not Found', 'Booking record not found.', true));
    }

    const booking = check.rows[0];
    let nextStatus = 'Confirmed';
    let adminNote = 'Updated via Admin Email Action.';
    let title = 'Booking Updated';
    let customerMsg = '';

    if (decoded.action === 'approve_cancel') {
      nextStatus = 'Cancelled';
      adminNote = 'Cancellation approved by Admin via email.';
      title = 'Cancellation Approved';
      customerMsg = `Admin approved your cancellation request for ${booking.booking_reference}. Your booking is now Cancelled.`;
    } else if (decoded.action === 'deny_cancel') {
      nextStatus = 'Confirmed';
      adminNote = 'Cancellation request denied by Admin via email; booking remains active.';
      title = 'Cancellation Denied';
      customerMsg = `Admin reviewed your cancellation request for ${booking.booking_reference} and kept your booking Confirmed (not cancelled).`;
    } else if (decoded.action === 'confirm_reschedule') {
      nextStatus = 'Confirmed';
      adminNote = 'Rescheduled flight confirmed by Admin via email.';
      title = 'Reschedule Confirmed';
      customerMsg = `Admin confirmed your rescheduled flight for ${booking.booking_reference}.`;
    } else if (decoded.action === 'mark_done') {
      nextStatus = 'Completed';
      adminNote = 'Project marked as Done by Admin via email.';
      title = 'Project Completed';
      customerMsg = `Your drone shoot ${booking.booking_reference} has been marked as Completed! Thank you for flying with Elite Drone Service.`;
    } else if (decoded.action === 'mark_not_done') {
      nextStatus = booking.status === 'Cancelled' ? 'Pending' : booking.status;
      adminNote = 'Project marked as UnDone by Admin via email — follow-up required.';
      title = 'Project Status Updated';
      customerMsg = `Your drone shoot ${booking.booking_reference} is currently marked UnDone and remains scheduled for follow-up.`;
    } else {
      return res.status(400).send(renderHtml('Invalid Action', 'Unsupported email action.', true));
    }

    const updated = await db.query(
      `UPDATE bookings SET status = $1, admin_notes = $2, updated_at = NOW() WHERE id = $3 RETURNING *`,
      [nextStatus, adminNote, booking.id]
    );

    await logAudit({
      action: 'BOOKING_STATUS_UPDATE',
      details: `Booking ${booking.booking_reference} updated to ${nextStatus} via Admin Email (${decoded.action})`,
      ipAddress: req.ip,
    });

    if (booking.user_id) {
      await createNotification({
        userId: booking.user_id,
        title,
        message: customerMsg,
        type: nextStatus === 'Cancelled' ? 'warning' : 'success',
        actionUrl: '/dashboard.html',
      });
    }

    if (booking.email) {
      sendStatusEmail({
        to: booking.email,
        subject: `${title}: ${booking.booking_reference} - Elite Drone Service`,
        heading: title.toUpperCase(),
        message: customerMsg,
        booking: updated.rows[0],
      }).catch(() => null);
    }

    let adminEmail = 'elitedrones.collab@gmail.com';
    try {
      const emailSetting = await db.query("SELECT value FROM settings WHERE key = 'emergency_email'");
      if (emailSetting.rows.length > 0 && emailSetting.rows[0].value) adminEmail = emailSetting.rows[0].value;
    } catch (e) {}

    sendStatusEmail({
      to: adminEmail,
      subject: `${title}: ${booking.booking_reference} (Confirmed)`,
      heading: `${title.toUpperCase()} — SYNCED`,
      message: `${customerMsg} (Updated in both Admin Portal and Customer Account.)`,
      booking: updated.rows[0],
    }).catch(() => null);

    return res.send(renderHtml(title, `${customerMsg}<br><br>Both Customer & Admin Gmail + Admin Portal are now synced.`));
  } catch (err) {
    console.error('Error handling email action:', err);
    return res.status(400).send(renderHtml('Link Expired or Invalid', 'This email action link has expired or is invalid. Please review in the Admin Portal.', true));
  }
};

function formatDMY(dateStr) {
  if (!dateStr) return '';
  const clean = String(dateStr).slice(0, 10);
  const parts = clean.split('-');
  return parts.length === 3 ? `${parts[2]}-${parts[1]}-${parts[0]}` : clean;
}

// 3c. Core Shoot Reminder Dispatcher (Admin + Each Particular Client)
async function dispatchShootReminders(baseUrl) {
  const activeRes = await db.query(`
    SELECT * FROM bookings
    WHERE status IN ('Pending', 'Confirmed')
    ORDER BY event_date ASC
  `);

  const activeBookings = activeRes.rows;
  if (activeBookings.length === 0) {
    return { count: 0, adminEmail: null, clientEmailsSent: 0 };
  }

  let adminEmail = 'elitedrones.collab@gmail.com';
  try {
    const emailSetting = await db.query("SELECT value FROM settings WHERE key = 'emergency_email'");
    if (emailSetting.rows.length > 0 && emailSetting.rows[0].value) adminEmail = emailSetting.rows[0].value;
  } catch (e) {}

  const todayStr = new Date().toISOString().slice(0, 10);
  const todayMs = new Date(`${todayStr}T00:00:00Z`).getTime();

  const rowsHtml = activeBookings.map(b => {
    const startStr = new Date(b.event_date).toISOString().slice(0, 10);
    let endStr = b.end_date ? new Date(b.end_date).toISOString().slice(0, 10) : null;
    if (!endStr && b.admin_notes) {
      const m = b.admin_notes.match(/End Date:\s*(\d{4}-\d{2}-\d{2})/);
      if (m) endStr = m[1];
    }
    if (!endStr) endStr = startStr;

    const startDisp = formatDMY(startStr);
    const endDisp = formatDMY(endStr);
    const startMs = new Date(`${startStr}T00:00:00Z`).getTime();
    const daysUntilStart = Math.round((startMs - todayMs) / (1000 * 60 * 60 * 24));
    const reminderLabel = daysUntilStart > 0
      ? `⏳ ${daysUntilStart} day(s) left until shoot (${startDisp} to ${endDisp})`
      : (todayStr <= endStr ? `🚁 Shoot Active (${startDisp} to ${endDisp})` : `✅ Shoot Ended (${endDisp}) — Mark Done or UnDone?`);

    const doneToken = jwt.sign({ bookingId: b.id, action: 'mark_done', purpose: 'admin_email_action' }, JWT_SECRET, { expiresIn: '7d' });
    const notDoneToken = jwt.sign({ bookingId: b.id, action: 'mark_not_done', purpose: 'admin_email_action' }, JWT_SECRET, { expiresIn: '7d' });

    return `
      <div style="background: rgba(255,255,255,0.05); border: 1px solid rgba(56,189,248,0.25); border-radius: 8px; padding: 12px; margin-bottom: 10px;">
        <div style="font-weight: bold; color: #38bdf8;">${b.booking_reference} • ${b.customer_name} (${b.mobile || 'N/A'})</div>
        <div style="font-size: 13px; color: #e2e8f0; margin: 4px 0;">${reminderLabel}</div>
        <div style="margin-top: 8px;">
          <a href="${baseUrl}/api/admin/email-action?token=${encodeURIComponent(doneToken)}" style="display:inline-block;padding:6px 12px;border-radius:6px;background:#16a34a;color:#fff;text-decoration:none;font-size:12px;font-weight:bold;margin-right:6px;">✓ Project Done</a>
          <a href="${baseUrl}/api/admin/email-action?token=${encodeURIComponent(notDoneToken)}" style="display:inline-block;padding:6px 12px;border-radius:6px;background:#dc2626;color:#fff;text-decoration:none;font-size:12px;font-weight:bold;">✕ UnDone</a>
        </div>
      </div>
    `;
  }).join('');

  // 1. Send Admin Summary Email
  await sendStatusEmail({
    to: adminEmail,
    subject: `Daily Shoot Reminders (${activeBookings.length} Active) - Elite Drone Service`,
    heading: 'SHOOT REMINDERS & PROJECT COMPLETION',
    message: `You have <strong>${activeBookings.length}</strong> active/upcoming shoot(s). Mark projects Done or UnDone directly below:${rowsHtml}`,
  });

  // 2. Send Individual Reminder Email to Each Particular Client
  let clientEmailsSent = 0;
  for (const b of activeBookings) {
    if (!b.email) continue;
    const startStr = new Date(b.event_date).toISOString().slice(0, 10);
    let endStr = b.end_date ? new Date(b.end_date).toISOString().slice(0, 10) : null;
    if (!endStr && b.admin_notes) {
      const m = b.admin_notes.match(/End Date:\s*(\d{4}-\d{2}-\d{2})/);
      if (m) endStr = m[1];
    }
    if (!endStr) endStr = startStr;

    const startDisp = formatDMY(startStr);
    const endDisp = formatDMY(endStr);
    const startMs = new Date(`${startStr}T00:00:00Z`).getTime();
    const daysUntilStart = Math.round((startMs - todayMs) / (1000 * 60 * 60 * 24));
    const clientMsg = daysUntilStart > 0
      ? `Hi <strong>${b.customer_name}</strong>, this is your daily reminder: your Elite Drone shoot (<strong>${b.booking_reference}</strong>) is in <strong>${daysUntilStart} day(s)</strong> (${startDisp} to ${endDisp}).`
      : (todayStr <= endStr
        ? `Hi <strong>${b.customer_name}</strong>, your Elite Drone shoot (<strong>${b.booking_reference}</strong>) is active (${startDisp} to ${endDisp}). Our flight crew is ready!`
        : `Hi <strong>${b.customer_name}</strong>, thank you for choosing Elite Drone Service for your shoot (<strong>${b.booking_reference}</strong>, ${startDisp} to ${endDisp}).`);

    await sendStatusEmail({
      to: b.email,
      subject: `Shoot Reminder: ${b.booking_reference} - Elite Drone Service`,
      heading: 'ELITE DRONE SHOOT REMINDER',
      message: clientMsg,
      booking: b,
    }).then(r => { if (r && r.success) clientEmailsSent++; }).catch(() => null);
  }

  return { count: activeBookings.length, adminEmail, clientEmailsSent };
}

exports.dispatchShootReminders = dispatchShootReminders;

exports.sendShootReminders = async (req, res) => {
  try {
    const baseUrl = (process.env.APP_URL || `${req.protocol}://${req.get('host')}`).replace(/\/$/, '');
    const result = await dispatchShootReminders(baseUrl);
    if (result.count === 0) {
      return res.json({ success: true, count: 0, message: 'No active or upcoming shoots to remind.' });
    }
    return res.json({
      success: true,
      count: result.count,
      message: `Reminders sent for ${result.count} shoot(s) to Admin (${result.adminEmail}) and ${result.clientEmailsSent} client(s)!`,
    });
  } catch (err) {
    console.error('Error sending shoot reminders:', err);
    return res.status(500).json({ success: false, message: 'Failed to send shoot reminders.' });
  }
};

// 4. View Registered Customers
exports.getCustomers = async (req, res) => {
  try {
    const result = await db.query(`
      SELECT 
        u.id, u.full_name, u.gender, u.email, u.country_code, u.mobile, u.username, u.created_at,
        COUNT(b.id) AS total_bookings
      FROM users u
      LEFT JOIN bookings b ON u.id = b.user_id
      GROUP BY u.id
      ORDER BY u.created_at DESC;
    `);

    res.json({
      success: true,
      count: result.rows.length,
      customers: result.rows,
    });
  } catch (err) {
    console.error('Error fetching customers:', err);
    res.status(500).json({ success: false, message: 'Failed to retrieve customers' });
  }
};

// 5. Gallery Management (Add & Delete)
exports.addGalleryItem = async (req, res) => {
  try {
    const { title, category, media_type, media_url, thumbnail_url, description, location } = req.body;
    if (!title || !category || !media_type || !media_url) {
      return res.status(400).json({ success: false, message: 'Title, category, type and URL are required.' });
    }

    const result = await db.query(
      `INSERT INTO gallery_items (title, category, media_type, media_url, thumbnail_url, description, location, is_featured)
       VALUES ($1, $2, $3, $4, $5, $6, $7, true) RETURNING *`,
      [title, category, media_type, media_url, thumbnail_url || media_url, description || '', location || '']
    );

    // Record audit log
    await db.query(`
      INSERT INTO audit_logs (admin_id, action, details)
      VALUES ($1, 'GALLERY_ITEM_ADDED', $2)
    `, [req.user.id, `Added gallery item: ${title} (${category})`]);

    res.status(201).json({
      success: true,
      message: 'New media item added to portfolio gallery.',
      item: result.rows[0]
    });
  } catch (err) {
    console.error('Error adding gallery item:', err);
    res.status(500).json({ success: false, message: 'Failed to add gallery item' });
  }
};

exports.deleteGalleryItem = async (req, res) => {
  try {
    const { id } = req.params;
    const check = await db.query('SELECT id, title FROM gallery_items WHERE id = $1', [id]);
    if (check.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Gallery item not found' });
    }

    await db.query('DELETE FROM gallery_items WHERE id = $1', [id]);

    // Record audit log
    await db.query(`
      INSERT INTO audit_logs (admin_id, action, details)
      VALUES ($1, 'GALLERY_ITEM_DELETED', $2)
    `, [req.user.id, `Deleted gallery item ID: ${id} (${check.rows[0].title})`]);

    res.json({ success: true, message: 'Gallery item removed from portfolio.' });
  } catch (err) {
    console.error('Error deleting gallery item:', err);
    res.status(500).json({ success: false, message: 'Failed to delete gallery item' });
  }
};

// 6. Customer Reviews Moderation
exports.getAllReviews = async (req, res) => {
  try {
    const result = await db.query(`
      SELECT r.*, u.username, u.email
      FROM reviews r
      LEFT JOIN users u ON r.user_id = u.id
      ORDER BY r.created_at DESC;
    `);

    res.json({
      success: true,
      count: result.rows.length,
      reviews: result.rows
    });
  } catch (err) {
    console.error('Error fetching admin reviews:', err);
    res.status(500).json({ success: false, message: 'Failed to load reviews' });
  }
};

exports.updateReviewStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    if (!['Pending', 'Approved', 'Rejected'].includes(status)) {
      return res.status(400).json({ success: false, message: 'Invalid review status.' });
    }

    const updated = await db.query(
      'UPDATE reviews SET status = $1 WHERE id = $2 RETURNING *',
      [status, id]
    );

    if (updated.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Review not found.' });
    }

    // Record audit log
    await db.query(`
      INSERT INTO audit_logs (admin_id, action, details)
      VALUES ($1, 'REVIEW_STATUS_UPDATE', $2)
    `, [req.user.id, `Review ID ${id} status set to ${status}`]);

    res.json({
      success: true,
      message: `Review marked as ${status}.`,
      review: updated.rows[0]
    });
  } catch (err) {
    console.error('Error updating review status:', err);
    res.status(500).json({ success: false, message: 'Failed to update review status' });
  }
};

exports.deleteReview = async (req, res) => {
  try {
    const { id } = req.params;
    await db.query('DELETE FROM reviews WHERE id = $1', [id]);

    await db.query(`
      INSERT INTO audit_logs (admin_id, action, details)
      VALUES ($1, 'REVIEW_DELETED', $2)
    `, [req.user.id, `Deleted review ID ${id}`]);

    res.json({ success: true, message: 'Review removed successfully.' });
  } catch (err) {
    console.error('Error deleting review:', err);
    res.status(500).json({ success: false, message: 'Failed to delete review' });
  }
};

// 7. System Audit Logs
exports.getAuditLogs = async (req, res) => {
  try {
    const logs = await db.query(`
      SELECT 
        l.id, l.action, l.details, l.created_at, l.ip_address,
        u.username AS customer_username,
        a.username AS admin_username
      FROM audit_logs l
      LEFT JOIN users u ON l.user_id = u.id
      LEFT JOIN admin_users a ON l.admin_id = a.id
      ORDER BY l.created_at DESC
      LIMIT 50;
    `);
    res.json({ success: true, logs: logs.rows });
  } catch (err) {
    console.error('Error fetching audit logs:', err);
    res.status(500).json({ success: false, message: 'Failed to retrieve audit logs' });
  }
};

// 8. Global Settings & Pricing (PostgreSQL Backed)
exports.getSettings = async (req, res) => {
  try {
    const result = await db.query('SELECT key, value FROM settings');
    const settingsMap = {};
    result.rows.forEach(r => { settingsMap[r.key] = r.value; });

    res.json({
      success: true,
      settings: {
        siteName: settingsMap.business_name || 'Elite Drone Service',
        upiId: settingsMap.upi_id || 'hariharihari28163-3@okaxis',
        ratePerDay: Number(settingsMap.base_rate || 1999),
        baseRate: Number(settingsMap.base_rate || 1999),
        cinematicSurcharge: Number(settingsMap.cinematic_surcharge || 999),
        rushPermitFee: Number(settingsMap.rush_permit_fee || 1499),
        contactEmail: settingsMap.emergency_email || 'elitedrones.collab@gmail.com',
        supportPhone: settingsMap.support_hotline || '+91 8148071757',
        dgcaCompliant: true,
        maxFlightRadiusKm: 50,
        activeFleetSize: 8,
        twoFactorRequired: true
      }
    });
  } catch (err) {
    console.error('Error fetching settings:', err);
    res.status(500).json({ success: false, message: 'Failed to retrieve settings' });
  }
};

exports.updateSettings = async (req, res) => {
  try {
    const {
      hotline, supportPhone,
      email, contactEmail,
      upi, upiId,
      base_rate, baseRate,
      rush_permit_fee, rushPermitFee,
      cinematic_surcharge, cinematicSurcharge,
      siteName, business_name,
    } = req.body;

    const resolvedUpi = upi ?? upiId;
    const resolvedHotline = hotline ?? supportPhone;
    const resolvedEmail = email ?? contactEmail;
    const resolvedBaseRate = base_rate ?? baseRate;
    const resolvedRushFee = rush_permit_fee ?? rushPermitFee;
    const resolvedSurcharge = cinematic_surcharge ?? cinematicSurcharge;
    const resolvedBusinessName = siteName ?? business_name;

    const updates = [];
    if (resolvedUpi !== undefined && String(resolvedUpi).trim()) updates.push(['upi_id', String(resolvedUpi).trim()]);
    if (resolvedHotline !== undefined && String(resolvedHotline).trim()) updates.push(['support_hotline', String(resolvedHotline).trim()]);
    if (resolvedEmail !== undefined && String(resolvedEmail).trim()) updates.push(['emergency_email', String(resolvedEmail).trim()]);
    if (resolvedBaseRate !== undefined && resolvedBaseRate !== '') updates.push(['base_rate', String(Number(resolvedBaseRate))]);
    if (resolvedRushFee !== undefined && resolvedRushFee !== '') updates.push(['rush_permit_fee', String(Number(resolvedRushFee))]);
    if (resolvedSurcharge !== undefined && resolvedSurcharge !== '') updates.push(['cinematic_surcharge', String(Number(resolvedSurcharge))]);
    if (resolvedBusinessName !== undefined && String(resolvedBusinessName).trim()) updates.push(['business_name', String(resolvedBusinessName).trim()]);

    if (updates.length === 0) {
      return res.status(400).json({ success: false, message: 'No valid settings fields provided.' });
    }

    for (const [k, v] of updates) {
      await db.query(`
        INSERT INTO settings (key, value) VALUES ($1, $2)
        ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = CURRENT_TIMESTAMP
      `, [k, v]);
    }

    // Record audit log
    await db.query(`
      INSERT INTO audit_logs (admin_id, action, details)
      VALUES ($1, 'SETTINGS_UPDATE', $2)
    `, [req.user ? req.user.id : 1, `Settings updated: ${updates.map(u => u[0]).join(', ')}`]);

    res.json({
      success: true,
      message: 'Platform configurations saved to database successfully!'
    });
  } catch (err) {
    console.error('Error updating settings:', err);
    res.status(500).json({ success: false, message: 'Failed to update settings.' });
  }
};

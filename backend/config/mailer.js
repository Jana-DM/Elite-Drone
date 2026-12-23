const nodemailer = require('nodemailer');
require('dotenv').config();

let transporter = null;

const emailUser = process.env.SMTP_USER || process.env.EMAIL_USER;
const emailPass = process.env.SMTP_PASS || process.env.EMAIL_PASS;

if (emailUser && emailPass) {
  transporter = nodemailer.createTransport({
    service: 'gmail',
    host: process.env.SMTP_HOST || 'smtp.gmail.com',
    port: parseInt(process.env.SMTP_PORT || '587', 10),
    secure: process.env.SMTP_SECURE === 'true',
    auth: {
      user: emailUser,
      pass: emailPass,
    },
  });

  transporter.verify((error) => {
    if (error) {
      console.warn('⚠️ SMTP Transporter verification notice:', error.message);
    } else {
      console.log('📧 SMTP Transporter verified and ready to send emails.');
    }
  });
} else {
  console.log('ℹ️ Nodemailer: No Gmail SMTP credentials in .env. Falling back to Console Logger & PostgreSQL OTP storage for development.');
}

async function sendEmailOtp({ to, otpCode, purpose = 'Verification' }) {
  const mailOptions = {
    from: `"${process.env.FROM_NAME || 'Elite Drone Service'}" <${process.env.FROM_EMAIL || emailUser || 'elitedrones.collab@gmail.com'}>`,
    to,
    subject: `Your ${purpose} Code: ${otpCode} - Elite Drone Service`,
    html: `
      <div style="font-family: 'Helvetica Neue', Arial, sans-serif; background-color: #0b0f19; color: #f8fafc; padding: 2.5rem; border-radius: 12px; max-width: 580px; margin: auto; border: 1px solid rgba(14, 165, 233, 0.3);">
        <div style="text-align: center; margin-bottom: 2rem;">
          <h1 style="color: #38bdf8; font-size: 26px; letter-spacing: 2px; margin: 0;">ELITE DRONE SERVICE</h1>
          <p style="color: #94a3b8; font-size: 13px; text-transform: uppercase; letter-spacing: 1.5px; margin-top: 4px;">Commercial Aerial Cinematography</p>
        </div>
        <div style="background-color: rgba(17, 26, 46, 0.85); border-radius: 8px; padding: 2rem; border: 1px solid rgba(255, 255, 255, 0.08); text-align: center;">
          <h2 style="color: #ffffff; font-size: 18px; margin-top: 0;">${purpose} Code</h2>
          <p style="color: #cbd5e1; font-size: 14px; line-height: 1.6;">
            Please use the following One-Time Password (OTP) to complete your request. This code is valid for <strong>10 minutes</strong>.
          </p>
          <div style="margin: 2rem 0;">
            <span style="font-size: 38px; font-weight: 800; letter-spacing: 8px; color: #38bdf8; background: #070a12; padding: 12px 28px; border-radius: 8px; border: 1px dashed #0ea5e9; display: inline-block;">
              ${otpCode}
            </span>
          </div>
          <p style="color: #94a3b8; font-size: 12px; margin: 0;">
            If you did not initiate this request, please disregard this email or contact security at missions@elitedrone.com.
          </p>
        </div>
        <div style="text-align: center; margin-top: 2rem; font-size: 11px; color: #64748b;">
          © 2026 Elite Drone Service. Directorate General of Civil Aviation (DGCA) Compliant Operations.
        </div>
      </div>
    `,
  };

  if (transporter) {
    try {
      await transporter.sendMail(mailOptions);
      console.log(`✉️ Email OTP successfully dispatched via SMTP to ${to}`);
      return { success: true, method: 'smtp' };
    } catch (err) {
      console.error(`❌ SMTP delivery failed to ${to}:`, err.message);
      // Fallback
    }
  }

  // Console output for development / local testing
  console.log('====================================================');
  console.log(`📬 [DEV EMAIL OTP DISPATCH]`);
  console.log(`🎯 Recipient: ${to}`);
  console.log(`🔑 OTP Code:  >>> ${otpCode} <<<`);
  console.log(`⏱️ Expiry:    10 minutes`);
  console.log('====================================================');

  return { success: true, method: 'console_fallback' };
}

async function sendBookingPdfEmail({ to, booking, pdfBase64, filename }) {
  if (!to || !transporter) {
    return { success: false, method: 'skipped' };
  }

  const cleanBase64 = String(pdfBase64 || '').replace(/^data:application\/pdf[^,]*;base64,/i, '');
  const attachments = cleanBase64
    ? [{
        filename: filename || `EliteDrone-Booking-${booking.bookingReference || booking.bookingId || 'Receipt'}.pdf`,
        content: Buffer.from(cleanBase64, 'base64'),
        contentType: 'application/pdf',
      }]
    : [];

  const mailOptions = {
    from: `"${process.env.FROM_NAME || 'Elite Drone Service'}" <${process.env.FROM_EMAIL || emailUser || 'elitedrones.collab@gmail.com'}>`,
    to,
    subject: `Booking Confirmation PDF (${booking.bookingReference || booking.bookingId}) - Elite Drone Service`,
    html: `
      <div style="font-family: 'Helvetica Neue', Arial, sans-serif; background-color: #071426; color: #f8fafc; padding: 24px; border-radius: 12px; max-width: 580px; margin: auto; border: 1px solid #0284c7;">
        <h2 style="color: #38bdf8; margin-top: 0;">ELITE DRONE SERVICE — BOOKING PDF</h2>
        <p style="color: #cbd5e1; font-size: 14px; line-height: 1.6;">
          A new drone booking has been recorded. Please find the official <strong>Booking Confirmation PDF</strong> attached to this email.
        </p>
        <div style="background: rgba(255,255,255,0.05); border-radius: 8px; padding: 14px; font-size: 13px; color: #e2e8f0; line-height: 1.7;">
          <div><strong>Booking ID:</strong> ${booking.bookingReference || booking.bookingId}</div>
          <div><strong>Customer:</strong> ${booking.customerName}</div>
          <div><strong>Mobile:</strong> ${booking.mobile || 'N/A'}</div>
          <div><strong>Email:</strong> ${booking.email}</div>
          <div><strong>Service / Event:</strong> ${booking.serviceName || booking.service}</div>
          <div><strong>Amount:</strong> Rs. ${Number(booking.amount || booking.totalAmount || 0).toLocaleString('en-IN')}</div>
          <div><strong>Payment:</strong> ${booking.paymentStatus}</div>
        </div>
        <p style="color: #94a3b8; font-size: 12px; margin-top: 18px;">Stay Connected with Elite Drone • DGCA Compliant Aerial Operations</p>
      </div>
    `,
    attachments,
  };

  try {
    await transporter.sendMail(mailOptions);
    console.log(`📎 Booking PDF email dispatched via SMTP to ${to}`);
    return { success: true, method: 'smtp' };
  } catch (err) {
    console.error(`❌ Failed to send Booking PDF email to ${to}:`, err.message);
    return { success: false, error: err.message };
  }
}

async function sendStatusEmail({ to, subject, heading, message, booking = {}, actionButtons = [] }) {
  if (!to || !transporter) {
    return { success: false, method: 'skipped' };
  }

  const buttonsHtml = Array.isArray(actionButtons) && actionButtons.length > 0
    ? `<div style="margin-top: 18px; text-align: center;">
        ${actionButtons.map(btn => `
          <a href="${btn.url}" style="display: inline-block; margin: 6px 8px; padding: 11px 20px; border-radius: 8px; background: ${btn.color || '#0284c7'}; color: #ffffff; text-decoration: none; font-weight: 700; font-size: 13px;">
            ${btn.label}
          </a>
        `).join('')}
      </div>`
    : '';

  const mailOptions = {
    from: `"${process.env.FROM_NAME || 'Elite Drone Service'}" <${process.env.FROM_EMAIL || emailUser || 'elitedrones.collab@gmail.com'}>`,
    to,
    subject,
    html: `
      <div style="font-family: 'Helvetica Neue', Arial, sans-serif; background-color: #071426; color: #f8fafc; padding: 24px; border-radius: 12px; max-width: 580px; margin: auto; border: 1px solid #0284c7;">
        <h2 style="color: #38bdf8; margin-top: 0;">${heading}</h2>
        <p style="color: #cbd5e1; font-size: 14px; line-height: 1.6;">${message}</p>
        ${booking.booking_reference ? `
          <div style="background: rgba(255,255,255,0.05); border-radius: 8px; padding: 14px; font-size: 13px; color: #e2e8f0; line-height: 1.7; margin-top: 12px;">
            <div><strong>Booking Ref:</strong> ${booking.booking_reference}</div>
            ${booking.customer_name ? `<div><strong>Customer:</strong> ${booking.customer_name}</div>` : ''}
            ${booking.mobile ? `<div><strong>Mobile:</strong> ${booking.mobile}</div>` : ''}
            ${booking.email ? `<div><strong>Email:</strong> ${booking.email}</div>` : ''}
            ${booking.event_type ? `<div><strong>Event:</strong> ${booking.event_type}</div>` : ''}
            ${booking.event_date ? `<div><strong>Date:</strong> ${new Date(booking.event_date).toLocaleDateString('en-GB').replace(/\//g, '-')}</div>` : ''}
            ${booking.cancellation_reason ? `<div><strong>Reason:</strong> ${booking.cancellation_reason}</div>` : ''}
          </div>
        ` : ''}
        ${buttonsHtml}
        <p style="color: #94a3b8; font-size: 12px; margin-top: 18px;">Stay Connected with Elite Drone • +91 8148071757 • elitedrones.collab@gmail.com</p>
      </div>
    `,
  };

  try {
    await transporter.sendMail(mailOptions);
    console.log(`✉️ Status email dispatched via SMTP to ${to}`);
    return { success: true, method: 'smtp' };
  } catch (err) {
    console.error(`❌ Failed to send status email to ${to}:`, err.message);
    return { success: false, error: err.message };
  }
}

module.exports = {
  transporter,
  sendEmailOtp,
  sendBookingPdfEmail,
  sendStatusEmail,
};

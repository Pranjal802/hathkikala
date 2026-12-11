/**
 * Hathkikala – Email Verification & Optional Signup Logging (Google Apps Script)
 *
 * Account: hathkikalashop@gmail.com
 * Deploy as Web App:
 *   - Execute as: Me (hathkikalashop@gmail.com)
 *   - Who has access: Anyone
 *
 * Required Script Properties (Project Settings -> Script Properties):
 *   - GOOGLE_APPS_SCRIPT_SECRET : Must match Backend env GOOGLE_APPS_SCRIPT_SECRET
 *   - SPREADSHEET_ID (optional) : Only needed if script is standalone (not bound to the Google Sheet)
 */

var SHEET_NAME = 'Hathkikala User Registrations';
var SENDER_NAME = 'Hathkikala';
var SUPPORT_EMAIL = 'hathkikalashop@gmail.com';
var EMAIL_SUBJECT = 'Verify Your Email Address | Hathkikala';

function doPost(e) {
  try {
    if (!e || !e.postData || !e.postData.contents) {
      return jsonResponse({ success: false, code: 'BAD_REQUEST', message: 'Missing request payload.' });
    }

    var payload;
    try {
      payload = JSON.parse(e.postData.contents);
    } catch (parseErr) {
      return jsonResponse({ success: false, code: 'INVALID_JSON', message: 'Invalid JSON payload.' });
    }

    var props = PropertiesService.getScriptProperties();
    var expectedSecret = props.getProperty('GOOGLE_APPS_SCRIPT_SECRET') || '';
    if (!expectedSecret) {
      return jsonResponse({
        success: false,
        code: 'SCRIPT_MISCONFIGURED',
        message: 'GOOGLE_APPS_SCRIPT_SECRET is not configured in Script Properties.'
      });
    }

    var providedSecret = typeof payload.secret === 'string' ? payload.secret : '';
    if (!constantTimeEquals(providedSecret, expectedSecret)) {
      return jsonResponse({ success: false, code: 'UNAUTHORIZED', message: 'Unauthorized request.' });
    }

    var action = typeof payload.action === 'string' ? payload.action.trim() : '';
    var email = typeof payload.email === 'string' ? payload.email.trim().toLowerCase() : '';
    var name = typeof payload.name === 'string' && payload.name.trim() ? payload.name.trim() : 'Customer';

    if (!isValidEmail(email)) {
      return jsonResponse({ success: false, code: 'INVALID_EMAIL', message: 'A valid email address is required.' });
    }

    if (action === 'send_verification') {
      return handleSendVerification(payload, name, email);
    }

    if (action === 'mark_verified') {
      logSignupStatus(name, email, 'Verified');
      return jsonResponse({ success: true, message: 'Sheet status updated to Verified.' });
    }

    return jsonResponse({ success: false, code: 'UNSUPPORTED_ACTION', message: 'Unsupported action.' });
  } catch (err) {
    return jsonResponse({
      success: false,
      code: 'INTERNAL_ERROR',
      message: err && err.message ? String(err.message) : 'Unexpected Apps Script error.'
    });
  }
}

function handleSendVerification(payload, name, email) {
  var verificationUrl = typeof payload.verificationUrl === 'string' ? payload.verificationUrl.trim() : '';
  if (!isValidHttpUrl(verificationUrl)) {
    return jsonResponse({
      success: false,
      code: 'INVALID_VERIFICATION_URL',
      message: 'A valid verificationUrl is required.'
    });
  }

  var remainingQuota = MailApp.getRemainingDailyQuota();
  if (remainingQuota <= 0) {
    return jsonResponse({
      success: false,
      code: 'QUOTA_EXCEEDED',
      message: 'Daily Gmail sending quota has been exceeded. Please try again later.'
    });
  }

  var expiresInMinutes = Number(payload.expiresInMinutes) || 30;
  var logoUrl = typeof payload.logoUrl === 'string' && isValidHttpUrl(payload.logoUrl.trim())
    ? payload.logoUrl.trim()
    : '';
  var supportEmail = typeof payload.supportEmail === 'string' && isValidEmail(payload.supportEmail.trim())
    ? payload.supportEmail.trim()
    : SUPPORT_EMAIL;

  var htmlBody = buildVerificationEmailHtml({
    name: name,
    verificationUrl: verificationUrl,
    expiresInMinutes: expiresInMinutes,
    logoUrl: logoUrl,
    supportEmail: supportEmail
  });

  var plainTextBody = [
    'Hello ' + name + ',',
    '',
    'Welcome to Hathkikala! Thank you for creating an account with us.',
    'To activate your account and start shopping, please verify your email address by opening the link below:',
    '',
    verificationUrl,
    '',
    'This verification link will expire in ' + expiresInMinutes + ' minutes.',
    '',
    'If you did not create a Hathkikala account, you can safely ignore this email.',
    'Need help? Contact us at ' + supportEmail,
    '',
    'Warm regards,',
    'Team Hathkikala'
  ].join('\n');

  try {
    GmailApp.sendEmail(email, EMAIL_SUBJECT, plainTextBody, {
      htmlBody: htmlBody,
      name: SENDER_NAME,
      replyTo: SUPPORT_EMAIL
    });
  } catch (sendErr) {
    var errMsg = sendErr && sendErr.message ? String(sendErr.message) : 'Failed to send email.';
    var isQuota = /quota|limit|too many/i.test(errMsg);
    return jsonResponse({
      success: false,
      code: isQuota ? 'QUOTA_EXCEEDED' : 'EMAIL_SEND_FAILED',
      message: errMsg
    });
  }

  // Optional Google Sheets signup logging (never blocks email delivery)
  logSignupStatus(name, email, 'Pending');

  return jsonResponse({
    success: true,
    message: 'Verification email sent successfully.'
  });
}

function logSignupStatus(name, email, status) {
  try {
    var sheet = getOrCreateRegistrationSheet();
    if (!sheet) return;

    var lock = LockService.getScriptLock();
    lock.waitLock(5000);
    try {
      var data = sheet.getDataRange().getValues();
      var timestamp = Utilities.formatDate(new Date(), Session.getScriptTimeZone() || 'Asia/Kolkata', 'yyyy-MM-dd HH:mm:ss');

      var existingRowIndex = -1;
      for (var i = 1; i < data.length; i++) {
        if (String(data[i][1] || '').trim().toLowerCase() === email) {
          existingRowIndex = i + 1;
          break;
        }
      }

      if (existingRowIndex > 0) {
        sheet.getRange(existingRowIndex, 1).setValue(safeCell(name));
        sheet.getRange(existingRowIndex, 3).setValue(timestamp);
        sheet.getRange(existingRowIndex, 4).setValue(status);
      } else {
        sheet.appendRow([safeCell(name), safeCell(email), timestamp, status]);
      }
    } finally {
      lock.releaseLock();
    }
  } catch (sheetErr) {
    // Optional logging must not fail verification email flow
    Logger.log('Google Sheets logging skipped: ' + (sheetErr && sheetErr.message ? sheetErr.message : sheetErr));
  }
}

function getOrCreateRegistrationSheet() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) {
    var spreadsheetId = PropertiesService.getScriptProperties().getProperty('SPREADSHEET_ID');
    if (!spreadsheetId) return null;
    ss = SpreadsheetApp.openById(spreadsheetId);
  }

  var sheet = ss.getSheetByName(SHEET_NAME);
  if (!sheet) {
    sheet = ss.insertSheet(SHEET_NAME);
  }

  if (sheet.getLastRow() === 0) {
    sheet.appendRow(['Name', 'Email', 'Registration Date', 'Status']);
    sheet.getRange(1, 1, 1, 4).setFontWeight('bold');
  }
  return sheet;
}

function buildVerificationEmailHtml(params) {
  var safeName = escapeHtml(params.name);
  var safeUrl = escapeHtml(params.verificationUrl);
  var safeSupport = escapeHtml(params.supportEmail);
  var logoHtml = params.logoUrl
    ? '<img src="' + escapeHtml(params.logoUrl) + '" alt="Hathkikala Logo" width="56" height="56" style="display:block;margin:0 auto 12px auto;border-radius:14px;border:2px solid rgba(255,255,255,0.4);object-fit:cover;" />'
    : '';

  return (
    '<!DOCTYPE html>' +
    '<html lang="en">' +
    '<head>' +
    '<meta charset="utf-8" />' +
    '<meta name="viewport" content="width=device-width, initial-scale=1.0" />' +
    '<title>' + escapeHtml(EMAIL_SUBJECT) + '</title>' +
    '</head>' +
    '<body style="margin:0;padding:0;background-color:#FAF6F0;font-family:\'Segoe UI\',Arial,sans-serif;color:#3E2C23;">' +
    '<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#FAF6F0;padding:28px 12px;">' +
    '<tr><td align="center">' +
    '<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px;background-color:#FFFFFF;border-radius:24px;overflow:hidden;border:1px solid #EFE7DD;box-shadow:0 10px 25px rgba(201,124,93,0.08);">' +
    '<tr>' +
    '<td align="center" style="background:linear-gradient(135deg,#C97C5D 0%,#D8A7B1 100%);padding:34px 28px;color:#FFFFFF;">' +
    logoHtml +
    '<h1 style="margin:0;font-size:26px;font-weight:800;letter-spacing:-0.4px;">Hathkikala</h1>' +
    '<p style="margin:6px 0 0 0;font-size:13px;opacity:0.92;">Stories Woven By Hand</p>' +
    '</td>' +
    '</tr>' +
    '<tr>' +
    '<td style="padding:34px 28px;line-height:1.65;font-size:15px;color:#3E2C23;">' +
    '<h2 style="margin:0 0 14px 0;font-size:22px;color:#3E2C23;">Verify Your Email Address</h2>' +
    '<p style="margin:0 0 14px 0;">Hello <strong>' + safeName + '</strong>,</p>' +
    '<p style="margin:0 0 14px 0;">Welcome to <strong>Hathkikala</strong>! We are delighted to have you join our community of handcrafted art lovers.</p>' +
    '<p style="margin:0 0 22px 0;">To protect your account and activate your login, email verification is required. Please click the button below to verify your email address:</p>' +
    '<table role="presentation" width="100%" cellspacing="0" cellpadding="0">' +
    '<tr><td align="center" style="padding:8px 0 22px 0;">' +
    '<a href="' + safeUrl + '" target="_blank" style="display:inline-block;padding:15px 34px;background-color:#C97C5D;color:#FFFFFF;text-decoration:none;font-weight:700;font-size:15px;border-radius:14px;">Verify Email</a>' +
    '</td></tr>' +
    '</table>' +
    '<div style="background-color:#FAF6F0;border:1px solid #EFE7DD;border-radius:14px;padding:14px 18px;margin-bottom:20px;font-size:13px;color:#5C4033;">' +
    '<strong>Important:</strong> This verification link will expire in <strong>' + params.expiresInMinutes + ' minutes</strong> and can only be used once.' +
    '</div>' +
    '<p style="margin:0 0 8px 0;font-size:13px;color:#5C4033;">If the button above does not work, copy and paste this link into your browser:</p>' +
    '<p style="margin:0 0 20px 0;font-size:12px;word-break:break-all;">' +
    '<a href="' + safeUrl + '" style="color:#C97C5D;text-decoration:underline;">' + safeUrl + '</a>' +
    '</p>' +
    '<hr style="border:none;border-top:1px solid #EFE7DD;margin:22px 0;" />' +
    '<p style="margin:0 0 10px 0;font-size:12px;color:#7A6A60;">If you did not create an account on Hathkikala, please ignore this email—no further action is needed.</p>' +
    '<p style="margin:0;font-size:12px;color:#7A6A60;">Need assistance? Reach us at <a href="mailto:' + safeSupport + '" style="color:#C97C5D;text-decoration:none;font-weight:600;">' + safeSupport + '</a>.</p>' +
    '</td>' +
    '</tr>' +
    '<tr>' +
    '<td align="center" style="background-color:#FAF6F0;padding:20px 28px;border-top:1px solid #EFE7DD;font-size:12px;color:#8A7A70;">' +
    '<p style="margin:0 0 4px 0;">Handcrafted with care by Indian artisans</p>' +
    '<p style="margin:0;">&copy; ' + new Date().getFullYear() + ' Hathkikala. All rights reserved.</p>' +
    '</td>' +
    '</tr>' +
    '</table>' +
    '</td></tr>' +
    '</table>' +
    '</body>' +
    '</html>'
  );
}

function constantTimeEquals(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  var len = Math.max(a.length, b.length);
  var mismatch = a.length === b.length ? 0 : 1;
  for (var i = 0; i < len; i++) {
    var codeA = i < a.length ? a.charCodeAt(i) : 0;
    var codeB = i < b.length ? b.charCodeAt(i) : 0;
    mismatch |= codeA ^ codeB;
  }
  return mismatch === 0;
}

function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function isValidHttpUrl(url) {
  return /^https?:\/\/[^\s/$.?#].[^\s]*$/i.test(url);
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

// Stops user-entered text from being run as a formula in the sheet
function safeCell(value) {
  return /^[=+\-@]/.test(value) ? "'" + value : value;
}

function jsonResponse(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}
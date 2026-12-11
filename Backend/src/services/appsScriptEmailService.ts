export interface AppsScriptEmailPayload {
  name: string;
  email: string;
  code: string;
  verificationUrl: string;
}

export interface AppsScriptEmailResult {
  success: boolean;
  code?: string;
  message?: string;
}

function getAppsScriptConfig() {
  const url = (process.env.GOOGLE_APPS_SCRIPT_URL || '').trim();
  const secret = (process.env.GOOGLE_APPS_SCRIPT_SECRET || '').trim();
  const frontendUrl = (process.env.FRONTEND_URL || 'https://hathkikala-lwdc.vercel.app').replace(/\/+$/, '');
  return { url, secret, frontendUrl };
}

async function postToAppsScript(body: Record<string, unknown>): Promise<AppsScriptEmailResult> {
  const { url, secret } = getAppsScriptConfig();

  if (!url || !secret) {
    console.warn('[AppsScriptEmail] Missing GOOGLE_APPS_SCRIPT_URL or GOOGLE_APPS_SCRIPT_SECRET configuration.');
    return {
      success: false,
      code: 'APPS_SCRIPT_NOT_CONFIGURED',
      message: 'Verification email service is not configured.',
    };
  }

  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        secret,
        ...body,
      }),
      redirect: 'follow',
      signal: AbortSignal.timeout(15000),
    });

    const rawText = await response.text();
    let parsed: { success?: boolean; code?: string; message?: string } = {};
    try {
      parsed = JSON.parse(rawText);
    } catch {
      console.error(`[AppsScriptEmail] Non-JSON response (HTTP ${response.status}).`);
      return {
        success: false,
        code: 'APPS_SCRIPT_INVALID_RESPONSE',
        message: 'Email service returned an unexpected response.',
      };
    }

    if (!response.ok || !parsed.success) {
      const code = parsed.code || `APPS_SCRIPT_HTTP_${response.status}`;
      console.error(`[AppsScriptEmail] Action failed (${code}): ${parsed.message || 'Unknown error'}`);
      return {
        success: false,
        code,
        message: parsed.message || 'Failed to communicate with Google Apps Script.',
      };
    }

    return { success: true };
  } catch (err: any) {
    const isTimeout = err?.name === 'TimeoutError' || err?.name === 'AbortError';
    console.error(`[AppsScriptEmail] Request error (${isTimeout ? 'TIMEOUT' : 'NETWORK'}):`, err?.message || 'Request failed');
    return {
      success: false,
      code: isTimeout ? 'APPS_SCRIPT_TIMEOUT' : 'APPS_SCRIPT_NETWORK_ERROR',
      message: 'Verification email service is temporarily unreachable.',
    };
  }
}

export async function sendVerificationEmailViaAppsScript({
  name,
  email,
  code,
  verificationUrl,
}: AppsScriptEmailPayload): Promise<AppsScriptEmailResult> {
  const { frontendUrl } = getAppsScriptConfig();
  return postToAppsScript({
    action: 'send_verification',
    name,
    email,
    code,
    verificationUrl,
    logoUrl: `${frontendUrl}/logo.png`,
    expiresInMinutes: 30,
    supportEmail: 'hathkikalashop@gmail.com',
  });
}

export async function verifyCodeInAppsScript({
  email,
  code,
}: {
  email: string;
  code: string;
}): Promise<AppsScriptEmailResult> {
  return postToAppsScript({
    action: 'verify_code',
    email,
    code,
  });
}

export async function logVerifiedUserToSheet({
  name,
  email,
}: {
  name: string;
  email: string;
}): Promise<void> {
  const { url, secret } = getAppsScriptConfig();
  if (!url || !secret) return;

  await postToAppsScript({
    action: 'mark_verified',
    name,
    email,
  });
}

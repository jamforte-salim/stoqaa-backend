/**
 * Professional, responsive HTML email templates (inline CSS for email-client
 * compatibility). Kept dependency-free so they render consistently across
 * Gmail, Outlook, Apple Mail, etc.
 */

const BRAND = {
  name: 'Stoqaa',
  accent: '#4f46e5',
  accentDark: '#3730a3',
  text: '#0f172a',
  muted: '#64748b',
  border: '#e2e8f0',
  surface: '#f8fafc',
};

function escapeHtml(value: string): string {
  return (value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

interface LayoutOptions {
  title: string;
  preview: string;
  bodyHtml: string;
}

function layout({ title, preview, bodyHtml }: LayoutOptions): string {
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <meta name="x-apple-disable-message-reformatting" />
    <title>${escapeHtml(title)}</title>
  </head>
  <body style="margin:0;padding:0;background-color:${BRAND.surface};font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:${BRAND.text};">
    <div style="display:none;max-height:0;overflow:hidden;opacity:0;">${escapeHtml(preview)}</div>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:${BRAND.surface};padding:24px 12px;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background-color:#ffffff;border:1px solid ${BRAND.border};border-radius:16px;overflow:hidden;">
            <tr>
              <td style="background:linear-gradient(135deg,${BRAND.accent},${BRAND.accentDark});padding:28px 32px;">
                <span style="color:#ffffff;font-size:22px;font-weight:700;letter-spacing:-0.2px;">${BRAND.name}</span>
              </td>
            </tr>
            <tr>
              <td style="padding:32px;">
                ${bodyHtml}
              </td>
            </tr>
            <tr>
              <td style="padding:20px 32px;background-color:${BRAND.surface};border-top:1px solid ${BRAND.border};text-align:center;">
                <p style="margin:0;color:${BRAND.muted};font-size:12px;line-height:1.6;">
                  You received this email because a ${BRAND.name} account is associated with this address.<br />
                  © ${new Date().getFullYear()} ${BRAND.name}. All rights reserved.
                </p>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;
}

export interface LoginWelcomeTemplateParams {
  name: string;
  email: string;
  role: string;
  loginAt: Date;
  appUrl?: string;
}

/** Welcome back / login notification email. */
export function loginWelcomeTemplate({
  name,
  email,
  role,
  loginAt,
  appUrl,
}: LoginWelcomeTemplateParams): { subject: string; html: string } {
  const safeName = escapeHtml(name || 'there');
  const safeRole = escapeHtml(role || 'user');
  const safeEmail = escapeHtml(email);
  const loggedAt = loginAt.toLocaleString('en-US', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });

  const button = appUrl
    ? `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:28px 0;">
        <tr>
          <td style="border-radius:10px;background:${BRAND.accent};">
            <a href="${escapeHtml(appUrl)}" target="_blank" style="display:inline-block;padding:13px 28px;font-size:15px;font-weight:600;color:#ffffff;text-decoration:none;border-radius:10px;">Open ${BRAND.name} →</a>
          </td>
        </tr>
      </table>`
    : '';

  const bodyHtml = `
    <h1 style="margin:0 0 8px;font-size:20px;font-weight:700;color:${BRAND.text};">Welcome back, ${safeName}!</h1>
    <p style="margin:0 0 20px;color:${BRAND.muted};font-size:15px;line-height:1.6;">
      You successfully signed in to your <strong style="color:${BRAND.text};">${BRAND.name}</strong> account as <strong style="color:${BRAND.text};">${safeRole}</strong>.
    </p>
    <div style="text-align:center;background-color:${BRAND.surface};border:1px dashed ${BRAND.border};border-radius:14px;padding:24px 16px;margin:8px 0 4px;">
      <div style="font-size:12px;letter-spacing:2px;text-transform:uppercase;color:${BRAND.muted};margin-bottom:10px;">Signed in at</div>
      <div style="font-size:18px;font-weight:700;color:${BRAND.accent};">${escapeHtml(loggedAt)}</div>
    </div>
    <p style="margin:16px 0 0;color:${BRAND.muted};font-size:13px;line-height:1.6;">
      Email: <strong style="color:${BRAND.text};">${safeEmail}</strong>
    </p>
    ${button}
    <p style="margin:24px 0 0;color:${BRAND.muted};font-size:13px;line-height:1.6;">
      If this wasn't you, please reset your password immediately or contact support.
    </p>
  `;

  return {
    subject: `Welcome back to ${BRAND.name}`,
    html: layout({
      title: 'Welcome back',
      preview: `Hello ${safeName}, you just signed in to your ${BRAND.name} account as ${safeRole}.`,
      bodyHtml,
    }),
  };
}

export interface StoreVerificationTemplateParams {
  storeName: string;
  code: string;
  expiresAt: Date;
  appUrl?: string;
}

/** Store verification code email (expires after N hours). */
export function storeVerificationTemplate({
  storeName,
  code,
  expiresAt,
  appUrl,
}: StoreVerificationTemplateParams): { subject: string; html: string } {
  const safeStore = escapeHtml(storeName || 'your store');
  const expires = expiresAt.toLocaleString('en-US', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });

  const ttlHours = Math.round(
    (expiresAt.getTime() - Date.now()) / (1000 * 60 * 60),
  );

  const button = appUrl
    ? `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:28px 0;">
        <tr>
          <td style="border-radius:10px;background:${BRAND.accent};">
            <a href="${escapeHtml(appUrl)}" target="_blank" style="display:inline-block;padding:13px 28px;font-size:15px;font-weight:600;color:#ffffff;text-decoration:none;border-radius:10px;">Open ${BRAND.name} →</a>
          </td>
        </tr>
      </table>`
    : '';

  const bodyHtml = `
    <h1 style="margin:0 0 8px;font-size:20px;font-weight:700;color:${BRAND.text};">Your store is ready to activate</h1>
    <p style="margin:0 0 20px;color:${BRAND.muted};font-size:15px;line-height:1.6;">
      You successfully created <strong style="color:${BRAND.text};">${safeStore}</strong>.
      Use the verification code below to activate your store and start adding staff, products, and sales.
    </p>
    <div style="text-align:center;background-color:${BRAND.surface};border:1px dashed ${BRAND.border};border-radius:14px;padding:24px 16px;margin:8px 0 4px;">
      <div style="font-size:12px;letter-spacing:2px;text-transform:uppercase;color:${BRAND.muted};margin-bottom:10px;">Activation code</div>
      <div style="font-size:40px;font-weight:800;letter-spacing:8px;color:${BRAND.accent};font-family:'SFMono-Regular',Consolas,'Liberation Mono',Menlo,monospace;">${escapeHtml(code)}</div>
    </div>
    <p style="margin:16px 0 0;color:${BRAND.muted};font-size:13px;line-height:1.6;text-align:center;">
      This code expires <strong style="color:${BRAND.text};">in ${ttlHours} hours</strong> (on ${escapeHtml(expires)}).
    </p>
    ${button}
    <p style="margin:24px 0 0;color:${BRAND.muted};font-size:13px;line-height:1.6;">
      If you didn’t create this store, you can safely ignore this email.
    </p>
  `;

  return {
    subject: `Activate your ${safeStore} store — code ${code}`,
    html: layout({
      title: 'Activate your store',
      preview: `Your ${safeStore} activation code is ${code}`,
      bodyHtml,
    }),
  };
}

export interface StoreActivatedTemplateParams {
  storeName: string;
  ownerName: string;
  storeId: string;
  appUrl?: string;
}
export function storeActivatedTemplate({
  storeName,
  ownerName,
  storeId,
  appUrl,
}: StoreActivatedTemplateParams): { subject: string; html: string } {
  const safeStore = escapeHtml(storeName || 'your store');
  const safeOwner = escapeHtml(ownerName || 'Store Owner');

  const button = appUrl
    ? `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:28px 0;">
        <tr>
          <td style="border-radius:10px;background:${BRAND.accent};">
            <a href="${escapeHtml(appUrl)}" target="_blank" style="display:inline-block;padding:13px 28px;font-size:15px;font-weight:600;color:#ffffff;text-decoration:none;border-radius:10px;">Open Store Dashboard →</a>
          </td>
        </tr>
      </table>`
    : '';

  const bodyHtml = `
    <h1 style="margin:0 0 8px;font-size:20px;font-weight:700;color:${BRAND.text};">Store activated successfully</h1>
    <p style="margin:0 0 20px;color:${BRAND.muted};font-size:15px;line-height:1.6;">
      Hi ${safeOwner}, great news — your store <strong style="color:${BRAND.text};">${safeStore}</strong> has been successfully activated.
    </p>
    <p style="margin:0 0 24px;color:${BRAND.muted};font-size:15px;line-height:1.6;">
      You can now add staff, manage products, process sales, and explore everything ${BRAND.name} has to offer.
    </p>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:24px 0;">
      <tr>
        <td align="center" style="padding:8px 0;">
          <table role="presentation" cellpadding="0" cellspacing="0">
            <tr>
              <td style="background:${BRAND.accent};border-radius:10px;padding:14px 28px;">
                <a href="${escapeHtml(appUrl ?? '#')}" target="_blank" style="display:inline-block;font-size:15px;font-weight:600;color:#ffffff;text-decoration:none;border-radius:10px;">Go to Dashboard →</a>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
    <p style="margin:24px 0 0;color:${BRAND.muted};font-size:13px;line-height=1.6;">
      Store ID: <strong style="color:${BRAND.text};">${escapeHtml(storeId)}</strong><br />
      Need help? Contact support or reply to this email.
    </p>
    ${button}
    <p style="margin:24px 0 0;color:${BRAND.muted};font-size:13px;line-height:1.6;">
      Welcome to ${BRAND.name}. Let’s grow your business together.
    </p>
  `;

  return {
    subject: `${safeStore} is now active — add staff and start selling`,
    html: layout({
      title: 'Store activated',
      preview: `Your ${safeStore} store has been activated. Add staff and start selling.`,
      bodyHtml,
    }),
  };
}

export interface StaffCredentialsTemplateParams {
  storeName: string;
  ownerName: string;
  staffName: string;
  username: string;
  password: string;
  appUrl?: string;
}

/** Staff credentials email (sent when a non-cashier staff member is added). */
export function staffCredentialsTemplate({
  storeName,
  ownerName,
  staffName,
  username,
  password,
  appUrl,
}: StaffCredentialsTemplateParams): { subject: string; html: string } {
  const safeStore = escapeHtml(storeName || 'your store');
  const safeOwner = escapeHtml(ownerName || 'Store Owner');
  const safeStaff = escapeHtml(staffName || 'Staff Member');

  const button = appUrl
    ? `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:28px 0;">
        <tr>
          <td style="border-radius:10px;background:${BRAND.accent};">
            <a href="${escapeHtml(appUrl)}" target="_blank" style="display:inline-block;padding:13px 28px;font-size:15px;font-weight:600;color:#ffffff;text-decoration:none;border-radius:10px;">Open ${BRAND.name} →</a>
          </td>
        </tr>
      </table>`
    : '';

  const bodyHtml = `
    <h1 style="margin:0 0 8px;font-size:20px;font-weight:700;color:${BRAND.text};">Staff Account Created</h1>
    <p style="margin:0 0 20px;color:${BRAND.muted};font-size:15px;line-height:1.6;">
      Hi ${safeStaff}, you have been added to <strong style="color:${BRAND.text};">${safeStore}</strong>
      by ${safeOwner}.
    </p>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:24px 0;background-color:${BRAND.surface};border:1px dashed ${BRAND.border};border-radius:14px;padding:24px 16px;">
      <tr>
        <td style="padding:8px 0;color:${BRAND.muted};font-size:13px;">Username</td>
      </tr>
      <tr>
        <td style="padding:0 0 12px 0;color:${BRAND.text};font-size:16px;font-weight:600;">${escapeHtml(username)}</td>
      </tr>
      <tr>
        <td style="padding:8px 0;color:${BRAND.muted};font-size:13px;">Temporary password</td>
      </tr>
      <tr>
        <td style="padding:0 0 8px 0;color:${BRAND.text};font-size:16px;font-weight:600;">${escapeHtml(password)}</td>
      </tr>
    </table>
    <p style="margin:0 0 8px;color:${BRAND.muted};font-size:13px;line-height:1.6;">
      Please sign in and change your password immediately.
    </p>
    ${button}
    <p style="margin:24px 0 0;color:${BRAND.muted};font-size:13px;line-height:1.6;">
      If you didn’t expect this invitation, please contact ${safeOwner} or support.
    </p>
  `;

  return {
    subject: `Your ${safeStore} staff account — username ${username}`,
    html: layout({
      title: 'Staff Account Created',
      preview: `You've been added to ${safeStore}. Your temporary password is ${password}.`,
      bodyHtml,
    }),
  };
}

export interface PaymentFailureEmailParams {
  storeName: string;
  invoiceId: string;
  reason: string;
  retryEndsAt: Date;
  appUrl?: string;
}

/** Payment failure notice email (3-day retry window). */
export function paymentFailureEmailTemplate({
  storeName,
  invoiceId,
  reason,
  retryEndsAt,
  appUrl,
}: PaymentFailureEmailParams): { subject: string; html: string } {
  const safeStore = escapeHtml(storeName || 'your store');
  const retryEnds = retryEndsAt.toLocaleString('en-US', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });

  const button = appUrl
    ? `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:28px 0;">
        <tr>
          <td style="border-radius:10px;background:${BRAND.accent};">
            <a href="${escapeHtml(appUrl)}" target="_blank" style="display:inline-block;padding:13px 28px;font-size:15px;font-weight:600;color:#ffffff;text-decoration:none;border-radius:10px;">Update Payment →</a>
          </td>
        </tr>
      </table>`
    : '';

  const bodyHtml = `
    <h1 style="margin:0 0 8px;font-size:20px;font-weight:700;color:${BRAND.text};">Payment Failed — Action Required</h1>
    <p style="margin:0 0 20px;color:${BRAND.muted};font-size:15px;line-height:1.6;">
      Your subscription payment for <strong style="color:${BRAND.text};">${safeStore}</strong> could not be processed (${escapeHtml(reason)}).
    </p>
    <div style="text-align:center;background-color:${BRAND.surface};border:1px dashed ${BRAND.border};border-radius:14px;padding:24px 16px;margin:8px 0 4px;">
      <div style="font-size:12px;letter-spacing:2px;text-transform:uppercase;color:${BRAND.muted};margin-bottom:10px;">Retry window expires</div>
      <div style="font-size:18px;font-weight:700;color:${BRAND.accent};">${escapeHtml(retryEnds)}</div>
    </div>
    <p style="margin:16px 0 0;color:${BRAND.muted};font-size:13px;line-height:1.6;">
      Invoice: <strong style="color:${BRAND.text};">${escapeHtml(invoiceId)}</strong>
    </p>
    <p style="margin:16px 0 0;color:${BRAND.muted};font-size:13px;line-height:1.6;">
      You have 3 days to update your payment method. After that, your store will enter restricted mode (checkout still works, but seats and gated features will be limited).
    </p>
    ${button}
    <p style="margin:24px 0 0;color:${BRAND.muted};font-size:13px;line-height:1.6;">
      If you didn’t expect this, please contact support.
    </p>
  `;

  return {
    subject: `Payment failed for ${safeStore} — update your payment method`,
    html: layout({
      title: 'Payment failed',
      preview: `Your payment for ${safeStore} failed. You have 3 days to update your payment method before restricted mode.`,
      bodyHtml,
    }),
  };
}

export interface TrialExpiryEmailParams {
  storeName: string;
  trialEndsAt: Date;
  appUrl?: string;
}

/** Trial expiry notice email (ask store owner to subscribe). */
export function trialExpiryEmailTemplate({
  storeName,
  trialEndsAt,
  appUrl,
}: TrialExpiryEmailParams): { subject: string; html: string } {
  const safeStore = escapeHtml(storeName || 'your store');
  const trialEnds = trialEndsAt.toLocaleString('en-US', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });

  const button = appUrl
    ? `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:28px 0;">
        <tr>
          <td style="border-radius:10px;background:${BRAND.accent};">
            <a href="${escapeHtml(appUrl)}" target="_blank" style="display:inline-block;padding:13px 28px;font-size:15px;font-weight:600;color:#ffffff;text-decoration:none;border-radius:10px;">Subscribe Now →</a>
          </td>
        </tr>
      </table>`
    : '';

  const bodyHtml = `
    <h1 style="margin:0 0 8px;font-size:20px;font-weight:700;color:${BRAND.text};">Free Trial Expired — Subscribe to Continue</h1>
    <p style="margin:0 0 20px;color:${BRAND.muted};font-size:15px;line-height:1.6;">
      Your free trial for <strong style="color:${BRAND.text};">${safeStore}</strong> expired on ${escapeHtml(trialEnds)}.
    </p>
    <p style="margin:0 0 20px;color:${BRAND.muted};font-size:13px;line-height:1.6;">
      To keep using your store, please subscribe to a paid plan. Until you subscribe, your store is in restricted mode:
      checkout still works, but seats and gated features are limited.
    </p>
    ${button}
    <p style="margin:24px 0 0;color:${BRAND.muted};font-size:13px;line-height:1.6;">
      If you have questions, please contact support.
    </p>
  `;

  return {
    subject: `Free trial expired for ${safeStore} — subscribe to continue`,
    html: layout({
      title: 'Trial expired',
      preview: `Your free trial for ${safeStore} has expired. Subscribe to a paid plan to continue.`,
      bodyHtml,
    }),
  };
}

/** Trial ending soon notice email (5 days before expiry). */
export function trialEndingSoonEmailTemplate({
  storeName,
  trialEndsAt,
  appUrl,
}: TrialExpiryEmailParams): { subject: string; html: string } {
  const safeStore = escapeHtml(storeName || 'your store');
  const trialEnds = trialEndsAt.toLocaleString('en-US', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });

  const button = appUrl
    ? `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:28px 0;">
        <tr>
          <td style="border-radius:10px;background:${BRAND.accent};">
            <a href="${escapeHtml(appUrl)}" target="_blank" style="display:inline-block;padding:13px 28px;font-size:15px;font-weight:600;color:#ffffff;text-decoration:none;border-radius:10px;">Subscribe Now →</a>
          </td>
        </tr>
      </table>`
    : '';

  const bodyHtml = `
    <h1 style="margin:0 0 8px;font-size:20px;font-weight:700;color:${BRAND.text};">Free Trial Ending Soon — 5 Days Left</h1>
    <p style="margin:0 0 20px;color:${BRAND.muted};font-size:15px;line-height:1.6;">
      Your free trial for <strong style="color:${BRAND.text};">${safeStore}</strong> ends on ${escapeHtml(trialEnds)}.
    </p>
    <p style="margin:0 0 20px;color:${BRAND.muted};font-size:13px;line-height:1.6;">
      Subscribe to a paid plan before your trial expires to keep using your store without interruption.
    </p>
    ${button}
    <p style="margin:24px 0 0;color:${BRAND.muted};font-size:13px;line-height:1.6;">
      If you have questions, please contact support.
    </p>
  `;

  return {
    subject: `Free trial ending soon for ${safeStore} — 5 days left`,
    html: layout({
      title: 'Trial ending soon',
      preview: `Your free trial for ${safeStore} ends in 5 days. Subscribe to continue.`,
      bodyHtml,
    }),
  };
}

export interface InventoryAdjustmentCodeParams {
  storeName: string;
  code: string;
  productName: string;
  adjustmentType: string;
  quantity?: number;
  newQuantity?: number;
  expiresAt: Date;
  appUrl?: string;
}

/** Inventory adjustment verification code email. */
export function inventoryAdjustmentCodeTemplate({
  storeName,
  code,
  productName,
  adjustmentType,
  quantity,
  newQuantity,
  expiresAt,
  appUrl,
}: InventoryAdjustmentCodeParams): { subject: string; html: string } {
  const safeStore = escapeHtml(storeName || 'your store');
  const safeProduct = escapeHtml(productName || 'this product');
  const expires = expiresAt.toLocaleString('en-US', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });

  const detailLine =
    adjustmentType === 'SET'
      ? `New stock count: <strong style="color:${BRAND.accent};">${newQuantity}</strong>`
      : `Quantity change: <strong style="color:${BRAND.accent};">${quantity}</strong> units`;

  const button = appUrl
    ? `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:28px 0;">
        <tr>
          <td style="border-radius:10px;background:${BRAND.accent};">
            <a href="${escapeHtml(appUrl)}" target="_blank" style="display:inline-block;padding:13px 28px;font-size:15px;font-weight:600;color:#ffffff;text-decoration:none;border-radius:10px;">Open Stoqaa →</a>
          </td>
        </tr>
      </table>`
    : '';

  const bodyHtml = `
    <h1 style="margin:0 0 8px;font-size:20px;font-weight:700;color:${BRAND.text};">Inventory Adjustment Code</h1>
    <p style="margin:0 0 20px;color:${BRAND.muted};font-size:15px;line-height:1.6;">
      A stock adjustment was requested for <strong style="color:${BRAND.text};">${safeProduct}</strong> in <strong style="color:${BRAND.text};">${safeStore}</strong>.
    </p>
    <p style="margin:0 0 12px;color:${BRAND.muted};font-size:13px;line-height:1.6;">
      Adjustment type: <strong style="color:${BRAND.text};">${adjustmentType}</strong><br/>
      ${detailLine}
    </p>
    <div style="text-align:center;background-color:${BRAND.surface};border:1px dashed ${BRAND.border};border-radius:14px;padding:24px 16px;margin:8px 0 4px;">
      <div style="font-size:12px;letter-spacing:2px;text-transform:uppercase;color:${BRAND.muted};margin-bottom:10px;">Verification code</div>
      <div style="font-size:40px;font-weight:800;letter-spacing:8px;color:${BRAND.accent};font-family:'SFMono-Regular',Consolas,'Liberation Mono',Menlo,monospace;">${code}</div>
    </div>
    <p style="margin:16px 0 0;color:${BRAND.muted};font-size:13px;line-height:1.6;text-align:center;">
      This code expires on <strong style="color:${BRAND.text};">${expires}</strong>.
    </p>
    ${button}
    <p style="margin:24px 0 0;color:${BRAND.muted};font-size:13px;line-height:1.6;">
      If you didn’t request this adjustment, you can safely ignore this email.
    </p>
  `;

  return {
    subject: `Inventory adjustment code for ${safeProduct}`,
    html: layout({
      title: 'Inventory adjustment code',
      preview: `Your verification code for inventory adjustment is ${code}`,
      bodyHtml,
    }),
  };
}

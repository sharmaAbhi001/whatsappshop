import { Resend } from 'resend';

const getResendClient = () => {
  const apiKey = (process.env.RESEND_API_KEY || '').trim();
  return apiKey ? new Resend(apiKey) : null;
};

const getFromEmail = () => {
  return (process.env.RESEND_FROM_EMAIL || 'noreply@yournotebbok.codecampus.in').trim();
};

export const resend = getResendClient();

export async function sendOtpEmail(toEmail: string, otpCode: string): Promise<{ success: boolean; message: string }> {
  console.log(`[OTP SERVICE] Generating OTP for ${toEmail}: Code = ${otpCode}`);

  const client = getResendClient();
  const fromEmail = getFromEmail();

  if (client) {
    try {
      const response = await client.emails.send({
        from: fromEmail,
        to: [toEmail],
        subject: `Your Admin Verification Code: ${otpCode}`,
        html: `
          <div style="font-family: Arial, sans-serif; max-width: 500px; margin: 0 auto; padding: 24px; border: 1px solid #e2e8f0; border-radius: 12px; background-color: #ffffff;">
            <div style="text-align: center; margin-bottom: 20px;">
              <h2 style="color: #0f172a; margin: 0;">WhatsApp Shop Admin</h2>
              <p style="color: #64748b; font-size: 14px; margin-top: 4px;">Single-Tenant E-Commerce Dashboard</p>
            </div>
            
            <div style="background-color: #f8fafc; padding: 20px; border-radius: 8px; text-align: center; margin-bottom: 20px;">
              <p style="color: #475569; font-size: 14px; margin: 0 0 12px 0;">Use the following 6-digit code to complete your login:</p>
              <span style="font-size: 32px; font-weight: bold; letter-spacing: 6px; color: #2563eb; display: inline-block;">${otpCode}</span>
              <p style="color: #94a3b8; font-size: 12px; margin-top: 12px;">This code will expire in 10 minutes.</p>
            </div>

            <p style="color: #64748b; font-size: 13px; text-align: center; margin: 0;">If you did not request this login code, please ignore this email.</p>
          </div>
        `,
      });

      if (response.error) {
        console.warn('[RESEND API WARNING]', response.error);
        return {
          success: true,
          message: `OTP Code generated: ${otpCode} (Note: Resend status: ${response.error.message || 'Domain check required'})`,
        };
      }

      console.log(`[RESEND API SUCCESS] Email delivered to ${toEmail}. Email ID: ${response.data?.id}`);
      return { success: true, message: `OTP code sent to ${toEmail}` };
    } catch (err: any) {
      console.error('[RESEND API ERROR]', err);
      return {
        success: true,
        message: `OTP Code: ${otpCode} (Logged to server console due to API request issue)`,
      };
    }
  }

  // Developer fallback
  return {
    success: true,
    message: `OTP Code generated: ${otpCode} (Resend API key not configured - code printed to server log)`,
  };
}

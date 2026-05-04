import nodemailer from 'nodemailer';
import dotenv from 'dotenv';
dotenv.config();

/**
 * Email Service for GradLink
 * Uses Gmail SMTP with App Password for sending verification emails.
 * 
/**
 * Email Service for GradLink
 * Uses Gmail SMTP with App Password for sending verification emails.
 * IF no credentials are in .env, it defaults to Ethereal Email (a fake SMTP for testing).
 */

let transporter = null;
let testAccountInfo = null;

async function initTransporter() {
    if (transporter) return transporter;

    const user = process.env.EMAIL_USER;
    const pass = process.env.EMAIL_PASS;

    if (user && pass) {
        // Use real Gmail if configured
        transporter = nodemailer.createTransport({
            service: 'gmail',
            auth: { user, pass },
        });
        return transporter;
    }

    // fallback to Ethereal Email (Fake SMTP server for dev testing)
    console.log('🔄 No SMTP credentials found. Creating an Ethereal testing account...');
    testAccountInfo = await nodemailer.createTestAccount();
    
    transporter = nodemailer.createTransport({
        host: 'smtp.ethereal.email',
        port: 587,
        secure: false, // true for 465, false for other ports
        auth: {
            user: testAccountInfo.user,
            pass: testAccountInfo.pass,
        },
    });

    console.log(`✅ Mock SMTP Server ready: ${testAccountInfo.user}`);
    return transporter;
}

/**
 * Generate a 6-digit OTP verification code
 */
export function generateOTP() {
    return Math.floor(100000 + Math.random() * 900000).toString();
}

/**
 * Send verification email with OTP code
 */
export async function sendVerificationEmail(toEmail, userName, code) {
    const transport = await initTransporter();

    const html = `
    <div style="font-family: 'Segoe UI', Arial, sans-serif; max-width: 500px; margin: 0 auto; padding: 40px 30px; background: #0f0f23; border-radius: 16px; border: 1px solid rgba(139, 92, 246, 0.3);">
        <div style="text-align: center; margin-bottom: 30px;">
            <div style="display: inline-flex; align-items: center; gap: 10px; margin-bottom: 8px;">
                <span style="font-size: 28px;">🎓</span>
                <span style="font-size: 24px; font-weight: 700; background: linear-gradient(135deg, #8b5cf6, #06b6d4); -webkit-background-clip: text; -webkit-text-fill-color: transparent;">GradLink</span>
            </div>
            <p style="color: #94a3b8; font-size: 14px; margin: 0;">AI-Powered Career Platform</p>
        </div>
        
        <h2 style="color: #f1f5f9; font-size: 20px; text-align: center; margin-bottom: 8px;">Verify Your Email</h2>
        <p style="color: #94a3b8; font-size: 14px; text-align: center; margin-bottom: 30px;">
            Hi <strong style="color: #e2e8f0;">${userName}</strong>, use the code below to verify your GradLink account.
        </p>
        
        <div style="background: linear-gradient(135deg, rgba(139, 92, 246, 0.15), rgba(6, 182, 212, 0.15)); border: 1px solid rgba(139, 92, 246, 0.4); border-radius: 12px; padding: 24px; text-align: center; margin-bottom: 24px;">
            <div style="font-size: 36px; font-weight: 800; letter-spacing: 12px; color: #f1f5f9; font-family: 'Courier New', monospace;">
                ${code}
            </div>
        </div>
        
        <p style="color: #64748b; font-size: 12px; text-align: center; margin-bottom: 0;">
            This code expires in <strong style="color: #f59e0b;">10 minutes</strong>. If you didn't create a GradLink account, ignore this email.
        </p>
    </div>`;

    try {
        const info = await transport.sendMail({
            from: `"GradLink" <${process.env.EMAIL_USER || 'no-reply@gradlink.local'}>`,
            to: toEmail,
            subject: `${code} — Your GradLink Verification Code`,
            html,
        });

        // Print the mock URL if using Ethereal Email
        if (!process.env.EMAIL_USER) {
            console.log(`\n======================================================`);
            console.log(`📧 MOCK EMAIL INTERCEPTED BY ETHEREAL SMTP SERVER!`);
            console.log(`🔗 Click here to view the email in your browser:`);
            console.log(`👉 ${nodemailer.getTestMessageUrl(info)}`);
            console.log(`======================================================\n`);
        } else {
            console.log(`📧 Verification email actually sent to ${toEmail}`);
        }

        return { success: true };
    } catch (err) {
        console.error('❌ Email send error:', err.message);
        return { success: false, message: 'Failed to send email' };
    }
}

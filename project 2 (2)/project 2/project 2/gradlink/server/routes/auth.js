import { Router } from 'express';
import User from '../models/User.js';
import PendingSignup from '../models/PendingSignup.js';
import { generateToken, protect } from '../middleware/auth.js';
import { generateOTP, sendVerificationEmail } from '../services/emailService.js';
import { OAuth2Client } from 'google-auth-library';
import bcrypt from 'bcryptjs';

const router = Router();
const STRONG_PASSWORD_REGEX = /^(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,}$/;
const STRONG_PASSWORD_MESSAGE = 'Password must contain at least 8 characters, a capital letter, a special symbol and a number';
const EMAIL_DELIVERY_ERROR_MESSAGE = 'OTP email could not be sent. Configure EMAIL_USER and EMAIL_PASS in .env, then try again.';
const GOOGLE_CLIENT_ID = process.env.GOOGLE_CLIENT_ID || '743139923621-oa01anog6esmbmcc667p3j5lcuhcv7sl.apps.googleusercontent.com';
const googleClient = GOOGLE_CLIENT_ID ? new OAuth2Client(GOOGLE_CLIENT_ID) : null;
const MIN_SECURITY_QUESTIONS = 2;
const ALLOWED_SECURITY_QUESTIONS = [
    "What's your favorite color?",
    "What's your favorite food?",
    'What city were you born in?',
    "What's your favorite teacher's name?",
    "What's your favorite movie?",
    "What's your dream job?",
];

const normalizeSecurityAnswer = (value) => String(value || '').trim().toLowerCase();
const normalizeSecurityQuestions = async (securityQuestions, { required = true } = {}) => {
    if (!Array.isArray(securityQuestions) || securityQuestions.length < MIN_SECURITY_QUESTIONS) {
        if (!required) {
            return [];
        }
        throw new Error(`Please choose and answer at least ${MIN_SECURITY_QUESTIONS} security questions`);
    }

    const normalized = [];
    const seenQuestions = new Set();
    for (const item of securityQuestions) {
        const question = String(item?.question || '').trim();
        const rawAnswer = String(item?.answer || '').trim();
        if (!question || !rawAnswer) {
            throw new Error('Each security question needs an answer');
        }
        if (!ALLOWED_SECURITY_QUESTIONS.includes(question)) {
            throw new Error('Please choose valid security questions');
        }
        if (seenQuestions.has(question)) {
            throw new Error('Please choose different security questions');
        }
        seenQuestions.add(question);
        normalized.push({
            question,
            answerHash: await bcrypt.hash(normalizeSecurityAnswer(rawAnswer), 10),
        });
    }
    return normalized.slice(0, MIN_SECURITY_QUESTIONS);
};

const serializeUser = (user) => ({
    id: user._id,
    name: user.name,
    email: user.email,
    role: user.role,
    companyName: user.companyName,
    selectedCareerTrack: user.selectedCareerTrack,
    onboardingComplete: user.onboardingComplete,
    xp: user.xp,
    level: user.level,
    badges: user.badges,
    subscription: user.subscription,
    settings: user.settings,
    isEmailVerified: user.isEmailVerified,
    avatar: user.avatar,
    manualSkills: user.manualSkills || [],
    hasRecoveryQuestions: Array.isArray(user.securityQuestions) && user.securityQuestions.length >= MIN_SECURITY_QUESTIONS,
});

const setAuthCookie = (res, token) => {
    res.cookie('token', token, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax',
        maxAge: 7 * 24 * 60 * 60 * 1000,
    });
};

// POST /api/auth/register
router.post('/register', async (req, res) => {
    try {
        const { name, email, password, role, companyName, securityQuestions } = req.body;

        if (typeof name !== 'string' || typeof email !== 'string' || typeof password !== 'string') {
            return res.status(400).json({ success: false, message: 'Invalid input types' });
        }

        const normalizedName = name.trim();
        const normalizedEmail = email.trim().toLowerCase();
        const normalizedCompanyName = typeof companyName === 'string' ? companyName.trim() : '';

        if (!normalizedName || !normalizedEmail || !password) {
            return res.status(400).json({ success: false, message: 'Name, email, and password are required' });
        }

        const emailRegex = /^\S+@\S+\.\S+$/;
        if (!emailRegex.test(normalizedEmail)) {
            return res.status(400).json({ success: false, message: 'Please enter a valid email address' });
        }

        if (!STRONG_PASSWORD_REGEX.test(password)) {
            return res.status(400).json({ success: false, message: STRONG_PASSWORD_MESSAGE });
        }
        const normalizedSecurityQuestions = await normalizeSecurityQuestions(securityQuestions, { required: false });

        const userRole = (role === 'recruiter') ? 'recruiter' : 'user';
        if (userRole === 'recruiter' && !normalizedCompanyName) {
            return res.status(400).json({ success: false, message: 'Company name is required for recruiter accounts' });
        }

        const existingUser = await User.findOne({ email: normalizedEmail });
        if (existingUser) {
            if (existingUser.isEmailVerified) {
                return res.status(400).json({ success: false, message: 'Email already registered' });
            }
            await User.findByIdAndDelete(existingUser._id);
        }

        const verificationCode = generateOTP();
        const pendingData = {
            name: normalizedName,
            email: normalizedEmail,
            password,
            role: userRole,
            securityQuestions: normalizedSecurityQuestions,
            emailVerificationCode: verificationCode,
            emailVerificationExpires: new Date(Date.now() + 10 * 60 * 1000),
        };
        if (userRole === 'recruiter') {
            pendingData.companyName = normalizedCompanyName;
        }
        const pendingSignup = await PendingSignup.findOneAndUpdate(
            { email: normalizedEmail },
            pendingData,
            { upsert: true, new: true, runValidators: true, setDefaultsOnInsert: true }
        );

        const emailResult = await sendVerificationEmail(pendingSignup.email, pendingSignup.name, verificationCode)
            .catch((error) => ({ success: false, message: error.message || EMAIL_DELIVERY_ERROR_MESSAGE }));

        if (!emailResult.success) {
            await PendingSignup.findOneAndDelete({ email: normalizedEmail });
            return res.status(500).json({ success: false, message: emailResult.message || EMAIL_DELIVERY_ERROR_MESSAGE });
        }

        res.status(201).json({
            success: true,
            requiresVerification: true,
            message: 'Verification code sent to your email',
            email: pendingSignup.email,
        });
    } catch (error) {
        console.error('Register error:', error);
        if (error.message?.includes('security question') || error.message?.includes('recovery question')) {
            return res.status(400).json({ success: false, message: error.message });
        }
        res.status(500).json({ success: false, message: 'Server error during registration' });
    }
});

// POST /api/auth/login
router.post('/login', async (req, res) => {
    try {
        const { email, password } = req.body;

        if (typeof email !== 'string' || typeof password !== 'string') {
            return res.status(400).json({ success: false, message: 'Invalid input types' });
        }

        const normalizedEmail = email.trim().toLowerCase();

        if (!normalizedEmail || !password) {
            return res.status(400).json({ success: false, message: 'Email and password are required' });
        }

        const user = await User.findOne({ email: normalizedEmail }).select('+password');
        const pendingSignup = !user ? await PendingSignup.findOne({ email: normalizedEmail }) : null;
        if (!user && !pendingSignup) {
            return res.status(401).json({ success: false, message: 'Incorrect username or password' });
        }

        if (!user && pendingSignup) {
            const storedPendingPassword = String(pendingSignup.password || '');
            const pendingPasswordMatches = storedPendingPassword === password
                || (storedPendingPassword.startsWith('$2') && await bcrypt.compare(password, storedPendingPassword));

            if (!pendingPasswordMatches) {
                return res.status(401).json({ success: false, message: 'Incorrect username or password' });
            }

            const verificationCode = generateOTP();
            pendingSignup.emailVerificationCode = verificationCode;
            pendingSignup.emailVerificationExpires = new Date(Date.now() + 10 * 60 * 1000);
            await pendingSignup.save();

            const emailResult = await sendVerificationEmail(pendingSignup.email, pendingSignup.name, verificationCode)
                .catch((error) => ({ success: false, message: error.message || EMAIL_DELIVERY_ERROR_MESSAGE }));

            if (!emailResult.success) {
                return res.status(500).json({
                    success: false,
                    requiresVerification: true,
                    message: emailResult.message || EMAIL_DELIVERY_ERROR_MESSAGE,
                    email: pendingSignup.email,
                });
            }

            return res.status(403).json({
                success: false,
                requiresVerification: true,
                message: 'Please verify your email before signing in',
                email: pendingSignup.email,
            });
        }

        const isMatch = await user.comparePassword(password);
        if (!isMatch) {
            return res.status(401).json({ success: false, message: 'Incorrect username or password' });
        }

        if (!user.isEmailVerified) {
            const verificationCode = generateOTP();
            user.emailVerificationCode = verificationCode;
            user.emailVerificationExpires = new Date(Date.now() + 10 * 60 * 1000);
            await user.save();
            const emailResult = await sendVerificationEmail(user.email, user.name, verificationCode)
                .catch((error) => ({ success: false, message: error.message || EMAIL_DELIVERY_ERROR_MESSAGE }));

            if (!emailResult.success) {
                return res.status(500).json({
                    success: false,
                    requiresVerification: true,
                    message: emailResult.message || EMAIL_DELIVERY_ERROR_MESSAGE,
                    email: user.email,
                });
            }

            return res.status(403).json({
                success: false,
                requiresVerification: true,
                message: 'Please verify your email before signing in',
                email: user.email,
            });
        }

        const token = generateToken(user._id);

        setAuthCookie(res, token);

        res.json({
            success: true,
            token,
            user: serializeUser(user),
        });
    } catch (error) {
        console.error('Login error:', error);
        res.status(500).json({ success: false, message: 'Server error during login' });
    }
});

// POST /api/auth/verify-email
router.post('/verify-email', async (req, res) => {
    try {
        const { email, code } = req.body;
        if (typeof email !== 'string' || typeof code !== 'string') {
            return res.status(400).json({ success: false, message: 'Invalid input types' });
        }

        const normalizedEmail = email.trim().toLowerCase();
        const normalizedCode = code.trim();
        if (!normalizedEmail || !normalizedCode) {
            return res.status(400).json({ success: false, message: 'Email and code are required' });
        }

        const user = await User.findOne({ email: normalizedEmail });
        const pendingSignup = !user ? await PendingSignup.findOne({ email: normalizedEmail }) : null;
        if (!user && !pendingSignup) {
            return res.status(404).json({ success: false, message: 'User not found' });
        }

        if (user?.isEmailVerified) {
            const token = generateToken(user._id);
            setAuthCookie(res, token);
            return res.json({ success: true, token, user: serializeUser(user) });
        }

        const pendingRecord = pendingSignup || user;

        if (!pendingRecord.emailVerificationCode || !pendingRecord.emailVerificationExpires) {
            return res.status(400).json({ success: false, message: 'No verification code found. Please request a new OTP.' });
        }

        if (pendingRecord.emailVerificationExpires.getTime() < Date.now()) {
            return res.status(400).json({ success: false, message: 'Verification code expired. Please request a new OTP.' });
        }

        if (pendingRecord.emailVerificationCode !== normalizedCode) {
            return res.status(400).json({ success: false, message: 'Invalid verification code' });
        }

        let verifiedUser = user;
        if (!verifiedUser && pendingSignup) {
            verifiedUser = await User.create({
                name: pendingSignup.name,
                email: pendingSignup.email,
                password: pendingSignup.password,
                role: pendingSignup.role,
                companyName: pendingSignup.companyName || '',
                securityQuestions: pendingSignup.securityQuestions || [],
                isEmailVerified: true,
            });
            await PendingSignup.findByIdAndDelete(pendingSignup._id);
        } else if (verifiedUser) {
            verifiedUser.isEmailVerified = true;
            verifiedUser.emailVerificationCode = null;
            verifiedUser.emailVerificationExpires = null;
            await verifiedUser.save();
        }

        const token = generateToken(verifiedUser._id);
        setAuthCookie(res, token);

        res.json({
            success: true,
            token,
            user: serializeUser(verifiedUser),
        });
    } catch (error) {
        console.error('Verify email error:', error);
        res.status(500).json({ success: false, message: 'Server error during email verification' });
    }
});

// POST /api/auth/google
router.post('/google', async (req, res) => {
    try {
        const { credential, role, companyName } = req.body;

        if (!googleClient || !GOOGLE_CLIENT_ID) {
            return res.status(500).json({ success: false, message: 'Google sign-in is not configured' });
        }

        if (typeof credential !== 'string' || !credential.trim()) {
            return res.status(400).json({ success: false, message: 'Google credential is required' });
        }

        const desiredRole = role === 'recruiter' ? 'recruiter' : 'user';
        const normalizedCompanyName = typeof companyName === 'string' ? companyName.trim() : '';

        if (desiredRole === 'recruiter' && !normalizedCompanyName) {
            return res.status(400).json({ success: false, message: 'Company name is required for recruiter accounts' });
        }

        const ticket = await googleClient.verifyIdToken({
            idToken: credential,
            audience: GOOGLE_CLIENT_ID,
        });
        const payload = ticket.getPayload();

        if (!payload?.sub || !payload?.email) {
            return res.status(400).json({ success: false, message: 'Invalid Google account data received' });
        }

        if (!payload.email_verified) {
            return res.status(400).json({ success: false, message: 'Google account email is not verified' });
        }

        const normalizedEmail = payload.email.trim().toLowerCase();
        const googleId = payload.sub;
        const displayName = (payload.name || normalizedEmail.split('@')[0]).trim();
        const avatar = payload.picture || '';

        let user = await User.findOne({
            $or: [{ googleId }, { email: normalizedEmail }],
        }).select('+password');

        if (user) {
            user.googleId = googleId;
            user.authProvider = 'google';
            user.avatar = avatar || user.avatar;
            user.isEmailVerified = true;
            if (!user.name?.trim()) {
                user.name = displayName;
            }
            if (user.role === 'recruiter' && normalizedCompanyName) {
                user.companyName = normalizedCompanyName;
            }
            await user.save();
        } else {
            user = await User.create({
                name: displayName,
                email: normalizedEmail,
                password: `GoogleAuth!${googleId.slice(-8)}1`,
                role: desiredRole,
                companyName: desiredRole === 'recruiter' ? normalizedCompanyName : '',
                googleId,
                authProvider: 'google',
                avatar,
                isEmailVerified: true,
            });
        }

        const token = generateToken(user._id);
        setAuthCookie(res, token);

        res.json({
            success: true,
            token,
            user: serializeUser(user),
        });
    } catch (error) {
        console.error('Google auth error:', error);
        res.status(500).json({ success: false, message: 'Google sign-in failed' });
    }
});

// POST /api/auth/resend-verification
router.post('/resend-verification', async (req, res) => {
    try {
        const { email } = req.body;
        if (typeof email !== 'string') {
            return res.status(400).json({ success: false, message: 'Invalid input types' });
        }

        const normalizedEmail = email.trim().toLowerCase();
        if (!normalizedEmail) {
            return res.status(400).json({ success: false, message: 'Email is required' });
        }

        const user = await User.findOne({ email: normalizedEmail });
        const pendingSignup = !user ? await PendingSignup.findOne({ email: normalizedEmail }) : null;
        const target = pendingSignup || user;
        if (!target) {
            return res.status(404).json({ success: false, message: 'User not found' });
        }

        if (user?.isEmailVerified) {
            return res.json({ success: true, message: 'Email is already verified' });
        }

        const verificationCode = generateOTP();
        target.emailVerificationCode = verificationCode;
        target.emailVerificationExpires = new Date(Date.now() + 10 * 60 * 1000);
        await target.save();

        const emailResult = await sendVerificationEmail(target.email, target.name, verificationCode)
            .catch((error) => ({ success: false, message: error.message || EMAIL_DELIVERY_ERROR_MESSAGE }));
        if (!emailResult.success) {
            return res.status(500).json({ success: false, message: emailResult.message || EMAIL_DELIVERY_ERROR_MESSAGE });
        }

        res.json({ success: true, message: 'Verification code resent successfully' });
    } catch (error) {
        console.error('Resend verification error:', error);
        res.status(500).json({ success: false, message: 'Server error while resending verification email' });
    }
});

// POST /api/auth/forgot-password/questions
router.post('/forgot-password/questions', async (req, res) => {
    try {
        const { email } = req.body;
        if (typeof email !== 'string') {
            return res.status(400).json({ success: false, message: 'Email is required' });
        }

        const normalizedEmail = email.trim().toLowerCase();
        const user = await User.findOne({ email: normalizedEmail });
        if (!user) {
            return res.status(404).json({ success: false, message: 'No account found for that email' });
        }

        if (!Array.isArray(user.securityQuestions) || user.securityQuestions.length < MIN_SECURITY_QUESTIONS) {
            return res.status(400).json({ success: false, message: 'This account has not set up password recovery questions yet' });
        }

        res.json({
            success: true,
            email: normalizedEmail,
            questions: user.securityQuestions.slice(0, MIN_SECURITY_QUESTIONS).map((item) => item.question),
        });
    } catch (error) {
        console.error('Forgot password question error:', error);
        res.status(500).json({ success: false, message: 'Failed to load recovery questions' });
    }
});

// POST /api/auth/forgot-password/reset
router.post('/forgot-password/reset', async (req, res) => {
    try {
        const { email, answers, newPassword } = req.body;
        if (typeof email !== 'string' || !Array.isArray(answers) || typeof newPassword !== 'string') {
            return res.status(400).json({ success: false, message: 'Invalid recovery request' });
        }

        const normalizedEmail = email.trim().toLowerCase();
        if (!normalizedEmail || !newPassword) {
            return res.status(400).json({ success: false, message: 'Email, answers, and new password are required' });
        }
        if (!STRONG_PASSWORD_REGEX.test(newPassword)) {
            return res.status(400).json({ success: false, message: STRONG_PASSWORD_MESSAGE });
        }

        const user = await User.findOne({ email: normalizedEmail }).select('+password');
        if (!user) {
            return res.status(404).json({ success: false, message: 'No account found for that email' });
        }
        if (!Array.isArray(user.securityQuestions) || user.securityQuestions.length < MIN_SECURITY_QUESTIONS) {
            return res.status(400).json({ success: false, message: 'This account has not set up password recovery questions yet' });
        }
        if (answers.length < MIN_SECURITY_QUESTIONS) {
            return res.status(400).json({ success: false, message: 'Please answer all recovery questions' });
        }

        for (let index = 0; index < MIN_SECURITY_QUESTIONS; index += 1) {
            const expected = user.securityQuestions[index];
            const provided = answers[index];
            if (expected.question !== String(provided?.question || '').trim()) {
                return res.status(400).json({ success: false, message: 'Recovery questions did not match this account' });
            }
            const isMatch = await bcrypt.compare(
                normalizeSecurityAnswer(provided?.answer),
                expected.answerHash,
            );
            if (!isMatch) {
                return res.status(401).json({ success: false, message: 'One or more recovery answers are incorrect' });
            }
        }

        user.password = newPassword;
        await user.save();

        res.json({ success: true, message: 'Password reset successfully. Please sign in with your new password.' });
    } catch (error) {
        console.error('Forgot password reset error:', error);
        res.status(500).json({ success: false, message: 'Failed to reset password' });
    }
});

// POST /api/auth/security-questions
router.post('/security-questions', protect, async (req, res) => {
    try {
        const { securityQuestions } = req.body;
        const normalizedQuestions = await normalizeSecurityQuestions(securityQuestions);
        req.user.securityQuestions = normalizedQuestions;
        await req.user.save();

        res.json({
            success: true,
            message: 'Recovery questions saved successfully',
            user: serializeUser(req.user),
        });
    } catch (error) {
        const message = error.message || 'Failed to save recovery questions';
        res.status(400).json({ success: false, message });
    }
});

// POST /api/auth/logout
router.post('/logout', (req, res) => {
    res.cookie('token', '', { httpOnly: true, expires: new Date(0) });
    res.json({ success: true, message: 'Logged out' });
});

// GET /api/auth/me
router.get('/me', protect, async (req, res) => {
    try {
        const user = req.user;
        res.json({
            success: true,
            user: serializeUser(user),
        });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Server error' });
    }
});

export default router;

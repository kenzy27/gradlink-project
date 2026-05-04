import { Router } from 'express';
import User from '../models/User.js';
import CareerTrack from '../models/CareerTrack.js';
import bcrypt from 'bcryptjs';

const router = Router();
const STRONG_PASSWORD_REGEX = /^(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,}$/;
const STRONG_PASSWORD_MESSAGE = 'Password must contain at least 8 characters, a capital letter, a special symbol and a number';
const MIN_SECURITY_QUESTIONS = 2;
const ALLOWED_SECURITY_QUESTIONS = [
    "What's your favorite color?",
    "What's your favorite food?",
    'What city were you born in?',
    "What's your favorite teacher's name?",
    "What's your favorite movie?",
    "What's your dream job?",
];
const FALLBACK_CAREER_TRACKS = {
    frontend: { id: 'frontend', title: 'Frontend Developer' },
    backend: { id: 'backend', title: 'Backend Developer' },
    fullstack: { id: 'fullstack', title: 'Full Stack Developer' },
    'data-analyst': { id: 'data-analyst', title: 'Data Analyst' },
    'data-scientist': { id: 'data-scientist', title: 'Data Scientist' },
    uiux: { id: 'uiux', title: 'UI/UX Designer' },
    devops: { id: 'devops', title: 'DevOps Engineer' },
    mobile: { id: 'mobile', title: 'Mobile Developer' },
};

// PUT /api/settings/profile — Update profile
router.put('/profile', async (req, res) => {
    try {
        const { name, email, companyName, manualSkills, recruiterAtsStrictness, securityQuestions } = req.body;
        const updates = {};
        if (name) updates.name = name;
        if (email) updates.email = email;
        if (companyName !== undefined) updates.companyName = String(companyName).trim();
        if (Array.isArray(manualSkills)) {
            updates.manualSkills = [...new Set(manualSkills.map((skill) => String(skill).trim()).filter(Boolean))];
        }
        if (recruiterAtsStrictness && ['flexible', 'balanced', 'strict'].includes(recruiterAtsStrictness)) {
            updates['settings.recruiterAtsStrictness'] = recruiterAtsStrictness;
        }
        if (Array.isArray(securityQuestions)) {
            if (securityQuestions.length < MIN_SECURITY_QUESTIONS) {
                return res.status(400).json({ success: false, message: `Please choose and answer at least ${MIN_SECURITY_QUESTIONS} security questions` });
            }

            const seenQuestions = new Set();
            updates.securityQuestions = [];
            for (const item of securityQuestions.slice(0, MIN_SECURITY_QUESTIONS)) {
                const question = String(item?.question || '').trim();
                const answer = String(item?.answer || '').trim();
                if (!question || !answer) {
                    return res.status(400).json({ success: false, message: 'Each security question needs an answer' });
                }
                if (!ALLOWED_SECURITY_QUESTIONS.includes(question)) {
                    return res.status(400).json({ success: false, message: 'Please choose valid security questions' });
                }
                if (seenQuestions.has(question)) {
                    return res.status(400).json({ success: false, message: 'Please choose different security questions' });
                }
                seenQuestions.add(question);
                updates.securityQuestions.push({
                    question,
                    answerHash: await bcrypt.hash(answer.trim().toLowerCase(), 10),
                });
            }
        }

        const user = await User.findByIdAndUpdate(req.user._id, updates, { new: true, runValidators: true });
        res.json({ success: true, user });
    } catch (error) {
        if (error.code === 11000) {
            return res.status(400).json({ success: false, message: 'Email already in use' });
        }
        res.status(500).json({ success: false, message: 'Failed to update profile' });
    }
});

// PUT /api/settings/career-track — Update career track
router.put('/career-track', async (req, res) => {
    try {
        const { trackId } = req.body;
        if (!trackId) {
            return res.status(400).json({ success: false, message: 'Career track is required' });
        }

        const track = await CareerTrack.findOne({ id: trackId }).lean();
        const fallbackTrack = FALLBACK_CAREER_TRACKS[trackId];

        if (!track && !fallbackTrack) {
            return res.status(404).json({ success: false, message: 'Career track not found' });
        }

        req.user.selectedCareerTrack = trackId;
        req.user.onboardingComplete = true;
        await req.user.save();

        res.json({ success: true, careerTrack: track || fallbackTrack, user: req.user });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Failed to update career track' });
    }
});

// PUT /api/settings/theme — Toggle theme
router.put('/theme', async (req, res) => {
    try {
        const { theme } = req.body;
        if (!['light', 'dark'].includes(theme)) {
            return res.status(400).json({ success: false, message: 'Invalid theme' });
        }

        req.user.settings.theme = theme;
        await req.user.save();
        res.json({ success: true, theme });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Failed to update theme' });
    }
});

// PUT /api/settings/notifications — Update notification preferences
router.put('/notifications', async (req, res) => {
    try {
        const { emailNotifications, weeklyReport } = req.body;
        if (emailNotifications !== undefined) req.user.settings.emailNotifications = emailNotifications;
        if (weeklyReport !== undefined) req.user.settings.weeklyReport = weeklyReport;
        await req.user.save();
        res.json({ success: true, settings: req.user.settings });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Failed to update notifications' });
    }
});

// PUT /api/settings/subscription — Update subscription tier
router.put('/subscription', async (req, res) => {
    try {
        const { tier } = req.body;
        if (!['free', 'pro', 'premium'].includes(tier)) {
            return res.status(400).json({ success: false, message: 'Invalid subscription tier' });
        }

        req.user.subscription.tier = tier;
        req.user.subscription.startDate = new Date();
        req.user.subscription.endDate = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
        await req.user.save();
        res.json({ success: true, subscription: req.user.subscription });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Failed to update subscription' });
    }
});

// PUT /api/settings/password — Change password
router.put('/password', async (req, res) => {
    try {
        const { currentPassword, newPassword } = req.body;
        if (!currentPassword || !newPassword) {
            return res.status(400).json({ success: false, message: 'Both passwords required' });
        }
        if (!STRONG_PASSWORD_REGEX.test(newPassword)) {
            return res.status(400).json({ success: false, message: STRONG_PASSWORD_MESSAGE });
        }

        const user = await User.findById(req.user._id).select('+password');
        const isMatch = await user.comparePassword(currentPassword);
        if (!isMatch) {
            return res.status(401).json({ success: false, message: 'Current password is incorrect' });
        }

        user.password = newPassword;
        await user.save();
        res.json({ success: true, message: 'Password updated successfully' });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Failed to change password' });
    }
});

// DELETE /api/settings/account — Delete account
router.delete('/account', async (req, res) => {
    try {
        await User.findByIdAndDelete(req.user._id);
        res.cookie('token', '', { httpOnly: true, expires: new Date(0) });
        res.json({ success: true, message: 'Account deleted' });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Failed to delete account' });
    }
});

// GET /api/settings/career-tracks — Get all career tracks
router.get('/career-tracks', async (req, res) => {
    try {
        const tracks = await CareerTrack.find({ isActive: true });
        res.json({ success: true, tracks });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Failed to fetch career tracks' });
    }
});

export default router;

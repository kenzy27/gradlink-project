import { Router } from 'express';
import User from '../models/User.js';
import CareerTrack from '../models/CareerTrack.js';

const router = Router();

// PUT /api/settings/profile — Update profile
router.put('/profile', async (req, res) => {
    try {
        const { name, email } = req.body;
        const updates = {};
        if (name) updates.name = name;
        if (email) updates.email = email;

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
        const track = await CareerTrack.findOne({ id: trackId });
        if (!track) {
            return res.status(404).json({ success: false, message: 'Career track not found' });
        }

        req.user.selectedCareerTrack = trackId;
        req.user.onboardingComplete = true;
        await req.user.save();

        res.json({ success: true, careerTrack: track, user: req.user });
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
        if (newPassword.length < 6) {
            return res.status(400).json({ success: false, message: 'New password must be at least 6 characters' });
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

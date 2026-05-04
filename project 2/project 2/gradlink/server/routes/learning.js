import { Router } from 'express';
import User from '../models/User.js';
import CVAnalysis from '../models/CVAnalysis.js';

const router = Router();

// POST /api/learning/start — Start a course
router.post('/start', async (req, res) => {
    try {
        const { courseTitle, skill } = req.body;
        if (!courseTitle) {
            return res.status(400).json({ success: false, message: 'Course title is required' });
        }

        const user = req.user;

        // Check if already in progress
        const alreadyStarted = user.inProgressCourses?.some(c => c.title === courseTitle);
        if (alreadyStarted) {
            return res.status(400).json({ success: false, message: 'Course already in progress' });
        }

        // Add to in-progress (storing as embedded doc for simplicity)
        if (!user.inProgressCourses) user.inProgressCourses = [];
        user.inProgressCourses.push({ title: courseTitle, skill, startedAt: new Date() });

        user.addBadge({ id: 'learner', name: 'Active Learner', icon: '📚' });
        user.addXP(10);
        await user.save();

        res.json({
            success: true,
            message: `Started: ${courseTitle}`,
            user: { xp: user.xp, level: user.level, badges: user.badges },
        });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Failed to start course' });
    }
});

// POST /api/learning/complete — Complete a course
router.post('/complete', async (req, res) => {
    try {
        const { courseTitle } = req.body;
        if (!courseTitle) {
            return res.status(400).json({ success: false, message: 'Course title is required' });
        }

        const user = req.user;

        // Move from in-progress to completed
        const index = user.inProgressCourses?.findIndex(c => c.title === courseTitle);
        if (index === -1 || index === undefined) {
            return res.status(400).json({ success: false, message: 'Course not found in progress' });
        }

        const course = user.inProgressCourses[index].toObject();
        user.inProgressCourses.splice(index, 1);

        if (!user.completedCourses) user.completedCourses = [];
        user.completedCourses.push({ ...course, completedAt: new Date() });

        user.addBadge({ id: 'achiever', name: 'Goal Achiever', icon: '🏆' });
        user.addXP(40);
        await user.save();

        res.json({
            success: true,
            message: `Completed: ${courseTitle}`,
            user: { xp: user.xp, level: user.level, badges: user.badges },
        });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Failed to complete course' });
    }
});

// GET /api/learning/progress — Get learning progress
router.get('/progress', async (req, res) => {
    try {
        const user = req.user;
        res.json({
            success: true,
            inProgress: user.inProgressCourses || [],
            completed: user.completedCourses || [],
        });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Failed to fetch progress' });
    }
});

export default router;

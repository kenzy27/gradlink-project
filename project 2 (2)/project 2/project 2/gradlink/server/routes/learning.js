import { Router } from 'express';
import CVAnalysis from '../models/CVAnalysis.js';

const router = Router();

// POST /api/learning/start - Start a course
router.post('/start', async (req, res) => {
    try {
        const { courseTitle, skill } = req.body;
        if (!courseTitle) {
            return res.status(400).json({ success: false, message: 'Course title is required' });
        }

        const user = req.user;
        const alreadyStarted = user.inProgressCourses?.some((course) => course.title === courseTitle);
        if (alreadyStarted) {
            return res.status(400).json({ success: false, message: 'Course already in progress' });
        }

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

// POST /api/learning/complete - Complete a course
router.post('/complete', async (req, res) => {
    try {
        const { courseTitle } = req.body;
        if (!courseTitle) {
            return res.status(400).json({ success: false, message: 'Course title is required' });
        }

        const user = req.user;
        const index = user.inProgressCourses?.findIndex((course) => course.title === courseTitle);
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

        const latestAnalysis = await CVAnalysis.findOne({ user: user._id }).sort({ createdAt: -1 });
        if (latestAnalysis && course.skill) {
            latestAnalysis.extractedData = latestAnalysis.extractedData || {};
            const currentSkills = Array.isArray(latestAnalysis.extractedData.skills)
                ? latestAnalysis.extractedData.skills
                : [];

            if (!currentSkills.some((skill) => String(skill).toLowerCase() === String(course.skill).toLowerCase())) {
                latestAnalysis.extractedData.skills = [...currentSkills, course.skill];
            }

            if (latestAnalysis.enhancedCV) {
                latestAnalysis.enhancedCV.skills = latestAnalysis.enhancedCV.skills || {
                    core: [],
                    additional: [],
                    suggested: [],
                };

                const additionalSkills = Array.isArray(latestAnalysis.enhancedCV.skills.additional)
                    ? latestAnalysis.enhancedCV.skills.additional
                    : [];

                if (!additionalSkills.some((skill) => String(skill).toLowerCase() === String(course.skill).toLowerCase())) {
                    latestAnalysis.enhancedCV.skills.additional = [...additionalSkills, course.skill];
                }

                const improvements = Array.isArray(latestAnalysis.enhancedCV.improvements)
                    ? latestAnalysis.enhancedCV.improvements
                    : [];
                latestAnalysis.enhancedCV.improvements = [
                    `Updated after completing ${courseTitle}`,
                    ...improvements.filter((item) => item !== `Updated after completing ${courseTitle}`),
                ].slice(0, 8);

                const currentAts = Number(latestAnalysis.enhancedCV.atsScore || latestAnalysis.scores?.ats || 0);
                latestAnalysis.enhancedCV.atsScore = Math.min(99, Math.max(currentAts, 70) + 2);
            }

            latestAnalysis.scores = latestAnalysis.scores || {};
            latestAnalysis.scores.ats = Math.min(99, Number(latestAnalysis.scores.ats || 0) + 2);
            latestAnalysis.scores.overall = Math.min(
                99,
                Number(latestAnalysis.scores.overall || latestAnalysis.scores.ats || 0) + 2
            );

            await latestAnalysis.save();
        }

        res.json({
            success: true,
            message: `Completed: ${courseTitle}`,
            user: { xp: user.xp, level: user.level, badges: user.badges },
        });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Failed to complete course' });
    }
});

// GET /api/learning/progress - Get learning progress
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

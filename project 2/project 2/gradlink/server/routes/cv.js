import { Router } from 'express';
import upload from '../middleware/upload.js';
import CVAnalysis from '../models/CVAnalysis.js';
import CareerTrack from '../models/CareerTrack.js';
import { extractTextFromFile, runLocalAnalysis, enhanceCV as enhanceCVService, generateCVFromData, generateLearningPaths } from '../services/aiService.js';

const router = Router();

// POST /api/cv/generate — Create CV from manual data
router.post('/generate', async (req, res) => {
    try {
        const { userData, templateId } = req.body;
        const user = req.user;

        if (!userData || !userData.name) {
            return res.status(400).json({ success: false, message: 'Incomplete user data' });
        }

        let careerTrack;
        if (user.selectedCareerTrack) {
            careerTrack = await CareerTrack.findOne({ id: user.selectedCareerTrack });
        }
        if (!careerTrack) {
            return res.status(400).json({ success: false, message: 'Please select a career track first' });
        }

        // Manual formatting instead of AI
        const formattedCV = {
            summary: `Professional looking for opportunities as a ${careerTrack?.title || 'Professional'}.`,
            skills: { 
                core: userData.skills?.split(',').map(s => s.trim()).filter(Boolean) || [], 
                additional: [], 
                suggested: [] 
            },
            experiences: userData.experience?.map(exp => ({
                title: exp.title,
                company: exp.company,
                duration: exp.duration,
                enhanced: exp.title,
                details: [exp.description].filter(Boolean)
            })) || [],
            projects: userData.projects?.map(proj => ({
                name: proj.name,
                enhanced: proj.name,
                description: proj.description,
                details: [proj.description].filter(Boolean)
            })) || [],
            education: userData.education?.map(edu => `${edu.degree} from ${edu.school}`).filter(s => s !== ' from ') || [],
            certifications: userData.certifications?.split(',').map(c => c.trim()).filter(Boolean) || [],
            atsScore: 85, // Default for manual but clean structure
            improvements: ["Structured manually for professional layout"],
            keywords: [],
            templateId: templateId || 'modern'
        };

        // Correctly map userData to extractedData schema
        const extractedData = {
            skills: formattedCV.skills.core,
            experiences: formattedCV.experiences.map(exp => ({
                title: exp.title,
                company: exp.company,
                duration: exp.duration,
                details: exp.details
            })),
            projects: formattedCV.projects.map(proj => ({
                name: proj.name,
                description: proj.description,
                technologies: [] // Tech stack could be parsed here if needed
            })),
            education: formattedCV.education,
            certifications: formattedCV.certifications,
            summary: formattedCV.summary
        };

        // Create an analysis record for the generated CV
        const analysis = await CVAnalysis.create({
            user: user._id,
            fileName: `manual_${careerTrack?.id || 'cv'}.txt`,
            fileSize: 0,
            rawText: "Generated manually from builder",
            careerTrack: careerTrack?.id || 'manual',
            extractedData: extractedData,
            enhancedCV: formattedCV,
            scores: {
                overall: 85,
                ats: 85,
                relevance: 85,
                clarity: 85,
            },
            analysis: {
                summary: formattedCV.summary,
                recommendations: ["Ensure all your achievements are quantified."]
            }
        });

        user.addXP(40);
        user.addBadge({ id: 'cv_builder', name: 'CV Builder', icon: '🏗️' });
        await user.save();

        res.status(201).json({
            success: true,
            analysisId: analysis._id,
            enhancedCV: formattedCV,
            user: { xp: user.xp, level: user.level, badges: user.badges },
        });
    } catch (error) {
        console.error('❌ CV generation error:', error);
        res.status(500).json({ 
            success: false, 
            message: 'Failed to generate CV',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined 
        });
    }
});

// POST /api/cv/upload — Upload and analyze CV
router.post('/upload', upload.single('cv'), async (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({ success: false, message: 'Please upload a CV file' });
        }

        const user = req.user;

        // Get career track
        let careerTrack;
        if (user.selectedCareerTrack) {
            careerTrack = await CareerTrack.findOne({ id: user.selectedCareerTrack });
        }
        if (!careerTrack) {
            return res.status(400).json({ success: false, message: 'Please select a career track first' });
        }

        // Extract text from file
        const text = await extractTextFromFile(req.file.buffer, req.file.mimetype, req.file.originalname);

        if (!text || text.trim().length < 50) {
            return res.status(400).json({ success: false, message: 'Could not extract enough text from your file. Please try a different format.' });
        }

        // Run local analysis instead of AI
        const result = runLocalAnalysis(text, careerTrack);
        const learningPaths = generateLearningPaths(result.skillGaps);

        // Save to database
        const analysis = await CVAnalysis.create({
            user: user._id,
            fileName: req.file.originalname,
            fileSize: req.file.size,
            rawText: text,
            careerTrack: careerTrack.id,
            extractedData: result.extractedData,
            scores: result.scores,
            skillGaps: result.skillGaps,
            analysis: result.analysis,
            learningPaths: learningPaths,
        });

        // Award XP and badge
        user.addXP(50);
        user.addBadge({ id: 'first_analysis', name: 'First Analysis', icon: '🎯' });
        await user.save();

        res.status(201).json({
            success: true,
            analysis: {
                id: analysis._id,
                fileName: analysis.fileName,
                extractedData: analysis.extractedData,
                scores: analysis.scores,
                skillGaps: analysis.skillGaps,
                analysis: analysis.analysis,
                learningPaths: analysis.learningPaths,
                createdAt: analysis.createdAt,
            },
            user: {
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
            },
        });
    } catch (error) {
        console.error('CV upload error:', error);
        res.status(500).json({ success: false, message: 'Failed to analyze CV. Please try again.' });
    }
});

// POST /api/cv/analyze-text — Analyze raw text (for sample CV)
router.post('/analyze-text', async (req, res) => {
    try {
        const { text } = req.body;
        const user = req.user;

        if (!text || text.trim().length < 50) {
            return res.status(400).json({ success: false, message: 'CV text is too short' });
        }

        let careerTrack;
        if (user.selectedCareerTrack) {
            careerTrack = await CareerTrack.findOne({ id: user.selectedCareerTrack });
        }
        if (!careerTrack) {
            return res.status(400).json({ success: false, message: 'Please select a career track first' });
        }

        const result = runLocalAnalysis(text, careerTrack);
        const learningPaths = generateLearningPaths(result.skillGaps);

        const analysis = await CVAnalysis.create({
            user: user._id,
            fileName: 'pasted_text.txt',
            fileSize: Buffer.byteLength(text, 'utf8'),
            rawText: text,
            careerTrack: careerTrack.id,
            extractedData: result.extractedData,
            scores: result.scores,
            skillGaps: result.skillGaps,
            analysis: result.analysis,
            learningPaths,
        });

        user.addXP(50);
        user.addBadge({ id: 'first_analysis', name: 'First Analysis', icon: '🎯' });
        await user.save();

        res.status(201).json({
            success: true,
            analysis: {
                id: analysis._id,
                fileName: analysis.fileName,
                extractedData: analysis.extractedData,
                scores: analysis.scores,
                skillGaps: analysis.skillGaps,
                analysis: analysis.analysis,
                learningPaths: analysis.learningPaths,
                createdAt: analysis.createdAt,
            },
            user: {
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
            },
        });
    } catch (error) {
        console.error('CV text analysis error:', error);
        res.status(500).json({ success: false, message: 'Failed to analyze CV text' });
    }
});

// POST /api/cv/:id/enhance — Enhance an analyzed CV (Manual Version)
router.post('/:id/enhance', async (req, res) => {
    try {
        const { templateId } = req.body;
        const analysis = await CVAnalysis.findOne({ _id: req.params.id, user: req.user._id });
        if (!analysis) {
            return res.status(404).json({ success: false, message: 'Analysis not found' });
        }

        const careerTrack = await CareerTrack.findOne({ id: analysis.careerTrack });
        
        // Call AI Enhancement service
        const isPremium = req.user.subscription?.tier === 'pro' || req.user.subscription?.tier === 'premium';
        let enhanced = await enhanceCVService(analysis.extractedData, careerTrack, isPremium);
        
        // Ensure templateId is applied
        enhanced.templateId = templateId || 'modern';

        // Save enhanced CV to analysis
        analysis.enhancedCV = enhanced;
        analysis.scores.ats = enhanced.atsScore || 85;
        analysis.scores.overall = Math.round(((analysis.scores.ats || 85) + (analysis.scores.careerReadiness || 85)) / 2);
        await analysis.save();

        // Award badge
        req.user.addXP(30);
        req.user.addBadge({ id: 'cv_upgraded', name: 'CV Upgraded', icon: '✨' });
        await req.user.save();

        res.json({
            success: true,
            enhancedCV: enhanced,
            user: { xp: req.user.xp, level: req.user.level, badges: req.user.badges },
        });
    } catch (error) {
        console.error('❌ CV enhance error:', error);
        res.status(500).json({ 
            success: false, 
            message: 'Failed to format CV',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        });
    }
});

// GET /api/cv/history — Get analysis history
router.get('/history', async (req, res) => {
    try {
        const analyses = await CVAnalysis.find({ user: req.user._id })
            .select('fileName scores careerTrack createdAt')
            .sort({ createdAt: -1 })
            .limit(20);

        res.json({ success: true, analyses });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Failed to fetch history' });
    }
});

// GET /api/cv/latest — Get latest analysis
router.get('/latest', async (req, res) => {
    try {
        const analysis = await CVAnalysis.findOne({ user: req.user._id })
            .select('-rawText')
            .sort({ createdAt: -1 });

        if (!analysis) {
            return res.json({ success: true, analysis: null });
        }

        res.json({ success: true, analysis });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Failed to fetch latest analysis' });
    }
});

// GET /api/cv/:id — Get specific analysis
router.get('/:id', async (req, res) => {
    try {
        const analysis = await CVAnalysis.findOne({ _id: req.params.id, user: req.user._id })
            .select('-rawText');
        if (!analysis) {
            return res.status(404).json({ success: false, message: 'Analysis not found' });
        }
        res.json({ success: true, analysis });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Failed to fetch analysis' });
    }
});

export default router;

import { Router } from 'express';
import upload from '../middleware/upload.js';
import CVAnalysis from '../models/CVAnalysis.js';
import CareerTrack from '../models/CareerTrack.js';
import { extractTextFromFile, runLocalAnalysis, enhanceCV as enhanceCVService, generateCVFromData, generateLearningPaths, isEffectivelyEmptyCvText, isLowSignalCvText, scoreManualCvData } from '../services/aiService.js';

const router = Router();
const FALLBACK_CAREER_TRACKS = {
    frontend: {
        id: 'frontend',
        title: 'Frontend Developer',
        coreSkills: ['JavaScript', 'React', 'HTML', 'CSS', 'TypeScript', 'Git', 'Responsive Design', 'REST'],
        optionalSkills: ['Vue', 'Angular', 'Tailwind', 'GraphQL', 'Testing', 'Docker', 'Figma'],
    },
    backend: {
        id: 'backend',
        title: 'Backend Developer',
        coreSkills: ['Node', 'Express', 'Python', 'SQL', 'MongoDB', 'REST', 'Git', 'Docker'],
        optionalSkills: ['GraphQL', 'AWS', 'Kubernetes', 'CI/CD', 'Testing', 'PostgreSQL', 'Redis'],
    },
    fullstack: {
        id: 'fullstack',
        title: 'Full Stack Developer',
        coreSkills: ['JavaScript', 'React', 'Node', 'Express', 'MongoDB', 'HTML', 'CSS', 'Git', 'REST'],
        optionalSkills: ['TypeScript', 'Docker', 'AWS', 'GraphQL', 'Testing', 'CI/CD', 'PostgreSQL'],
    },
    'data-analyst': {
        id: 'data-analyst',
        title: 'Data Analyst',
        coreSkills: ['Python', 'SQL', 'Data Analysis', 'Excel', 'Tableau', 'Statistics'],
        optionalSkills: ['Machine Learning', 'R', 'Power BI', 'Git', 'AWS'],
    },
    'data-scientist': {
        id: 'data-scientist',
        title: 'Data Scientist',
        coreSkills: ['Python', 'Machine Learning', 'SQL', 'Statistics', 'Data Analysis'],
        optionalSkills: ['Docker', 'AWS', 'Kubernetes', 'Git', 'R', 'Deep Learning'],
    },
    uiux: {
        id: 'uiux',
        title: 'UI/UX Designer',
        coreSkills: ['Figma', 'CSS', 'HTML', 'Responsive Design', 'User Research'],
        optionalSkills: ['JavaScript', 'React', 'Tailwind', 'Adobe XD', 'Prototyping'],
    },
    devops: {
        id: 'devops',
        title: 'DevOps Engineer',
        coreSkills: ['Docker', 'Kubernetes', 'AWS', 'CI/CD', 'Git', 'Linux'],
        optionalSkills: ['Python', 'Terraform', 'Ansible', 'Monitoring', 'Bash'],
    },
    mobile: {
        id: 'mobile',
        title: 'Mobile Developer',
        coreSkills: ['JavaScript', 'React', 'TypeScript', 'Git', 'REST', 'Mobile Development'],
        optionalSkills: ['Swift', 'Kotlin', 'Flutter', 'Firebase', 'Testing', 'Docker'],
    },
};

function resolveCareerTrack(selectedCareerTrack, databaseTrack) {
    if (databaseTrack) return databaseTrack;
    if (selectedCareerTrack && FALLBACK_CAREER_TRACKS[selectedCareerTrack]) {
        return FALLBACK_CAREER_TRACKS[selectedCareerTrack];
    }
    return null;
}

function hasRequiredCvContent(userData) {
    const hasContact = userData?.name?.trim() && userData?.email?.trim() && userData?.phone?.trim() && userData?.location?.trim();
    if (!hasContact) {
        return 'Name, email, phone, and location are required';
    }

    const hasEducation = (userData.education || []).some(edu =>
        String(edu.school || '').trim() && String(edu.degree || '').trim()
    );
    if (!hasEducation) {
        return 'At least one education entry with school and degree is required';
    }

    const hasExperience = (userData.experience || []).some(exp =>
        String(exp.company || '').trim() &&
        String(exp.title || '').trim() &&
        String(exp.description || '').trim()
    );
    const hasProject = (userData.projects || []).some(project =>
        String(project.name || '').trim() &&
        String(project.description || '').trim()
    );
    if (!hasExperience && !hasProject) {
        return 'At least one experience or project entry is required';
    }

    const skillCount = String(userData.skills || '')
        .split(',')
        .map(skill => skill.trim())
        .filter(Boolean)
        .length;
    if (skillCount === 0) {
        return 'At least one skill is required';
    }

    return null;
}

// POST /api/cv/generate — Create CV from manual data
router.post('/generate', async (req, res) => {
    try {
        const { userData, templateId } = req.body;
        const user = req.user;

        if (!userData) {
            return res.status(400).json({ success: false, message: 'CV details are required' });
        }

        const validationError = hasRequiredCvContent(userData);
        if (validationError) {
            return res.status(400).json({ success: false, message: validationError });
        }

        let databaseCareerTrack = null;
        if (user.selectedCareerTrack) {
            databaseCareerTrack = await CareerTrack.findOne({ id: user.selectedCareerTrack }).lean();
        }
        const careerTrack = resolveCareerTrack(user.selectedCareerTrack, databaseCareerTrack);
        if (!careerTrack) {
            return res.status(400).json({ success: false, message: 'Please select a career track first' });
        }

        const manualScore = scoreManualCvData(userData, careerTrack);
        const aiGeneratedCV = await generateCVFromData(userData, careerTrack);
        const formattedCV = {
            ...aiGeneratedCV,
            name: userData.name.trim(),
            contact: {
                email: userData.email.trim(),
                phone: userData.phone.trim(),
                location: userData.location?.trim() || '',
            },
            skills: {
                core: aiGeneratedCV.skills?.core?.length ? aiGeneratedCV.skills.core : manualScore.skills,
                additional: aiGeneratedCV.skills?.additional || [],
                suggested: aiGeneratedCV.skills?.suggested?.length ? aiGeneratedCV.skills.suggested : manualScore.missingCore.slice(0, 3),
            },
            experiences: (aiGeneratedCV.experiences?.length ? aiGeneratedCV.experiences : userData.experience?.map(exp => ({
                title: exp.title,
                company: exp.company,
                duration: exp.duration,
                enhanced: exp.title,
                details: [exp.description].filter(Boolean),
            })) || []),
            projects: (aiGeneratedCV.projects?.length ? aiGeneratedCV.projects : userData.projects?.map(proj => ({
                name: proj.name,
                enhanced: proj.name,
                description: proj.description,
                details: [proj.description].filter(Boolean),
            })) || []).map((project, index) => ({
                ...project,
                tech: project.tech || userData.projects?.[index]?.tech || '',
            })),
            education: aiGeneratedCV.education?.length
                ? aiGeneratedCV.education
                : userData.education?.map(edu => `${edu.degree} from ${edu.school}`).filter(s => s !== ' from ') || [],
            certifications: aiGeneratedCV.certifications?.length
                ? aiGeneratedCV.certifications
                : userData.certifications?.split(',').map(c => c.trim()).filter(Boolean) || [],
            atsScore: Math.max(aiGeneratedCV.atsScore || 0, manualScore.atsScore),
            improvements: aiGeneratedCV.improvements?.length
                ? aiGeneratedCV.improvements
                : ['Structured for ATS and recruiter readability'],
            keywords: aiGeneratedCV.keywords?.length
                ? aiGeneratedCV.keywords
                : [...manualScore.matchedCore, ...manualScore.matchedOptional].slice(0, 8),
            templateId: templateId || aiGeneratedCV.templateId || 'modern',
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
                technologies: proj.tech
                    ? proj.tech.split(',').map(tech => tech.trim()).filter(Boolean)
                    : []
            })),
            education: formattedCV.education,
            certifications: formattedCV.certifications,
            summary: formattedCV.summary,
            contact: formattedCV.contact,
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
                overall: manualScore.atsScore,
                ats: manualScore.atsScore,
                relevance: manualScore.skillMatchScore,
                clarity: manualScore.cvQualityScore,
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
        let databaseCareerTrack = null;
        if (user.selectedCareerTrack) {
            databaseCareerTrack = await CareerTrack.findOne({ id: user.selectedCareerTrack }).lean();
        }
        const careerTrack = resolveCareerTrack(user.selectedCareerTrack, databaseCareerTrack);
        if (!careerTrack) {
            return res.status(400).json({ success: false, message: 'Please select a career track first' });
        }

        // Extract text from file
        const text = await extractTextFromFile(req.file.buffer, req.file.mimetype, req.file.originalname);

        if (!text || !text.trim()) {
            return res.status(400).json({ success: false, message: 'The uploaded CV is empty. Please upload a file with actual CV content.' });
        }

        const visibleTextLength = text.replace(/\s+/g, '').length;
        if (isEffectivelyEmptyCvText(text) && visibleTextLength < 20) {
            return res.status(400).json({
                success: false,
                message: 'We could not read enough selectable text from this file to analyze it reliably. If this is a scanned or image-based PDF, please export it as a text-based PDF or DOCX and try again.',
            });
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

        if (!text || !text.trim()) {
            return res.status(400).json({ success: false, message: 'CV text is empty' });
        }

        const visibleTextLength = text.replace(/\s+/g, '').length;
        if (isEffectivelyEmptyCvText(text) && visibleTextLength < 20) {
            return res.status(400).json({
                success: false,
                message: 'We could not read enough CV text to analyze this reliably. Please provide more selectable text or use a text-based file.',
            });
        }

        let databaseCareerTrack = null;
        if (user.selectedCareerTrack) {
            databaseCareerTrack = await CareerTrack.findOne({ id: user.selectedCareerTrack }).lean();
        }
        const careerTrack = resolveCareerTrack(user.selectedCareerTrack, databaseCareerTrack);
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

        const careerTrack = resolveCareerTrack(analysis.careerTrack, await CareerTrack.findOne({ id: analysis.careerTrack }).lean());
        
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

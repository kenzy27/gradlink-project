import { Router } from 'express';
import Job from '../models/Job.js';
import JobApplication from '../models/JobApplication.js';
import { recruiterOnly } from '../middleware/auth.js';
import User from '../models/User.js';

const router = Router();

// ================================================
//  RECRUITER ROUTES (require recruiterOnly)
// ================================================

// POST /api/jobs — Create a new job posting
router.post('/', recruiterOnly, async (req, res) => {
    try {
        const {
            title, description, salaryMin, salaryMax, salaryCurrency,
            locationType, experienceLevel, requiredSkills, companyName, location
        } = req.body;

        if (!title || !description || !locationType || !experienceLevel) {
            return res.status(400).json({
                success: false,
                message: 'Title, description, location type, and experience level are required',
            });
        }

        const job = await Job.create({
            recruiter: req.user._id,
            title: title.trim(),
            description: description.trim(),
            salaryMin: salaryMin || null,
            salaryMax: salaryMax || null,
            salaryCurrency: salaryCurrency || 'USD',
            locationType,
            experienceLevel,
            requiredSkills: Array.isArray(requiredSkills)
                ? requiredSkills.map(s => s.trim()).filter(Boolean)
                : [],
            companyName: companyName?.trim() || req.user.companyName || '',
            location: location?.trim() || '',
        });

        res.status(201).json({ success: true, job });
    } catch (error) {
        console.error('Create job error:', error);
        res.status(500).json({ success: false, message: 'Failed to create job posting' });
    }
});

// GET /api/jobs/my — Get all jobs posted by the recruiter
router.get('/my', recruiterOnly, async (req, res) => {
    try {
        const jobs = await Job.find({ recruiter: req.user._id })
            .sort({ createdAt: -1 })
            .lean();

        res.json({ success: true, jobs });
    } catch (error) {
        console.error('Get my jobs error:', error);
        res.status(500).json({ success: false, message: 'Failed to fetch jobs' });
    }
});

// GET /api/jobs/my/:jobId — Get a single job with stats
router.get('/my/:jobId', recruiterOnly, async (req, res) => {
    try {
        const job = await Job.findOne({
            _id: req.params.jobId,
            recruiter: req.user._id,
        }).lean();

        if (!job) {
            return res.status(404).json({ success: false, message: 'Job not found' });
        }

        // Get application count
        const applicationCount = await JobApplication.countDocuments({ job: job._id });

        res.json({ success: true, job: { ...job, applicationCount } });
    } catch (error) {
        console.error('Get job error:', error);
        res.status(500).json({ success: false, message: 'Failed to fetch job' });
    }
});

// PUT /api/jobs/my/:jobId — Update a job posting
router.put('/my/:jobId', recruiterOnly, async (req, res) => {
    try {
        const job = await Job.findOne({
            _id: req.params.jobId,
            recruiter: req.user._id,
        });

        if (!job) {
            return res.status(404).json({ success: false, message: 'Job not found' });
        }

        const allowedFields = [
            'title', 'description', 'salaryMin', 'salaryMax', 'salaryCurrency',
            'locationType', 'experienceLevel', 'requiredSkills', 'companyName',
            'location', 'status',
        ];

        allowedFields.forEach(field => {
            if (req.body[field] !== undefined) {
                if (field === 'requiredSkills' && Array.isArray(req.body[field])) {
                    job[field] = req.body[field].map(s => s.trim()).filter(Boolean);
                } else {
                    job[field] = req.body[field];
                }
            }
        });

        await job.save();
        res.json({ success: true, job });
    } catch (error) {
        console.error('Update job error:', error);
        res.status(500).json({ success: false, message: 'Failed to update job' });
    }
});

// DELETE /api/jobs/my/:jobId — Delete a job posting
router.delete('/my/:jobId', recruiterOnly, async (req, res) => {
    try {
        const job = await Job.findOneAndDelete({
            _id: req.params.jobId,
            recruiter: req.user._id,
        });

        if (!job) {
            return res.status(404).json({ success: false, message: 'Job not found' });
        }

        // Also delete all applications for this job
        await JobApplication.deleteMany({ job: job._id });

        res.json({ success: true, message: 'Job deleted' });
    } catch (error) {
        console.error('Delete job error:', error);
        res.status(500).json({ success: false, message: 'Failed to delete job' });
    }
});

// GET /api/jobs/my/:jobId/applicants — Get all applicants for a job
router.get('/my/:jobId/applicants', recruiterOnly, async (req, res) => {
    try {
        const job = await Job.findOne({
            _id: req.params.jobId,
            recruiter: req.user._id,
        });

        if (!job) {
            return res.status(404).json({ success: false, message: 'Job not found' });
        }

        const applications = await JobApplication.find({ job: job._id })
            .populate('applicant', 'name email avatar level xp selectedCareerTrack')
            .sort({ matchScore: -1, createdAt: -1 })
            .lean();

        res.json({ success: true, applications, job });
    } catch (error) {
        console.error('Get applicants error:', error);
        res.status(500).json({ success: false, message: 'Failed to fetch applicants' });
    }
});

// PUT /api/jobs/my/:jobId/applicants/:appId/status — Update application status
router.put('/my/:jobId/applicants/:appId/status', recruiterOnly, async (req, res) => {
    try {
        const { status } = req.body;
        if (!['pending', 'reviewed', 'shortlisted', 'rejected'].includes(status)) {
            return res.status(400).json({ success: false, message: 'Invalid status' });
        }

        const job = await Job.findOne({
            _id: req.params.jobId,
            recruiter: req.user._id,
        });

        if (!job) {
            return res.status(404).json({ success: false, message: 'Job not found' });
        }

        const application = await JobApplication.findOneAndUpdate(
            { _id: req.params.appId, job: job._id },
            { status },
            { new: true }
        );

        if (!application) {
            return res.status(404).json({ success: false, message: 'Application not found' });
        }

        res.json({ success: true, application });
    } catch (error) {
        console.error('Update app status error:', error);
        res.status(500).json({ success: false, message: 'Failed to update application status' });
    }
});

// ================================================
//  PUBLIC / CANDIDATE ROUTES
// ================================================

// GET /api/jobs — Browse active job listings (for candidates)
router.get('/', async (req, res) => {
    try {
        const { search, locationType, experienceLevel, page = 1, limit = 20 } = req.query;

        const filter = { status: 'active' };

        if (locationType) filter.locationType = locationType;
        if (experienceLevel) filter.experienceLevel = experienceLevel;
        if (search) {
            filter.$or = [
                { title: { $regex: search, $options: 'i' } },
                { description: { $regex: search, $options: 'i' } },
                { requiredSkills: { $regex: search, $options: 'i' } },
            ];
        }

        const skip = (parseInt(page) - 1) * parseInt(limit);
        const total = await Job.countDocuments(filter);
        const jobs = await Job.find(filter)
            .select('title companyName location locationType experienceLevel requiredSkills salaryMin salaryMax salaryCurrency createdAt')
            .sort({ createdAt: -1 })
            .skip(skip)
            .limit(parseInt(limit))
            .lean();

        res.json({ success: true, jobs, total, page: parseInt(page), pages: Math.ceil(total / parseInt(limit)) });
    } catch (error) {
        console.error('Browse jobs error:', error);
        res.status(500).json({ success: false, message: 'Failed to fetch jobs' });
    }
});

// GET /api/jobs/:jobId — Get single job detail (for candidates)
router.get('/:jobId', async (req, res) => {
    try {
        const job = await Job.findOne({ _id: req.params.jobId, status: 'active' })
            .lean();

        if (!job) {
            return res.status(404).json({ success: false, message: 'Job not found' });
        }

        res.json({ success: true, job });
    } catch (error) {
        console.error('Get job detail error:', error);
        res.status(500).json({ success: false, message: 'Failed to fetch job' });
    }
});

// POST /api/jobs/:jobId/apply — Apply to a job (candidate)
router.post('/:jobId/apply', async (req, res) => {
    try {
        if (req.user.role === 'recruiter') {
            return res.status(403).json({ success: false, message: 'Recruiters cannot apply for jobs' });
        }

        const job = await Job.findOne({ _id: req.params.jobId, status: 'active' });
        if (!job) {
            return res.status(404).json({ success: false, message: 'Job not found or no longer active' });
        }

        // Check for existing application
        const existing = await JobApplication.findOne({ job: job._id, applicant: req.user._id });
        if (existing) {
            return res.status(400).json({ success: false, message: 'You have already applied for this job' });
        }

        // Build profile snapshot from user data and any CV analysis
        const { coverLetter, skills, experienceSummary, experienceYears, experienceDetails, education } = req.body;

        const userSkills = Array.isArray(skills) ? skills : [];

        // Calculate matching skills
        const jobSkillsLower = job.requiredSkills.map(s => s.toLowerCase());
        const matchedSkills = userSkills.filter(s =>
            jobSkillsLower.some(js => s.toLowerCase().includes(js) || js.includes(s.toLowerCase()))
        );

        const matchScore = jobSkillsLower.length > 0
            ? Math.round((matchedSkills.length / jobSkillsLower.length) * 100)
            : 0;

        const application = await JobApplication.create({
            job: job._id,
            applicant: req.user._id,
            profileSnapshot: {
                name: req.user.name,
                email: req.user.email,
                skills: userSkills,
                experience: {
                    summary: experienceSummary || '',
                    years: experienceYears || 0,
                    details: Array.isArray(experienceDetails) ? experienceDetails : [],
                },
                education: Array.isArray(education) ? education : [],
                careerTrack: req.user.selectedCareerTrack || '',
                level: req.user.level || 'Beginner',
            },
            coverLetter: coverLetter || '',
            matchScore,
            matchedSkills,
        });

        // Increment applicant count
        await Job.findByIdAndUpdate(job._id, { $inc: { applicantCount: 1 } });

        res.status(201).json({ success: true, application });
    } catch (error) {
        console.error('Apply error:', error);
        res.status(500).json({ success: false, message: 'Failed to submit application' });
    }
});

// GET /api/jobs/applications/mine — Get all applications by the current user
router.get('/applications/mine', async (req, res) => {
    try {
        const applications = await JobApplication.find({ applicant: req.user._id })
            .populate('job', 'title companyName location locationType experienceLevel status')
            .sort({ createdAt: -1 })
            .lean();

        res.json({ success: true, applications });
    } catch (error) {
        console.error('Get my applications error:', error);
        res.status(500).json({ success: false, message: 'Failed to fetch applications' });
    }
});

// GET /api/jobs/recruiter/stats — Dashboard stats for recruiter
router.get('/recruiter/stats', recruiterOnly, async (req, res) => {
    try {
        const totalJobs = await Job.countDocuments({ recruiter: req.user._id });
        const activeJobs = await Job.countDocuments({ recruiter: req.user._id, status: 'active' });

        // Get total applications across all their jobs
        const recruiterJobs = await Job.find({ recruiter: req.user._id }).select('_id');
        const jobIds = recruiterJobs.map(j => j._id);
        const totalApplications = await JobApplication.countDocuments({ job: { $in: jobIds } });
        const pendingApplications = await JobApplication.countDocuments({
            job: { $in: jobIds },
            status: 'pending'
        });

        res.json({
            success: true,
            stats: {
                totalJobs,
                activeJobs,
                totalApplications,
                pendingApplications,
            },
        });
    } catch (error) {
        console.error('Recruiter stats error:', error);
        res.status(500).json({ success: false, message: 'Failed to fetch stats' });
    }
});

export default router;

import { Router } from 'express';
import Job from '../models/Job.js';
import JobApplication from '../models/JobApplication.js';
import Notification from '../models/Notification.js';
import RecruiterOutreach from '../models/RecruiterOutreach.js';
import UserNotification from '../models/UserNotification.js';
import { recruiterOnly } from '../middleware/auth.js';
import User from '../models/User.js';
import { sendShortlistNotificationEmail } from '../services/emailService.js';

const router = Router();
const MIN_JOB_DESCRIPTION_LENGTH = 100;
const LOCATION_TYPE_MAP = {
    'remote': 'remote',
    'on-site': 'on-site',
    'onsite': 'on-site',
    'hybrid': 'hybrid',
};
const EXPERIENCE_LEVEL_MAP = {
    'student': 'student',
    'junior': 'junior',
    'mid-level': 'mid-level',
    'mid level': 'mid-level',
    'midlevel': 'mid-level',
    'senior': 'senior',
};

const SKILL_ALIASES = {
    js: 'javascript',
    javascript: 'javascript',
    ts: 'typescript',
    typescript: 'typescript',
    reactjs: 'react',
    'react.js': 'react',
    react: 'react',
    node: 'nodejs',
    'node.js': 'nodejs',
    nodejs: 'nodejs',
    mongo: 'mongodb',
    mongodb: 'mongodb',
    sql: 'sql',
    mysql: 'sql',
    postgresql: 'sql',
    postgres: 'sql',
    html5: 'html',
    html: 'html',
    css3: 'css',
    css: 'css',
    rest: 'rest api',
    'rest api': 'rest api',
    apis: 'rest api',
    api: 'rest api',
    gitlab: 'git',
    github: 'git',
};

function normalizeSkill(skill) {
    const base = String(skill || '').trim().toLowerCase();
    return SKILL_ALIASES[base] || base;
}

function normalizeLocationType(value) {
    const key = String(value || '').trim().toLowerCase();
    return LOCATION_TYPE_MAP[key] || null;
}

function normalizeExperienceLevel(value) {
    const key = String(value || '').trim().toLowerCase();
    return EXPERIENCE_LEVEL_MAP[key] || null;
}

function calculateMatchedSkills(candidateSkills = [], requiredSkills = [], strictness = 'balanced') {
    const normalizedCandidate = [...new Set(candidateSkills.map(normalizeSkill).filter(Boolean))];
    const matchingThreshold = strictness === 'strict' ? 1 : strictness === 'flexible' ? 0.5 : 0.75;

    const matchedSkills = requiredSkills.filter((requiredSkill) => {
        const normalizedRequired = normalizeSkill(requiredSkill);
        return normalizedCandidate.some((candidateSkill) => {
            if (candidateSkill === normalizedRequired) return true;
            if (candidateSkill.includes(normalizedRequired) || normalizedRequired.includes(candidateSkill)) {
                return true;
            }

            const candidateTokens = candidateSkill.split(/[\s/+,-]+/).filter(Boolean);
            const requiredTokens = normalizedRequired.split(/[\s/+,-]+/).filter(Boolean);
            const overlap = requiredTokens.filter((token) => candidateTokens.includes(token)).length;
            if (!overlap) return false;

            return overlap / requiredTokens.length >= matchingThreshold;
        });
    });

    return [...new Set(matchedSkills)];
}

async function createUserStatusNotification({ userId, sentBy, title, message, emailEnabled = false }) {
    const notification = await Notification.create({
        title,
        message,
        type: 'account',
        priority: 'high',
        targetType: 'specific_users',
        targetValue: [String(userId)],
        channels: {
            inApp: true,
            email: emailEnabled,
        },
        sentBy,
        sentAt: new Date(),
        status: 'sent',
        recipientCount: 1,
    });

    await UserNotification.create({
        user: userId,
        notification: notification._id,
    });

    return notification;
}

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
        const normalizedLocationType = normalizeLocationType(locationType);
        const normalizedExperienceLevel = normalizeExperienceLevel(experienceLevel);

        if (!title || !description || !normalizedLocationType || !normalizedExperienceLevel) {
            return res.status(400).json({
                success: false,
                message: 'Title, description, valid location type, and valid experience level are required',
            });
        }

        if (description.trim().length < MIN_JOB_DESCRIPTION_LENGTH) {
            return res.status(400).json({
                success: false,
                message: `Job description must be at least ${MIN_JOB_DESCRIPTION_LENGTH} characters long`,
            });
        }

        const job = await Job.create({
            recruiter: req.user._id,
            title: title.trim(),
            description: description.trim(),
            salaryMin: salaryMin || null,
            salaryMax: salaryMax || null,
            salaryCurrency: salaryCurrency || 'USD',
            locationType: normalizedLocationType,
            experienceLevel: normalizedExperienceLevel,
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

        if (req.body.description !== undefined && String(req.body.description).trim().length < MIN_JOB_DESCRIPTION_LENGTH) {
            return res.status(400).json({
                success: false,
                message: `Job description must be at least ${MIN_JOB_DESCRIPTION_LENGTH} characters long`,
            });
        }

        allowedFields.forEach(field => {
            if (req.body[field] !== undefined) {
                if (field === 'requiredSkills' && Array.isArray(req.body[field])) {
                    job[field] = req.body[field].map(s => s.trim()).filter(Boolean);
                } else if (field === 'locationType') {
                    const normalizedLocationType = normalizeLocationType(req.body[field]);
                    if (normalizedLocationType) job[field] = normalizedLocationType;
                } else if (field === 'experienceLevel') {
                    const normalizedExperienceLevel = normalizeExperienceLevel(req.body[field]);
                    if (normalizedExperienceLevel) job[field] = normalizedExperienceLevel;
                } else if (typeof req.body[field] === 'string') {
                    job[field] = req.body[field].trim();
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

// GET /api/jobs/my/:jobId/applicants/:appId — Get a single applicant profile for a job
router.get('/my/:jobId/applicants/:appId', recruiterOnly, async (req, res) => {
    try {
        const job = await Job.findOne({
            _id: req.params.jobId,
            recruiter: req.user._id,
        }).lean();

        if (!job) {
            return res.status(404).json({ success: false, message: 'Job not found' });
        }

        const application = await JobApplication.findOne({
            _id: req.params.appId,
            job: req.params.jobId,
        })
            .populate('applicant', 'name email avatar level xp selectedCareerTrack')
            .lean();

        if (!application) {
            return res.status(404).json({ success: false, message: 'Application not found' });
        }

        res.json({ success: true, application, job });
    } catch (error) {
        console.error('Get applicant profile error:', error);
        res.status(500).json({ success: false, message: 'Failed to fetch applicant profile' });
    }
});

// GET /api/jobs/recruiter/inbox — Consolidated inbox for recruiter applications and candidate replies
router.get('/recruiter/inbox', recruiterOnly, async (req, res) => {
    try {
        const recruiterJobs = await Job.find({ recruiter: req.user._id })
            .select('_id title companyName location locationType experienceLevel requiredSkills')
            .lean();

        const jobIds = recruiterJobs.map(job => job._id);
        const jobMap = new Map(recruiterJobs.map(job => [String(job._id), job]));

        const [applications, outreachResponses] = await Promise.all([
            JobApplication.find({ job: { $in: jobIds } })
                .populate('applicant', 'name email selectedCareerTrack level')
                .sort({ createdAt: -1 })
                .lean(),
            RecruiterOutreach.find({
                recruiter: req.user._id,
                status: { $in: ['read', 'interested', 'declined'] },
            })
                .populate('candidate', 'name email selectedCareerTrack level')
                .sort({ respondedAt: -1, readAt: -1, createdAt: -1 })
                .lean(),
        ]);

        const applicationItems = applications.map(application => {
            const job = jobMap.get(String(application.job)) || null;
            return {
                _id: `application-${application._id}`,
                type: 'application',
                createdAt: application.createdAt,
                updatedAt: application.updatedAt,
                status: application.status,
                applicant: application.applicant,
                profileSnapshot: application.profileSnapshot,
                coverLetter: application.coverLetter,
                matchScore: application.matchScore,
                matchedSkills: application.matchedSkills || [],
                applicationId: application._id,
                job: job ? {
                    _id: job._id,
                    title: job.title,
                    companyName: job.companyName,
                    location: job.location,
                    locationType: job.locationType,
                    experienceLevel: job.experienceLevel,
                    requiredSkills: job.requiredSkills || [],
                } : null,
            };
        });

        const outreachItems = outreachResponses.map(outreach => ({
            _id: `outreach-${outreach._id}`,
            type: 'outreach_response',
            createdAt: outreach.respondedAt || outreach.readAt || outreach.updatedAt || outreach.createdAt,
            updatedAt: outreach.updatedAt,
            status: outreach.status,
            message: outreach.message,
            candidateResponse: outreach.candidateResponse || '',
            outreachId: outreach._id,
            candidate: outreach.candidate,
            candidateSnapshot: outreach.candidateSnapshot,
            job: outreach.jobSnapshot ? {
                title: outreach.jobSnapshot.title,
                companyName: outreach.jobSnapshot.companyName,
                requiredSkills: outreach.jobSnapshot.requiredSkills || [],
                experienceLevel: outreach.jobSnapshot.experienceLevel,
            } : null,
        }));

        const items = [...applicationItems, ...outreachItems]
            .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

        res.json({
            success: true,
            items,
            stats: {
                total: items.length,
                applications: applicationItems.length,
                outreachResponses: outreachItems.length,
                pendingApplications: applicationItems.filter(item => item.status === 'pending').length,
                interestedResponses: outreachItems.filter(item => item.status === 'interested').length,
            },
        });
    } catch (error) {
        console.error('Recruiter inbox error:', error);
        res.status(500).json({ success: false, message: 'Failed to load recruiter inbox' });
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

        const application = await JobApplication.findOne({ _id: req.params.appId, job: job._id });

        if (!application) {
            return res.status(404).json({ success: false, message: 'Application not found' });
        }

        const previousStatus = application.status;
        application.status = status;
        await application.save();

        if (previousStatus !== status) {
            const applicant = await User.findById(application.applicant);

            if (applicant) {
                const companyLabel = job.companyName || req.user.companyName || 'a recruiter';
                const statusTitles = {
                    pending: 'Application update',
                    reviewed: 'Application reviewed',
                    shortlisted: 'Application shortlisted',
                    rejected: 'Application update',
                };
                const statusMessages = {
                    pending: `Your application for ${job.title} at ${companyLabel} is currently pending review.`,
                    reviewed: `Your application for ${job.title} at ${companyLabel} is now under review.`,
                    shortlisted: `Your application for ${job.title} at ${companyLabel} has been shortlisted.`,
                    rejected: `Your application for ${job.title} at ${companyLabel} was not selected this time.`,
                };

                await createUserStatusNotification({
                    userId: applicant._id,
                    sentBy: req.user._id,
                    title: statusTitles[status] || 'Application update',
                    message: statusMessages[status] || `Your application status for ${job.title} changed to ${status}.`,
                    emailEnabled: !!applicant.settings?.emailNotifications,
                });

                if (status === 'shortlisted' && applicant.settings?.emailNotifications && applicant.email) {
                    await sendShortlistNotificationEmail(
                        applicant.email,
                        applicant.name || 'there',
                        job.title,
                        companyLabel
                    );
                }
            }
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

// GET /api/jobs/applications/mine � Get all applications by the current user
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

// GET /api/jobs/recruiter/stats � Dashboard stats for recruiter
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

// Keep specific routes above the generic :jobId matcher.
// Otherwise paths like /applications/mine and /recruiter/stats get treated like fake job ids.
// GET /api/jobs/:jobId � Get single job detail (for candidates)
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

// POST /api/jobs/:jobId/apply � Apply to a job (candidate)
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
        const recruiter = await User.findById(job.recruiter).select('settings companyName email');
        const strictness = recruiter?.settings?.recruiterAtsStrictness || 'balanced';
        const matchedSkills = calculateMatchedSkills(userSkills, job.requiredSkills || [], strictness);

        const matchScore = job.requiredSkills.length > 0
            ? Math.round((matchedSkills.length / job.requiredSkills.length) * 100)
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

        if (recruiter) {
            await createUserStatusNotification({
                userId: recruiter._id,
                sentBy: req.user._id,
                title: 'New application received',
                message: `${req.user.name} applied for ${job.title} with a ${matchScore}% match score.`,
                emailEnabled: !!recruiter.settings?.emailNotifications,
            });
        }

        res.status(201).json({ success: true, application });
    } catch (error) {
        console.error('Apply error:', error);
        res.status(500).json({ success: false, message: 'Failed to submit application' });
    }
});

export default router;


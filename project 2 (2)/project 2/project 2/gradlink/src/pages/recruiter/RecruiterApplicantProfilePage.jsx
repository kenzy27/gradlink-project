import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
    ArrowLeft, Loader, Mail, GraduationCap, Award,
    Briefcase, Target, CheckCircle, XCircle, Eye, Star
} from 'lucide-react';
import { useApp } from '../../context/AppContext.jsx';
import '../dashboard/DashboardPages.css';
import './RecruiterPages.css';

export default function RecruiterApplicantProfilePage() {
    const { api, addToast } = useApp();
    const navigate = useNavigate();
    const { jobId, appId } = useParams();
    const [loading, setLoading] = useState(true);
    const [job, setJob] = useState(null);
    const [application, setApplication] = useState(null);

    useEffect(() => {
        const fetchApplicant = async () => {
            try {
                const data = await api.getJobApplicant(jobId, appId);
                if (data.success) {
                    setApplication(data.application);
                    setJob(data.job);
                }
            } catch (err) {
                addToast('Failed to load applicant profile', 'error');
                navigate(`/recruiter/my-jobs/${jobId}/applicants`);
            } finally {
                setLoading(false);
            }
        };

        fetchApplicant();
    }, [jobId, appId, api, addToast, navigate]);

    const handleStatusChange = async (newStatus) => {
        try {
            const data = await api.updateApplicationStatus(jobId, appId, newStatus);
            if (data.success) {
                setApplication(prev => ({ ...prev, status: newStatus }));
                addToast(`Application ${newStatus}`, 'success');
            }
        } catch (err) {
            addToast('Failed to update status', 'error');
        }
    };

    if (loading) {
        return (
            <div className="analyzing-state">
                <Loader size={40} className="spin" style={{ color: 'var(--primary-500)' }} />
                <p>Loading applicant profile...</p>
            </div>
        );
    }

    const profile = application?.profileSnapshot || {};

    return (
        <div className="page-applicants">
            <motion.div className="page-header" initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }}>
                <div>
                    <button className="btn btn-ghost btn-sm" onClick={() => navigate(`/recruiter/my-jobs/${jobId}/applicants`)} style={{ marginBottom: 8 }}>
                        <ArrowLeft size={16} /> Back to Applicants
                    </button>
                    <h1 className="page-title">
                        {profile.name || 'Applicant'} <span className="text-gradient">Profile</span>
                    </h1>
                    <p className="page-subtitle">
                        Applied for {job?.title || 'this role'} • Match score {application?.matchScore || 0}%
                    </p>
                </div>
            </motion.div>

            <motion.div className="section-card" initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 'var(--space-4)', flexWrap: 'wrap' }}>
                    <div>
                        <h3 className="card-title" style={{ marginBottom: 'var(--space-2)' }}>{profile.name || 'Applicant'}</h3>
                        <div style={{ display: 'flex', gap: 'var(--space-3)', flexWrap: 'wrap', color: 'var(--text-tertiary)', fontSize: 'var(--text-sm)' }}>
                            <span><Mail size={14} /> {profile.email || 'No email provided'}</span>
                            {profile.careerTrack && <span><GraduationCap size={14} /> {profile.careerTrack}</span>}
                            <span><Award size={14} /> {profile.level || 'Beginner'}</span>
                        </div>
                    </div>

                    <div style={{ display: 'flex', gap: 'var(--space-2)', flexWrap: 'wrap' }}>
                        {application?.status !== 'shortlisted' && (
                            <button className="btn btn-primary btn-sm" onClick={() => handleStatusChange('shortlisted')}>
                                <Star size={14} /> Shortlist
                            </button>
                        )}
                        {application?.status !== 'reviewed' && application?.status !== 'shortlisted' && (
                            <button className="btn btn-secondary btn-sm" onClick={() => handleStatusChange('reviewed')}>
                                <Eye size={14} /> Mark Reviewed
                            </button>
                        )}
                        {application?.status !== 'rejected' && (
                            <button className="btn btn-ghost btn-sm" style={{ color: 'var(--danger-500)' }} onClick={() => handleStatusChange('rejected')}>
                                <XCircle size={14} /> Reject
                            </button>
                        )}
                    </div>
                </div>
            </motion.div>

            <motion.div className="dashboard-grid" initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }}>
                <div className="dash-card dash-card-wide">
                    <h3 className="dash-card-title"><Target size={18} /> Skills</h3>
                    <div className="skills-grid">
                        {(profile.skills || []).length > 0 ? (
                            profile.skills.map(skill => <span key={skill} className="skill-tag">{skill}</span>)
                        ) : (
                            <p className="text-tertiary">No skills listed.</p>
                        )}
                    </div>

                    {application?.matchedSkills?.length > 0 && (
                        <>
                            <h4 className="small-title" style={{ marginTop: 'var(--space-4)' }}>Matched Skills</h4>
                            <div className="skills-grid">
                                {application.matchedSkills.map(skill => (
                                    <span key={skill} className="skill-tag" style={{ borderColor: 'var(--accent-500)' }}>
                                        <CheckCircle size={12} /> {skill}
                                    </span>
                                ))}
                            </div>
                        </>
                    )}
                </div>

                <div className="dash-card">
                    <h3 className="dash-card-title"><Briefcase size={18} /> Experience</h3>
                    <p style={{ color: 'var(--text-secondary)', lineHeight: 1.7 }}>
                        {profile.experience?.summary || 'No experience summary provided.'}
                    </p>
                    {profile.experience?.details?.length > 0 && (
                        <ul className="education-list" style={{ marginTop: 'var(--space-3)' }}>
                            {profile.experience.details.map((detail, index) => (
                                <li key={index}>{detail}</li>
                            ))}
                        </ul>
                    )}
                </div>

                <div className="dash-card dash-card-wide">
                    <h3 className="dash-card-title"><GraduationCap size={18} /> Education</h3>
                    {(profile.education || []).length > 0 ? (
                        <ul className="education-list">
                            {profile.education.map((item, index) => (
                                <li key={index}>{item}</li>
                            ))}
                        </ul>
                    ) : (
                        <p className="text-tertiary">No education information provided.</p>
                    )}
                </div>

                {application?.coverLetter && (
                    <div className="dash-card dash-card-wide">
                        <h3 className="dash-card-title">Cover Letter</h3>
                        <div style={{ color: 'var(--text-secondary)', lineHeight: 1.8, whiteSpace: 'pre-wrap' }}>
                            {application.coverLetter}
                        </div>
                    </div>
                )}
            </motion.div>
        </div>
    );
}

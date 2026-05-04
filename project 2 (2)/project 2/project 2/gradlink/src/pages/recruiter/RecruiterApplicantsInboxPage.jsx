import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
    Inbox, Loader, Mail, User, Briefcase, CheckCircle,
    Clock, ArrowRight, MapPin, MessageSquare, Sparkles,
    ThumbsUp, ThumbsDown
} from 'lucide-react';
import { useApp } from '../../context/AppContext.jsx';
import '../dashboard/DashboardPages.css';
import './RecruiterPages.css';

function timeAgo(dateStr) {
    const diff = Date.now() - new Date(dateStr).getTime();
    const hours = Math.floor(diff / (1000 * 60 * 60));
    if (hours < 1) return 'Just now';
    if (hours < 24) return `${hours}h ago`;
    const days = Math.floor(hours / 24);
    if (days === 1) return 'Yesterday';
    if (days < 7) return `${days}d ago`;
    return `${Math.floor(days / 7)}w ago`;
}

export default function RecruiterApplicantsInboxPage() {
    const { api, addToast } = useApp();
    const navigate = useNavigate();
    const [items, setItems] = useState([]);
    const [stats, setStats] = useState(null);
    const [loading, setLoading] = useState(true);
    const [selectedItem, setSelectedItem] = useState(null);

    useEffect(() => {
        const fetchInbox = async () => {
            try {
                const data = await api.getRecruiterApplicationsInbox();
                if (data.success) {
                    setItems(data.items || []);
                    setStats(data.stats || null);
                    setSelectedItem((data.items || [])[0] || null);
                }
            } catch (err) {
                addToast('Failed to load recruiter inbox', 'error');
            } finally {
                setLoading(false);
            }
        };

        fetchInbox();
    }, []);

    const summaryCards = useMemo(() => ([
        { label: 'Total', value: stats?.total || 0 },
        { label: 'Applications', value: stats?.applications || 0 },
        { label: 'Pending', value: stats?.pendingApplications || 0 },
        { label: 'Interested', value: stats?.interestedResponses || 0 },
    ]), [stats]);

    if (loading) {
        return (
            <div className="analyzing-state">
                <Loader size={40} className="spin" style={{ color: 'var(--primary-500)' }} />
                <p>Loading recruiter inbox...</p>
            </div>
        );
    }

    return (
        <div className="page-recruiter-inbox">
            <motion.div className="page-header" initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }}>
                <div>
                    <h1 className="page-title">
                        Applicant <span className="text-gradient">Inbox</span>
                    </h1>
                    <p className="page-subtitle">
                        See new applications and candidate responses in one place
                    </p>
                </div>
            </motion.div>

            <div className="recruiter-stats-grid" style={{ marginBottom: 'var(--space-5)' }}>
                {summaryCards.map(card => (
                    <div key={card.label} className="recruiter-stat-card">
                        <div className="recruiter-stat-value">{card.value}</div>
                        <div className="recruiter-stat-label">{card.label}</div>
                    </div>
                ))}
            </div>

            {items.length === 0 ? (
                <motion.div className="empty-state-card" initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }}>
                    <div className="empty-state-icon">
                        <Inbox size={40} />
                    </div>
                    <h3>No Inbox Activity Yet</h3>
                    <p>Applications and candidate replies will appear here as soon as people start interacting with your jobs.</p>
                    <button className="btn btn-primary" onClick={() => navigate('/recruiter/post-job')}>
                        <Sparkles size={16} /> Post a Job
                    </button>
                </motion.div>
            ) : (
                <div style={{ display: 'flex', gap: 'var(--space-5)', minHeight: 520 }}>
                    <div style={{ flex: '0 0 400px', display: 'flex', flexDirection: 'column', gap: 'var(--space-2)', maxHeight: '72vh', overflowY: 'auto' }}>
                        {items.map(item => {
                            const person = item.applicant || item.candidate || item.profileSnapshot || item.candidateSnapshot || {};
                            const isApplication = item.type === 'application';

                            return (
                                <button
                                    key={item._id}
                                    type="button"
                                    onClick={() => setSelectedItem(item)}
                                    style={{
                                        textAlign: 'left',
                                        padding: 'var(--space-4)',
                                        background: selectedItem?._id === item._id ? 'var(--surface-2)' : 'var(--surface-1)',
                                        border: `1px solid ${selectedItem?._id === item._id ? 'var(--primary-500)' : 'var(--border-primary)'}`,
                                        borderRadius: 'var(--radius-lg)',
                                        cursor: 'pointer',
                                    }}
                                >
                                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 'var(--space-3)', marginBottom: 'var(--space-2)' }}>
                                        <strong style={{ fontSize: 'var(--text-sm)' }}>{person.name || 'Applicant'}</strong>
                                        <span className={`badge ${item.status === 'interested' ? 'badge-success' : item.status === 'declined' ? 'badge-warning' : item.status === 'pending' ? 'badge-warning' : 'badge-primary'}`}>
                                            {isApplication ? item.status : item.status === 'interested' ? 'Interested' : item.status === 'declined' ? 'Declined' : 'Seen'}
                                        </span>
                                    </div>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)', fontSize: 'var(--text-xs)', color: 'var(--text-tertiary)', marginBottom: 'var(--space-2)' }}>
                                        {isApplication ? <Mail size={14} /> : <MessageSquare size={14} />}
                                        <span>{isApplication ? 'New application' : 'Candidate response'}</span>
                                        <span>•</span>
                                        <span>{timeAgo(item.createdAt)}</span>
                                    </div>
                                    <div style={{ fontSize: 'var(--text-sm)', fontWeight: 600, marginBottom: '4px' }}>
                                        {item.job?.title || 'Job opportunity'}
                                    </div>
                                    <div style={{ fontSize: 'var(--text-xs)', color: 'var(--text-tertiary)' }}>
                                        {(item.job?.companyName || '')}{item.matchScore !== undefined ? ` • Match ${item.matchScore}%` : ''}
                                    </div>
                                </button>
                            );
                        })}
                    </div>

                    <div style={{ flex: 1, background: 'var(--surface-1)', borderRadius: 'var(--radius-xl)', border: '1px solid var(--border-primary)', padding: 'var(--space-6)' }}>
                        {selectedItem ? (
                            (() => {
                                const person = selectedItem.applicant || selectedItem.candidate || selectedItem.profileSnapshot || selectedItem.candidateSnapshot || {};
                                const isApplication = selectedItem.type === 'application';

                                return (
                                    <div>
                                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 'var(--space-3)', marginBottom: 'var(--space-4)' }}>
                                            <div>
                                                <h2 style={{ fontSize: 'var(--text-lg)', fontWeight: 700 }}>{person.name || 'Applicant'}</h2>
                                                <div style={{ display: 'flex', gap: 'var(--space-3)', flexWrap: 'wrap', fontSize: 'var(--text-xs)', color: 'var(--text-tertiary)', marginTop: '6px' }}>
                                                    {person.email && <span><User size={12} /> {person.email}</span>}
                                                    {selectedItem.job?.title && <span><Briefcase size={12} /> {selectedItem.job.title}</span>}
                                                    {selectedItem.job?.location && <span><MapPin size={12} /> {selectedItem.job.location}</span>}
                                                </div>
                                            </div>
                                            {isApplication ? (
                                                <button className="btn btn-primary btn-sm" onClick={() => navigate(`/recruiter/my-jobs/${selectedItem.job?._id}/applicants`)}>
                                                    View Applicant <ArrowRight size={14} />
                                                </button>
                                            ) : (
                                                <button className="btn btn-secondary btn-sm" onClick={() => navigate('/recruiter/my-jobs')}>
                                                    View Jobs <ArrowRight size={14} />
                                                </button>
                                            )}
                                        </div>

                                        {isApplication ? (
                                            <>
                                                <div style={{ marginBottom: 'var(--space-4)' }}>
                                                    <h4 className="small-title">Application Summary</h4>
                                                    <p style={{ fontSize: 'var(--text-sm)', color: 'var(--text-secondary)' }}>
                                                        {selectedItem.profileSnapshot?.experience?.summary || 'No experience summary provided.'}
                                                    </p>
                                                </div>

                                                <div style={{ marginBottom: 'var(--space-4)' }}>
                                                    <h4 className="small-title">Matched Skills</h4>
                                                    <div className="skills-grid">
                                                        {(selectedItem.matchedSkills || []).length > 0 ? (
                                                            selectedItem.matchedSkills.map(skill => <span key={skill} className="skill-tag">{skill}</span>)
                                                        ) : (
                                                            <p style={{ fontSize: 'var(--text-sm)', color: 'var(--text-tertiary)' }}>No matched skills were detected.</p>
                                                        )}
                                                    </div>
                                                </div>

                                                {selectedItem.coverLetter && (
                                                    <div>
                                                        <h4 className="small-title">Cover Letter</h4>
                                                        <div style={{ padding: 'var(--space-4)', background: 'var(--surface-2)', borderRadius: 'var(--radius-lg)', fontSize: 'var(--text-sm)', lineHeight: 1.7 }}>
                                                            {selectedItem.coverLetter}
                                                        </div>
                                                    </div>
                                                )}
                                            </>
                                        ) : (
                                            <>
                                                <div style={{ marginBottom: 'var(--space-4)' }}>
                                                    <h4 className="small-title">Original Outreach</h4>
                                                    <div style={{ padding: 'var(--space-4)', background: 'var(--surface-2)', borderRadius: 'var(--radius-lg)', fontSize: 'var(--text-sm)', lineHeight: 1.7 }}>
                                                        {selectedItem.message}
                                                    </div>
                                                </div>

                                                <div style={{ padding: 'var(--space-4)', borderRadius: 'var(--radius-lg)', background: selectedItem.status === 'interested' ? 'rgba(16,185,129,0.1)' : 'var(--surface-2)' }}>
                                                    <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)', marginBottom: '8px' }}>
                                                        {selectedItem.status === 'interested' ? <ThumbsUp size={16} style={{ color: 'var(--accent-500)' }} /> : selectedItem.status === 'declined' ? <ThumbsDown size={16} style={{ color: 'var(--warning-500)' }} /> : <CheckCircle size={16} style={{ color: 'var(--primary-500)' }} />}
                                                        <strong>{selectedItem.status === 'interested' ? 'Candidate is interested' : selectedItem.status === 'declined' ? 'Candidate declined' : 'Candidate viewed your outreach'}</strong>
                                                    </div>
                                                    <p style={{ fontSize: 'var(--text-sm)', color: 'var(--text-secondary)' }}>
                                                        {selectedItem.candidateResponse || 'No custom message was sent with the response.'}
                                                    </p>
                                                </div>
                                            </>
                                        )}
                                    </div>
                                );
                            })()
                        ) : (
                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%', color: 'var(--text-tertiary)' }}>
                                Select an inbox item to view details.
                            </div>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
}

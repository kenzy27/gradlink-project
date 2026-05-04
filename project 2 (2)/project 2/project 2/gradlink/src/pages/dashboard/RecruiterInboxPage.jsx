import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
    Inbox, Mail, MailOpen, CheckCircle, XCircle,
    Briefcase, Building2, MapPin, Clock, Loader,
    Bot, ArrowRight, Send, ThumbsUp, ThumbsDown,
    Sparkles
} from 'lucide-react';
import { useApp } from '../../context/AppContext.jsx';
import './DashboardPages.css';

export default function RecruiterInboxPage() {
    const { api, addToast } = useApp();
    const navigate = useNavigate();
    const [messages, setMessages] = useState([]);
    const [loading, setLoading] = useState(true);
    const [selectedMsg, setSelectedMsg] = useState(null);
    const [responding, setResponding] = useState(false);

    useEffect(() => {
        fetchInbox();
    }, []);

    const fetchInbox = async () => {
        try {
            const data = await api.getRecruiterInbox();
            if (data.success) {
                setMessages(data.messages);
            }
        } catch (err) {
            addToast('Failed to load inbox', 'error');
        } finally {
            setLoading(false);
        }
    };

    const handleOpen = async (msg) => {
        setSelectedMsg(msg);
        if (msg.status === 'sent') {
            try {
                await api.markOutreachRead(msg._id);
                setMessages(prev => prev.map(m =>
                    m._id === msg._id ? { ...m, status: 'read' } : m
                ));
            } catch { /* ignore */ }
        }
    };

    const handleRespond = async (response) => {
        if (!selectedMsg) return;
        setResponding(true);
        try {
            const data = await api.respondToOutreach(selectedMsg._id, response);
            if (data.success) {
                setMessages(prev => prev.map(m =>
                    m._id === selectedMsg._id ? { ...m, status: response } : m
                ));
                setSelectedMsg(prev => ({ ...prev, status: response }));
                addToast(
                    response === 'interested'
                        ? '🎉 Great! The recruiter will be notified of your interest.'
                        : 'Response recorded. The recruiter has been notified.',
                    response === 'interested' ? 'success' : 'info'
                );
            }
        } catch (err) {
            addToast('Failed to send response', 'error');
        } finally {
            setResponding(false);
        }
    };

    const timeAgo = (dateStr) => {
        const diff = Date.now() - new Date(dateStr).getTime();
        const hours = Math.floor(diff / (1000 * 60 * 60));
        if (hours < 1) return 'Just now';
        if (hours < 24) return `${hours}h ago`;
        const days = Math.floor(hours / 24);
        if (days === 1) return 'Yesterday';
        if (days < 7) return `${days}d ago`;
        return `${Math.floor(days / 7)}w ago`;
    };

    const statusIcon = (status) => {
        switch (status) {
            case 'sent': return <Mail size={16} style={{ color: 'var(--primary-500)' }} />;
            case 'read': return <MailOpen size={16} style={{ color: 'var(--warning-500)' }} />;
            case 'interested': return <ThumbsUp size={16} style={{ color: 'var(--accent-500)' }} />;
            case 'declined': return <ThumbsDown size={16} style={{ color: 'var(--text-tertiary)' }} />;
            default: return <Mail size={16} />;
        }
    };

    const unreadCount = messages.filter(m => m.status === 'sent').length;

    if (loading) {
        return (
            <div className="analyzing-state">
                <Loader size={40} className="spin" style={{ color: 'var(--primary-500)' }} />
                <p>Loading your inbox...</p>
            </div>
        );
    }

    return (
        <div className="page-inbox">
            <motion.div
                className="page-header"
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
            >
                <div>
                    <h1 className="page-title">
                        <Bot size={28} style={{ color: 'var(--primary-500)', marginRight: 'var(--space-2)' }} />
                        Recruiter <span className="text-gradient">Inbox</span>
                        {unreadCount > 0 && (
                            <span style={{
                                marginLeft: 'var(--space-3)',
                                fontSize: 'var(--text-sm)',
                                background: 'var(--primary-500)',
                                color: '#fff',
                                padding: '2px 10px',
                                borderRadius: 'var(--radius-full)',
                                fontWeight: 700,
                            }}>
                                {unreadCount} new
                            </span>
                        )}
                    </h1>
                    <p className="page-subtitle">
                        Companies are reaching out to you based on your verified skills and interview scores
                    </p>
                </div>
            </motion.div>

            {messages.length === 0 ? (
                <motion.div
                    className="empty-state-card"
                    initial={{ opacity: 0, y: 15 }}
                    animate={{ opacity: 1, y: 0 }}
                >
                    <div className="empty-state-icon">
                        <Inbox size={40} />
                    </div>
                    <h3>No Messages Yet</h3>
                    <p>
                        When recruiters scout candidates using AI, matched candidates receive personalized
                        outreach messages here. Keep your CV updated and ace the practical interviews to
                        get noticed!
                    </p>
                    <button className="btn btn-primary" onClick={() => navigate('/dashboard/cv-analysis')}>
                        <Sparkles size={16} /> Improve Your Profile
                    </button>
                </motion.div>
            ) : (
                <div style={{ display: 'flex', gap: 'var(--space-5)', minHeight: 500 }}>
                    {/* Message List */}
                    <motion.div
                        initial={{ opacity: 0, x: -10 }}
                        animate={{ opacity: 1, x: 0 }}
                        style={{
                            flex: '0 0 380px',
                            display: 'flex',
                            flexDirection: 'column',
                            gap: 'var(--space-2)',
                            maxHeight: '70vh',
                            overflowY: 'auto',
                        }}
                    >
                        {messages.map((msg) => (
                            <div
                                key={msg._id}
                                onClick={() => handleOpen(msg)}
                                style={{
                                    padding: 'var(--space-4)',
                                    background: selectedMsg?._id === msg._id ? 'var(--surface-2)' : 'var(--surface-1)',
                                    border: `1px solid ${selectedMsg?._id === msg._id ? 'var(--primary-500)' : 'var(--border-primary)'}`,
                                    borderRadius: 'var(--radius-lg)',
                                    cursor: 'pointer',
                                    transition: 'all 0.15s ease',
                                    position: 'relative',
                                }}
                            >
                                {msg.status === 'sent' && (
                                    <div style={{
                                        width: 8, height: 8, borderRadius: '50%',
                                        background: 'var(--primary-500)',
                                        position: 'absolute', top: 12, right: 12,
                                    }} />
                                )}
                                <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)', marginBottom: 'var(--space-2)' }}>
                                    {statusIcon(msg.status)}
                                    <strong style={{
                                        fontSize: 'var(--text-sm)',
                                        fontWeight: msg.status === 'sent' ? 700 : 500,
                                    }}>
                                        {msg.job?.companyName || msg.recruiter?.companyName || 'A Company'}
                                    </strong>
                                </div>
                                <div style={{
                                    fontSize: 'var(--text-sm)',
                                    fontWeight: msg.status === 'sent' ? 600 : 400,
                                    marginBottom: 'var(--space-1)',
                                }}>
                                    {msg.job?.title || 'Job Opportunity'}
                                </div>
                                <div style={{
                                    fontSize: 'var(--text-xs)',
                                    color: 'var(--text-tertiary)',
                                    overflow: 'hidden',
                                    textOverflow: 'ellipsis',
                                    whiteSpace: 'nowrap',
                                }}>
                                    {msg.message?.substring(0, 80)}...
                                </div>
                                <div style={{
                                    fontSize: '11px',
                                    color: 'var(--text-tertiary)',
                                    marginTop: 'var(--space-2)',
                                }}>
                                    {timeAgo(msg.createdAt)}
                                </div>
                            </div>
                        ))}
                    </motion.div>

                    {/* Message Detail */}
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        style={{
                            flex: 1,
                            background: 'var(--surface-1)',
                            borderRadius: 'var(--radius-xl)',
                            border: '1px solid var(--border-primary)',
                            padding: 'var(--space-6)',
                            minHeight: 400,
                        }}
                    >
                        {selectedMsg ? (
                            <div>
                                <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-3)', marginBottom: 'var(--space-4)' }}>
                                    <div style={{
                                        width: 48, height: 48, borderRadius: 'var(--radius-lg)',
                                        background: 'linear-gradient(135deg, var(--primary-500), var(--accent-500))',
                                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                                        color: '#fff', fontWeight: 700, fontSize: 'var(--text-lg)',
                                    }}>
                                        {(selectedMsg.job?.companyName || 'C')[0].toUpperCase()}
                                    </div>
                                    <div>
                                        <h2 style={{ fontSize: 'var(--text-base)', fontWeight: 700 }}>
                                            {selectedMsg.job?.companyName || 'Company'}
                                        </h2>
                                        <div style={{ display: 'flex', gap: 'var(--space-3)', fontSize: 'var(--text-xs)', color: 'var(--text-tertiary)' }}>
                                            <span><Briefcase size={12} /> {selectedMsg.job?.title}</span>
                                            {selectedMsg.job?.location && <span><MapPin size={12} /> {selectedMsg.job?.location}</span>}
                                        </div>
                                    </div>
                                </div>

                                <div style={{
                                    padding: 'var(--space-5)',
                                    background: 'var(--surface-2)',
                                    borderRadius: 'var(--radius-lg)',
                                    marginBottom: 'var(--space-5)',
                                    fontSize: 'var(--text-sm)',
                                    lineHeight: 1.8,
                                    whiteSpace: 'pre-wrap',
                                    color: 'var(--text-primary)',
                                }}>
                                    {selectedMsg.message}
                                </div>

                                <div style={{
                                    display: 'flex', alignItems: 'center', gap: 'var(--space-2)',
                                    fontSize: 'var(--text-xs)', color: 'var(--text-tertiary)',
                                    marginBottom: 'var(--space-5)',
                                }}>
                                    <Bot size={14} />
                                    <span>This message was generated by GradLink's AI Recruiter Agent based on your verified profile</span>
                                </div>

                                {/* Response Buttons */}
                                {(selectedMsg.status === 'sent' || selectedMsg.status === 'read') ? (
                                    <div style={{ display: 'flex', gap: 'var(--space-3)' }}>
                                        <button
                                            className="btn btn-primary"
                                            style={{ flex: 1 }}
                                            onClick={() => handleRespond('interested')}
                                            disabled={responding}
                                        >
                                            {responding ? <Loader size={16} className="spin" /> : <ThumbsUp size={16} />}
                                            I'm Interested
                                        </button>
                                        <button
                                            className="btn btn-ghost"
                                            style={{ flex: 1 }}
                                            onClick={() => handleRespond('declined')}
                                            disabled={responding}
                                        >
                                            <ThumbsDown size={16} /> Not Now
                                        </button>
                                    </div>
                                ) : selectedMsg.status === 'interested' ? (
                                    <div style={{
                                        textAlign: 'center', padding: 'var(--space-4)',
                                        background: 'rgba(16,185,129,0.1)', borderRadius: 'var(--radius-lg)',
                                        border: '1px solid rgba(16,185,129,0.3)',
                                    }}>
                                        <CheckCircle size={24} style={{ color: 'var(--accent-500)', marginBottom: 'var(--space-2)' }} />
                                        <p style={{ fontSize: 'var(--text-sm)', fontWeight: 600, color: 'var(--accent-500)' }}>
                                            You expressed interest! The recruiter has been notified.
                                        </p>
                                    </div>
                                ) : (
                                    <div style={{
                                        textAlign: 'center', padding: 'var(--space-4)',
                                        background: 'var(--surface-2)', borderRadius: 'var(--radius-lg)',
                                    }}>
                                        <p style={{ fontSize: 'var(--text-sm)', color: 'var(--text-tertiary)' }}>
                                            You declined this opportunity.
                                        </p>
                                    </div>
                                )}
                            </div>
                        ) : (
                            <div style={{
                                display: 'flex', flexDirection: 'column', alignItems: 'center',
                                justifyContent: 'center', height: '100%', color: 'var(--text-tertiary)',
                                gap: 'var(--space-3)',
                            }}>
                                <Mail size={40} style={{ opacity: 0.3 }} />
                                <p>Select a message to read</p>
                            </div>
                        )}
                    </motion.div>
                </div>
            )}
        </div>
    );
}

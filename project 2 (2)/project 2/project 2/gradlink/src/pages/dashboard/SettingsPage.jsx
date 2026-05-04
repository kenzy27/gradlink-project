import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import {
    User, Palette, Bell, CreditCard, Shield, Moon, Sun,
    Save, Trash2, Key, Loader, Briefcase, ArrowRight
} from 'lucide-react';
import { useApp } from '../../context/AppContext.jsx';
import { useNavigate } from 'react-router-dom';
import './DashboardPages.css';

const STRONG_PASSWORD_REGEX = /^(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,}$/;
const STRONG_PASSWORD_MESSAGE = 'Password must contain at least 8 characters, a capital letter, a special symbol and a number';

const SECURITY_QUESTION_OPTIONS = [
    "What's your favorite color?",
    "What's your favorite food?",
    'What city were you born in?',
    "What's your favorite teacher's name?",
    "What's your favorite movie?",
    "What's your dream job?",
];

export default function SettingsPage() {
    const { state, dispatch, addToast, api, logoutUser, SUBSCRIPTION_TIERS, CAREER_TRACKS } = useApp();
    const navigate = useNavigate();
    const [saving, setSaving] = useState(false);
    const [passwordForm, setPasswordForm] = useState({ current: '', new: '' });
    const [careerTrackId, setCareerTrackId] = useState(state.selectedCareerTrack?.id || state.user?.selectedCareerTrack || '');
    const [manualSkillsText, setManualSkillsText] = useState((state.userSkills || []).join(', '));
    const [securityQuestionsForm, setSecurityQuestionsForm] = useState([
        { question: SECURITY_QUESTION_OPTIONS[0], answer: '' },
        { question: SECURITY_QUESTION_OPTIONS[1], answer: '' },
    ]);

    const user = state.user || {};
    const isCandidate = user.role !== 'recruiter' && !['admin', 'super_admin'].includes(user.role);

    useEffect(() => {
        setCareerTrackId(state.selectedCareerTrack?.id || state.user?.selectedCareerTrack || '');
    }, [state.selectedCareerTrack?.id, state.user?.selectedCareerTrack]);

    useEffect(() => {
        setManualSkillsText((state.userSkills || []).join(', '));
    }, [state.userSkills]);

    const handleThemeToggle = async () => {
        const newTheme = state.theme === 'dark' ? 'light' : 'dark';
        dispatch({ type: 'SET_THEME', payload: newTheme });
        try {
            await api.updateTheme(newTheme);
        } catch { }
    };

    const handleNotificationToggle = async (key) => {
        const updates = {};
        if (key === 'email') {
            updates.emailNotifications = !user.settings?.emailNotifications;
        } else if (key === 'weekly') {
            updates.weeklyReport = !user.settings?.weeklyReport;
        }
        try {
            await api.updateNotifications(updates);
            dispatch({ type: 'UPDATE_USER', payload: { settings: { ...user.settings, ...updates } } });
            addToast('Notifications updated', 'success');
        } catch {
            addToast('Failed to update notifications', 'error');
        }
    };

    const handleSubscriptionChange = async (tier) => {
        try {
            await api.updateSubscription(tier);
            dispatch({ type: 'SET_SUBSCRIPTION', payload: tier });
            addToast(`Subscription updated to ${SUBSCRIPTION_TIERS[tier].name}`, 'success');
        } catch {
            addToast('Failed to update subscription', 'error');
        }
    };

    const handlePasswordChange = async () => {
        if (!passwordForm.current || !passwordForm.new) {
            addToast('Please fill both password fields', 'error');
            return;
        }
        if (!STRONG_PASSWORD_REGEX.test(passwordForm.new)) {
            addToast(STRONG_PASSWORD_MESSAGE, 'error');
            return;
        }
        setSaving(true);
        try {
            await api.changePassword(passwordForm.current, passwordForm.new);
            addToast('Password changed successfully', 'success');
            setPasswordForm({ current: '', new: '' });
        } catch (err) {
            addToast(err.message || 'Failed to change password', 'error');
        }
        setSaving(false);
    };

    const handleCareerTrackSave = async () => {
        if (!careerTrackId) {
            addToast('Please choose a career track first', 'error');
            return;
        }

        setSaving(true);
        try {
            const data = await api.updateCareerTrack(careerTrackId);
            dispatch({ type: 'SELECT_CAREER_TRACK', payload: careerTrackId });
            if (data?.user) {
                dispatch({ type: 'UPDATE_USER', payload: data.user });
            }
            addToast('Career track updated successfully', 'success');
        } catch (error) {
            addToast(error.message || 'Failed to update career track', 'error');
        }
        setSaving(false);
    };

    const handleManualSkillsSave = async () => {
        const manualSkills = manualSkillsText
            .split(',')
            .map((skill) => skill.trim())
            .filter(Boolean);

        setSaving(true);
        try {
            const data = await api.updateProfile({ manualSkills });
            if (data?.user) {
                dispatch({ type: 'UPDATE_USER', payload: data.user });
            }
            addToast('Skills updated successfully', 'success');
        } catch (error) {
            addToast(error.message || 'Failed to update skills', 'error');
        }
        setSaving(false);
    };

    const handleDeleteAccount = async () => {
        if (!confirm('Are you sure you want to delete your account? This cannot be undone.')) return;
        try {
            await api.deleteAccount();
            dispatch({ type: 'LOGOUT' });
            navigate('/');
            addToast('Account deleted', 'info');
        } catch {
            addToast('Failed to delete account', 'error');
        }
    };

    const handleRecoveryQuestionsSave = async () => {
        const normalizedQuestions = securityQuestionsForm.map((item) => ({
            question: item.question,
            answer: item.answer.trim(),
        }));

        if (normalizedQuestions.some((item) => !item.answer)) {
            addToast('Please answer both recovery questions', 'error');
            return;
        }
        if (new Set(normalizedQuestions.map((item) => item.question)).size !== normalizedQuestions.length) {
            addToast('Please choose two different recovery questions', 'error');
            return;
        }

        setSaving(true);
        try {
            const data = await api.updateProfile({ securityQuestions: normalizedQuestions });
            if (data?.user) {
                dispatch({ type: 'UPDATE_USER', payload: data.user });
            }
            setSecurityQuestionsForm((prev) => prev.map((item) => ({ ...item, answer: '' })));
            addToast('Recovery questions updated successfully', 'success');
        } catch (error) {
            addToast(error.message || 'Failed to save recovery questions', 'error');
        }
        setSaving(false);
    };

    return (
        <div className="page-settings">
            <motion.div className="page-header" initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }}>
                <h1 className="page-title">Settings</h1>
                <p className="page-subtitle">Manage your account and preferences</p>
            </motion.div>

            <motion.div className="settings-card" initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 }}>
                <div className="settings-card-header">
                    <User size={20} />
                    <h3>Profile</h3>
                </div>
                <div className="settings-card-body">
                    <div className="settings-row">
                        <span>Name</span>
                        <span className="settings-value">{user.name || '-'}</span>
                    </div>
                    <div className="settings-row">
                        <span>Email</span>
                        <span className="settings-value">{user.email || '-'}</span>
                    </div>
                    {isCandidate && (
                        <div className="settings-row">
                            <span>Career Track</span>
                            <span className="settings-value">{state.selectedCareerTrack?.title || 'Not selected'}</span>
                        </div>
                    )}
                    <div className="settings-row">
                        <span>Level</span>
                        <span className="settings-value">{state.level} ({state.xp} XP)</span>
                    </div>
                </div>
            </motion.div>

            {isCandidate && (
                <motion.div className="settings-card" initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.075 }}>
                    <div className="settings-card-header">
                        <Briefcase size={20} />
                        <h3>Career Track Setup</h3>
                    </div>
                    <div className="settings-card-body">
                        <p className="form-hint" style={{ marginBottom: 16 }}>
                            GradLink uses your career track for CV analysis, skill gaps, learning paths, and job matching. If the app says "choose career track first," set it here.
                        </p>
                        <div className="settings-row" style={{ flexDirection: 'column', alignItems: 'stretch', gap: 12 }}>
                            <label className="form-label">Selected Career Track</label>
                            <select
                                className="input-field"
                                value={careerTrackId}
                                onChange={(e) => setCareerTrackId(e.target.value)}
                            >
                                <option value="">Choose a career track</option>
                                {Object.values(CAREER_TRACKS).map((track) => (
                                    <option key={track.id} value={track.id}>
                                        {track.title}
                                    </option>
                                ))}
                            </select>
                        </div>
                        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginTop: 16 }}>
                            <button className="btn btn-primary" onClick={handleCareerTrackSave} disabled={saving || !careerTrackId}>
                                {saving ? <Loader size={16} className="spin" /> : <Save size={16} />}
                                Save Career Track
                            </button>
                            <button className="btn btn-secondary" onClick={() => navigate('/onboarding')}>
                                Review in Onboarding <ArrowRight size={16} />
                            </button>
                        </div>
                    </div>
                </motion.div>
            )}

            {isCandidate && (
                <motion.div className="settings-card" initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.09 }}>
                    <div className="settings-card-header">
                        <Briefcase size={20} />
                        <h3>Skills Profile</h3>
                    </div>
                    <div className="settings-card-body">
                        <p className="form-hint" style={{ marginBottom: 16 }}>
                            Add or edit your skills manually here. These skills are used when you apply for jobs and when you do not have a recent CV analysis yet.
                        </p>
                        <textarea
                            className="input-field"
                            rows={4}
                            value={manualSkillsText}
                            onChange={(e) => setManualSkillsText(e.target.value)}
                            placeholder="React, Node.js, MongoDB, REST APIs..."
                        />
                        <div style={{ marginTop: 16 }}>
                            <button className="btn btn-primary" onClick={handleManualSkillsSave} disabled={saving}>
                                {saving ? <Loader size={16} className="spin" /> : <Save size={16} />}
                                Save Skills
                            </button>
                        </div>
                    </div>
                </motion.div>
            )}

            <motion.div className="settings-card" initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}>
                <div className="settings-card-header">
                    <Palette size={20} />
                    <h3>Appearance</h3>
                </div>
                <div className="settings-card-body">
                    <div className="settings-row">
                        <span>Theme</span>
                        <button className={`theme-toggle-animated ${state.theme}`} onClick={handleThemeToggle}>
                            <div className="theme-toggle-stars">
                                <div className="theme-toggle-star" />
                                <div className="theme-toggle-star" />
                                <div className="theme-toggle-star" />
                            </div>
                            <div className="theme-toggle-thumb">
                                {state.theme === 'dark' ? <Moon size={14} /> : <Sun size={14} />}
                            </div>
                        </button>
                    </div>
                </div>
            </motion.div>

            <motion.div className="settings-card" initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 }}>
                <div className="settings-card-header">
                    <Bell size={20} />
                    <h3>Notifications</h3>
                </div>
                <div className="settings-card-body">
                    <div className="settings-row">
                        <span>Email Notifications</span>
                        <label className="toggle-switch">
                            <input type="checkbox" checked={user.settings?.emailNotifications ?? true} onChange={() => handleNotificationToggle('email')} />
                            <span className="toggle-slider" />
                        </label>
                    </div>
                    <div className="settings-row">
                        <span>Weekly Reports</span>
                        <label className="toggle-switch">
                            <input type="checkbox" checked={user.settings?.weeklyReport ?? true} onChange={() => handleNotificationToggle('weekly')} />
                            <span className="toggle-slider" />
                        </label>
                    </div>
                </div>
            </motion.div>

            <motion.div className="settings-card" initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }}>
                <div className="settings-card-header">
                    <CreditCard size={20} />
                    <h3>Subscription</h3>
                </div>
                <div className="settings-card-body">
                    <div className="subscription-options">
                        {Object.values(SUBSCRIPTION_TIERS).map((tier) => (
                            <div
                                key={tier.id}
                                className={`subscription-option ${state.subscription?.id === tier.id ? 'active' : ''}`}
                                onClick={() => handleSubscriptionChange(tier.id)}
                            >
                                <div className="subscription-option-name">{tier.name}</div>
                                <div className="subscription-option-price">
                                    ${tier.price}<span>/{tier.period}</span>
                                </div>
                                {tier.popular && <span className="badge badge-primary" style={{ fontSize: '0.65rem' }}>Popular</span>}
                            </div>
                        ))}
                    </div>
                </div>
            </motion.div>

            <motion.div className="settings-card" initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.25 }}>
                <div className="settings-card-header">
                    <Shield size={20} />
                    <h3>Security</h3>
                </div>
                <div className="settings-card-body">
                    <div className="settings-row" style={{ flexDirection: 'column', alignItems: 'stretch', gap: 12 }}>
                        <div style={{ display: 'flex', gap: 8 }}>
                            <input
                                type="password"
                                placeholder="Current password"
                                value={passwordForm.current}
                                onChange={(e) => setPasswordForm((prev) => ({ ...prev, current: e.target.value }))}
                                className="input"
                                style={{ flex: 1 }}
                            />
                            <input
                                type="password"
                                placeholder="New password"
                                value={passwordForm.new}
                                onChange={(e) => setPasswordForm((prev) => ({ ...prev, new: e.target.value }))}
                                className="input"
                                style={{ flex: 1 }}
                            />
                            <button className="btn btn-primary" onClick={handlePasswordChange} disabled={saving}>
                                {saving ? <Loader size={16} className="spin" /> : <Key size={16} />}
                                Change
                            </button>
                        </div>
                    </div>
                    <div className="settings-row" style={{ marginTop: 16, paddingTop: 16, borderTop: '1px solid var(--border-light)' }}>
                        <span>Password Recovery Questions</span>
                        <span className="settings-value">{user.hasRecoveryQuestions ? 'Configured' : 'Not set yet'}</span>
                    </div>
                    <div className="settings-row" style={{ flexDirection: 'column', alignItems: 'stretch', gap: 12, marginTop: 16 }}>
                        {securityQuestionsForm.map((item, index) => (
                            <div key={`security-question-${index}`} style={{ display: 'grid', gap: 8 }}>
                                <select
                                    className="input-field"
                                    value={item.question}
                                    onChange={(e) => {
                                        const next = [...securityQuestionsForm];
                                        next[index] = { ...next[index], question: e.target.value };
                                        setSecurityQuestionsForm(next);
                                    }}
                                >
                                    {SECURITY_QUESTION_OPTIONS.map((question) => (
                                        <option key={question} value={question}>{question}</option>
                                    ))}
                                </select>
                                <input
                                    type="text"
                                    placeholder="Your answer"
                                    value={item.answer}
                                    onChange={(e) => {
                                        const next = [...securityQuestionsForm];
                                        next[index] = { ...next[index], answer: e.target.value };
                                        setSecurityQuestionsForm(next);
                                    }}
                                    className="input"
                                />
                            </div>
                        ))}
                        <button className="btn btn-secondary" onClick={handleRecoveryQuestionsSave} disabled={saving}>
                            {saving ? <Loader size={16} className="spin" /> : <Shield size={16} />}
                            Save Recovery Questions
                        </button>
                    </div>
                    <div className="settings-row" style={{ marginTop: 16, paddingTop: 16, borderTop: '1px solid var(--border-light)' }}>
                        <span style={{ color: 'var(--error-500)' }}>Delete Account</span>
                        <button className="btn btn-ghost" style={{ color: 'var(--error-500)' }} onClick={handleDeleteAccount}>
                            <Trash2 size={16} /> Delete
                        </button>
                    </div>
                </div>
            </motion.div>

            <div style={{ textAlign: 'center', marginTop: 32 }}>
                <button className="btn btn-secondary btn-lg" onClick={async () => {
                    await logoutUser();
                    navigate('/');
                }}>
                    Sign Out
                </button>
            </div>
        </div>
    );
}

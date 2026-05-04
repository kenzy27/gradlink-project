import { useState } from 'react';
import { motion } from 'framer-motion';
import { Building2, Save, Bell, Palette, Shield, Loader, Sun, Moon, SlidersHorizontal } from 'lucide-react';
import { useApp } from '../../context/AppContext.jsx';
import '../dashboard/DashboardPages.css';

const SECURITY_QUESTION_OPTIONS = [
    "What's your favorite color?",
    "What's your favorite food?",
    'What city were you born in?',
    "What's your favorite teacher's name?",
    "What's your favorite movie?",
    "What's your dream job?",
];

export default function RecruiterSettingsPage() {
    const { state, dispatch, api, addToast } = useApp();
    const user = state.user || {};
    const [saving, setSaving] = useState(false);
    const [form, setForm] = useState({
        name: user.name || '',
        email: user.email || '',
        companyName: user.companyName || '',
        recruiterAtsStrictness: user.settings?.recruiterAtsStrictness || 'balanced',
    });
    const [securityQuestionsForm, setSecurityQuestionsForm] = useState([
        { question: SECURITY_QUESTION_OPTIONS[0], answer: '' },
        { question: SECURITY_QUESTION_OPTIONS[1], answer: '' },
    ]);

    const handleThemeToggle = async () => {
        const newTheme = state.theme === 'dark' ? 'light' : 'dark';
        dispatch({ type: 'SET_THEME', payload: newTheme });
        try {
            await api.updateTheme(newTheme);
        } catch {
            addToast('Failed to update theme', 'error');
        }
    };

    const handleNotificationToggle = async (key) => {
        const updates = key === 'email'
            ? { emailNotifications: !user.settings?.emailNotifications }
            : { weeklyReport: !user.settings?.weeklyReport };
        try {
            await api.updateNotifications(updates);
            dispatch({ type: 'UPDATE_USER', payload: { settings: { ...user.settings, ...updates } } });
            addToast('Notification settings updated', 'success');
        } catch {
            addToast('Failed to update notifications', 'error');
        }
    };

    const handleSaveProfile = async () => {
        setSaving(true);
        try {
            const data = await api.updateProfile(form);
            if (data?.user) {
                dispatch({ type: 'UPDATE_USER', payload: data.user });
            }
            addToast('Recruiter settings saved', 'success');
        } catch (error) {
            addToast(error.message || 'Failed to save recruiter settings', 'error');
        }
        setSaving(false);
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
            addToast('Recovery questions updated', 'success');
        } catch (error) {
            addToast(error.message || 'Failed to save recovery questions', 'error');
        }
        setSaving(false);
    };

    return (
        <div className="page-settings">
            <motion.div className="page-header" initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }}>
                <h1 className="page-title">Recruiter Settings</h1>
                <p className="page-subtitle">Manage your recruiter profile, alerts, and ATS matching behavior</p>
            </motion.div>

            <motion.div className="settings-card" initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }}>
                <div className="settings-card-header">
                    <Building2 size={20} />
                    <h3>Recruiter Profile</h3>
                </div>
                <div className="settings-card-body" style={{ display: 'grid', gap: 16 }}>
                    <input className="input-field" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Your name" />
                    <input className="input-field" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="Work email" />
                    <input className="input-field" value={form.companyName} onChange={(e) => setForm({ ...form, companyName: e.target.value })} placeholder="Company name" />
                </div>
            </motion.div>

            <motion.div className="settings-card" initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 }}>
                <div className="settings-card-header">
                    <SlidersHorizontal size={20} />
                    <h3>ATS Strictness</h3>
                </div>
                <div className="settings-card-body">
                    <p className="form-hint" style={{ marginBottom: 16 }}>
                        Control how strictly GradLink matches applicant skills to your job requirements.
                    </p>
                    <select
                        className="input-field"
                        value={form.recruiterAtsStrictness}
                        onChange={(e) => setForm({ ...form, recruiterAtsStrictness: e.target.value })}
                    >
                        <option value="flexible">Flexible</option>
                        <option value="balanced">Balanced</option>
                        <option value="strict">Strict</option>
                    </select>
                </div>
            </motion.div>

            <motion.div className="settings-card" initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}>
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

            <motion.div className="settings-card" initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 }}>
                <div className="settings-card-header">
                    <Shield size={20} />
                    <h3>Password Recovery</h3>
                </div>
                <div className="settings-card-body" style={{ display: 'grid', gap: 12 }}>
                    <p className="form-hint">
                        Save two recovery questions now so you can reset your password later if you lose access.
                    </p>
                    <div className="settings-row">
                        <span>Status</span>
                        <span className="settings-value">{user.hasRecoveryQuestions ? 'Configured' : 'Not set yet'}</span>
                    </div>
                    {securityQuestionsForm.map((item, index) => (
                        <div key={`recruiter-security-${index}`} style={{ display: 'grid', gap: 8 }}>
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
                                className="input-field"
                                value={item.answer}
                                onChange={(e) => {
                                    const next = [...securityQuestionsForm];
                                    next[index] = { ...next[index], answer: e.target.value };
                                    setSecurityQuestionsForm(next);
                                }}
                                placeholder="Your answer"
                            />
                        </div>
                    ))}
                    <div>
                        <button className="btn btn-secondary" onClick={handleRecoveryQuestionsSave} disabled={saving}>
                            {saving ? <Loader size={16} className="spin" /> : <Shield size={16} />}
                            Save Recovery Questions
                        </button>
                    </div>
                </div>
            </motion.div>

            <motion.div className="settings-card" initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }}>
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

            <div style={{ marginTop: 24 }}>
                <button className="btn btn-primary btn-lg" onClick={handleSaveProfile} disabled={saving}>
                    {saving ? <Loader size={16} className="spin" /> : <Save size={16} />}
                    Save Settings
                </button>
            </div>
        </div>
    );
}

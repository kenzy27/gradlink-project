import { useState } from 'react';
import { motion } from 'framer-motion';
import { User, Palette, Bell, CreditCard, Shield, Moon, Sun, Save, Trash2, Key, Loader } from 'lucide-react';
import { useApp } from '../../context/AppContext.jsx';
import { useNavigate } from 'react-router-dom';
import './DashboardPages.css';

export default function SettingsPage() {
    const { state, dispatch, addToast, api, logoutUser, SUBSCRIPTION_TIERS } = useApp();
    const navigate = useNavigate();
    const [saving, setSaving] = useState(false);
    const [passwordForm, setPasswordForm] = useState({ current: '', new: '' });

    const user = state.user || {};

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
        if (passwordForm.new.length < 6) {
            addToast('New password must be at least 6 characters', 'error');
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

    return (
        <div className="page-settings">
            <motion.div className="page-header" initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }}>
                <h1 className="page-title">Settings</h1>
                <p className="page-subtitle">Manage your account and preferences</p>
            </motion.div>

            {/* Profile */}
            <motion.div className="settings-card" initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 }}>
                <div className="settings-card-header">
                    <User size={20} />
                    <h3>Profile</h3>
                </div>
                <div className="settings-card-body">
                    <div className="settings-row">
                        <span>Name</span>
                        <span className="settings-value">{user.name || '—'}</span>
                    </div>
                    <div className="settings-row">
                        <span>Email</span>
                        <span className="settings-value">{user.email || '—'}</span>
                    </div>
                    <div className="settings-row">
                        <span>Career Track</span>
                        <span className="settings-value">{state.selectedCareerTrack?.title || 'Not selected'}</span>
                    </div>
                    <div className="settings-row">
                        <span>Level</span>
                        <span className="settings-value">{state.level} ({state.xp} XP)</span>
                    </div>
                </div>
            </motion.div>

            {/* Appearance */}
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

            {/* Notifications */}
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

            {/* Subscription */}
            <motion.div className="settings-card" initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }}>
                <div className="settings-card-header">
                    <CreditCard size={20} />
                    <h3>Subscription</h3>
                </div>
                <div className="settings-card-body">
                    <div className="subscription-options">
                        {Object.values(SUBSCRIPTION_TIERS).map(tier => (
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

            {/* Security */}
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
                                onChange={e => setPasswordForm(p => ({ ...p, current: e.target.value }))}
                                className="input"
                                style={{ flex: 1 }}
                            />
                            <input
                                type="password"
                                placeholder="New password"
                                value={passwordForm.new}
                                onChange={e => setPasswordForm(p => ({ ...p, new: e.target.value }))}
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
                        <span style={{ color: 'var(--error-500)' }}>Delete Account</span>
                        <button className="btn btn-ghost" style={{ color: 'var(--error-500)' }} onClick={handleDeleteAccount}>
                            <Trash2 size={16} /> Delete
                        </button>
                    </div>
                </div>
            </motion.div>

            {/* Logout */}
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

import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Sparkles, Eye, EyeOff, Mail, Lock, User, ArrowRight, Loader, Building2, GraduationCap } from 'lucide-react';
import { useApp } from '../context/AppContext.jsx';
import './AuthPage.css';

export default function AuthPage() {
    const { loginUser, registerUser, addToast } = useApp();
    const navigate = useNavigate();
    const [isLogin, setIsLogin] = useState(true);
    const [showPassword, setShowPassword] = useState(false);
    const [loading, setLoading] = useState(false);
    const [role, setRole] = useState('user');
    const [form, setForm] = useState({ name: '', email: '', password: '', companyName: '' });

    const handleSubmit = async (e) => {
        e.preventDefault();
        setLoading(true);

        try {
            let data;
            if (isLogin) {
                data = await loginUser(form.email, form.password);
            } else {
                if (!form.name.trim()) {
                    addToast('Please enter your name', 'error');
                    setLoading(false);
                    return;
                }
                data = await registerUser(form.name, form.email, form.password, role, form.companyName);
            }

            if (data.success) {
                addToast(isLogin ? 'Welcome back! 🎉' : 'Account created! 🚀', 'success');
                if (['admin', 'super_admin'].includes(data.user.role)) {
                    navigate('/admin');
                } else if (data.user.role === 'recruiter') {
                    navigate('/recruiter');
                } else if (!data.user.onboardingComplete) {
                    navigate('/onboarding');
                } else {
                    navigate('/dashboard');
                }
            }
        } catch (error) {
            addToast(error.message || 'Authentication failed', 'error');
        }

        setLoading(false);
    };

    return (
        <div className="auth-page">
            <div className="auth-bg-gradient" />
            <motion.div
                className="auth-card"
                initial={{ opacity: 0, y: 30, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={{ duration: 0.5 }}
            >
                <div className="auth-logo" onClick={() => navigate('/')}>
                    <Sparkles size={28} />
                    <span>GradLink</span>
                </div>

                <h2 className="auth-title">{isLogin ? 'Welcome Back' : 'Create Account'}</h2>
                <p className="auth-subtitle">
                    {isLogin ? 'Sign in to your dashboard' : 'Start your journey on GradLink'}
                </p>

                {/* Role Selection (Registration only) */}
                {!isLogin && (
                    <div className="role-selector">
                        <button
                            type="button"
                            className={`role-option ${role === 'user' ? 'active' : ''}`}
                            onClick={() => setRole('user')}
                        >
                            <div className="role-option-icon candidate-icon">
                                <GraduationCap size={22} />
                            </div>
                            <span className="role-option-label">Candidate</span>
                            <span className="role-option-desc">Find jobs & grow your career</span>
                        </button>
                        <button
                            type="button"
                            className={`role-option ${role === 'recruiter' ? 'active' : ''}`}
                            onClick={() => setRole('recruiter')}
                        >
                            <div className="role-option-icon recruiter-icon">
                                <Building2 size={22} />
                            </div>
                            <span className="role-option-label">Recruiter</span>
                            <span className="role-option-desc">Post jobs & find talent</span>
                        </button>
                    </div>
                )}

                <form onSubmit={handleSubmit} className="auth-form">
                    {!isLogin && (
                        <div className="input-group">
                            <User size={18} className="input-icon" />
                            <input
                                type="text"
                                placeholder="Full Name"
                                value={form.name}
                                onChange={e => setForm({ ...form, name: e.target.value })}
                                className="input-field"
                            />
                        </div>
                    )}

                    {!isLogin && role === 'recruiter' && (
                        <div className="input-group">
                            <Building2 size={18} className="input-icon" />
                            <input
                                type="text"
                                placeholder="Company Name"
                                value={form.companyName}
                                onChange={e => setForm({ ...form, companyName: e.target.value })}
                                className="input-field"
                            />
                        </div>
                    )}

                    <div className="input-group">
                        <Mail size={18} className="input-icon" />
                        <input
                            type="email"
                            placeholder="Email Address"
                            value={form.email}
                            onChange={e => setForm({ ...form, email: e.target.value })}
                            className="input-field"
                            required
                        />
                    </div>

                    <div className="input-group">
                        <Lock size={18} className="input-icon" />
                        <input
                            type={showPassword ? 'text' : 'password'}
                            placeholder="Password"
                            value={form.password}
                            onChange={e => setForm({ ...form, password: e.target.value })}
                            className="input-field"
                            required
                            minLength={6}
                        />
                        <button type="button" className="password-toggle" onClick={() => setShowPassword(!showPassword)}>
                            {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                        </button>
                    </div>

                    <button type="submit" className="btn btn-primary btn-lg auth-submit" disabled={loading}>
                        {loading ? (
                            <><Loader size={18} className="spin" /> Please wait...</>
                        ) : (
                            <>{isLogin ? 'Sign In' : 'Create Account'} <ArrowRight size={18} /></>
                        )}
                    </button>
                </form>

                <div className="auth-divider">
                    <span>or</span>
                </div>

                <button className="btn btn-secondary btn-lg auth-social" disabled>
                    <svg width="18" height="18" viewBox="0 0 24 24"><path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z" fill="#4285F4" /><path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" /><path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05" /><path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" /></svg>
                    Continue with Google
                </button>

                <p className="auth-toggle">
                    {isLogin ? "Don't have an account?" : 'Already have an account?'}
                    <button onClick={() => { setIsLogin(!isLogin); setRole('user'); }} className="auth-toggle-btn">
                        {isLogin ? 'Sign Up' : 'Sign In'}
                    </button>
                </p>
            </motion.div>
        </div>
    );
}

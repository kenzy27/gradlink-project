import { useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Sparkles, Eye, EyeOff, Mail, Lock, User, ArrowRight, Loader, Building2, GraduationCap } from 'lucide-react';
import { useApp } from '../context/AppContext.jsx';
import './AuthPage.css';

const STRONG_PASSWORD_REGEX = /^(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,}$/;
const STRONG_PASSWORD_MESSAGE = 'Password must contain at least 8 characters, a capital letter, a special symbol and a number';
const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID || '743139923621-oa01anog6esmbmcc667p3j5lcuhcv7sl.apps.googleusercontent.com';
const SECURITY_QUESTION_OPTIONS = [
    "What's your favorite color?",
    "What's your favorite food?",
    'What city were you born in?',
    "What's your favorite teacher's name?",
    "What's your favorite movie?",
    "What's your dream job?",
];

export default function AuthPage() {
    const { loginUser, registerUser, addToast, api, dispatch } = useApp();
    const navigate = useNavigate();
    const [searchParams, setSearchParams] = useSearchParams();
    const googleButtonRef = useRef(null);
    const [isLogin, setIsLogin] = useState(searchParams.get('mode') !== 'signup');
    const [showPassword, setShowPassword] = useState(false);
    const [loading, setLoading] = useState(false);
    const [role, setRole] = useState('user');
    const [verificationMode, setVerificationMode] = useState(false);
    const [pendingEmail, setPendingEmail] = useState('');
    const [otpCode, setOtpCode] = useState('');
    const [form, setForm] = useState({ name: '', email: '', password: '', companyName: '' });
    const [googleReady, setGoogleReady] = useState(false);
    const [googleError, setGoogleError] = useState('');
    const [forgotPasswordMode, setForgotPasswordMode] = useState(false);
    const [forgotPasswordEmail, setForgotPasswordEmail] = useState('');
    const [recoveryQuestions, setRecoveryQuestions] = useState([]);
    const [recoveryAnswers, setRecoveryAnswers] = useState(['', '']);
    const [recoveryNewPassword, setRecoveryNewPassword] = useState('');
    const [recoverySetupMode, setRecoverySetupMode] = useState(false);
    const [postAuthUser, setPostAuthUser] = useState(null);
    const [securityQuestionsForm, setSecurityQuestionsForm] = useState([
        { question: SECURITY_QUESTION_OPTIONS[0], answer: '' },
        { question: SECURITY_QUESTION_OPTIONS[1], answer: '' },
    ]);

    const handlePostAuthRedirect = (user) => {
        if (!user?.hasRecoveryQuestions) {
            setPostAuthUser(user);
            setRecoverySetupMode(true);
            setForgotPasswordMode(false);
            setVerificationMode(false);
            addToast('Set up two recovery questions now so you can reset your password later.', 'info');
            return;
        }
        if (['admin', 'super_admin'].includes(user.role)) {
            navigate('/admin');
        } else if (user.role === 'recruiter') {
            navigate('/recruiter');
        } else if (!user.onboardingComplete) {
            navigate('/onboarding');
        } else {
            navigate('/dashboard');
        }
    };

    const resetVerificationState = () => {
        setVerificationMode(false);
        setPendingEmail('');
        setOtpCode('');
    };

    const resetForgotPasswordState = () => {
        setForgotPasswordMode(false);
        setRecoveryQuestions([]);
        setRecoveryAnswers(['', '']);
        setRecoveryNewPassword('');
        setForgotPasswordEmail('');
    };

    const resetRecoverySetupState = () => {
        setRecoverySetupMode(false);
        setPostAuthUser(null);
        setSecurityQuestionsForm([
            { question: SECURITY_QUESTION_OPTIONS[0], answer: '' },
            { question: SECURITY_QUESTION_OPTIONS[1], answer: '' },
        ]);
    };

    useEffect(() => {
        const mode = searchParams.get('mode');
        setIsLogin(mode !== 'signup');
    }, [searchParams]);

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
                if (role === 'recruiter' && !form.companyName.trim()) {
                    addToast('Please enter your company name', 'error');
                    setLoading(false);
                    return;
                }
                if (!STRONG_PASSWORD_REGEX.test(form.password)) {
                    addToast(STRONG_PASSWORD_MESSAGE, 'error');
                    setLoading(false);
                    return;
                }
                const normalizedQuestions = securityQuestionsForm.map((item) => ({
                    question: item.question,
                    answer: item.answer.trim(),
                }));
                if (normalizedQuestions.some((item) => !item.answer)) {
                    addToast('Please answer both recovery questions during signup', 'error');
                    setLoading(false);
                    return;
                }
                if (new Set(normalizedQuestions.map((item) => item.question)).size !== normalizedQuestions.length) {
                    addToast('Please choose two different recovery questions', 'error');
                    setLoading(false);
                    return;
                }
                data = await registerUser(form.name, form.email, form.password, role, form.companyName, normalizedQuestions);
            }

            if (data.success) {
                if (data.requiresVerification) {
                    setPendingEmail(data.email || form.email.trim().toLowerCase());
                    setVerificationMode(true);
                    setOtpCode('');
                    addToast('OTP sent to your email', 'success');
                } else {
                    addToast(isLogin ? 'Welcome back!' : 'Account created!', 'success');
                    handlePostAuthRedirect(data.user);
                }
            }
        } catch (error) {
            if (error.data?.requiresVerification) {
                setPendingEmail(error.data.email || form.email.trim().toLowerCase());
                setVerificationMode(true);
                setOtpCode('');
                addToast(error.message || 'Please verify your email first', 'info');
                setLoading(false);
                return;
            }
            addToast(error.message || 'Authentication failed', 'error');
        }

        setLoading(false);
    };

    const handleLoadRecoveryQuestions = async (e) => {
        e.preventDefault();
        if (!forgotPasswordEmail.trim()) {
            addToast('Please enter your email first', 'error');
            return;
        }

        setLoading(true);
        try {
            const data = await api.getRecoveryQuestions(forgotPasswordEmail.trim().toLowerCase());
            setRecoveryQuestions(data.questions || []);
            setRecoveryAnswers((data.questions || []).map(() => ''));
            addToast('Recovery questions loaded', 'success');
        } catch (error) {
            addToast(error.message || 'Could not load recovery questions', 'error');
        }
        setLoading(false);
    };

    const handleResetPassword = async (e) => {
        e.preventDefault();
        if (!STRONG_PASSWORD_REGEX.test(recoveryNewPassword)) {
            addToast(STRONG_PASSWORD_MESSAGE, 'error');
            return;
        }

        setLoading(true);
        try {
            const answers = recoveryQuestions.map((question, index) => ({
                question,
                answer: recoveryAnswers[index] || '',
            }));
            const data = await api.resetPasswordWithQuestions(forgotPasswordEmail.trim().toLowerCase(), answers, recoveryNewPassword);
            addToast(data.message || 'Password reset successfully', 'success');
            resetForgotPasswordState();
            setIsLogin(true);
        } catch (error) {
            addToast(error.message || 'Failed to reset password', 'error');
        }
        setLoading(false);
    };

    const handleSaveRecoverySetup = async (e) => {
        e.preventDefault();

        const normalizedQuestions = securityQuestionsForm.map((item) => ({
            question: item.question,
            answer: item.answer.trim(),
        }));
        if (normalizedQuestions.some((item) => !item.question || !item.answer)) {
            addToast('Please choose and answer both recovery questions', 'error');
            return;
        }
        if (new Set(normalizedQuestions.map((item) => item.question)).size !== normalizedQuestions.length) {
            addToast('Please choose two different recovery questions', 'error');
            return;
        }

        setLoading(true);
        try {
            const data = await api.saveRecoveryQuestions(normalizedQuestions);
            if (data?.user) {
                dispatch({ type: 'UPDATE_USER', payload: data.user });
            }
            addToast(data.message || 'Recovery questions saved', 'success');
            const finalUser = data.user || postAuthUser;
            resetRecoverySetupState();
            handlePostAuthRedirect({ ...finalUser, hasRecoveryQuestions: true });
        } catch (error) {
            addToast(error.message || 'Failed to save recovery questions', 'error');
        }
        setLoading(false);
    };

    const handleVerifyOtp = async (e) => {
        e.preventDefault();
        if (!otpCode.trim()) {
            addToast('Please enter the OTP code', 'error');
            return;
        }

        setLoading(true);
        try {
            const data = await api.verifyEmail(pendingEmail, otpCode);
            if (data.success) {
                addToast('Email verified successfully!', 'success');
                handlePostAuthRedirect(data.user);
            }
        } catch (error) {
            addToast(error.message || 'Verification failed', 'error');
        }
        setLoading(false);
    };

    const handleResendOtp = async () => {
        if (!pendingEmail) return;
        setLoading(true);
        try {
            const data = await api.resendVerification(pendingEmail);
            addToast(data.message || 'OTP sent again', 'success');
        } catch (error) {
            addToast(error.message || 'Failed to resend OTP', 'error');
        }
        setLoading(false);
    };

    useEffect(() => {
        if (verificationMode || forgotPasswordMode || recoverySetupMode) return undefined;

        const renderGoogleButton = () => {
            if (!window.google?.accounts?.id || !googleButtonRef.current || !GOOGLE_CLIENT_ID) return;

            if (window.location.hostname === 'localhost') {
                setGoogleError('Google sign-in is configured for 127.0.0.1 in this local app.');
                setGoogleReady(false);
                googleButtonRef.current.innerHTML = '';
                return;
            }

            setGoogleError('');
            window.google.accounts.id.initialize({
                client_id: GOOGLE_CLIENT_ID,
                callback: async (response) => {
                    try {
                        if (!response.credential) {
                            throw new Error('Google did not return a credential');
                        }
                        if (role === 'recruiter' && !form.companyName.trim()) {
                            addToast('Please enter your company name before using Google sign-in', 'error');
                            return;
                        }

                        setLoading(true);
                        const data = await api.googleLogin(response.credential, role, form.companyName);
                        if (data.success) {
                            addToast('Signed in with Google successfully!', 'success');
                            handlePostAuthRedirect(data.user);
                        }
                    } catch (error) {
                        addToast(error.message || 'Google sign-in failed', 'error');
                    } finally {
                        setLoading(false);
                    }
                },
            });

            googleButtonRef.current.innerHTML = '';
            window.google.accounts.id.renderButton(googleButtonRef.current, {
                theme: 'outline',
                size: 'large',
                width: 320,
                text: isLogin ? 'signin_with' : 'signup_with',
                shape: 'pill',
            });
            setGoogleReady(true);
        };

        if (window.google?.accounts?.id) {
            renderGoogleButton();
            return undefined;
        }

        const script = document.createElement('script');
        script.src = 'https://accounts.google.com/gsi/client';
        script.async = true;
        script.defer = true;
        script.onload = renderGoogleButton;
        script.onerror = () => setGoogleError('Failed to load Google sign-in');
        document.head.appendChild(script);

        return () => {
            script.onload = null;
            script.onerror = null;
        };
    }, [verificationMode, forgotPasswordMode, recoverySetupMode, isLogin, role, form.companyName, addToast, api]);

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

                <h2 className="auth-title">
                    {recoverySetupMode
                        ? 'Secure Your Account'
                        : forgotPasswordMode
                        ? 'Reset Password'
                        : verificationMode ? 'Verify Email' : isLogin ? 'Welcome Back' : 'Create Account'}
                </h2>
                <p className="auth-subtitle">
                    {recoverySetupMode
                        ? 'Set Recovery Questions'
                        : verificationMode
                        ? `Enter the 6-digit OTP sent to ${pendingEmail || 'your email'}`
                        : forgotPasswordMode
                        ? 'Answer your recovery questions and choose a new password'
                        : isLogin ? 'Sign in to your dashboard' : 'Start your journey on GradLink'}
                </p>

                {!verificationMode && !isLogin && (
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
                            <span className="role-option-desc">Find jobs and grow your career</span>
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
                            <span className="role-option-desc">Post jobs and find talent</span>
                        </button>
                    </div>
                )}

                {!verificationMode && !forgotPasswordMode && !recoverySetupMode ? (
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
                                minLength={8}
                            />
                            <button type="button" className="password-toggle" onClick={() => setShowPassword(!showPassword)}>
                                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                            </button>
                        </div>
                        {!isLogin && (
                            <p className="auth-subtitle" style={{ marginTop: '-0.5rem', marginBottom: '0.5rem', fontSize: '0.85rem' }}>
                                {STRONG_PASSWORD_MESSAGE}
                            </p>
                        )}
                        {!isLogin && (
                            <>
                                <div className="security-questions-panel">
                                    <div className="security-questions-header">
                                        <h3>Recovery Questions</h3>
                                        <p>Choose and answer 2 questions so you can recover your password later.</p>
                                    </div>
                                    {securityQuestionsForm.map((item, index) => (
                                        <div key={`signup-security-${index}`} className="security-question-block">
                                            <label className="security-question-label">
                                                Question {index + 1}
                                            </label>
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
                                            <div className="input-group">
                                                <User size={18} className="input-icon" />
                                                <input
                                                    type="text"
                                                    placeholder={`Answer ${index + 1}`}
                                                    value={item.answer}
                                                    onChange={(e) => {
                                                        const next = [...securityQuestionsForm];
                                                        next[index] = { ...next[index], answer: e.target.value };
                                                        setSecurityQuestionsForm(next);
                                                    }}
                                                    className="input-field"
                                                    required
                                                />
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </>
                        )}

                        <button type="submit" className="btn btn-primary btn-lg auth-submit" disabled={loading}>
                            {loading ? (
                                <><Loader size={18} className="spin" /> Please wait...</>
                            ) : (
                                <>{isLogin ? 'Sign In' : 'Create Account'} <ArrowRight size={18} /></>
                            )}
                        </button>
                        {isLogin && (
                            <button
                                type="button"
                                className="auth-toggle-btn"
                                onClick={() => {
                                    setForgotPasswordMode(true);
                                    setVerificationMode(false);
                                }}
                                style={{ alignSelf: 'flex-end' }}
                            >
                                Forgot password?
                            </button>
                        )}
                    </form>
                ) : verificationMode ? (
                    <form onSubmit={handleVerifyOtp} className="auth-form">
                        <div className="input-group">
                            <Mail size={18} className="input-icon" />
                            <input
                                type="text"
                                placeholder="Enter 6-digit OTP"
                                value={otpCode}
                                onChange={e => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                                className="input-field"
                                inputMode="numeric"
                                maxLength={6}
                                required
                            />
                        </div>

                        <button type="submit" className="btn btn-primary btn-lg auth-submit" disabled={loading}>
                            {loading ? (
                                <><Loader size={18} className="spin" /> Verifying...</>
                            ) : (
                                <>Verify Email <ArrowRight size={18} /></>
                            )}
                        </button>

                        <button type="button" className="btn btn-secondary btn-lg auth-submit" onClick={handleResendOtp} disabled={loading}>
                            Resend OTP
                        </button>
                    </form>
                ) : forgotPasswordMode ? (
                    <form onSubmit={recoveryQuestions.length ? handleResetPassword : handleLoadRecoveryQuestions} className="auth-form">
                        <div className="input-group">
                            <Mail size={18} className="input-icon" />
                            <input
                                type="email"
                                placeholder="Email Address"
                                value={forgotPasswordEmail}
                                onChange={e => setForgotPasswordEmail(e.target.value)}
                                className="input-field"
                                required
                            />
                        </div>

                        {recoveryQuestions.map((question, index) => (
                            <div key={question} className="input-group">
                                <input
                                    type="text"
                                    placeholder={question}
                                    value={recoveryAnswers[index] || ''}
                                    onChange={(e) => {
                                        const nextAnswers = [...recoveryAnswers];
                                        nextAnswers[index] = e.target.value;
                                        setRecoveryAnswers(nextAnswers);
                                    }}
                                    className="input-field"
                                    required
                                />
                            </div>
                        ))}

                        {recoveryQuestions.length > 0 && (
                            <>
                                <div className="input-group">
                                    <Lock size={18} className="input-icon" />
                                    <input
                                        type={showPassword ? 'text' : 'password'}
                                        placeholder="New Password"
                                        value={recoveryNewPassword}
                                        onChange={e => setRecoveryNewPassword(e.target.value)}
                                        className="input-field"
                                        required
                                    />
                                    <button type="button" className="password-toggle" onClick={() => setShowPassword(!showPassword)}>
                                        {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                                    </button>
                                </div>
                                <p className="auth-subtitle" style={{ marginTop: '-0.5rem', marginBottom: '0.5rem', fontSize: '0.85rem' }}>
                                    {STRONG_PASSWORD_MESSAGE}
                                </p>
                            </>
                        )}

                        <button type="submit" className="btn btn-primary btn-lg auth-submit" disabled={loading}>
                            {loading ? (
                                <><Loader size={18} className="spin" /> Please wait...</>
                            ) : (
                                <>{recoveryQuestions.length ? 'Reset Password' : 'Load Recovery Questions'} <ArrowRight size={18} /></>
                            )}
                        </button>

                        <button type="button" className="btn btn-secondary btn-lg auth-submit" onClick={resetForgotPasswordState} disabled={loading}>
                            Back to Sign In
                        </button>
                    </form>
                ) : (
                    <form onSubmit={handleSaveRecoverySetup} className="auth-form">
                        {securityQuestionsForm.map((item, index) => (
                            <div key={`security-${index}`} style={{ display: 'grid', gap: '0.75rem' }}>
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
                                <div className="input-group">
                                    <User size={18} className="input-icon" />
                                    <input
                                        type="text"
                                        placeholder="Your answer"
                                        value={item.answer}
                                        onChange={(e) => {
                                            const next = [...securityQuestionsForm];
                                            next[index] = { ...next[index], answer: e.target.value };
                                            setSecurityQuestionsForm(next);
                                        }}
                                        className="input-field"
                                        required
                                    />
                                </div>
                            </div>
                        ))}

                        <button type="submit" className="btn btn-primary btn-lg auth-submit" disabled={loading}>
                            {loading ? (
                                <><Loader size={18} className="spin" /> Saving...</>
                            ) : (
                                <>Save Recovery Questions <ArrowRight size={18} /></>
                            )}
                        </button>
                    </form>
                )}

                {!verificationMode && !forgotPasswordMode && !recoverySetupMode && (
                    <>
                        <div className="auth-divider">
                            <span>or</span>
                        </div>

                        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.75rem' }}>
                            <div ref={googleButtonRef} />
                            {googleError && (
                                <div style={{ fontSize: '0.85rem', color: 'var(--text-tertiary)', textAlign: 'center' }}>
                                    {googleError}
                                    {window.location.hostname === 'localhost' && (
                                        <>
                                            {' '}
                                            <button
                                                type="button"
                                                className="auth-toggle-btn"
                                                onClick={() => {
                                                    const target = window.location.href.replace('localhost', '127.0.0.1');
                                                    window.location.href = target;
                                                }}
                                            >
                                                Open auth on 127.0.0.1
                                            </button>
                                        </>
                                    )}
                                </div>
                            )}
                            {!googleReady && !googleError && (
                                <button className="btn btn-secondary btn-lg auth-social" disabled>
                                    <Loader size={18} className="spin" />
                                    Loading Google...
                                </button>
                            )}
                        </div>
                    </>
                )}

                <p className="auth-toggle">
                    {recoverySetupMode
                        ? 'These questions help you recover your password later.'
                        : forgotPasswordMode
                        ? 'Remembered your password?'
                        : verificationMode ? 'Want to change email or account type?' : isLogin ? "Don't have an account?" : 'Already have an account?'}
                    <button
                        onClick={() => {
                            if (recoverySetupMode) {
                                return;
                            }
                            if (forgotPasswordMode) {
                                resetForgotPasswordState();
                            } else if (verificationMode) {
                                resetVerificationState();
                            } else {
                                const nextIsLogin = !isLogin;
                                setIsLogin(nextIsLogin);
                                setSearchParams(nextIsLogin ? { mode: 'login' } : { mode: 'signup' });
                                setRole('user');
                            }
                        }}
                        className="auth-toggle-btn"
                    >
                        {recoverySetupMode ? 'Required before continuing' : forgotPasswordMode ? 'Back to Sign In' : verificationMode ? 'Back' : isLogin ? 'Sign Up' : 'Sign In'}
                    </button>
                </p>
            </motion.div>
        </div>
    );
}

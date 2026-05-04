import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { 
    Sparkles, Bot, User, Send, FileUp, Loader, 
    CheckCircle, ArrowRight, X, GraduationCap,
    Trophy, Zap, Briefcase, Star, Info, List, PlusCircle,
    ChevronRight
} from 'lucide-react';
import { useApp } from '../context/AppContext.jsx';
import './OnboardingPage.css';

const STEPS = {
    CHOICE: 'choice',
    WELCOME: 'welcome',
    FIELD_SELECTION: 'field_selection',
    CV_CHECK: 'cv_check',
    CV_UPLOAD: 'cv_upload',
    CV_ANALYZING: 'cv_analyzing',
    ROLE_CONFIRMATION: 'role_confirmation',
    CV_CREATION: 'cv_creation',
    SKILL_GAP: 'skill_gap',
    SUMMARY: 'summary',
    MANUAL_SELECTION: 'manual_selection'
};

const CHAT_QUESTIONS = [
    { 
        id: 'education', 
        question: 'What is your current education level?', 
        field: 'education',
        options: ['Student', 'Fresh Graduate', 'Master\'s Student', 'PhD Candidate', 'Self-Taught']
    },
    { 
        id: 'experience', 
        question: 'How much professional experience do you have?', 
        field: 'experience',
        options: ['No Experience', '1-2 Internships', 'Freelance Work', 'Junior (1-2 years)', 'Mid-level (3+ years)']
    },
    { 
        id: 'skills', 
        question: 'Which of these core skills do you already have?', 
        field: 'skills',
        multiSelect: true
    },
];

export default function OnboardingPage() {
    const { state, dispatch, api, addToast, CAREER_TRACKS } = useApp();
    const navigate = useNavigate();
    
    const [currentStep, setCurrentStep] = useState(STEPS.CHOICE);
    const [inputText, setInputText] = useState('');
    const [isTyping, setIsTyping] = useState(false);
    const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
    const [collectedData, setCollectedData] = useState({ skills: [] });
    const [uploading, setUploading] = useState(false);
    const [selectedTrack, setSelectedTrack] = useState(null);
    const [manualLoading, setManualLoading] = useState(false);
    const [customSkill, setCustomSkill] = useState('');
    
    const messages = state.chatMessages;
    const messagesEndRef = useRef(null);
    const fileInputRef = useRef(null);

    useEffect(() => {
        if (state.user?.selectedCareerTrack) {
            setSelectedTrack(state.user.selectedCareerTrack);
        }
    }, [state.user?.selectedCareerTrack]);

    const normalizeAnalysisForStore = (analysis) => ({
        id: analysis.id || analysis._id,
        analysis: analysis.analysis,
        extractedData: analysis.extractedData,
        scores: analysis.scores,
        skillGaps: analysis.skillGaps,
        learningPaths: analysis.learningPaths || [],
        enhancedCV: analysis.enhancedCV || null,
    });

    const clampScore = (value) => Math.max(0, Math.min(100, Math.round(value)));

    const calculateExperienceScore = (experienceValue, educationValue) => {
        const normalizedExperience = String(experienceValue || '').toLowerCase();
        const normalizedEducation = String(educationValue || '').toLowerCase();

        if (normalizedExperience.includes('mid-level')) return 82;
        if (normalizedExperience.includes('junior')) return 68;
        if (normalizedExperience.includes('internship')) return 48;
        if (normalizedExperience.includes('freelance')) return 52;
        if (normalizedExperience.includes('no experience')) {
            return normalizedEducation.includes('student') || normalizedEducation.includes('graduate') ? 22 : 15;
        }
        return 20;
    };

    const buildManualAnalysis = (data) => {
        const track = CAREER_TRACKS[selectedTrack];
        const selectedSkills = Array.isArray(data.skills) ? data.skills.filter(Boolean) : [];
        const normalizedSelectedSkills = selectedSkills.map((skill) => skill.toLowerCase());
        const coreSkills = track?.coreSkills || [];
        const optionalSkills = track?.optionalSkills || [];

        const matchedCoreSkills = coreSkills.filter((skill) =>
            normalizedSelectedSkills.includes(skill.toLowerCase())
        );
        const matchedOptionalSkills = optionalSkills.filter((skill) =>
            normalizedSelectedSkills.includes(skill.toLowerCase())
        );

        const totalRelevantSkills = coreSkills.length + Math.max(optionalSkills.length, 1);
        const weightedSkillScore = totalRelevantSkills
            ? ((matchedCoreSkills.length * 1.2) + (matchedOptionalSkills.length * 0.7)) /
              ((coreSkills.length * 1.2) + (Math.max(optionalSkills.length, 1) * 0.7))
            : 0;
        const skillMatch = clampScore(Math.max(selectedSkills.length > 0 ? 18 : 0, weightedSkillScore * 100));
        const experience = calculateExperienceScore(data.experience, data.education);
        const educationBoost = String(data.education || '').toLowerCase().includes('student') ? 4 : 8;
        const marketCompetitiveness = clampScore((skillMatch * 0.55) + (experience * 0.35) + educationBoost);
        const careerReadiness = clampScore((skillMatch * 0.5) + (experience * 0.3) + (marketCompetitiveness * 0.2));

        const missingCoreSkills = coreSkills.filter((skill) =>
            !normalizedSelectedSkills.includes(skill.toLowerCase())
        );
        const supplementalSkills = optionalSkills.filter((skill) =>
            !normalizedSelectedSkills.includes(skill.toLowerCase())
        );

        return {
            id: `manual-${Date.now()}`,
            analysis: `Manual onboarding profile for ${track?.title || 'selected track'}`,
            extractedData: {
                skills: selectedSkills,
                education: data.education ? [{ level: data.education }] : [],
                experience: data.experience
                    ? [{ title: data.experience, company: 'Onboarding summary', description: data.experience }]
                    : [],
            },
            scores: {
                skillMatch,
                experience,
                marketCompetitiveness,
                careerReadiness,
            },
            skillGaps: {
                critical: missingCoreSkills.slice(0, 3).map((skill) => ({
                    skill,
                    reason: `Core ${track?.title || 'career'} skill not selected yet.`,
                })),
                improvement: supplementalSkills.slice(0, 3).map((skill) => ({
                    skill,
                    reason: 'Good next-step skill to deepen your profile.',
                })),
                competitive: matchedCoreSkills.slice(0, 3).map((skill) => ({
                    skill,
                    reason: 'Already aligned with your chosen path.',
                })),
            },
            learningPaths: [],
            enhancedCV: null,
        };
    };

    const scrollToBottom = () => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    };

    useEffect(() => {
        if (currentStep !== STEPS.CHOICE && currentStep !== STEPS.MANUAL_SELECTION) {
            scrollToBottom();
        }
    }, [messages, isTyping, currentStep]);

    // Initialize conversation
    const startAIChat = () => {
        if (typeof window !== 'undefined') {
            window.sessionStorage.setItem('gradlink_onboarding_mode', 'chat');
        }
        setCurrentStep(STEPS.WELCOME);
        if (messages.length === 0) {
            addAssistantMessage(`👋 Hi ${state.user?.name}! I'm GradLink AI, your personal career guide.`);
            setTimeout(() => {
                addAssistantMessage("To give you the best advice, I need to know which career field you're aiming for. Which one interests you most?");
                setCurrentStep(STEPS.FIELD_SELECTION);
            }, 1000);
        }
    };

    const addAssistantMessage = (content) => {
        dispatch({
            type: 'ADD_CHAT_MESSAGE',
            payload: { role: 'assistant', content, timestamp: new Date().toISOString() }
        });
    };

    const addUserMessage = (content) => {
        dispatch({
            type: 'ADD_CHAT_MESSAGE',
            payload: { role: 'user', content, timestamp: new Date().toISOString() }
        });
    };

    const handleOptionSelect = async (option, field) => {
        const displayOption = Array.isArray(option) ? option.join(', ') : option;
        addUserMessage(displayOption);
        setIsTyping(true);

        if (currentStep === STEPS.FIELD_SELECTION) {
            const track = Object.values(CAREER_TRACKS).find(t => t.title === option);
            if (track) {
                setSelectedTrack(track.id);
                dispatch({ type: 'SELECT_CAREER_TRACK', payload: track.id });
                
                setTimeout(() => {
                    addAssistantMessage(`Excellent choice! **${track.title}** is a great field. Now, do you currently have a CV ready to upload?`);
                    setCurrentStep(STEPS.CV_CHECK);
                    setIsTyping(false);
                }, 1000);
            }
        } else if (currentStep === STEPS.CV_CHECK) {
            setTimeout(() => {
                if (option === 'Yes, upload it') {
                    addAssistantMessage("Perfect! Please upload your CV (PDF, DOCX, or TXT) so I can analyze it.");
                    setCurrentStep(STEPS.CV_UPLOAD);
                } else {
                    addAssistantMessage("No problem! Let's build your profile step-by-step. " + CHAT_QUESTIONS[0].question);
                    setCurrentStep(STEPS.CV_CREATION);
                    setCurrentQuestionIndex(0);
                }
                setIsTyping(false);
            }, 1000);
        } else if (currentStep === STEPS.CV_CREATION) {
            const currentQ = CHAT_QUESTIONS[currentQuestionIndex];
            const newData = currentQ.multiSelect
                ? { ...collectedData, [currentQ.field]: Array.isArray(option) ? option : collectedData.skills }
                : { ...collectedData, [currentQ.field]: option };
            setCollectedData(newData);

            setTimeout(() => {
                const nextIdx = currentQuestionIndex + 1;
                if (nextIdx < CHAT_QUESTIONS.length) {
                    setCurrentQuestionIndex(nextIdx);
                    let nextQ = CHAT_QUESTIONS[nextIdx].question;
                    if (CHAT_QUESTIONS[nextIdx].id === 'skills') {
                        nextQ = `Based on the **${CAREER_TRACKS[selectedTrack]?.title}** track, which of these core skills do you already have? (Select all that apply)`;
                    }
                    addAssistantMessage(nextQ);
                    setIsTyping(false);
                } else {
                    setCurrentStep(STEPS.CV_ANALYZING);
                    addAssistantMessage("Perfect. I'm processing your skills and experience now...");
                    processManualCV(newData);
                }
            }, 1000);
        }
    };

    const handleSkillToggle = (skill) => {
        const currentSkills = [...collectedData.skills];
        const idx = currentSkills.indexOf(skill);
        if (idx > -1) {
            currentSkills.splice(idx, 1);
        } else {
            currentSkills.push(skill);
        }
        setCollectedData({ ...collectedData, skills: currentSkills });
    };

    const submitSkills = () => {
        if (collectedData.skills.length === 0) {
            addToast('Please select at least one skill', 'info');
            return;
        }
        handleOptionSelect([...collectedData.skills], 'skills');
    };

    const addCustomSkill = () => {
        const skill = customSkill.trim();
        if (!skill) return;

        const exists = collectedData.skills.some(
            (existing) => existing.toLowerCase() === skill.toLowerCase()
        );

        if (!exists) {
            setCollectedData({ ...collectedData, skills: [...collectedData.skills, skill] });
        }
        setCustomSkill('');
    };

    const handleSend = async () => {
        const text = inputText.trim();
        if (!text) return;

        addUserMessage(text);
        setInputText('');
        setIsTyping(true);

        // General chat fallback
        try {
            const data = await api.sendChatMessage(text, messages);
            if (data.success) {
                addAssistantMessage(data.response);
            }
        } catch (err) {
            addAssistantMessage("I'm here to help! Let's continue with the onboarding steps.");
        }
        setIsTyping(false);
    };

    const handleFileUpload = async (e) => {
        const file = e.target.files[0];
        if (!file) return;

        setUploading(true);
        setCurrentStep(STEPS.CV_ANALYZING);
        addAssistantMessage(`Analyzing your CV: **${file.name}**...`);
        
        try {
            const data = await api.uploadCV(file);
            if (data.success) {
                dispatch({ type: 'SET_CV_ANALYSIS', payload: normalizeAnalysisForStore(data.analysis) });
                dispatch({ type: 'UPDATE_USER', payload: data.user });
                
                setTimeout(() => {
                    addAssistantMessage(`Analysis complete! Your profile is now set up for **${CAREER_TRACKS[selectedTrack]?.title}**. Let's check your skill gaps.`);
                    showSkillGap(data.analysis);
                    setUploading(false);
                }, 1500);
            }
        } catch (err) {
            addToast(err.message || 'Failed to analyze CV', 'error');
            const fallbackMessage = err.message?.toLowerCase().includes('select a career track')
                ? "I still need your career track saved before I can analyze a CV. Let's continue manually for now."
                : err.message?.toLowerCase().includes('network') || err.message?.toLowerCase().includes('fetch')
                    ? "I couldn't reach the analysis service just now. Let's continue manually so you can keep moving."
                    : "I couldn't analyze that upload properly. Let's build your profile manually instead.";
            addAssistantMessage(fallbackMessage);
            setCurrentStep(STEPS.CV_CREATION);
            setCurrentQuestionIndex(0);
            setUploading(false);
        }
    };

    const processManualCV = async (data) => {
        setIsTyping(true);
        addAssistantMessage("Thanks! Generating your professional profile and identifying skill gaps...");
        
        try {
            const cvText = `Education: ${data.education}\nSkills: ${data.skills}\nExperience: ${data.experience}`;
            const result = await api.analyzeText(cvText);
            const fallbackAnalysis = buildManualAnalysis(data);
            
            if (result.success) {
                const normalizedAnalysis = normalizeAnalysisForStore(result.analysis);
                const currentScores = normalizedAnalysis.scores || {};
                const shouldUseFallback =
                    !normalizedAnalysis.extractedData?.skills?.length ||
                    ((currentScores.skillMatch || 0) === 0 &&
                        (currentScores.experience || 0) === 0 &&
                        (currentScores.marketCompetitiveness || 0) === 0);

                dispatch({
                    type: 'SET_CV_ANALYSIS',
                    payload: shouldUseFallback ? fallbackAnalysis : normalizedAnalysis,
                });
                dispatch({ type: 'UPDATE_USER', payload: result.user });

                setTimeout(() => {
                    addAssistantMessage("Profile built! Let's see what you need to learn to reach the next level.");
                    showSkillGap(shouldUseFallback ? fallbackAnalysis : result.analysis);
                    setIsTyping(false);
                }, 1500);
            }
        } catch (err) {
            const fallbackAnalysis = buildManualAnalysis(data);
            dispatch({ type: 'SET_CV_ANALYSIS', payload: fallbackAnalysis });
            addAssistantMessage("Your profile is ready. I used your onboarding answers directly so your dashboard reflects your current skills and experience.");
            setTimeout(() => {
                showSkillGap(fallbackAnalysis);
                setIsTyping(false);
            }, 1200);
        }
    };

    const showSkillGap = (analysisData = null) => {
        setCurrentStep(STEPS.SKILL_GAP);
        setIsTyping(true);
        
        setTimeout(() => {
            const resolvedSkillGaps = analysisData?.skillGaps || state.skillGaps || {};
            const gapCandidates = [
                ...(resolvedSkillGaps.critical || []),
                ...(resolvedSkillGaps.improvement || []),
                ...(resolvedSkillGaps.competitive || []),
            ];
            const gaps = gapCandidates.length
                ? gapCandidates.slice(0, 4).map((gap) => gap.skill || 'Core skill')
                : [
                    'React',
                    'System Design',
                    'Unit Testing',
                ];
            const gapList = gaps.slice(0, 4).map(s => `• **${s}**: Essential for modern teams.`).join('\n');
            
            addAssistantMessage(`To become a competitive **${CAREER_TRACKS[selectedTrack]?.title}**, focus on these skills:\n\n${gapList}\n\nI've prepared a roadmap for you!`);
            
            setTimeout(() => {
                const profile = classifyCandidateProfile(analysisData);
                
                addAssistantMessage(`Classification: **${profile.category}**. We'll focus on ${profile.focus}.`);
                
                setTimeout(() => {
                    addAssistantMessage("Ready to see your dashboard? You can also upgrade to **Premium** later for direct recruiter matching!");
                    setCurrentStep(STEPS.SUMMARY);
                    setIsTyping(false);
                }, 1500);
            }, 1500);
        }, 1500);
    };

    const finishOnboarding = async () => {
        try {
            if (selectedTrack && state.user?.selectedCareerTrack !== selectedTrack) {
                const updateData = await api.updateCareerTrack(selectedTrack);
                dispatch({ type: 'SELECT_CAREER_TRACK', payload: selectedTrack });
                if (updateData?.user) {
                    dispatch({ type: 'UPDATE_USER', payload: updateData.user });
                }
            }

            const data = await api.getMe();
            if (data.success) {
                dispatch({ type: 'UPDATE_USER', payload: data.user });
            }

            if (typeof window !== 'undefined') {
                window.sessionStorage.removeItem('gradlink_onboarding_mode');
            }
            navigate('/dashboard');
        } catch (error) {
            addToast(error.message || 'Failed to finish onboarding', 'error');
        }
    };

    const handleManualContinue = async () => {
        if (!selectedTrack) {
            addToast('Please select a career track', 'error');
            return;
        }
        setManualLoading(true);
        try {
            if (typeof window !== 'undefined') {
                window.sessionStorage.removeItem('gradlink_onboarding_mode');
            }
            const data = await api.updateCareerTrack(selectedTrack);
            dispatch({ type: 'SELECT_CAREER_TRACK', payload: selectedTrack });
            if (data?.user) {
                dispatch({ type: 'UPDATE_USER', payload: data.user });
            }

            const refreshedUser = await api.getMe();
            if (refreshedUser?.success && refreshedUser.user) {
                dispatch({ type: 'UPDATE_USER', payload: refreshedUser.user });
            }

            addToast('Career track selected! Ready to go.', 'success');
            navigate('/dashboard');
        } catch (error) {
            addToast(error.message || 'Failed to save track', 'error');
        }
        setManualLoading(false);
    };

    const renderMarkdown = (text) => {
        if (!text) return '';
        return text.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>').replace(/\n/g, '<br/>');
    };

    const tracks = Object.values(CAREER_TRACKS);
    const availableSkills = selectedTrack
        ? [...new Set([
            ...(CAREER_TRACKS[selectedTrack]?.coreSkills || []),
            ...(CAREER_TRACKS[selectedTrack]?.optionalSkills || []),
            ...collectedData.skills,
        ])]
        : [];

    const classifyCandidateProfile = (analysisData = null) => {
        const education = String(collectedData.education || '').toLowerCase();
        const experience = String(collectedData.experience || '').toLowerCase();
        const resolvedScores = analysisData?.scores || state.scores || {};
        const isExperienced = (resolvedScores.experience || 0) > 30 || !experience.includes('no experience');

        if (education.includes('student') || education.includes('phd candidate')) {
            return {
                category: 'Student',
                focus: isExperienced ? 'building on your academic and internship experience' : 'building strong fundamentals and practical projects',
            };
        }

        if (education.includes('fresh graduate')) {
            return {
                category: isExperienced ? 'Experienced Graduate' : 'Fresh Graduate',
                focus: isExperienced ? 'turning your early experience into stronger market positioning' : 'mastering the fundamentals and building confidence',
            };
        }

        if (isExperienced) {
            return {
                category: 'Experienced Candidate',
                focus: 'optimizing your current stack',
            };
        }

        return {
            category: 'Aspiring Candidate',
            focus: 'building the fundamentals step by step',
        };
    };

    return (
        <div className="onboarding-page">
            <div className="onboarding-bg">
                <div className="bg-glow bg-glow-1" />
                <div className="bg-glow bg-glow-2" />
            </div>

            <AnimatePresence mode="wait">
                {currentStep === STEPS.CHOICE && (
                    <motion.div key="choice" className="choice-container" initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }}>
                        <div className="choice-header">
                            <div className="choice-logo"><Sparkles size={32} /></div>
                            <h1>Welcome to GradLink</h1>
                            <p>How would you like to set up your profile today?</p>
                        </div>
                        <div className="choice-grid">
                            <button className="choice-card chat" onClick={startAIChat}>
                                <div className="choice-card-icon"><Bot size={32} /></div>
                                <h3>Chat with AI</h3>
                                <p>Personalized CV building and skill gap analysis through guided choices.</p>
                                <span className="choice-badge">Recommended</span>
                            </button>
                            <button className="choice-card manual" onClick={() => setCurrentStep(STEPS.MANUAL_SELECTION)}>
                                <div className="choice-card-icon"><List size={32} /></div>
                                <h3>Quick Setup</h3>
                                <p>Manually choose your track and go straight to the dashboard.</p>
                            </button>
                        </div>
                    </motion.div>
                )}

                {currentStep === STEPS.MANUAL_SELECTION && (
                    <motion.div key="manual" className="manual-container" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }}>
                        <div className="manual-header">
                            <button className="btn btn-ghost back-btn" onClick={() => setCurrentStep(STEPS.CHOICE)}><X size={18} /> Back</button>
                            <h1>Choose Your Field</h1>
                            <p>Select the career track you want to follow.</p>
                        </div>
                        <div className="manual-grid">
                            {tracks.map(track => (
                                <div key={track.id} className={`manual-card ${selectedTrack === track.id ? 'selected' : ''}`} onClick={() => setSelectedTrack(track.id)}>
                                    <div className="manual-card-icon">{track.icon}</div>
                                    <h3>{track.title}</h3>
                                    <div className="manual-card-skills">
                                        {track.coreSkills.slice(0, 3).map(s => <span key={s} className="badge">{s}</span>)}
                                    </div>
                                    {selectedTrack === track.id && <div className="manual-card-check"><CheckCircle size={20} /></div>}
                                </div>
                            ))}
                        </div>
                        <div className="manual-footer">
                            <button className="btn btn-primary btn-lg" onClick={handleManualContinue} disabled={!selectedTrack || manualLoading}>
                                {manualLoading ? 'Saving...' : 'Continue'} <ArrowRight size={18} />
                            </button>
                        </div>
                    </motion.div>
                )}

                {currentStep !== STEPS.CHOICE && currentStep !== STEPS.MANUAL_SELECTION && (
                    <motion.div key="chat" className="onboarding-chat-wrapper" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }}>
                        <div className="onboarding-chat-container">
                            <div className="onboarding-chat-header">
                                <div className="header-brand">
                                    <div className="brand-icon"><Sparkles size={20} /></div>
                                    <div><div className="brand-name">GradLink AI</div><div className="brand-status"><span className="status-dot" /> Online</div></div>
                                </div>
                                <div className="header-steps">
                                    {Object.values(STEPS).slice(1, 8).map((step, i) => (
                                        <div key={step} className={`step-dot ${Object.values(STEPS).indexOf(currentStep) >= i + 1 ? 'active' : ''}`} />
                                    ))}
                                </div>
                            </div>

                            <div className="onboarding-messages">
                                <AnimatePresence initial={false}>
                                    {messages.map((msg, i) => (
                                        <motion.div key={i} className={`message-wrapper ${msg.role}`} initial={{ opacity: 0, y: 5 }} animate={{ opacity: 1, y: 0 }}>
                                            <div className="message-avatar">{msg.role === 'assistant' ? <Bot size={18} /> : <User size={18} />}</div>
                                            <div className="message-bubble">
                                                <div className="message-text" dangerouslySetInnerHTML={{ __html: renderMarkdown(msg.content) }} />
                                            </div>
                                        </motion.div>
                                    ))}
                                </AnimatePresence>
                                {isTyping && (
                                    <div className="message-wrapper assistant">
                                        <div className="message-avatar"><Bot size={18} /></div>
                                        <div className="message-bubble typing"><span /><span /><span /></div>
                                    </div>
                                )}
                                
                                {/* INTERACTIVE CHOICES */}
                                {!isTyping && currentStep === STEPS.FIELD_SELECTION && (
                                    <div className="chat-options-grid">
                                        {tracks.map(t => (
                                            <button key={t.id} className="chat-option-btn" onClick={() => handleOptionSelect(t.title, 'field')}>
                                                <span className="option-icon">{t.icon}</span> {t.title}
                                            </button>
                                        ))}
                                    </div>
                                )}

                                {!isTyping && currentStep === STEPS.CV_CHECK && (
                                    <div className="chat-options-list">
                                        <button className="chat-option-btn" onClick={() => handleOptionSelect('Yes, upload it', 'cv_check')}>
                                            <FileUp size={16} /> Yes, upload it
                                        </button>
                                        <button className="chat-option-btn" onClick={() => handleOptionSelect('No, build manually', 'cv_check')}>
                                            <List size={16} /> No, build manually
                                        </button>
                                    </div>
                                )}

                                {!isTyping && currentStep === STEPS.CV_CREATION && (
                                    <div className="chat-options-container">
                                        {CHAT_QUESTIONS[currentQuestionIndex].id !== 'skills' ? (
                                            <div className="chat-options-list">
                                                {CHAT_QUESTIONS[currentQuestionIndex].options.map(opt => (
                                                    <button key={opt} className="chat-option-btn" onClick={() => handleOptionSelect(opt, CHAT_QUESTIONS[currentQuestionIndex].field)}>
                                                        {opt}
                                                    </button>
                                                ))}
                                            </div>
                                        ) : (
                                            <div className="chat-skills-selector">
                                                <div className="chat-options-grid">
                                                    {availableSkills.map(skill => (
                                                        <button 
                                                            key={skill} 
                                                            className={`chat-option-btn ${collectedData.skills.includes(skill) ? 'selected' : ''}`}
                                                            onClick={() => handleSkillToggle(skill)}
                                                        >
                                                            {skill}
                                                        </button>
                                                    ))}
                                                </div>
                                                <div className="input-wrapper" style={{ marginTop: '1rem' }}>
                                                    <input
                                                        type="text"
                                                        value={customSkill}
                                                        onChange={(e) => setCustomSkill(e.target.value)}
                                                        onKeyDown={(e) => {
                                                            if (e.key === 'Enter') {
                                                                e.preventDefault();
                                                                addCustomSkill();
                                                            }
                                                        }}
                                                        placeholder="Add another skill"
                                                    />
                                                    <button type="button" className="send-button" onClick={addCustomSkill} disabled={!customSkill.trim()}>
                                                        <PlusCircle size={18} />
                                                    </button>
                                                </div>
                                                <button className="btn btn-primary btn-block mt-4" onClick={submitSkills}>
                                                    Confirm Skills <ChevronRight size={18} />
                                                </button>
                                            </div>
                                        )}
                                    </div>
                                )}

                                {currentStep === STEPS.CV_UPLOAD && !uploading && (
                                    <div className="message-actions">
                                        <input type="file" ref={fileInputRef} onChange={handleFileUpload} accept=".pdf,.docx,.txt" style={{ display: 'none' }} />
                                        <button className="btn btn-primary" onClick={() => fileInputRef.current.click()}><FileUp size={18} /> Select File</button>
                                    </div>
                                )}

                                {currentStep === STEPS.SUMMARY && (
                                    <div className="message-actions">
                                        <button className="btn btn-primary btn-lg" onClick={finishOnboarding}>Go to Dashboard <ArrowRight size={18} /></button>
                                    </div>
                                )}
                                <div ref={messagesEndRef} />
                            </div>

                            <div className="onboarding-input-container">
                                <div className="input-wrapper">
                                    <input type="text" value={inputText} onChange={(e) => setInputText(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && handleSend()} placeholder="Ask AI anything..." disabled={isTyping} />
                                    <button className="send-button" onClick={handleSend} disabled={!inputText.trim() || isTyping}><Send size={18} /></button>
                                </div>
                            </div>
                        </div>

                        <div className="onboarding-sidebar-info">
                            <div className="info-card">
                                <div className="info-icon"><Trophy size={24} /></div>
                                <h3>Readiness</h3>
                                <div className="info-value">{state.scores?.careerReadiness || 0}%</div>
                            </div>
                            <div className="info-card">
                                <div className="info-icon"><Zap size={24} /></div>
                                <h3>Level</h3>
                                <div className="info-value">{state.level}</div>
                            </div>
                            {selectedTrack && (
                                <div className="info-card">
                                    <div className="info-icon">{CAREER_TRACKS[selectedTrack].icon}</div>
                                    <h3>Target Field</h3>
                                    <p>{CAREER_TRACKS[selectedTrack].title}</p>
                                </div>
                            )}
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
}


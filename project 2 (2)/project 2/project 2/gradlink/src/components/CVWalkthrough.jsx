import { useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
    FileText, 
    Upload, 
    PlusCircle, 
    ArrowRight, 
    ArrowLeft, 
    Loader, 
    CheckCircle, 
    User, 
    Mail, 
    GraduationCap, 
    Briefcase, 
    Code, 
    Award,
    Sparkles,
    Lock,
    X
} from 'lucide-react';
import { useApp } from '../context/AppContext.jsx';

const STEPS = {
    INITIAL: 'INITIAL',
    TEMPLATE: 'TEMPLATE',
    UPLOAD: 'UPLOAD',
    BUILDER: 'BUILDER',
    PROCESSING: 'PROCESSING',
    RESULT: 'RESULT'
};

const TEMPLATES = [
    { id: 'modern', name: 'Modern Professional', premium: false, desc: 'Clean, balanced layout for all industries' },
    { id: 'minimal', name: 'Clean Minimal', premium: false, desc: 'Simple and elegant, focuses on content' },
    { id: 'tech', name: 'Tech Focused', premium: false, desc: 'Emphasizes skills and project tech stacks' },
    { id: 'creative', name: 'Creative Portfolio', premium: false, desc: 'Bold design for creative professionals' },
    { id: 'executive', name: 'Executive Star', premium: false, desc: 'Traditional and authoritative layout' }
];

const BUILDER_STEPS = [
    { id: 'personal', title: 'Personal Info', icon: <User size={20} /> },
    { id: 'education', title: 'Education', icon: <GraduationCap size={20} /> },
    { id: 'experience', title: 'Experience', icon: <Briefcase size={20} /> },
    { id: 'skills', title: 'Skills', icon: <Code size={20} /> },
    { id: 'projects', title: 'Projects', icon: <Award size={20} /> }
];

function createBuilderData(state, initialData = {}) {
    const experiences = initialData.experiences?.length
        ? initialData.experiences.map(exp => ({
            company: exp.company || '',
            title: exp.title || exp.enhanced || '',
            duration: exp.duration || '',
            description: Array.isArray(exp.details) ? exp.details.join(' ') : (exp.description || ''),
        }))
        : [{ company: '', title: '', duration: '', description: '' }];

    const projects = initialData.projects?.length
        ? initialData.projects.map(project => ({
            name: project.name || project.enhanced || '',
            description: project.description || (Array.isArray(project.details) ? project.details.join(' ') : ''),
            tech: project.tech || '',
        }))
        : [{ name: '', description: '', tech: '' }];

    const education = initialData.education?.length
        ? initialData.education.map(item => ({
            school: typeof item === 'string' ? item : (item.school || ''),
            degree: typeof item === 'string' ? '' : (item.degree || ''),
            year: typeof item === 'string' ? '' : (item.year || ''),
        }))
        : [{ school: '', degree: '', year: '' }];

    return {
        name: initialData.name || state.user?.name || '',
        email: initialData.email || initialData.contact?.email || state.user?.email || '',
        phone: initialData.phone || initialData.contact?.phone || '',
        location: initialData.location || initialData.contact?.location || '',
        education,
        experience: experiences,
        skills: Array.isArray(initialData.skills?.core)
            ? [...initialData.skills.core, ...(initialData.skills.additional || [])].join(', ')
            : (initialData.skills || ''),
        projects,
        certifications: Array.isArray(initialData.certifications)
            ? initialData.certifications.join(', ')
            : (initialData.certifications || '')
    };
}

function validateBuilderData(data) {
    if (!data.name.trim() || !data.email.trim() || !data.phone.trim() || !data.location.trim()) {
        return 'Name, email, phone, and location are required';
    }

    const hasEducation = (data.education || []).some(edu =>
        edu.school?.trim() && edu.degree?.trim()
    );
    if (!hasEducation) {
        return 'Add at least one education entry with school and degree';
    }

    const hasExperience = (data.experience || []).some(exp =>
        exp.company?.trim() && exp.title?.trim() && exp.description?.trim()
    );
    const hasProject = (data.projects || []).some(project =>
        project.name?.trim() && project.description?.trim()
    );
    if (!hasExperience && !hasProject) {
        return 'Add at least one experience or project with meaningful details';
    }

    const skillList = String(data.skills || '')
        .split(',')
        .map(skill => skill.trim())
        .filter(Boolean);
    if (skillList.length === 0) {
        return 'Add at least one skill';
    }

    return null;
}

export default function CVWalkthrough({ onComplete, onCancel = null, initialMode = null, initialData = null, initialTemplate = 'modern' }) {
    const { state, api, addToast } = useApp();
    const startingInBuilder = initialMode === 'BUILDER';
    const defaultBuilderData = useMemo(() => createBuilderData(state, initialData || {}), [state, initialData]);
    const [step, setStep] = useState(startingInBuilder ? STEPS.BUILDER : STEPS.INITIAL);
    const [builderStep, setBuilderStep] = useState(0);
    const [isProcessing, setIsProcessing] = useState(false);
    const [uploadFile, setUploadFile] = useState(null);
    const [selectedTemplate, setSelectedTemplate] = useState(initialTemplate || 'modern');
    const [path, setPath] = useState(startingInBuilder ? 'BUILDER' : null); // 'UPLOAD' or 'BUILDER'
    const isEditMode = startingInBuilder;
    
    // Case 2 Form State
    const [cvBuilderData, setCvBuilderData] = useState(defaultBuilderData);

    const handleFileUpload = async (e) => {
        const file = e.target.files[0];
        if (!file) return;
        
        console.log('📂 File selected:', file.name, file.size, file.type);
        setUploadFile(file);
        setStep(STEPS.PROCESSING);
        setIsProcessing(true);

        try {
            console.log('🚀 Uploading CV...');
            const data = await api.uploadCV(file);
            console.log('✅ Upload response:', data);
            
            if (data.success) {
                console.log('✨ Enhancing CV with template:', selectedTemplate);
                // Pass selected template to enhancement
                const enhanceData = await api.enhanceCV(data.analysis.id, selectedTemplate);
                console.log('✅ Enhance response:', enhanceData);
                
                if (enhanceData.success) {
                    onComplete(enhanceData.enhancedCV, data.analysis.id, selectedTemplate);
                }
            }
        } catch (err) {
            console.error('❌ Upload/Enhance failed:', err);
            addToast(err.message || 'Processing failed', 'error');
            setStep(STEPS.INITIAL);
        } finally {
            setIsProcessing(false);
        }
    };

    const handleBuilderSubmit = async () => {
        const validationError = validateBuilderData(cvBuilderData);
        if (validationError) {
            addToast(validationError, 'error');
            return;
        }

        setStep(STEPS.PROCESSING);
        setIsProcessing(true);

        try {
            const data = await api.generateCV({ ...cvBuilderData, template: selectedTemplate });
            if (data.success) {
                onComplete(data.enhancedCV, data.analysisId, selectedTemplate);
            }
        } catch (err) {
            addToast(err.message || 'Generation failed', 'error');
            setStep(STEPS.BUILDER);
        } finally {
            setIsProcessing(false);
        }
    };

    const updateFormData = (field, value, index = null, subfield = null) => {
        if (index !== null && subfield !== null) {
            const newList = [...cvBuilderData[field]];
            newList[index][subfield] = value;
            setCvBuilderData({ ...cvBuilderData, [field]: newList });
        } else {
            setCvBuilderData({ ...cvBuilderData, [field]: value });
        }
    };

    const addListItem = (field, emptyItem) => {
        setCvBuilderData({ ...cvBuilderData, [field]: [...cvBuilderData[field], emptyItem] });
    };

    const removeListItem = (field, index) => {
        const currentItems = cvBuilderData[field] || [];
        if (currentItems.length <= 1) return;

        setCvBuilderData({
            ...cvBuilderData,
            [field]: currentItems.filter((_, itemIndex) => itemIndex !== index),
        });
    };

    const handleTemplateContinue = () => {
        if (path === 'UPLOAD') {
            setStep(STEPS.UPLOAD);
            return;
        }

        setBuilderStep(0);
        setStep(STEPS.BUILDER);
    };

    const handleBuilderBack = () => {
        if (builderStep > 0) {
            setBuilderStep(prev => prev - 1);
            return;
        }

        if (isEditMode && typeof onCancel === 'function') {
            onCancel();
            return;
        }

        setStep(STEPS.TEMPLATE);
    };

    const renderInitial = () => (
        <div className="walkthrough-step">
            <h2 className="walkthrough-question">Do you have a CV?</h2>
            <div className="walkthrough-options">
                <motion.div 
                    className="walkthrough-option"
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                    onClick={() => {
                        setPath('UPLOAD');
                        setStep(STEPS.TEMPLATE);
                    }}
                >
                    <div className="option-icon">
                        <Upload size={32} />
                    </div>
                    <div className="option-title">Yes, I have one</div>
                    <div className="option-desc">Upload your PDF or DOCX file for professional formatting</div>
                </motion.div>

                <motion.div 
                    className="walkthrough-option"
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                    onClick={() => {
                        setPath('BUILDER');
                        setStep(STEPS.TEMPLATE);
                    }}
                >
                    <div className="option-icon">
                        <PlusCircle size={32} />
                    </div>
                    <div className="option-title">No, build one</div>
                    <div className="option-desc">Use our smart guided builder to create an ATS-ready CV</div>
                </motion.div>
            </div>
        </div>
    );

    const renderTemplateSelection = () => (
        <div className="walkthrough-step">
            <button className="btn-back" onClick={() => {
                if (isEditMode && typeof onCancel === 'function' && path === 'BUILDER') {
                    onCancel();
                    return;
                }
                setStep(STEPS.INITIAL);
            }}>
                <ArrowLeft size={18} /> Back
            </button>
            <h2 className="walkthrough-question">Choose your Template</h2>
            <p className="walkthrough-desc">Select a layout that fits your professional style</p>
            
            <div className="template-grid mt-6">
                {TEMPLATES.map(t => {
                    const isPremium = t.premium;
                    const isUserPremium = state.subscription?.tier === 'pro' || state.subscription?.tier === 'premium';
                    const isLocked = isPremium && !isUserPremium;

                    return (
                        <div 
                            key={t.id} 
                            className={`template-card ${selectedTemplate === t.id ? 'active' : ''} ${isLocked ? 'locked' : ''}`}
                            onClick={() => !isLocked && setSelectedTemplate(t.id)}
                            data-template={t.id}
                        >
                            <div className="template-preview-img">
                                {isLocked && (
                                    <div className="template-lock">
                                        <Lock size={20} />
                                        <span style={{ fontSize: '10px', fontWeight: 'bold', marginTop: '4px', letterSpacing: '1px' }}>PRO</span>
                                    </div>
                                )}
                            </div>
                            <div className="template-name" style={{ padding: '8px', fontSize: '12px', textAlign: 'center', fontWeight: 'bold' }}>{t.name}</div>
                            {selectedTemplate === t.id && (
                                <div className="template-check" style={{ position: 'absolute', top: '8px', right: '8px', background: 'white', borderRadius: '50%', width: '20px', height: '20px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                    <CheckCircle size={16} color="var(--primary-500)" />
                                </div>
                            )}
                        </div>
                    );
                })}
            </div>

            <button 
                className="btn btn-primary btn-lg mt-8"
                onClick={handleTemplateContinue}
            >
                Continue with {TEMPLATES.find(t => t.id === selectedTemplate)?.name} <ArrowRight size={18} />
            </button>
        </div>
    );

    const renderUpload = () => (
        <div className="walkthrough-step">
            <button className="btn-back" onClick={() => setStep(STEPS.TEMPLATE)}>
                <ArrowLeft size={18} /> Back
            </button>
            <h2 className="walkthrough-question">Upload your CV</h2>
            <div className="upload-zone">
                <input 
                    type="file" 
                    id="cv-upload" 
                    hidden 
                    accept=".pdf,.docx" 
                    onChange={handleFileUpload}
                />
                <label htmlFor="cv-upload" className="upload-label">
                    <div className="upload-icon">
                        <FileText size={48} />
                    </div>
                    <h3>Click to select or drag and drop</h3>
                    <p>PDF or DOCX (Max 5MB)</p>
                </label>
            </div>
        </div>
    );

    const renderBuilder = () => {
        const currentBuilder = BUILDER_STEPS[builderStep];
        
        return (
            <div className="walkthrough-step">
                <div className="wizard-progress">
                    {BUILDER_STEPS.map((s, idx) => (
                        <div key={s.id} className={`progress-dot ${idx <= builderStep ? 'active' : ''}`}>
                            {s.icon}
                        </div>
                    ))}
                </div>

                <div className="wizard-form">
                    <h2 className="form-section-title">{currentBuilder.title}</h2>
                    
                    {currentBuilder.id === 'personal' && (
                        <div className="wizard-grid">
                            <div className="form-group">
                                <label>Full Name</label>
                                <input 
                                    type="text" 
                                    value={cvBuilderData.name} 
                                    onChange={(e) => updateFormData('name', e.target.value)}
                                    placeholder="John Doe"
                                    required
                                />
                            </div>
                            <div className="form-group">
                                <label>Email</label>
                                <input 
                                    type="email" 
                                    value={cvBuilderData.email} 
                                    onChange={(e) => updateFormData('email', e.target.value)}
                                    placeholder="john@example.com"
                                    required
                                />
                            </div>
                            <div className="form-group">
                                <label>Phone</label>
                                <input 
                                    type="text" 
                                    value={cvBuilderData.phone} 
                                    onChange={(e) => updateFormData('phone', e.target.value)}
                                    placeholder="+1 234 567 890"
                                    required
                                />
                            </div>
                            <div className="form-group">
                                <label>Location</label>
                                <input 
                                    type="text" 
                                    value={cvBuilderData.location} 
                                    onChange={(e) => updateFormData('location', e.target.value)}
                                    placeholder="New York, NY"
                                    required
                                />
                            </div>
                        </div>
                    )}

                    {currentBuilder.id === 'education' && (
                        <div className="dynamic-list">
                            {cvBuilderData.education.map((edu, idx) => (
                                <div key={idx} className="list-item">
                                    {cvBuilderData.education.length > 1 && (
                                        <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: '0.5rem' }}>
                                            <button
                                                type="button"
                                                className="btn btn-ghost btn-sm"
                                                onClick={() => removeListItem('education', idx)}
                                                aria-label={`Remove education entry ${idx + 1}`}
                                            >
                                                <X size={16} />
                                            </button>
                                        </div>
                                    )}
                                    <div className="wizard-grid">
                                        <div className="form-group">
                                            <label>School/University</label>
                                            <input 
                                                type="text" 
                                                value={edu.school} 
                                                onChange={(e) => updateFormData('education', e.target.value, idx, 'school')}
                                                placeholder="e.g. Stanford University"
                                                required={idx === 0}
                                            />
                                        </div>
                                        <div className="form-group">
                                            <label>Degree</label>
                                            <input 
                                                type="text" 
                                                value={edu.degree} 
                                                onChange={(e) => updateFormData('education', e.target.value, idx, 'degree')}
                                                placeholder="e.g. Bachelor of Science in CS"
                                                required={idx === 0}
                                            />
                                        </div>
                                    </div>
                                </div>
                            ))}
                            <button className="btn btn-secondary btn-sm" onClick={() => addListItem('education', { school: '', degree: '', year: '' })}>
                                + Add Education
                            </button>
                        </div>
                    )}

                    {currentBuilder.id === 'experience' && (
                        <div className="dynamic-list">
                            {cvBuilderData.experience.map((exp, idx) => (
                                <div key={idx} className="list-item">
                                    {cvBuilderData.experience.length > 1 && (
                                        <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: '0.5rem' }}>
                                            <button
                                                type="button"
                                                className="btn btn-ghost btn-sm"
                                                onClick={() => removeListItem('experience', idx)}
                                                aria-label={`Remove experience entry ${idx + 1}`}
                                            >
                                                <X size={16} />
                                            </button>
                                        </div>
                                    )}
                                    <div className="wizard-grid">
                                        <div className="form-group">
                                            <label>Company</label>
                                            <input 
                                                type="text" 
                                                value={exp.company} 
                                                onChange={(e) => updateFormData('experience', e.target.value, idx, 'company')}
                                                placeholder="e.g. Google"
                                                required={idx === 0}
                                            />
                                        </div>
                                        <div className="form-group">
                                            <label>Title</label>
                                            <input 
                                                type="text" 
                                                value={exp.title} 
                                                onChange={(e) => updateFormData('experience', e.target.value, idx, 'title')}
                                                placeholder="e.g. Software Engineer"
                                                required={idx === 0}
                                            />
                                        </div>
                                    </div>
                                    <div className="form-group mt-2">
                                        <label>Description (Achievements)</label>
                                        <textarea 
                                            value={exp.description} 
                                            onChange={(e) => updateFormData('experience', e.target.value, idx, 'description')}
                                            placeholder="Example: Increased customer satisfaction by 25% through implementing a new CRM system..."
                                            rows={4}
                                            required={idx === 0}
                                        />
                                    </div>
                                </div>
                            ))}
                            <button className="btn btn-secondary btn-sm" onClick={() => addListItem('experience', { company: '', title: '', duration: '', description: '' })}>
                                + Add Experience
                            </button>
                        </div>
                    )}

                    {currentBuilder.id === 'skills' && (
                        <div className="form-group">
                            <label>Skills (Comma separated)</label>
                            <textarea 
                                value={cvBuilderData.skills} 
                                onChange={(e) => updateFormData('skills', e.target.value)}
                                placeholder="React, Node.js, Python, Project Management..."
                                rows={6}
                                required
                            />
                        </div>
                    )}

                    {currentBuilder.id === 'projects' && (
                        <div className="dynamic-list">
                            {cvBuilderData.projects.map((proj, idx) => (
                                <div key={idx} className="list-item">
                                    {cvBuilderData.projects.length > 1 && (
                                        <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: '0.5rem' }}>
                                            <button
                                                type="button"
                                                className="btn btn-ghost btn-sm"
                                                onClick={() => removeListItem('projects', idx)}
                                                aria-label={`Remove project entry ${idx + 1}`}
                                            >
                                                <X size={16} />
                                            </button>
                                        </div>
                                    )}
                                    <div className="wizard-grid">
                                        <div className="form-group">
                                            <label>Project Name</label>
                                            <input 
                                                type="text" 
                                                value={proj.name} 
                                                onChange={(e) => updateFormData('projects', e.target.value, idx, 'name')}
                                                placeholder="e.g. E-commerce Platform"
                                                required={idx === 0}
                                            />
                                        </div>
                                        <div className="form-group">
                                            <label>Tech Stack</label>
                                            <input 
                                                type="text" 
                                                value={proj.tech} 
                                                onChange={(e) => updateFormData('projects', e.target.value, idx, 'tech')}
                                                placeholder="e.g. React, Node.js, MongoDB"
                                            />
                                        </div>
                                    </div>
                                    <div className="form-group mt-2">
                                        <label>Description</label>
                                        <textarea 
                                            value={proj.description} 
                                            onChange={(e) => updateFormData('projects', e.target.value, idx, 'description')}
                                            placeholder="Describe what you built and the impact it had..."
                                            rows={3}
                                            required={idx === 0}
                                        />
                                    </div>
                                </div>
                            ))}
                            <button className="btn btn-secondary btn-sm" onClick={() => addListItem('projects', { name: '', description: '', tech: '' })}>
                                + Add Project
                            </button>
                        </div>
                    )}
                </div>

                <div className="wizard-actions">
                    <button 
                        className="btn btn-secondary" 
                        onClick={handleBuilderBack}
                    >
                        <ArrowLeft size={18} /> Back
                    </button>
                    
                    {builderStep < BUILDER_STEPS.length - 1 ? (
                        <button 
                            className="btn btn-primary"
                            onClick={() => setBuilderStep(prev => prev + 1)}
                        >
                            Next Step <ArrowRight size={18} />
                        </button>
                    ) : (
                        <button 
                            className="btn btn-primary"
                            onClick={handleBuilderSubmit}
                        >
                            Generate My CV <Sparkles size={18} />
                        </button>
                    )}
                </div>
            </div>
        );
    };

    const renderProcessing = () => (
        <div className="walkthrough-step processing-step">
            <div className="processing-animation">
                <Loader size={64} className="spin text-primary" />
                <div className="processing-glow" />
            </div>
            <h2 className="walkthrough-question">Formatting your professional CV...</h2>
            <div className="processing-status">
                <div className="status-item active">
                    <CheckCircle size={20} />
                    <span>Organizing sections</span>
                </div>
                <div className="status-item active">
                    <CheckCircle size={20} />
                    <span>Applying professional template</span>
                </div>
                <div className="status-item active">
                    <Loader size={20} className="spin" />
                    <span>Finalizing layout</span>
                </div>
            </div>
            <p className="processing-note">This only takes a few seconds.</p>
        </div>
    );

    return (
        <div className="cv-walkthrough">
            <AnimatePresence mode="wait">
                <motion.div
                    key={step === STEPS.BUILDER ? `${step}-${builderStep}` : step}
                    initial={{ opacity: 0, x: 20 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -20 }}
                    transition={{ duration: 0.3 }}
                >
                    {step === STEPS.INITIAL && renderInitial()}
                    {step === STEPS.TEMPLATE && renderTemplateSelection()}
                    {step === STEPS.UPLOAD && renderUpload()}
                    {step === STEPS.BUILDER && renderBuilder()}
                    {step === STEPS.PROCESSING && renderProcessing()}
                </motion.div>
            </AnimatePresence>
        </div>
    );
}

import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
    Sparkles, 
    Download, 
    CheckCircle, 
    ArrowRight, 
    Loader, 
    FileText, 
    Zap, 
    Target, 
    Copy, 
    Lock,
    Eye,
    Layout,
    RefreshCw
} from 'lucide-react';
import { useApp } from '../../context/AppContext.jsx';
import CVWalkthrough from '../../components/CVWalkthrough.jsx';
import './DashboardPages.css';

const TEMPLATES = [
    { id: 'modern', name: 'Modern Professional', premium: false },
    { id: 'minimal', name: 'Clean Minimal', premium: false },
    { id: 'tech', name: 'Tech Focused', premium: false },
    { id: 'creative', name: 'Creative Portfolio', premium: false },
    { id: 'executive', name: 'Executive Star', premium: false }
];

export default function CVEnhancePage() {
    const { state, dispatch, addToast, api } = useApp();
    const [isEnhancing, setIsEnhancing] = useState(false);
    const [selectedTemplate, setSelectedTemplate] = useState(state.enhancedCV?.templateId || 'modern');
    const [showWalkthrough, setShowWalkthrough] = useState(!state.enhancedCV);

    const isPremium = state.subscription?.tier === 'pro' || state.subscription?.tier === 'premium';

    const handleWalkthroughComplete = (enhancedCV, analysisId, templateId) => {
        dispatch({ type: 'SET_ENHANCED_CV', payload: enhancedCV });
        if (templateId) {
            setSelectedTemplate(templateId);
        }
        setShowWalkthrough(false);
        addToast('CV Formatted Successfully! ✨', 'success');
    };

    const handleEnhance = async () => {
        if (!state.currentAnalysisId) {
            addToast('Please analyze your CV first', 'error');
            return;
        }

        setIsEnhancing(true);
        try {
            const data = await api.enhanceCV(state.currentAnalysisId, selectedTemplate);
            if (data.success) {
                dispatch({ type: 'SET_ENHANCED_CV', payload: data.enhancedCV });
                if (data.user) {
                    dispatch({ type: 'UPDATE_USER', payload: data.user });
                }
                addToast('CV formatted successfully! ✨', 'success');
            }
        } catch (err) {
            addToast(err.message || 'Enhancement failed', 'error');
        }
        setIsEnhancing(false);
    };

    const handleDownload = () => {
        if (!state.enhancedCV) return;
        
        const previewElement = document.getElementById('cv-export-preview');
        if (!previewElement) return;

        const content = previewElement.outerHTML;
        const filename = `${(state.user?.name || 'Enhanced_CV').replace(/\s+/g, '_')}`;

        const printWindow = window.open('', '_blank');
        if (!printWindow) {
            addToast('Pop-up blocker is preventing the PDF download. Please allow popups.', 'error');
            return;
        }

        printWindow.document.write(`
            <html>
                <head>
                    <title>${filename}</title>
                    <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;600;800&family=JetBrains+Mono&display=swap" rel="stylesheet">
                    <style>
                        @page { margin: 0; size: A4 portrait; }
                        body { 
                            margin: 0; 
                            padding: 10mm;
                            -webkit-print-color-adjust: exact; 
                            print-color-adjust: exact; 
                            font-family: 'Inter', sans-serif;
                            background: white;
                        }
                        
                        /* Base CV Paper Styles */
                        .cv-preview-paper {
                            background: white;
                            color: #2c3e50;
                            line-height: 1.6;
                            text-align: left;
                        }
                        .cv-header {
                            border-bottom: 2px solid #edf2f7;
                            padding-bottom: 16px;
                            margin-bottom: 24px;
                            text-align: center;
                        }
                        .cv-header h1 {
                            font-size: 32px;
                            font-weight: 800;
                            color: #1a202c;
                            margin: 0 0 8px 0;
                            letter-spacing: -0.02em;
                        }
                        .cv-header p {
                            color: #718096;
                            font-size: 14px;
                            margin: 0;
                        }
                        .cv-section { margin-bottom: 24px; page-break-inside: avoid; }
                        .cv-section h4 {
                            font-size: 14px;
                            font-weight: 800;
                            text-transform: uppercase;
                            letter-spacing: 0.1em;
                            color: #6366f1;
                            border-bottom: 2px solid #edf2f7;
                            padding-bottom: 8px;
                            margin: 24px 0 16px 0;
                        }
                        .skills-grid { display: flex; flex-wrap: wrap; gap: 8px; }
                        .skill-tag {
                            background: #edf2f7;
                            color: #2d3748;
                            font-weight: 600;
                            padding: 4px 12px;
                            border-radius: 6px;
                            font-size: 12px;
                        }
                        .experience-item { margin-bottom: 24px; page-break-inside: avoid; }
                        .exp-header {
                            display: flex;
                            justify-content: space-between;
                            font-size: 14px;
                            margin-bottom: 4px;
                        }
                        .exp-header strong { font-size: 16px; color: #2d3748; }
                        .exp-company {
                            font-weight: 600;
                            color: #4a5568;
                            margin: 0 0 8px 0;
                            font-size: 14px;
                        }
                        .exp-details { margin: 8px 0 0 0; padding-left: 16px; font-size: 14px; }
                        .exp-details li { color: #4a5568; margin-bottom: 6px; }
                        .education-list { margin: 0; padding-left: 16px; }
                        .education-list li { margin-bottom: 4px; color: #4a5568; font-size: 14px; }

                        /* Template Variations */
                        
                        /* 1. Modern Professional */
                        .template-modern .cv-header { 
                            display: flex; 
                            flex-direction: column;
                            align-items: flex-start;
                            border-bottom: 4px solid #6366f1; 
                            text-align: left;
                            padding-bottom: 24px;
                        }
                        .template-modern .cv-header p {
                            background: #f1f5f9;
                            padding: 6px 12px;
                            border-radius: 6px;
                            margin-top: 12px;
                            display: inline-block;
                            color: #4338ca;
                            font-weight: 600;
                        }
                        .template-modern .cv-section h4 { 
                            color: #4f46e5; 
                            border-bottom: 2px solid #e0e7ff; 
                            font-size: 15px;
                        }
                        .template-modern .experience-item {
                            border-left: 3px solid #e0e7ff;
                            padding-left: 16px;
                            margin-left: 8px;
                        }

                        /* 2. Clean Minimal */
                        .template-minimal { font-family: 'Inter', sans-serif; letter-spacing: -0.01em; }
                        .template-minimal .cv-header { 
                            text-align: left; 
                            border: none; 
                            margin-bottom: 40px;
                        }
                        .template-minimal .cv-header h1 {
                            font-weight: 300;
                            font-size: 42px;
                            letter-spacing: -0.03em;
                        }
                        .template-minimal .cv-section h4 { 
                            border: none; 
                            font-weight: 800; 
                            color: #111; 
                            font-size: 12px;
                            letter-spacing: 0.15em;
                            margin-bottom: 8px;
                        }
                        .template-minimal .exp-header strong { font-weight: 700; color: #000; }
                        .template-minimal .exp-company { font-weight: 400; color: #666; }
                        .template-minimal .skill-tag { background: transparent; border: 1px solid #ccc; border-radius: 20px; }

                        /* 3. Tech Focused */
                        .template-tech { font-family: 'JetBrains Mono', monospace; background: #fafafa; }
                        .template-tech .cv-header {
                            background: #111827;
                            color: white;
                            padding: 32px;
                            border-radius: 8px;
                            border-bottom: 4px solid #10b981;
                            margin: -32px -32px 32px -32px;
                        }
                        .template-tech .cv-header h1 { color: white; margin-top: 0; }
                        .template-tech .cv-header p { color: #9ca3af; }
                        .template-tech .cv-section h4 { 
                            color: #111827; 
                            border-bottom-color: #10b981; 
                            display: inline-block;
                            border-bottom-width: 4px;
                        }
                        .template-tech .skill-tag { background: #ecfdf5; color: #059669; border: 1px solid #34d399; border-radius: 0; }
                        .template-tech .exp-header { font-weight: bold; }

                        /* 4. Creative Portfolio */
                        .template-creative { font-family: 'Outfit', sans-serif; }
                        .template-creative .cv-header {
                            background: linear-gradient(135deg, #ec4899, #8b5cf6);
                            color: white;
                            padding: 40px;
                            border-radius: 16px;
                            text-align: center;
                            border: none;
                        }
                        .template-creative .cv-header h1 { color: white; font-size: 48px; margin-bottom: 0px; margin-top: 0;}
                        .template-creative .cv-header p { color: #fdf2f8; font-size: 16px; opacity: 0.9; }
                        .template-creative .cv-section h4 { 
                            color: #ec4899; 
                            border-bottom: 2px dashed #fbcfe8; 
                            font-size: 18px;
                        }
                        .template-creative .skill-tag { 
                            background: #fdf2f8; 
                            color: #be185d; 
                            border-radius: 20px; 
                            font-weight: 800;
                        }

                        /* 5. Executive Star */
                        .template-executive { font-family: 'Georgia', serif; }
                        .template-executive .cv-header { 
                            text-align: center; 
                            border-bottom: 3px double #0f172a; 
                            border-top: 3px double #0f172a; 
                            padding: 32px 0; 
                            margin-bottom: 40px;
                        }
                        .template-executive .cv-header h1 { text-transform: uppercase; letter-spacing: 0.1em; color: #0f172a; }
                        .template-executive .cv-section h4 { 
                            color: #0f172a; 
                            text-align: center; 
                            border: none; 
                            font-size: 16px;
                            position: relative;
                        }
                        .template-executive .cv-section h4::after {
                            content: '';
                            position: absolute;
                            bottom: -8px;
                            left: 50%;
                            transform: translateX(-50%);
                            width: 40px;
                            height: 2px;
                            background: #0f172a;
                        }
                        .template-executive .skill-tag { background: white; border: 1px solid #cbd5e1; border-radius: 0; font-family: 'Arial', sans-serif; }

                    </style>
                </head>
                <body>
                    ${content}
                    <script>
                        window.onload = () => {
                            setTimeout(() => {
                                window.print();
                            }, 500); // Give fonts time to load
                        };
                    </script>
                </body>
            </html>
        `);
        printWindow.document.close();
        addToast('PDF ready! Choose "Save as PDF" in the dialog.', 'success');
    };

    const renderATSScore = (score) => {
        const color = score >= 85 ? '#10b981' : score >= 70 ? '#f59e0b' : '#ef4444';
        return (
            <div className="ats-score-container">
                <div className="ats-score-circle">
                    <svg viewBox="0 0 36 36" className="circular-chart">
                        <path className="circle-bg"
                            d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                            fill="none" stroke="#eee" strokeWidth="2"
                        />
                        <path className="circle"
                            strokeDasharray={`${score}, 100`}
                            d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                            fill="none" stroke={color} strokeWidth="2" strokeLinecap="round"
                        />
                    </svg>
                    <div className="ats-score-value">
                        <span className="score-num" style={{ color }}>{score}%</span>
                        <span className="score-label">ATS Score</span>
                    </div>
                </div>
                <div className="ats-status">
                    {score >= 85 ? (
                        <span className="badge badge-success"><CheckCircle size={12} /> Optimized for ATS</span>
                    ) : (
                        <span className="badge badge-warning"><Zap size={12} /> Needs Optimization</span>
                    )}
                </div>
            </div>
        );
    };

    return (
        <div className="page-cv-enhance">
            <motion.div className="page-header" initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }}>
                <div>
                    <h1 className="page-title">CV Designer</h1>
                    <p className="page-subtitle">Professional templates and formatting for your career</p>
                </div>
                {state.enhancedCV && (
                    <button className="btn btn-secondary" onClick={() => setShowWalkthrough(true)}>
                        <RefreshCw size={18} /> Edit Details
                    </button>
                )}
            </motion.div>

            {showWalkthrough ? (
                <CVWalkthrough onComplete={handleWalkthroughComplete} />
            ) : (
                <div className="enhance-content-grid">
                    {/* Left: Preview */}
                    <div className="cv-preview-section">
                        <div className="section-card">
                            <div className="card-header">
                                <h3 className="card-title"><Eye size={20} /> CV Preview</h3>
                                <div className="card-actions">
                                    <button className="btn btn-sm btn-secondary" onClick={() => navigator.clipboard.writeText(buildEnhancedText(state.enhancedCV))}>
                                        <Copy size={16} /> Copy Text
                                    </button>
                                </div>
                            </div>
                            
                            <div id="cv-export-preview" className={`cv-preview-paper template-${selectedTemplate}`}>
                                <header className="cv-header">
                                    <h1>{state.user?.name}</h1>
                                    <p>{state.user?.email} | {state.selectedCareerTrack?.title}</p>
                                </header>
                                
                                <section className="cv-section">
                                      <h4>Professional Summary</h4>
                                      <p style={{ fontSize: '14px', color: '#4a5568' }}>{state.enhancedCV.summary}</p>
                                  </section>

                                 <section className="cv-section">
                                     <h4>Core Expertise</h4>
                                     <div className="skills-grid">
                                         {(state.enhancedCV.skills?.core || []).map(s => <span key={s} className="skill-tag">{s}</span>)}
                                     </div>
                                 </section>

                                 {state.enhancedCV.experiences?.length > 0 && (
                                     <section className="cv-section">
                                         <h4>Professional Experience</h4>
                                         {state.enhancedCV.experiences.map((exp, i) => (
                                             <div key={i} className="experience-item">
                                                 <div className="exp-header">
                                                     <strong>{exp.title}</strong>
                                                     <span>{['one', '...', 'Dates'].includes(exp.duration) ? '' : exp.duration}</span>
                                                 </div>
                                                 <p className="exp-company">{exp.company}</p>
                                                 <ul className="exp-details">
                                                     {(exp.details || []).map((d, di) => <li key={di}>{d}</li>)}
                                                 </ul>
                                             </div>
                                         ))}
                                     </section>
                                 )}

                                 {state.enhancedCV.projects?.length > 0 && (
                                     <section className="cv-section">
                                         <h4>Projects</h4>
                                         {state.enhancedCV.projects.map((proj, i) => (
                                             <div key={i} className="experience-item">
                                                 <div className="exp-header">
                                                     <strong>{proj.name}</strong>
                                                 </div>
                                                 <p className="exp-company">{proj.tech || proj.enhanced}</p>
                                                 <ul className="exp-details">
                                                     {(proj.details || []).map((d, di) => <li key={di}>{d}</li>)}
                                                 </ul>
                                             </div>
                                         ))}
                                     </section>
                                 )}

                                 {state.enhancedCV.education?.length > 0 && (
                                     <section className="cv-section">
                                         <h4>Education</h4>
                                         <ul className="education-list">
                                             {state.enhancedCV.education.map((edu, i) => (
                                                 <li key={i}>{edu}</li>
                                             ))}
                                         </ul>
                                     </section>
                                 )}

                                 {state.enhancedCV.certifications?.length > 0 && (
                                     <section className="cv-section">
                                         <h4>Certifications</h4>
                                         <ul className="education-list">
                                             {state.enhancedCV.certifications.map((cert, i) => (
                                                 <li key={i}>{cert}</li>
                                             ))}
                                         </ul>
                                     </section>
                                 )}
                            </div>
                        </div>
                    </div>

                    {/* Right: Controls */}
                    <div className="cv-controls-section">
                        {renderATSScore(state.enhancedCV.atsScore || 85)}

                        <div className="section-card mt-4">
                            <h3 className="card-title"><Layout size={20} /> Choose Template</h3>
                            <div className="template-grid">
                                {TEMPLATES.map(t => (
                                    <div 
                                        key={t.id} 
                                        className={`template-card ${selectedTemplate === t.id ? 'active' : ''} ${t.premium && !isPremium ? 'locked' : ''}`}
                                        onClick={() => (!t.premium || isPremium) && setSelectedTemplate(t.id)}
                                        data-template={t.id}
                                    >
                                        <div className="template-preview-img">
                                            {t.premium && !isPremium && (
                                                <div className="template-lock">
                                                    <Lock size={16} />
                                                    <span style={{ fontSize: '8px', fontWeight: 'bold', marginTop: '2px', letterSpacing: '1px' }}>PRO</span>
                                                </div>
                                            )}
                                        </div>
                                        <div className="template-name" style={{ padding: '6px', fontSize: '11px', textAlign: 'center', fontWeight: 'bold' }}>{t.name}</div>
                                        {selectedTemplate === t.id && (
                                            <div className="template-check" style={{ position: 'absolute', top: '4px', right: '4px', background: 'white', borderRadius: '50%', width: '16px', height: '16px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                                <CheckCircle size={12} color="var(--primary-500)" />
                                            </div>
                                        )}
                                    </div>
                                ))}
                            </div>
                        </div>

                        <div className="enhance-actions mt-6">
                            <button 
                                className="btn btn-primary btn-lg w-100" 
                                onClick={handleDownload}
                                disabled={isEnhancing}
                            >
                                {isEnhancing ? <Loader className="spin" /> : <Download />}
                                Download CV
                            </button>
                            
                            {!isPremium && (
                                <div className="premium-upsell">
                                    <Sparkles size={16} />
                                    <p>Unlock <strong>Tech Focused</strong> and <strong>Executive</strong> templates with Pro.</p>
                                    <a href="/dashboard/settings" className="btn btn-sm btn-outline-primary">Upgrade</a>
                                </div>
                            )}
                        </div>

                        <div className="ai-improvements-card mt-4">
                            <h4 className="small-title">Design Highlights</h4>
                            <ul className="improvement-list">
                                <li><CheckCircle size={14} /> Professional hierarchy</li>
                                <li><CheckCircle size={14} /> ATS-friendly structure</li>
                                <li><CheckCircle size={14} /> Modern typography</li>
                            </ul>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}

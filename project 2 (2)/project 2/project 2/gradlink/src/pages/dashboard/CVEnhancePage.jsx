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
import html2canvas from 'html2canvas';
import { jsPDF } from 'jspdf';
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

    const editableCvData = {
        name: state.enhancedCV?.name || state.user?.name || '',
        email: state.enhancedCV?.contact?.email || state.user?.email || '',
        phone: state.enhancedCV?.contact?.phone || '',
        location: state.enhancedCV?.contact?.location || '',
        skills: state.enhancedCV?.skills || {},
        experiences: state.enhancedCV?.experiences || [],
        projects: state.enhancedCV?.projects || [],
        education: state.enhancedCV?.education || [],
        certifications: state.enhancedCV?.certifications || [],
        contact: state.enhancedCV?.contact || {},
    };

    const isPremium = state.subscription?.tier === 'pro' || state.subscription?.tier === 'premium';
    const headerContactParts = [
        state.enhancedCV?.contact?.email || state.user?.email || '',
        state.enhancedCV?.contact?.phone || '',
        state.enhancedCV?.contact?.location || '',
        state.selectedCareerTrack?.title || '',
    ].filter(Boolean);

    const handleWalkthroughComplete = (enhancedCV, analysisId, templateId) => {
        dispatch({
            type: 'SET_ENHANCED_CV',
            payload: { enhancedCV, analysisId },
        });
        if (templateId) {
            setSelectedTemplate(templateId);
        }
        setShowWalkthrough(false);
        addToast('CV Formatted Successfully! ✨', 'success');
    };

    const handleEnhance = async () => {
        const analysisId = state.currentAnalysisId || state.cvAnalysis?._id || state.cvAnalysis?.id || null;
        if (!analysisId) {
            addToast('Please analyze your CV first', 'error');
            return;
        }

        setIsEnhancing(true);
        try {
            const data = await api.enhanceCV(analysisId, selectedTemplate);
            if (data.success) {
                dispatch({
                    type: 'SET_ENHANCED_CV',
                    payload: { enhancedCV: data.enhancedCV, analysisId },
                });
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

    const handleDownload = async () => {
        if (!state.enhancedCV) return;
        
        const previewElement = document.getElementById('cv-export-preview');
        if (!previewElement) return;
        const filename = `${(state.enhancedCV?.name || state.user?.name || 'Enhanced_CV').replace(/\s+/g, '_')}`;
        const exportNode = previewElement.cloneNode(true);
        const mountNode = document.createElement('div');
        mountNode.style.position = 'fixed';
        mountNode.style.left = '-10000px';
        mountNode.style.top = '0';
        mountNode.style.width = '794px';
        mountNode.style.background = '#ffffff';
        mountNode.style.padding = '24px';
        mountNode.style.boxSizing = 'border-box';
        exportNode.style.width = '100%';
        exportNode.style.background = '#ffffff';
        mountNode.appendChild(exportNode);
        document.body.appendChild(mountNode);

        try {
            const canvas = await html2canvas(exportNode, {
                scale: 2,
                useCORS: true,
                backgroundColor: '#ffffff',
            });
            const pdf = new jsPDF('p', 'mm', 'a4');
            const pageWidth = pdf.internal.pageSize.getWidth();
            const pageHeight = pdf.internal.pageSize.getHeight();
            const margin = 8;
            const imgWidth = pageWidth - margin * 2;
            const imgHeight = (canvas.height * imgWidth) / canvas.width;
            const imgData = canvas.toDataURL('image/png');

            let heightLeft = imgHeight;
            let position = margin;

            pdf.addImage(imgData, 'PNG', margin, position, imgWidth, imgHeight);
            heightLeft -= pageHeight - margin * 2;

            while (heightLeft > 0) {
                position = heightLeft - imgHeight + margin;
                pdf.addPage();
                pdf.addImage(imgData, 'PNG', margin, position, imgWidth, imgHeight);
                heightLeft -= pageHeight - margin * 2;
            }

            pdf.save(`${filename}.pdf`);
            addToast('PDF downloaded successfully!', 'success');
        } catch {
            addToast('Failed to generate PDF', 'error');
        } finally {
            document.body.removeChild(mountNode);
        }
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
                        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10 }}>
                            <span className="badge badge-warning"><Zap size={12} /> Needs Optimization</span>
                            <button
                                type="button"
                                className="btn btn-secondary btn-sm"
                                onClick={handleEnhance}
                                disabled={isEnhancing}
                            >
                                {isEnhancing ? <Loader size={14} className="spin" /> : <Sparkles size={14} />}
                                Optimize CV
                            </button>
                        </div>
                    )}
                </div>
            </div>
        );
    };

    return (
        <div className="page-cv-enhance">
            <motion.div className="page-header" initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }}>
                <div>
                    <h1 className="page-title">CV Export</h1>
                    <p className="page-subtitle">Create, format, preview, and download your final CV from one place.</p>
                </div>
                {state.enhancedCV && (
                    <button className="btn btn-secondary" onClick={() => setShowWalkthrough(true)}>
                        <RefreshCw size={18} /> Edit Details
                    </button>
                )}
            </motion.div>

            {showWalkthrough ? (
                <CVWalkthrough
                    onComplete={handleWalkthroughComplete}
                    onCancel={() => setShowWalkthrough(false)}
                    initialMode={state.enhancedCV ? 'BUILDER' : null}
                    initialData={state.enhancedCV ? editableCvData : null}
                    initialTemplate={selectedTemplate}
                />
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
                                    <h1>{state.enhancedCV?.name || state.user?.name}</h1>
                                    <p>{headerContactParts.join(' | ')}</p>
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
                                                 {(proj.tech || proj.technologies?.length) && (
                                                     <p className="exp-company">{proj.tech || proj.technologies.join(', ')}</p>
                                                 )}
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

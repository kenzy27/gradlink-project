import { useState, useRef } from 'react';
import { motion } from 'framer-motion';
import { FileDown, Eye, Palette, CheckCircle, Loader, FileText, Briefcase, GraduationCap, Code, Mail, Phone, MapPin } from 'lucide-react';
import { useApp } from '../../context/AppContext.jsx';
import './DashboardPages.css';

const TEMPLATES = [
    { id: 'modern', name: 'Modern', desc: 'Clean & bold with accent colors', icon: '🎨' },
    { id: 'classic', name: 'Classic', desc: 'Traditional professional format', icon: '📄' },
    { id: 'minimal', name: 'Minimal', desc: 'Sleek, whitespace-focused design', icon: '✨' },
];

const TEMPLATE_STYLES = {
    modern: {
        fontFamily: "'Inter', 'Segoe UI', sans-serif",
        headerBg: 'linear-gradient(135deg, #6366f1, #8b5cf6)',
        headerColor: '#ffffff',
        accentColor: '#6366f1',
        sectionBorder: '3px solid #6366f1',
        bodyBg: '#ffffff',
        textColor: '#1e293b',
        subtextColor: '#64748b',
    },
    classic: {
        fontFamily: "'Georgia', 'Times New Roman', serif",
        headerBg: '#1e293b',
        headerColor: '#ffffff',
        accentColor: '#1e293b',
        sectionBorder: '2px solid #1e293b',
        bodyBg: '#ffffff',
        textColor: '#1e293b',
        subtextColor: '#475569',
    },
    minimal: {
        fontFamily: "'Inter', 'Helvetica', sans-serif",
        headerBg: 'transparent',
        headerColor: '#0f172a',
        accentColor: '#94a3b8',
        sectionBorder: '1px solid #e2e8f0',
        bodyBg: '#ffffff',
        textColor: '#334155',
        subtextColor: '#94a3b8',
    },
};

function buildCVHTML(data, templateId, userName) {
    const style = TEMPLATE_STYLES[templateId];
    const cv = data;
    const name = userName || 'Your Name';
    const skills = cv?.skills || {};
    const experiences = cv?.experiences || [];
    const projects = cv?.projects || [];
    const education = cv?.education || [];

    const isMinimal = templateId === 'minimal';

    return `
    <div style="font-family: ${style.fontFamily}; color: ${style.textColor}; max-width: 800px; margin: 0 auto; background: ${style.bodyBg}; line-height: 1.6;">
        <!-- Header -->
        <div style="background: ${style.headerBg}; color: ${style.headerColor}; padding: ${isMinimal ? '24px 0' : '32px 40px'}; ${isMinimal ? 'border-bottom: 2px solid #e2e8f0;' : 'border-radius: 0;'}">
            <h1 style="font-size: ${isMinimal ? '28px' : '26px'}; margin: 0 0 4px 0; font-weight: 700; letter-spacing: -0.5px;">${name}</h1>
            ${cv?.summary ? `<p style="font-size: 13px; margin: 8px 0 0 0; opacity: 0.9; line-height: 1.6; max-width: 650px;">${cv.summary}</p>` : ''}
        </div>

        <div style="padding: ${isMinimal ? '24px 0' : '24px 40px'};">
            <!-- Skills -->
            ${(skills.core?.length || skills.additional?.length) ? `
            <div style="margin-bottom: 24px;">
                <h2 style="font-size: 14px; font-weight: 700; text-transform: uppercase; letter-spacing: 1.5px; color: ${style.accentColor}; margin-bottom: 12px; padding-bottom: 8px; border-bottom: ${style.sectionBorder};">Technical Skills</h2>
                ${skills.core?.length ? `<div style="margin-bottom: 8px;">
                    <span style="font-weight: 600; font-size: 12px; color: ${style.subtextColor};">Core: </span>
                    <span style="font-size: 13px;">${skills.core.join(' • ')}</span>
                </div>` : ''}
                ${skills.additional?.length ? `<div>
                    <span style="font-weight: 600; font-size: 12px; color: ${style.subtextColor};">Additional: </span>
                    <span style="font-size: 13px;">${skills.additional.join(' • ')}</span>
                </div>` : ''}
                ${skills.suggested?.length ? `<div style="margin-top: 4px;">
                    <span style="font-weight: 600; font-size: 12px; color: ${style.subtextColor};">Recommended: </span>
                    <span style="font-size: 13px; font-style: italic; color: ${style.subtextColor};">${skills.suggested.join(' • ')}</span>
                </div>` : ''}
            </div>` : ''}

            <!-- Experience -->
            ${experiences.length ? `
            <div style="margin-bottom: 24px;">
                <h2 style="font-size: 14px; font-weight: 700; text-transform: uppercase; letter-spacing: 1.5px; color: ${style.accentColor}; margin-bottom: 12px; padding-bottom: 8px; border-bottom: ${style.sectionBorder};">Experience</h2>
                ${experiences.map(exp => `
                    <div style="margin-bottom: 16px;">
                        <div style="font-weight: 600; font-size: 14px;">${exp.enhanced || exp.title || ''}</div>
                        ${exp.company ? `<div style="font-size: 12px; color: ${style.subtextColor};">${exp.company}${exp.duration ? ` • ${exp.duration}` : ''}</div>` : ''}
                        ${exp.details?.length ? `<ul style="margin: 6px 0 0 16px; padding: 0;">
                            ${exp.details.map(d => `<li style="font-size: 13px; margin-bottom: 3px; color: ${style.textColor};">${d}</li>`).join('')}
                        </ul>` : ''}
                    </div>
                `).join('')}
            </div>` : ''}

            <!-- Projects -->
            ${projects.length ? `
            <div style="margin-bottom: 24px;">
                <h2 style="font-size: 14px; font-weight: 700; text-transform: uppercase; letter-spacing: 1.5px; color: ${style.accentColor}; margin-bottom: 12px; padding-bottom: 8px; border-bottom: ${style.sectionBorder};">Projects</h2>
                ${projects.map(proj => `
                    <div style="margin-bottom: 12px;">
                        <div style="font-weight: 600; font-size: 14px;">${proj.enhanced || proj.name || ''}</div>
                        ${proj.description ? `<div style="font-size: 13px; color: ${style.subtextColor}; margin-top: 2px;">${proj.description}</div>` : ''}
                    </div>
                `).join('')}
            </div>` : ''}

            <!-- Education -->
            ${education.length ? `
            <div style="margin-bottom: 24px;">
                <h2 style="font-size: 14px; font-weight: 700; text-transform: uppercase; letter-spacing: 1.5px; color: ${style.accentColor}; margin-bottom: 12px; padding-bottom: 8px; border-bottom: ${style.sectionBorder};">Education</h2>
                ${education.map(e => `<div style="font-size: 13px; margin-bottom: 4px;">${e}</div>`).join('')}
            </div>` : ''}
        </div>

        <!-- Footer -->
        <div style="text-align: center; padding: 16px 40px; border-top: 1px solid #e2e8f0; font-size: 10px; color: #94a3b8;">
            Enhanced by GradLink AI • ${new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long' })}
        </div>
    </div>`;
}

export default function CVExportPage() {
    const { state, addToast } = useApp();
    const [selectedTemplate, setSelectedTemplate] = useState('modern');
    const [isExporting, setIsExporting] = useState(false);
    const previewRef = useRef(null);

    const cvData = state.enhancedCV || null;
    const userName = state.user?.name || 'Your Name';

    const handleExportPDF = () => {
        if (!cvData) {
            addToast('Please enhance your CV first', 'error');
            return;
        }

        const filename = `${userName.replace(/\s+/g, '_')}_CV_GradLink`;
        const htmlContent = buildCVHTML(cvData, selectedTemplate, userName);

        const printWindow = window.open('', '_blank');
        if (!printWindow) {
            addToast('Pop-up blocker is preventing the PDF export. Please allow popups.', 'error');
            return;
        }

        printWindow.document.write(`
            <html>
                <head>
                    <title>${filename}</title>
                    <style>
                        @page { margin: 0; size: A4 portrait; }
                        body { 
                            margin: 0; 
                            padding: 10mm;
                            -webkit-print-color-adjust: exact; 
                            print-color-adjust: exact; 
                        }
                        /* Allow standard page breaks */
                        h1, h2, h3 { page-break-after: avoid; }
                    </style>
                </head>
                <body>
                    ${htmlContent}
                    <script>
                        window.onload = () => {
                            setTimeout(() => {
                                window.print();
                            }, 300);
                        };
                    </script>
                </body>
            </html>
        `);
        printWindow.document.close();
        addToast('PDF ready! Choose "Save as PDF" in the dialog.', 'success');
    };

    if (!state.cvAnalysis) {
        return (
            <div className="page-cv-export">
                <div className="page-header">
                    <h1 className="page-title">CV Export</h1>
                    <p className="page-subtitle">Export your enhanced CV as a professional PDF</p>
                </div>
                <div className="empty-state-card">
                    <div className="empty-state-icon"><FileText size={36} /></div>
                    <h3>No CV Analysis Found</h3>
                    <p>Please analyze and enhance your CV first before exporting.</p>
                    <a href="/dashboard/cv-analysis" className="btn btn-primary btn-lg">Go to CV Analysis</a>
                </div>
            </div>
        );
    }

    if (!cvData) {
        return (
            <div className="page-cv-export">
                <div className="page-header">
                    <h1 className="page-title">CV Export</h1>
                    <p className="page-subtitle">Export your enhanced CV as a professional PDF</p>
                </div>
                <div className="empty-state-card">
                    <div className="empty-state-icon"><FileText size={36} /></div>
                    <h3>Enhancement Required</h3>
                    <p>Enhance your CV first so we can generate a polished, professional PDF.</p>
                    <a href="/dashboard/cv-enhance" className="btn btn-primary btn-lg">Go to CV Enhancement</a>
                </div>
            </div>
        );
    }

    return (
        <div className="page-cv-export">
            <motion.div className="page-header" initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }}>
                <div>
                    <h1 className="page-title">CV Export</h1>
                    <p className="page-subtitle">Download your enhanced CV as a beautifully formatted PDF</p>
                </div>
                <button className="btn btn-primary btn-lg" onClick={handleExportPDF} disabled={isExporting}>
                    {isExporting ? <><Loader size={18} className="spin" /> Generating...</> : <><FileDown size={18} /> Download PDF</>}
                </button>
            </motion.div>

            {/* Template Selector */}
            <motion.div className="export-templates" initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 }}>
                <h3 className="export-section-title"><Palette size={18} /> Choose Template</h3>
                <div className="export-template-grid">
                    {TEMPLATES.map(tmpl => (
                        <div key={tmpl.id}
                            className={`export-template-card ${selectedTemplate === tmpl.id ? 'active' : ''}`}
                            onClick={() => setSelectedTemplate(tmpl.id)}>
                            <div className="export-template-icon">{tmpl.icon}</div>
                            <div className="export-template-name">{tmpl.name}</div>
                            <div className="export-template-desc">{tmpl.desc}</div>
                            {selectedTemplate === tmpl.id && <CheckCircle size={18} className="export-template-check" />}
                        </div>
                    ))}
                </div>
            </motion.div>

            {/* PDF Preview */}
            <motion.div className="export-preview-container" initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}>
                <div className="export-preview-header">
                    <Eye size={18} /> Live Preview
                </div>
                <div className="export-preview-wrapper">
                    <div ref={previewRef} className="export-preview-content"
                        dangerouslySetInnerHTML={{ __html: buildCVHTML(cvData, selectedTemplate, userName) }} />
                </div>
            </motion.div>
        </div>
    );
}

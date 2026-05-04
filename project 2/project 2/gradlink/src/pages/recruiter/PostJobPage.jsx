import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
    Briefcase, DollarSign, MapPin, GraduationCap,
    FileText, Tag, X, Plus, ArrowRight, Loader, ArrowLeft,
    Building2
} from 'lucide-react';
import { useApp } from '../../context/AppContext.jsx';
import '../dashboard/DashboardPages.css';
import './RecruiterPages.css';

export default function PostJobPage() {
    const { api, addToast, state } = useApp();
    const navigate = useNavigate();
    const [loading, setLoading] = useState(false);
    const [skillInput, setSkillInput] = useState('');
    const [form, setForm] = useState({
        title: '',
        description: '',
        salaryMin: '',
        salaryMax: '',
        salaryCurrency: 'USD',
        locationType: 'remote',
        experienceLevel: 'junior',
        requiredSkills: [],
        companyName: state.user?.companyName || '',
        location: '',
    });

    const handleChange = (field, value) => {
        setForm(prev => ({ ...prev, [field]: value }));
    };

    const addSkill = () => {
        const skill = skillInput.trim();
        if (skill && !form.requiredSkills.includes(skill)) {
            setForm(prev => ({
                ...prev,
                requiredSkills: [...prev.requiredSkills, skill],
            }));
            setSkillInput('');
        }
    };

    const removeSkill = (skillToRemove) => {
        setForm(prev => ({
            ...prev,
            requiredSkills: prev.requiredSkills.filter(s => s !== skillToRemove),
        }));
    };

    const handleSkillKeyDown = (e) => {
        if (e.key === 'Enter' || e.key === ',') {
            e.preventDefault();
            addSkill();
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();

        if (!form.title.trim()) {
            addToast('Please enter a job title', 'error');
            return;
        }
        if (!form.description.trim()) {
            addToast('Please enter a job description', 'error');
            return;
        }

        setLoading(true);
        try {
            const payload = {
                ...form,
                salaryMin: form.salaryMin ? parseInt(form.salaryMin) : null,
                salaryMax: form.salaryMax ? parseInt(form.salaryMax) : null,
            };

            const data = await api.createJob(payload);
            if (data.success) {
                addToast('Job posted successfully! 🎉', 'success');
                navigate('/recruiter/my-jobs');
            }
        } catch (err) {
            addToast(err.message || 'Failed to post job', 'error');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="page-post-job">
            <motion.div
                className="page-header"
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
            >
                <div>
                    <button className="btn btn-ghost btn-sm" onClick={() => navigate('/recruiter')} style={{ marginBottom: 8 }}>
                        <ArrowLeft size={16} /> Back to Dashboard
                    </button>
                    <h1 className="page-title">
                        Post <span className="text-gradient">Job Offer</span> ✨
                    </h1>
                    <p className="page-subtitle">Fill in the details to publish your job listing</p>
                </div>
            </motion.div>

            <motion.form
                className="post-job-form"
                onSubmit={handleSubmit}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.1 }}
            >
                {/* Job Title */}
                <div className="form-section">
                    <h3 className="form-section-title"><Briefcase size={18} /> Basic Information</h3>

                    <div className="form-grid">
                        <div className="form-field form-field-wide">
                            <label className="form-label">Job Title *</label>
                            <input
                                type="text"
                                className="input-field"
                                placeholder="e.g. Senior Full Stack Developer"
                                value={form.title}
                                onChange={(e) => handleChange('title', e.target.value)}
                                required
                            />
                        </div>

                        <div className="form-field">
                            <label className="form-label"><Building2 size={14} /> Company Name</label>
                            <input
                                type="text"
                                className="input-field"
                                placeholder="e.g. Google, Microsoft..."
                                value={form.companyName}
                                onChange={(e) => handleChange('companyName', e.target.value)}
                            />
                        </div>

                        <div className="form-field">
                            <label className="form-label"><MapPin size={14} /> Location</label>
                            <input
                                type="text"
                                className="input-field"
                                placeholder="e.g. New York, London..."
                                value={form.location}
                                onChange={(e) => handleChange('location', e.target.value)}
                            />
                        </div>
                    </div>
                </div>

                {/* Salary & Type */}
                <div className="form-section">
                    <h3 className="form-section-title"><DollarSign size={18} /> Compensation & Type</h3>

                    <div className="form-grid">
                        <div className="form-field">
                            <label className="form-label">Min Salary</label>
                            <div className="salary-input-group">
                                <select
                                    className="input-field salary-currency"
                                    value={form.salaryCurrency}
                                    onChange={(e) => handleChange('salaryCurrency', e.target.value)}
                                >
                                    <option value="USD">USD</option>
                                    <option value="EUR">EUR</option>
                                    <option value="GBP">GBP</option>
                                    <option value="EGP">EGP</option>
                                </select>
                                <input
                                    type="number"
                                    className="input-field"
                                    placeholder="40,000"
                                    value={form.salaryMin}
                                    onChange={(e) => handleChange('salaryMin', e.target.value)}
                                    min="0"
                                />
                            </div>
                        </div>

                        <div className="form-field">
                            <label className="form-label">Max Salary</label>
                            <input
                                type="number"
                                className="input-field"
                                placeholder="80,000"
                                value={form.salaryMax}
                                onChange={(e) => handleChange('salaryMax', e.target.value)}
                                min="0"
                            />
                        </div>

                        <div className="form-field">
                            <label className="form-label"><MapPin size={14} /> Location Type *</label>
                            <select
                                className="input-field"
                                value={form.locationType}
                                onChange={(e) => handleChange('locationType', e.target.value)}
                            >
                                <option value="on-site">On-site</option>
                                <option value="remote">Remote</option>
                                <option value="hybrid">Hybrid</option>
                            </select>
                        </div>

                        <div className="form-field">
                            <label className="form-label"><GraduationCap size={14} /> Experience Level *</label>
                            <select
                                className="input-field"
                                value={form.experienceLevel}
                                onChange={(e) => handleChange('experienceLevel', e.target.value)}
                            >
                                <option value="student">Student</option>
                                <option value="junior">Junior</option>
                                <option value="mid-level">Mid-Level</option>
                                <option value="senior">Senior</option>
                            </select>
                        </div>
                    </div>
                </div>

                {/* Description */}
                <div className="form-section">
                    <h3 className="form-section-title"><FileText size={18} /> Job Description</h3>
                    <div className="form-field">
                        <label className="form-label">Description *</label>
                        <textarea
                            className="input-field post-job-textarea"
                            placeholder="Describe the role, responsibilities, qualifications, and what makes this opportunity exciting..."
                            value={form.description}
                            onChange={(e) => handleChange('description', e.target.value)}
                            rows={8}
                            required
                        />
                    </div>
                </div>

                {/* Required Skills */}
                <div className="form-section">
                    <h3 className="form-section-title"><Tag size={18} /> Required Skills / Keywords</h3>
                    <p className="form-hint">Add skills that candidates should have. These are used for keyword matching.</p>

                    <div className="skills-input-container">
                        <div className="skills-input-row">
                            <input
                                type="text"
                                className="input-field skills-input"
                                placeholder="Type a skill and press Enter (e.g. Python, React, Machine Learning)"
                                value={skillInput}
                                onChange={(e) => setSkillInput(e.target.value)}
                                onKeyDown={handleSkillKeyDown}
                            />
                            <button
                                type="button"
                                className="btn btn-secondary"
                                onClick={addSkill}
                                disabled={!skillInput.trim()}
                            >
                                <Plus size={16} /> Add
                            </button>
                        </div>

                        {form.requiredSkills.length > 0 && (
                            <div className="skills-tags">
                                {form.requiredSkills.map(skill => (
                                    <span key={skill} className="skill-tag">
                                        {skill}
                                        <button
                                            type="button"
                                            className="skill-tag-remove"
                                            onClick={() => removeSkill(skill)}
                                        >
                                            <X size={14} />
                                        </button>
                                    </span>
                                ))}
                            </div>
                        )}
                    </div>
                </div>

                {/* Preview Card */}
                <div className="form-section">
                    <h3 className="form-section-title">📋 Job Card Preview</h3>
                    <div className="job-card-preview">
                        <div className="job-preview-header">
                            <h4 className="job-preview-title">{form.title || 'Job Title'}</h4>
                            {form.companyName && (
                                <span className="job-preview-company">
                                    <Building2 size={14} /> {form.companyName}
                                </span>
                            )}
                        </div>
                        <div className="job-preview-tags">
                            <span className="badge badge-primary">{form.locationType === 'on-site' ? 'On-site' : form.locationType === 'hybrid' ? 'Hybrid' : 'Remote'}</span>
                            <span className="badge badge-success">
                                {form.experienceLevel === 'student' ? 'Student' : form.experienceLevel === 'mid-level' ? 'Mid-Level' : form.experienceLevel === 'senior' ? 'Senior' : 'Junior'}
                            </span>
                            {(form.salaryMin || form.salaryMax) && (
                                <span className="badge badge-warning">
                                    {form.salaryCurrency} {form.salaryMin ? Number(form.salaryMin).toLocaleString() : '?'}
                                    –
                                    {form.salaryMax ? Number(form.salaryMax).toLocaleString() : '?'}
                                </span>
                            )}
                        </div>
                        {form.requiredSkills.length > 0 && (
                            <div className="job-preview-skills">
                                {form.requiredSkills.map(skill => (
                                    <span key={skill} className="job-preview-skill">{skill}</span>
                                ))}
                            </div>
                        )}
                    </div>
                </div>

                {/* Submit */}
                <div className="form-actions">
                    <button type="button" className="btn btn-secondary btn-lg" onClick={() => navigate('/recruiter')}>
                        Cancel
                    </button>
                    <button type="submit" className="btn btn-primary btn-lg" disabled={loading}>
                        {loading ? (
                            <><Loader size={18} className="spin" /> Publishing...</>
                        ) : (
                            <>Publish Job <ArrowRight size={18} /></>
                        )}
                    </button>
                </div>
            </motion.form>
        </div>
    );
}

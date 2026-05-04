import { motion } from 'framer-motion';
import { BookOpen, Clock, Star, TrendingUp, CheckCircle, Play, Award, FileText } from 'lucide-react';
import { useApp } from '../../context/AppContext.jsx';
import './DashboardPages.css';

export default function LearningPathsPage() {
    const { state, dispatch, addToast, api } = useApp();

    const handleStartCourse = async (course, skill) => {
        try {
            const data = await api.startCourse(course.title, skill);
            if (data.success) {
                dispatch({ type: 'START_COURSE', payload: { ...course, skill, startedAt: new Date().toISOString() } });
                if (data.user) dispatch({ type: 'UPDATE_USER', payload: data.user });
                addToast(`Started: ${course.title}`, 'success');
            }
        } catch (err) {
            addToast(err.message || 'Failed to start course', 'error');
        }
    };

    const handleCompleteCourse = async (course) => {
        try {
            const data = await api.completeCourse(course.title);
            if (data.success) {
                dispatch({ type: 'COMPLETE_COURSE', payload: course });
                if (data.user) dispatch({ type: 'UPDATE_USER', payload: data.user });
                try {
                    const latestAnalysis = await api.getLatestAnalysis();
                    if (latestAnalysis.success && latestAnalysis.analysis) {
                        dispatch({ type: 'RESTORE_ANALYSIS', payload: latestAnalysis.analysis });
                    }
                } catch {}
                addToast(`Completed: ${course.title}`, 'success');
            }
        } catch (err) {
            addToast(err.message || 'Failed to complete course', 'error');
        }
    };

    const isCourseStarted = (title) => state.inProgressCourses.some((course) => course.title === title);
    const isCourseCompleted = (title) => state.completedCourses.some((course) => course.title === title);

    if (!state.learningPaths || state.learningPaths.length === 0) {
        return (
            <div className="page-learning">
                <div className="page-header">
                    <h1 className="page-title">Learning Paths</h1>
                    <p className="page-subtitle">AI-curated courses to close your skill gaps</p>
                </div>
                <div className="empty-state">
                    <FileText size={48} />
                    <h3>No Learning Paths Yet</h3>
                    <p>Analyze your CV first to get personalized learning recommendations.</p>
                    <a href="/dashboard/cv-analysis" className="btn btn-primary btn-lg">Go to CV Analysis</a>
                </div>
            </div>
        );
    }

    return (
        <div className="page-learning">
            <motion.div className="page-header" initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }}>
                <div>
                    <h1 className="page-title">Learning Paths</h1>
                    <p className="page-subtitle">
                        {state.learningPaths.length} paths tailored to your skill gaps
                    </p>
                </div>
            </motion.div>

            <div className="learning-paths-list">
                {state.learningPaths.map((path, pathIdx) => (
                    <motion.div
                        key={pathIdx}
                        className="learning-path-card"
                        initial={{ opacity: 0, y: 15 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: pathIdx * 0.1 }}
                    >
                        <div className="learning-path-header">
                            <div className="learning-path-info">
                                <div className="learning-path-priority">
                                    <span className={`priority-badge priority-${path.priority <= 2 ? 'high' : path.priority <= 4 ? 'medium' : 'low'}`}>
                                        Priority #{path.priority}
                                    </span>
                                </div>
                                <h3>{path.skill}</h3>
                                <div className="learning-path-meta">
                                    <span><Clock size={14} /> {path.estimatedTime}</span>
                                    <span><TrendingUp size={14} /> +{path.readinessBoost}% readiness</span>
                                </div>
                            </div>
                        </div>

                        <div className="learning-path-courses">
                            {path.courses.map((course, courseIdx) => {
                                const started = isCourseStarted(course.title);
                                const completed = isCourseCompleted(course.title);

                                return (
                                    <div key={courseIdx} className={`course-card ${completed ? 'completed' : ''}`}>
                                        <div className="course-card-info">
                                            <div className="course-card-provider">{course.provider}</div>
                                            <h4 className="course-card-title">{course.title}</h4>
                                            <div className="course-card-meta">
                                                <span><Clock size={12} /> {course.duration}</span>
                                                <span>{course.level}</span>
                                                <span><Star size={12} /> {course.rating}</span>
                                                <span className="badge badge-primary" style={{ fontSize: '0.7rem' }}>
                                                    Impact: {course.impact}%
                                                </span>
                                            </div>
                                        </div>
                                        <div className="course-card-actions">
                                            {completed ? (
                                                <span className="badge badge-primary"><CheckCircle size={14} /> Done</span>
                                            ) : started ? (
                                                <button className="btn btn-primary btn-sm" onClick={() => handleCompleteCourse(course)}>
                                                    <Award size={14} /> Complete
                                                </button>
                                            ) : (
                                                <button className="btn btn-secondary btn-sm" onClick={() => handleStartCourse(course, path.skill)}>
                                                    <Play size={14} /> Start
                                                </button>
                                            )}
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </motion.div>
                ))}
            </div>
        </div>
    );
}

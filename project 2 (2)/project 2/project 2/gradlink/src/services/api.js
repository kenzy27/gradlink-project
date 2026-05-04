/**
 * GradLink API Client
 * Handles all communication between the React frontend and Express backend.
 */

const resolveApiBase = () => {
    if (typeof window !== 'undefined') {
        const { protocol, hostname } = window.location;
        if (hostname === 'localhost' || hostname === '127.0.0.1') {
            return `${protocol}//${hostname}:5000/api`;
        }
    }

    return '/api';
};

const API_BASE = resolveApiBase();

class ApiClient {
    constructor() {
        this.token = localStorage.getItem('gradlink_token') || null;
    }

    setToken(token) {
        this.token = token;
        if (token) {
            localStorage.setItem('gradlink_token', token);
        } else {
            localStorage.removeItem('gradlink_token');
        }
    }

    async request(endpoint, options = {}) {
        const url = `${API_BASE}${endpoint}`;
        const headers = {
            ...(options.headers || {}),
        };

        // Don't set Content-Type for FormData (browser sets it with boundary)
        if (!(options.body instanceof FormData)) {
            headers['Content-Type'] = 'application/json';
        }

        if (this.token) {
            headers['Authorization'] = `Bearer ${this.token}`;
        }

        try {
            const response = await fetch(url, {
                ...options,
                headers,
                credentials: 'include', // Send cookies
            });
            const raw = await response.text();
            let data = {};
            if (raw) {
                try {
                    data = JSON.parse(raw);
                } catch {
                    data = { message: raw };
                }
            }

            if (!response.ok) {
                throw new ApiError(data.message || 'Request failed', response.status, data);
            }

            return data;
        } catch (error) {
            if (error instanceof ApiError) throw error;
            throw new ApiError(error.message || 'Network error', 0);
        }
    }

    // ========== AUTH ==========
    async register(name, email, password, role = 'user', companyName = '', securityQuestions = []) {
        return this.request('/auth/register', {
            method: 'POST',
            body: JSON.stringify({ name, email, password, role, companyName, securityQuestions }),
        });
    }

    async login(email, password) {
        const data = await this.request('/auth/login', {
            method: 'POST',
            body: JSON.stringify({ email, password }),
        });
        if (data.token) this.setToken(data.token);
        return data;
    }

    async googleLogin(credential, role = 'user', companyName = '') {
        const data = await this.request('/auth/google', {
            method: 'POST',
            body: JSON.stringify({ credential, role, companyName }),
        });
        if (data.token) this.setToken(data.token);
        return data;
    }

    async verifyEmail(email, code) {
        const data = await this.request('/auth/verify-email', {
            method: 'POST',
            body: JSON.stringify({ email, code }),
        });
        if (data.token) this.setToken(data.token);
        return data;
    }

    async resendVerification(email) {
        return this.request('/auth/resend-verification', {
            method: 'POST',
            body: JSON.stringify({ email }),
        });
    }

    async getRecoveryQuestions(email) {
        return this.request('/auth/forgot-password/questions', {
            method: 'POST',
            body: JSON.stringify({ email }),
        });
    }

    async resetPasswordWithQuestions(email, answers, newPassword) {
        return this.request('/auth/forgot-password/reset', {
            method: 'POST',
            body: JSON.stringify({ email, answers, newPassword }),
        });
    }

    async saveRecoveryQuestions(securityQuestions) {
        return this.request('/auth/security-questions', {
            method: 'POST',
            body: JSON.stringify({ securityQuestions }),
        });
    }

    async logout() {
        try {
            await this.request('/auth/logout', { method: 'POST' });
        } catch { }
        this.setToken(null);
    }

    async getMe() {
        return this.request('/auth/me');
    }

    // ========== CV ANALYSIS ==========
    async uploadCV(file) {
        const formData = new FormData();
        formData.append('cv', file);
        return this.request('/cv/upload', {
            method: 'POST',
            body: formData,
        });
    }

    async analyzeText(text) {
        return this.request('/cv/analyze-text', {
            method: 'POST',
            body: JSON.stringify({ text }),
        });
    }

    async enhanceCV(analysisId, templateId = 'modern') {
        return this.request(`/cv/${analysisId}/enhance`, {
            method: 'POST',
            body: JSON.stringify({ templateId }),
        });
    }

    async generateCV(userData) {
        return this.request('/cv/generate', {
            method: 'POST',
            body: JSON.stringify({ userData, templateId: userData.template }),
        });
    }

    async getLatestAnalysis() {
        return this.request('/cv/latest');
    }

    async getAnalysisHistory() {
        return this.request('/cv/history');
    }

    async getAnalysis(id) {
        return this.request(`/cv/${id}`);
    }

    // ========== SETTINGS ==========
    async updateProfile(data) {
        return this.request('/settings/profile', {
            method: 'PUT',
            body: JSON.stringify(data),
        });
    }

    async updateCareerTrack(trackId) {
        return this.request('/settings/career-track', {
            method: 'PUT',
            body: JSON.stringify({ trackId }),
        });
    }

    async updateTheme(theme) {
        return this.request('/settings/theme', {
            method: 'PUT',
            body: JSON.stringify({ theme }),
        });
    }

    async updateNotifications(prefs) {
        return this.request('/settings/notifications', {
            method: 'PUT',
            body: JSON.stringify(prefs),
        });
    }

    async updateSubscription(tier) {
        return this.request('/settings/subscription', {
            method: 'PUT',
            body: JSON.stringify({ tier }),
        });
    }

    async changePassword(currentPassword, newPassword) {
        return this.request('/settings/password', {
            method: 'PUT',
            body: JSON.stringify({ currentPassword, newPassword }),
        });
    }

    async deleteAccount() {
        const data = await this.request('/settings/account', { method: 'DELETE' });
        this.setToken(null);
        return data;
    }

    async getCareerTracks() {
        return this.request('/settings/career-tracks');
    }

    // ========== CHAT ==========
    async sendChatMessage(message, history = []) {
        return this.request('/chat/message', {
            method: 'POST',
            body: JSON.stringify({ message, history }),
        });
    }

    async getChatHistory() {
        return this.request('/chat/history');
    }

    async clearChat() {
        return this.request('/chat/clear', { method: 'DELETE' });
    }

    // ========== LEARNING ==========
    async startCourse(courseTitle, skill) {
        return this.request('/learning/start', {
            method: 'POST',
            body: JSON.stringify({ courseTitle, skill }),
        });
    }

    async completeCourse(courseTitle) {
        return this.request('/learning/complete', {
            method: 'POST',
            body: JSON.stringify({ courseTitle }),
        });
    }

    async getLearningProgress() {
        return this.request('/learning/progress');
    }

    // ========== GROWTH ==========
    async getGrowthStats() {
        return this.request('/growth/stats');
    }

    async getScoreHistory() {
        return this.request('/growth/history');
    }

    // ========== JOBS (Recruiter) ==========
    async createJob(jobData) {
        return this.request('/jobs', {
            method: 'POST',
            body: JSON.stringify(jobData),
        });
    }

    async getMyJobs() {
        return this.request('/jobs/my');
    }

    async getMyJob(jobId) {
        return this.request(`/jobs/my/${jobId}`);
    }

    async updateJob(jobId, data) {
        return this.request(`/jobs/my/${jobId}`, {
            method: 'PUT',
            body: JSON.stringify(data),
        });
    }

    async deleteJob(jobId) {
        return this.request(`/jobs/my/${jobId}`, { method: 'DELETE' });
    }

    async getJobApplicants(jobId) {
        return this.request(`/jobs/my/${jobId}/applicants`);
    }

    async getJobApplicant(jobId, appId) {
        return this.request(`/jobs/my/${jobId}/applicants/${appId}`);
    }

    async updateApplicationStatus(jobId, appId, status) {
        return this.request(`/jobs/my/${jobId}/applicants/${appId}/status`, {
            method: 'PUT',
            body: JSON.stringify({ status }),
        });
    }

    async getRecruiterStats() {
        return this.request('/jobs/recruiter/stats');
    }

    async getRecruiterApplicationsInbox() {
        return this.request('/jobs/recruiter/inbox');
    }

    // ========== JOBS (Candidate) ==========
    async browseJobs(params = {}) {
        const query = new URLSearchParams(params).toString();
        return this.request(`/jobs${query ? '?' + query : ''}`);
    }

    async getJobDetail(jobId) {
        return this.request(`/jobs/${jobId}`);
    }

    async applyToJob(jobId, applicationData) {
        return this.request(`/jobs/${jobId}/apply`, {
            method: 'POST',
            body: JSON.stringify(applicationData),
        });
    }

    async getMyApplications() {
        return this.request('/jobs/applications/mine');
    }

    // ========== INTERVIEWS ==========
    async startInterview(jobId, matchScore, userSkills) {
        return this.request('/interview/start', {
            method: 'POST',
            body: JSON.stringify({ jobId, matchScore, userSkills }),
        });
    }

    async evaluateAnswer(interviewId, questionIndex, answer) {
        return this.request('/interview/evaluate', {
            method: 'POST',
            body: JSON.stringify({ interviewId, questionIndex, answer }),
        });
    }

    async completeInterview(interviewId) {
        return this.request('/interview/complete', {
            method: 'POST',
            body: JSON.stringify({ interviewId }),
        });
    }

    async getInterviewStatus(jobId) {
        return this.request(`/interview/${jobId}/status`);
    }

    async getInterviewDetail(id) {
        return this.request(`/interview/detail/${id}`);
    }

    async getInterviewHistory() {
        return this.request('/interview/history/mine');
    }

    // ========== AI RECRUITER AGENT ==========
    async checkAgentHealth() {
        return this.request('/recruiter-agent/health');
    }

    async scoutCandidates(jobId, minMatchScore = 85) {
        return this.request(`/recruiter-agent/scout/${jobId}`, {
            method: 'POST',
            body: JSON.stringify({ minMatchScore }),
        });
    }

    async getJobOutreach(jobId) {
        return this.request(`/recruiter-agent/outreach/${jobId}`);
    }

    async getOutreachDetail(outreachId) {
        return this.request(`/recruiter-agent/outreach-detail/${outreachId}`);
    }

    // Candidate inbox
    async getRecruiterInbox() {
        return this.request('/recruiter-agent/inbox');
    }

    async markOutreachRead(outreachId) {
        return this.request(`/recruiter-agent/inbox/${outreachId}/read`, { method: 'PUT' });
    }

    async respondToOutreach(outreachId, response, message = '') {
        return this.request(`/recruiter-agent/inbox/${outreachId}/respond`, {
            method: 'PUT',
            body: JSON.stringify({ response, message }),
        });
    }
}

class ApiError extends Error {
    constructor(message, status, data = null) {
        super(message);
        this.name = 'ApiError';
        this.status = status;
        this.data = data;
    }
}

// Singleton instance
const api = new ApiClient();
export default api;
export { ApiError };

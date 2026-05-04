import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';

const STRONG_PASSWORD_REGEX = /^(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,}$/;

const userSchema = new mongoose.Schema({
    name: {
        type: String,
        required: [true, 'Name is required'],
        trim: true,
        maxlength: 100,
    },
    email: {
        type: String,
        required: [true, 'Email is required'],
        unique: true,
        lowercase: true,
        match: [/^\S+@\S+\.\S+$/, 'Please enter a valid email'],
    },
    role: {
        type: String,
        enum: ['user', 'recruiter', 'admin', 'super_admin'],
        default: 'user',
    },
    companyName: {
        type: String,
        trim: true,
        default: '',
    },
    password: {
        type: String,
        required: [true, 'Password is required'],
        minlength: 8,
        validate: {
            validator: (value) => STRONG_PASSWORD_REGEX.test(value),
            message: 'Password must contain at least 8 characters, a capital letter, a special symbol and a number',
        },
        select: false, // Don't include in queries by default
    },
    avatar: {
        type: String,
        default: '',
    },
    googleId: {
        type: String,
        default: null,
        index: true,
    },
    authProvider: {
        type: String,
        enum: ['local', 'google'],
        default: 'local',
    },
    selectedCareerTrack: {
        type: String,
        default: null,
    },
    manualSkills: [{
        type: String,
        trim: true,
    }],
    securityQuestions: [{
        question: {
            type: String,
            trim: true,
        },
        answerHash: {
            type: String,
            default: '',
        },
    }],
    onboardingComplete: {
        type: Boolean,
        default: false,
    },
    // Gamification
    xp: { type: Number, default: 0 },
    level: { type: String, default: 'Beginner' },
    badges: [{
        id: String,
        name: String,
        icon: String,
        earnedAt: { type: Date, default: Date.now },
    }],
    // Subscription
    subscription: {
        tier: { type: String, enum: ['free', 'pro', 'premium'], default: 'free' },
        startDate: Date,
        endDate: Date,
        stripeCustomerId: String,
        stripeSubscriptionId: String,
    },
    // Learning
    inProgressCourses: [{
        title: String,
        skill: String,
        startedAt: { type: Date, default: Date.now },
    }],
    completedCourses: [{
        title: String,
        skill: String,
        startedAt: Date,
        completedAt: { type: Date, default: Date.now },
    }],
    // Settings
    settings: {
        theme: { type: String, enum: ['light', 'dark'], default: 'light' },
        emailNotifications: { type: Boolean, default: true },
        weeklyReport: { type: Boolean, default: true },
        recruiterAtsStrictness: {
            type: String,
            enum: ['flexible', 'balanced', 'strict'],
            default: 'balanced',
        },
    },
    // Admin & Moderation
    isBanned: { type: Boolean, default: false },
    bannedAt: { type: Date, default: null },
    bannedReason: { type: String, default: '' },
    lastActiveAt: { type: Date, default: Date.now },
    loginCount: { type: Number, default: 0 },
    lastLoginIP: { type: String, default: '' },
    // Email Verification
    isEmailVerified: { type: Boolean, default: false },
    emailVerificationCode: { type: String, default: null },
    emailVerificationExpires: { type: Date, default: null },
}, {
    timestamps: true,
});

// Hash password before saving
userSchema.pre('save', async function () {
    if (!this.isModified('password')) return;
    const salt = await bcrypt.genSalt(12);
    this.password = await bcrypt.hash(this.password, salt);
});

// Compare passwords
userSchema.methods.comparePassword = async function (candidatePassword) {
    return bcrypt.compare(candidatePassword, this.password);
};

// Add XP and level up
userSchema.methods.addXP = function (amount) {
    this.xp += amount;
    if (this.xp >= 500) this.level = 'Market-Competitive';
    else if (this.xp >= 300) this.level = 'Job-Ready';
    else if (this.xp >= 150) this.level = 'Intermediate';
    else this.level = 'Beginner';
    return this;
};

// Add badge (no duplicates)
userSchema.methods.addBadge = function (badge) {
    if (!this.badges.find(b => b.id === badge.id)) {
        this.badges.push({ ...badge, earnedAt: new Date() });
        this.addXP(25);
    }
    return this;
};

// Clean JSON output
userSchema.methods.toJSON = function () {
    const obj = this.toObject();
    obj.hasRecoveryQuestions = Array.isArray(obj.securityQuestions) && obj.securityQuestions.length >= 2;
    delete obj.securityQuestions;
    delete obj.password;
    delete obj.__v;
    return obj;
};

export default mongoose.model('User', userSchema);

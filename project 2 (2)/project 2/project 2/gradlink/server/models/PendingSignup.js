import mongoose from 'mongoose';

const pendingSignupSchema = new mongoose.Schema({
    name: {
        type: String,
        required: true,
        trim: true,
        maxlength: 100,
    },
    email: {
        type: String,
        required: true,
        unique: true,
        lowercase: true,
    },
    password: {
        type: String,
        required: true,
    },
    role: {
        type: String,
        enum: ['user', 'recruiter'],
        default: 'user',
    },
    companyName: {
        type: String,
        trim: true,
        default: '',
    },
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
    emailVerificationCode: {
        type: String,
        default: null,
    },
    emailVerificationExpires: {
        type: Date,
        default: null,
    },
}, {
    timestamps: true,
});

pendingSignupSchema.index({ emailVerificationExpires: 1 }, { expireAfterSeconds: 0 });

export default mongoose.model('PendingSignup', pendingSignupSchema);

import jwt from 'jsonwebtoken';
import User from '../models/User.js';

// Protect routes — require valid JWT
export const protect = async (req, res, next) => {
    try {
        let token;

        // Check Authorization header
        if (req.headers.authorization?.startsWith('Bearer')) {
            token = req.headers.authorization.split(' ')[1];
        }
        // Check cookie
        else if (req.cookies?.token) {
            token = req.cookies.token;
        }

        if (!token) {
            return res.status(401).json({ success: false, message: 'Not authorized — no token' });
        }

        // Verify token
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        const user = await User.findById(decoded.id);

        if (!user) {
            return res.status(401).json({ success: false, message: 'User not found' });
        }

        // Check if user is banned
        if (user.isBanned) {
            return res.status(403).json({ success: false, message: 'Account has been suspended' });
        }

        // Update last active
        user.lastActiveAt = new Date();
        await user.save();

        req.user = user;
        next();
    } catch (error) {
        return res.status(401).json({ success: false, message: 'Not authorized — invalid token' });
    }
};

// Admin-only middleware
export const adminOnly = (req, res, next) => {
    if (!['admin', 'super_admin'].includes(req.user?.role)) {
        return res.status(403).json({ success: false, message: 'Admin access required' });
    }
    next();
};

// Super admin only middleware
export const superAdminOnly = (req, res, next) => {
    if (req.user?.role !== 'super_admin') {
        return res.status(403).json({ success: false, message: 'Super admin access required' });
    }
    next();
};

// Recruiter-only middleware
export const recruiterOnly = (req, res, next) => {
    if (req.user?.role !== 'recruiter') {
        return res.status(403).json({ success: false, message: 'Recruiter access required' });
    }
    next();
};

// Role-based middleware (flexible)
export const requireRole = (...roles) => (req, res, next) => {
    if (!roles.includes(req.user?.role)) {
        return res.status(403).json({
            success: false,
            message: `Requires one of: ${roles.join(', ')}`
        });
    }
    next();
};

// Generate JWT token
export const generateToken = (userId) => {
    return jwt.sign({ id: userId }, process.env.JWT_SECRET, {
        expiresIn: process.env.JWT_EXPIRE || '7d',
    });
};

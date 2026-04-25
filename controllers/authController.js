'use strict';

const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const { User } = require('../models');
const { AppError } = require('../utils/AppError');
const { sanitizeString } = require('../utils/sanitize');

// bcrypt rounds from env, clamp so nobody puts 999
const BCRYPT_ROUNDS = Math.min(15, Math.max(4, Number(process.env.BCRYPT_ROUNDS) || 12));

function isValidEmail(email) {
    return typeof email === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function validatePasswordRules(password) {
    if (typeof password !== 'string' || password.length < 10) {
        return 'Password must be at least 10 characters';
    }
    if (!/[A-Z]/.test(password)) return 'Password must include at least one uppercase letter';
    if (!/[a-z]/.test(password)) return 'Password must include at least one lowercase letter';
    if (!/[0-9]/.test(password)) return 'Password must include at least one number';
    if (!/[^A-Za-z0-9]/.test(password)) return 'Password must include at least one special character';
    return null;
}

function adminSecretMatches(provided) {
    const expected = process.env.ADMIN_REGISTER_SECRET;

    // Exit if secret isn't configured, or input isn't a string, or lengths differ
    if (!expected || typeof provided !== 'string' || provided.length !== expected.length) {
        return false;
    }

    return provided.trim() === expected.trim();
}


async function register(req, res, next) {
    try {
        const raw = req.body || {};
        const name = sanitizeString(String(raw.name || ''));
        const email = String(raw.email || '').trim().toLowerCase();
        const password = raw.password;

        if (!name || !email || password === undefined || password === null || password === '') {
            return next(new AppError(400, 'VALIDATION_ERROR', 'Name, email, and password are required'));
        }
        if (!isValidEmail(email)) {
            return next(new AppError(400, 'VALIDATION_ERROR', 'Email format is invalid'));
        }
        const pwdErr = validatePasswordRules(String(password));
        if (pwdErr) {
            return next(new AppError(400, 'VALIDATION_ERROR', pwdErr));
        }

        const existing = await User.findOne({ where: { email } });
        if (existing) {
            return next(new AppError(409, 'EMAIL_IN_USE', 'This email is already registered'));
        }

        const adminKey =
            typeof raw.adminRegistrationSecret === 'string' ? raw.adminRegistrationSecret : undefined;
        const role = adminSecretMatches(adminKey) ? 'admin' : 'customer';
        const hash = await bcrypt.hash(String(password), BCRYPT_ROUNDS);

        const user = await User.create({
            name,
            email,
            password: hash,
            role,
        });

        return res.status(201).json({
            success: true,
            data: {
                id: user.id,
                name: user.name,
                email: user.email,
                role: user.role,
            },
        });
    } catch (e) {
        return next(e);
    }
}

async function login(req, res, next) {
    const raw = req.body || {};
    const email = typeof raw.email === 'string' ? raw.email.trim().toLowerCase() : '';
    const password = raw.password;

    const generic = () => next(new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password'));

    if (!email || password === undefined || password === null) {
        return generic();
    }

    const user = await User.findOne({
        where: { email },
        attributes: ['id', 'name', 'email', 'role', 'password'],
    });
    if (!user) {
        return generic();
    }

    const ok = await bcrypt.compare(String(password), user.password);
    if (!ok) {
        return generic();
    }

    const token = jwt.sign(
        { sub: user.id, role: user.role },
        process.env.JWT_SECRET,
        { expiresIn: process.env.JWT_EXPIRES_IN || '8h' }
    );

    return res.json({
        success: true,
        data: {
            id: user.id,
            name: user.name,
            email: user.email,
            role: user.role,
            token,
        },
    });
}

module.exports = { register, login };

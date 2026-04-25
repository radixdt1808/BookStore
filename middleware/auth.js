'use strict';

const jwt = require('jsonwebtoken');
const { User } = require('../models');
const { AppError } = require('../utils/AppError');

function getBearerToken(req) {
  const h = req.headers.authorization;
  if (!h || typeof h !== 'string') return null;
  const [type, token] = h.split(' ');
  if (type !== 'Bearer' || !token) return null;
  return token.trim();
}

async function optionalAuth(req, res, next) {
  const token = getBearerToken(req);
  if (!token) {
    req.user = null;
    return next();
  }
  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findByPk(payload.sub, {
      attributes: ['id', 'email', 'name', 'role'],
    });
    req.user = user || null;
  } catch (e) {
    // bad or expired token: act like no login for this route
    req.user = null;
    void e;
  }
  next();
}

async function requireAuth(req, res, next) {
  const token = getBearerToken(req);
  if (!token) {
    return next(new AppError(401, 'UNAUTHORIZED', 'Authentication required'));
  }
  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findByPk(payload.sub, {
      attributes: ['id', 'email', 'name', 'role'],
    });
    if (!user) {
      return next(new AppError(401, 'UNAUTHORIZED', 'Authentication required'));
    }
    req.user = user;
    return next();
  } catch {
    return next(new AppError(401, 'UNAUTHORIZED', 'Authentication required'));
  }
}

function requireAdmin(req, res, next) {
  if (!req.user || req.user.role !== 'admin') {
    return next(new AppError(403, 'FORBIDDEN', 'Admin access required'));
  }
  next();
}

function requireCustomer(req, res, next) {
  if (!req.user || req.user.role !== 'customer') {
    return next(new AppError(403, 'FORBIDDEN', 'Customer access required'));
  }
  next();
}

module.exports = {
  optionalAuth,
  requireAuth,
  requireAdmin,
  requireCustomer,
};

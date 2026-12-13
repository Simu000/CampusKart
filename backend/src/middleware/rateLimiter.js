// middleware/rateLimiter.js — Rate limiting for sensitive routes
const rateLimit = require('express-rate-limit');

const windowMs = 15 * 60 * 1000; // 15 minutes

// The chat page re-reads messages every 4 seconds (about 225 requests per 15 minutes)
const isChatPoll = (req) =>
  req.method === 'GET' &&
  /\/(requests|conversations)\/\d+\/messages\/?(\?|$)/.test(req.originalUrl);

// General API rate limit
const apiLimiter = rateLimit({
  windowMs,
  max: 1000,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many requests. Please try again later.' },
});

// Separate, higher limit for chat polling
const chatLimiter = rateLimit({
  windowMs,
  max: 3000,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many requests. Please try again later.' },
});

// Chat polling gets its own counter, everything else uses the general one
const generalLimiter = (req, res, next) =>
  (isChatPoll(req) ? chatLimiter : apiLimiter)(req, res, next);

// Strict limit for auth endpoints (prevent brute force)
const authLimiter = rateLimit({
  windowMs,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many authentication attempts. Please wait 15 minutes before trying again.' },
});

// Moderate limit for email actions
const emailLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 hour
  max: 5,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many email requests. Please wait an hour before trying again.' },
});

// Limit for creating requests/messages (prevent spam); chat polling is not counted
const actionLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: 30,
  skip: isChatPoll,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many requests. Please slow down.' },
});

module.exports = { generalLimiter, authLimiter, emailLimiter, actionLimiter };

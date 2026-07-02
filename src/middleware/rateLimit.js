import rateLimit from 'express-rate-limit';

function getClientIp(req) {
  const forwardedFor = req.headers['x-forwarded-for'];
  if (forwardedFor) {
    const first = String(forwardedFor)
      .split(',')
      .map((part) => part.trim())
      .find(Boolean);
    if (first) {
      return first;
    }
  }

  return req.ip || 'unknown';
}

export const ingestionRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: getClientIp,
  message: { success: false, message: 'Too many requests' },
});

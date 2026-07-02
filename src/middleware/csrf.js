import { doubleCsrf } from 'csrf-csrf';
import config from '../config.js';

const { generateToken, doubleCsrfProtection } = doubleCsrf({
  getSecret: () => config.sessionSecret,
  getSessionIdentifier: (req) => req.sessionID,
  cookieName: config.isProduction ? '__Host-misbar.csrf' : 'misbar.csrf',
  cookieOptions: {
    sameSite: 'lax',
    path: '/',
    secure: config.isProduction,
    httpOnly: true,
  },
  ignoredMethods: ['GET', 'HEAD', 'OPTIONS'],
  getTokenFromRequest: (req) =>
    req.body?._csrf ||
    req.headers['x-csrf-token'] ||
    req.headers['csrf-token'],
});

export function attachCsrfToken(req, res, next) {
  res.locals.csrfToken = generateToken(req, res);
  next();
}

export { doubleCsrfProtection as csrfProtection, generateToken };

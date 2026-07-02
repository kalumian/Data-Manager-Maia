import path from 'path';
import { fileURLToPath } from 'url';
import express from 'express';
import session from 'express-session';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import expressLayouts from 'express-ejs-layouts';
import config, { validateConfig } from './config.js';
import { attachCsrfToken, csrfProtection } from './middleware/csrf.js';
import { flashMiddleware } from './middleware/flash.js';
import { viewLocalsMiddleware } from './middleware/viewLocals.js';
import { initializeServices, startIngestionWorker } from './services/index.js';

import apiSubmissionsRouter from './routes/api/submissions.js';
import accountRouter from './routes/account.js';
import dashboardRouter from './routes/dashboard.js';
import originsRouter from './routes/origins.js';
import flexSchemaRouter from './routes/flexSchema.js';
import submissionsRouter from './routes/submissions.js';
import exportRouter from './routes/export.js';
import placeholdersRouter from './routes/placeholders.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

const app = express();

app.set('trust proxy', 1);

if (config.isProduction) {
  app.use(
    helmet({
      hsts: {
        maxAge: 31536000,
        includeSubDomains: true,
      },
    })
  );
} else {
  app.use(helmet({ hsts: false }));
}

if (config.isProduction) {
  app.use((req, res, next) => {
    if (req.secure) {
      return next();
    }

    return res.redirect(301, `https://${req.headers.host}${req.originalUrl}`);
  });
}

app.use(express.static(path.join(rootDir, 'public')));

app.use(cookieParser());
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true }));

app.use(
  session({
    secret: config.sessionSecret,
    resave: false,
    saveUninitialized: false,
    rolling: true,
    cookie: {
      maxAge: 8 * 60 * 60 * 1000,
      httpOnly: true,
      sameSite: 'lax',
      secure: config.isProduction,
    },
  })
);

app.use(flashMiddleware);
app.use(attachCsrfToken);
app.use(viewLocalsMiddleware);

app.use((req, res, next) => {
  res.locals.user = req.session.user || null;
  next();
});

app.set('view engine', 'ejs');
app.set('views', path.join(rootDir, 'views'));
app.use(expressLayouts);
app.set('layout', 'layout');

app.get('/health', (_req, res) => {
  res.json({ status: 'ok' });
});

app.use('/api/submissions', apiSubmissionsRouter);

app.use('/Account', accountRouter);

const protectedFormCsrf = (req, res, next) => {
  if (req.method === 'GET' || req.method === 'HEAD' || req.method === 'OPTIONS') {
    return next();
  }
  return csrfProtection(req, res, next);
};

app.use('/Dashboard', protectedFormCsrf, dashboardRouter);
app.use('/', protectedFormCsrf, dashboardRouter);
app.use('/Origins', protectedFormCsrf, originsRouter);
app.use('/FlexSchema', protectedFormCsrf, flexSchemaRouter);
app.use('/Submissions', protectedFormCsrf, submissionsRouter);
app.use('/Export', protectedFormCsrf, exportRouter);
app.use('/', protectedFormCsrf, placeholdersRouter);

app.use((err, req, res, next) => {
  if (err?.code === 'EBADCSRFTOKEN') {
    return res.status(403).render('shared/error', {
      title: 'Invalid Request',
      message: 'Invalid or missing CSRF token.',
    });
  }

  console.error(err);
  if (res.headersSent) {
    return next(err);
  }

  return res.status(500).render('shared/error', {
    title: 'Server Error',
    message: 'An unexpected error occurred.',
  });
});

async function start() {
  validateConfig();
  await initializeServices(config);
  startIngestionWorker();

  app.listen(config.port, () => {
    console.log(`Misbar listening on port ${config.port} (${config.nodeEnv})`);
  });
}

start().catch((error) => {
  console.error('Failed to start Misbar:', error);
  process.exit(1);
});

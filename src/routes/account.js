import { Router } from 'express';
import bcrypt from 'bcrypt';
import config from '../config.js';
import { requireAuth, redirectIfAuthenticated } from '../middleware/auth.js';
import { csrfProtection } from '../middleware/csrf.js';

const router = Router();

function isLocalUrl(url) {
  if (!url || typeof url !== 'string') {
    return false;
  }

  return url.startsWith('/') && !url.startsWith('//');
}

router.get('/Login', redirectIfAuthenticated, (req, res) => {
  res.render('account/login', {
    title: 'Login',
    Username: '',
    Password: '',
    ReturnUrl: req.query.returnUrl || null,
    errors: [],
  });
});

router.post('/Login', redirectIfAuthenticated, csrfProtection, async (req, res) => {
  const Username = req.body.Username ?? req.body.username;
  const Password = req.body.Password ?? req.body.password;
  const ReturnUrl = req.body.ReturnUrl ?? req.body.returnUrl;
  const errors = [];

  if (!Username?.trim()) {
    errors.push('Username is required.');
  }
  if (!Password) {
    errors.push('Password is required.');
  }

  if (errors.length > 0) {
    return res.status(400).render('account/login', {
      title: 'Login',
      Username: Username || '',
      Password: '',
      ReturnUrl: ReturnUrl || null,
      errors,
    });
  }

  const account = config.adminAccounts.find(
    (entry) => entry.username?.toLowerCase() === Username.trim().toLowerCase()
  );

  if (!account || !(await bcrypt.compare(Password, account.passwordHash))) {
    return res.status(400).render('account/login', {
      title: 'Login',
      Username,
      Password: '',
      ReturnUrl: ReturnUrl || null,
      errors: ['Invalid username or password.'],
    });
  }

  req.session.user = {
    username: account.username,
    role: account.role,
  };

  if (isLocalUrl(ReturnUrl)) {
    return res.redirect(ReturnUrl);
  }

  return res.redirect('/Dashboard');
});

router.post('/Logout', requireAuth, csrfProtection, (req, res) => {
  req.session.destroy(() => {
    res.redirect('/Account/Login');
  });
});

export default router;

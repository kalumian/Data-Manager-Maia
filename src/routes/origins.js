import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { csrfProtection } from '../middleware/csrf.js';
import { setFlash } from '../middleware/flash.js';
import { allowedOriginsStore } from '../services/index.js';

const router = Router();

router.get('/', requireAuth, (req, res) => {
  const data = allowedOriginsStore.get();
  res.render('origins/index', {
    title: 'Origins Manager',
    Origins: data.Origins,
    NewOrigin: '',
    SuccessMessage: res.locals.flash?.Success || null,
  });
});

router.get('/Index', requireAuth, (req, res) => {
  res.redirect('/Origins');
});

router.post('/Add', requireAuth, csrfProtection, async (req, res, next) => {
  try {
    const origins = [...allowedOriginsStore.get().Origins];
    const newOrigin = req.body.NewOrigin?.trim();

    if (newOrigin) {
      origins.push(newOrigin);
    }

    await allowedOriginsStore.replaceAsync({ Origins: origins });
    setFlash(req, { success: 'Origin added successfully.' });
    res.redirect('/Origins');
  } catch (error) {
    next(error);
  }
});

router.post('/Remove', requireAuth, csrfProtection, async (req, res, next) => {
  try {
    const origin = req.body.origin;
    const origins = allowedOriginsStore
      .get()
      .Origins.filter((item) => item.toLowerCase() !== String(origin || '').toLowerCase());

    await allowedOriginsStore.replaceAsync({ Origins: origins });
    setFlash(req, { success: 'Origin removed.' });
    res.redirect('/Origins');
  } catch (error) {
    next(error);
  }
});

export default router;

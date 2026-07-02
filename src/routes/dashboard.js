import { Router } from 'express';
import pool from '../db/pool.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();

async function loadDashboardModel() {
  const [totalResult, sourcesResult, warningsResult] = await Promise.all([
    pool.query('SELECT COUNT(*)::int AS count FROM submissions'),
    pool.query('SELECT COUNT(DISTINCT source)::int AS count FROM submissions'),
    pool.query(
      `SELECT COUNT(*)::int AS count FROM system_logs
       WHERE log_level IN ('Warning', 'Error')`
    ),
  ]);

  return {
    TotalSubmissions: totalResult.rows[0]?.count ?? 0,
    ActiveSources: sourcesResult.rows[0]?.count ?? 0,
    SystemWarnings: warningsResult.rows[0]?.count ?? 0,
    LastCheckedUtc: new Date(),
  };
}

router.get('/', requireAuth, async (req, res, next) => {
  try {
    const model = await loadDashboardModel();
    res.render('dashboard/index', { title: 'Dashboard Overview', ...model });
  } catch (error) {
    next(error);
  }
});

router.get('/Index', requireAuth, (req, res) => {
  res.redirect('/Dashboard');
});

export default router;

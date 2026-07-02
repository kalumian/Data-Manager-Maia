import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';

const router = Router();

router.get(['/DataHarvest', '/DataHarvest/Index'], requireAuth, (req, res) => {
  res.render('dataHarvest/index', { title: 'Data Harvest' });
});

router.get(['/DataQuality', '/DataQuality/Index'], requireAuth, (req, res) => {
  res.render('dataQuality/index', { title: 'Data Quality' });
});

export default router;

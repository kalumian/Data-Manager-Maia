import { Router } from 'express';
import pool from '../db/pool.js';
import { requireAuth } from '../middleware/auth.js';
import { csrfProtection } from '../middleware/csrf.js';
import { setFlash } from '../middleware/flash.js';
import {
  applyFilters,
  expand,
  flexSchemaStore,
  getTable,
  submissionDisplayService,
} from '../services/index.js';

const router = Router();

router.get(['/', '/Index'], requireAuth, async (req, res, next) => {
  try {
    const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
    const pageSize = Math.min(100, Math.max(1, Number.parseInt(req.query.pageSize, 10) || 25));
    const tableId = req.query.tableId;

    const schema = flexSchemaStore.get();
    const table = getTable(schema, tableId) || flexSchemaStore.getActiveTable();
    const columns = expand(table.Columns);

    const baseSql = 'SELECT id, source, is_verified_origin, data_json, created_at FROM submissions';
    const filtered = applyFilters(baseSql, table.Filters);

    const countResult = await pool.query(
      filtered.sql.replace(
        'SELECT id, source, is_verified_origin, data_json, created_at FROM submissions',
        'SELECT COUNT(*)::int AS count FROM submissions'
      ),
      filtered.params
    );

    const totalCount = countResult.rows[0]?.count ?? 0;
    const offset = (page - 1) * pageSize;
    const listResult = await pool.query(
      `${filtered.sql} ORDER BY created_at DESC LIMIT $${filtered.nextParamIndex} OFFSET $${filtered.nextParamIndex + 1}`,
      [...filtered.params, pageSize, offset]
    );

    const model = {
      Page: page,
      PageSize: pageSize,
      TotalCount: totalCount,
      TotalPages: Math.ceil(totalCount / Math.max(1, pageSize)),
      ActiveTableId: table.Id,
      ActiveTableName: table.Name,
      Tables: schema.Tables,
      Columns: columns,
      Rows: listResult.rows.map((row) => submissionDisplayService.buildRow(row, columns)),
    };

    res.render('submissions/index', { title: 'Data Explorer', ...model });
  } catch (error) {
    next(error);
  }
});

router.get('/Details/:id', requireAuth, async (req, res, next) => {
  try {
    const result = await pool.query(
      'SELECT id, source, is_verified_origin, data_json, created_at FROM submissions WHERE id = $1',
      [req.params.id]
    );

    if (result.rows.length === 0) {
      return res.status(404).render('shared/error', {
        title: 'Not Found',
        message: 'Submission not found.',
      });
    }

    const model = submissionDisplayService.buildDetail(result.rows[0]);
    res.render('submissions/details', { title: 'Submission Details', ...model });
  } catch (error) {
    next(error);
  }
});

router.post('/Delete', requireAuth, csrfProtection, async (req, res, next) => {
  try {
    const { id, tableId, page = 1, pageSize = 25 } = req.body;
    const result = await pool.query('DELETE FROM submissions WHERE id = $1 RETURNING id', [id]);

    if (result.rowCount === 0) {
      setFlash(req, { error: 'Submission not found.' });
    } else {
      setFlash(req, { success: 'Submission deleted.' });
    }

    const params = new URLSearchParams({
      tableId: tableId || '',
      page: String(page),
      pageSize: String(pageSize),
    });
    res.redirect(`/Submissions?${params.toString()}`);
  } catch (error) {
    next(error);
  }
});

export default router;

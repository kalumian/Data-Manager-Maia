import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { excelExportService, flexSchemaStore, getTable } from '../services/index.js';

const router = Router();

function sanitizeFileName(name) {
  return String(name)
    .replace(/[<>:"/\\|?*]/g, '_')
    .replace(/\s+/g, '_');
}

router.get('/Excel', requireAuth, async (req, res, next) => {
  try {
    const schema = flexSchemaStore.get();
    const table = getTable(schema, req.query.tableId) || flexSchemaStore.getActiveTable();

    const bytes = await excelExportService.exportAsync(table.Id);
    const safeName = sanitizeFileName(table.Name);
    const stamp = new Date()
      .toISOString()
      .replace(/[-:]/g, '')
      .replace(/\..+/, '')
      .replace('T', '-');
    const fileName = `misbar-${safeName}-${stamp}.xlsx`;

    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    );
    res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
    res.send(bytes);
  } catch (error) {
    next(error);
  }
});

export default router;

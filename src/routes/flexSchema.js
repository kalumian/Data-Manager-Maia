import { Router } from 'express';
import { randomUUID } from 'crypto';
import pool from '../db/pool.js';
import { requireAuth } from '../middleware/auth.js';
import { csrfProtection } from '../middleware/csrf.js';
import { setFlash } from '../middleware/flash.js';
import {
  expand,
  fieldDiscoveryService,
  flexSchemaStore,
  getTable,
  normalizeColumn,
  submissionDisplayService,
  applyFilters,
} from '../services/index.js';

const router = Router();

function parseDateTimeLocal(value) {
  if (!value) {
    return null;
  }

  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function parseSaveTableModel(body) {
  const filters = {
    SourceContains: body.Filters?.SourceContains || body['Filters.SourceContains'] || null,
    VerifiedOnly: Object.prototype.hasOwnProperty.call(body, 'Filters.VerifiedOnly'),
    FromUtc: parseDateTimeLocal(body.Filters?.FromUtc || body['Filters.FromUtc']),
    ToUtc: parseDateTimeLocal(body.Filters?.ToUtc || body['Filters.ToUtc']),
  };

  const columns = [];
  const rawColumns = body.Columns;
  if (Array.isArray(rawColumns)) {
    rawColumns.forEach((column, index) => {
      if (!column) {
        return;
      }

      const jsonPaths = Array.isArray(column.JsonPaths)
        ? column.JsonPaths
        : column.JsonPaths
          ? [column.JsonPaths]
          : [];

      columns.push({
        Label: column.Label || '',
        JsonPaths: jsonPaths,
        Order: index,
      });
    });
  }

  return {
    TableId: body.TableId || '',
    Name: body.Name || '',
    Filters: filters,
    Columns: columns,
  };
}

async function buildIndexModel(tableId) {
  const schema = flexSchemaStore.get();
  const table = getTable(schema, tableId) || flexSchemaStore.getActiveTable();
  const fields = await fieldDiscoveryService.getDiscoveredFields();
  const displayColumns = expand(table.Columns);

  const { sql, params } = applyFilters(
    'SELECT id, source, is_verified_origin, data_json, created_at FROM submissions',
    table.Filters
  );

  const previewResult = await pool.query(`${sql} ORDER BY created_at DESC LIMIT 3`, params);

  return {
    Schema: schema,
    ActiveTable: table,
    DiscoveredFields: fields,
    DisplayColumns: displayColumns,
    PreviewRows: previewResult.rows.map((row) =>
      submissionDisplayService.buildRow(row, displayColumns)
    ),
  };
}

router.get(['/', '/Index'], requireAuth, async (req, res, next) => {
  try {
    const model = await buildIndexModel(req.query.tableId);
    res.render('flexSchema/index', { title: 'Flex Table Constructor', ...model });
  } catch (error) {
    next(error);
  }
});

router.post('/CreateTable', requireAuth, csrfProtection, async (req, res, next) => {
  try {
    const schema = flexSchemaStore.get();
    const table = {
      Id: randomUUID().replace(/-/g, ''),
      Name: req.body.name?.trim() || `Table ${schema.Tables.length + 1}`,
      Columns: [],
      Filters: {},
    };

    schema.Tables.push(table);
    schema.ActiveTableId = table.Id;
    await flexSchemaStore.replaceAsync(schema);
    setFlash(req, { success: 'Table created.' });
    res.redirect(`/FlexSchema?tableId=${table.Id}`);
  } catch (error) {
    next(error);
  }
});

router.post('/DeleteTable', requireAuth, csrfProtection, async (req, res, next) => {
  try {
    const schema = flexSchemaStore.get();
    const tableId = req.body.tableId;

    if (schema.Tables.length <= 1) {
      setFlash(req, { error: 'At least one table must remain.' });
      return res.redirect('/FlexSchema');
    }

    schema.Tables = schema.Tables.filter((table) => table.Id !== tableId);
    if (schema.ActiveTableId === tableId) {
      schema.ActiveTableId = schema.Tables[0].Id;
    }

    await flexSchemaStore.replaceAsync(schema);
    setFlash(req, { success: 'Table deleted.' });
    res.redirect('/FlexSchema');
  } catch (error) {
    next(error);
  }
});

router.post('/SetActive', requireAuth, csrfProtection, async (req, res, next) => {
  try {
    const schema = flexSchemaStore.get();
    const tableId = req.body.tableId;

    if (schema.Tables.some((table) => table.Id === tableId)) {
      schema.ActiveTableId = tableId;
      await flexSchemaStore.replaceAsync(schema);
    }

    res.redirect(`/FlexSchema?tableId=${tableId}`);
  } catch (error) {
    next(error);
  }
});

router.post('/SaveTable', requireAuth, csrfProtection, async (req, res, next) => {
  try {
    const model = parseSaveTableModel(req.body);

    if (!model.TableId) {
      setFlash(req, { error: 'Table id is required.' });
      return res.redirect('/FlexSchema');
    }

    const schema = flexSchemaStore.get();
    const table = schema.Tables.find((entry) => entry.Id === model.TableId);
    if (!table) {
      setFlash(req, { error: 'Table not found.' });
      return res.redirect('/FlexSchema');
    }

    table.Name = model.Name?.trim() || table.Name;
    table.Filters = model.Filters;
    table.Columns = model.Columns.filter(
      (column) => column.Label?.trim() && column.JsonPaths.length > 0
    ).map((column, index) => normalizeColumn({ ...column, Order: index }));

    await flexSchemaStore.replaceAsync(schema);
    setFlash(req, { success: 'Table saved.' });
    res.redirect(`/FlexSchema?tableId=${model.TableId}`);
  } catch (error) {
    next(error);
  }
});

router.post('/RefreshFields', requireAuth, csrfProtection, async (req, res, next) => {
  try {
    fieldDiscoveryService.invalidateCache();
    await fieldDiscoveryService.getDiscoveredFields(true);
    setFlash(req, { success: 'Field list refreshed.' });
    res.redirect(`/FlexSchema?tableId=${req.body.tableId || ''}`);
  } catch (error) {
    next(error);
  }
});

export default router;

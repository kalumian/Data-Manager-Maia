import { randomUUID } from 'node:crypto';

export function normalizeColumn(column) {
  const normalized = structuredClone(column);

  if ((!normalized.JsonPaths || normalized.JsonPaths.length === 0) && normalized.JsonPath?.trim()) {
    normalized.JsonPaths = [normalized.JsonPath.trim()];
  }

  const seen = new Set();
  normalized.JsonPaths = (normalized.JsonPaths ?? [])
    .map((path) => String(path).trim())
    .filter((path) => path.length > 0)
    .filter((path) => {
      const key = path.toLowerCase();
      if (seen.has(key)) {
        return false;
      }
      seen.add(key);
      return true;
    });

  normalized.JsonPath = null;
  return normalized;
}

export function normalize(schema) {
  const next = structuredClone(schema);
  next.Tables = next.Tables ?? [];
  next.Columns = next.Columns ?? null;

  if (next.Tables.length === 0 && next.Columns?.length > 0) {
    const defaultTable = {
      Id: randomUUID().replace(/-/g, ''),
      Name: 'Default',
      Columns: next.Columns.map(normalizeColumn).sort((a, b) => a.Order - b.Order),
      Filters: {},
    };
    next.Tables = [defaultTable];
    next.ActiveTableId = defaultTable.Id;
    next.Columns = null;
  }

  if (next.Tables.length === 0) {
    const empty = {
      Id: randomUUID().replace(/-/g, ''),
      Name: 'Default',
      Columns: [],
      Filters: {},
    };
    next.Tables = [empty];
    next.ActiveTableId = empty.Id;
  }

  next.Tables = next.Tables.map((table) => ({
    ...table,
    Columns: (table.Columns ?? [])
      .map(normalizeColumn)
      .filter((column) => column.Label?.trim() && column.JsonPaths.length > 0)
      .sort((a, b) => a.Order - b.Order),
    Filters: table.Filters ?? {},
  }));

  if (!next.ActiveTableId || !next.Tables.some((table) => table.Id === next.ActiveTableId)) {
    next.ActiveTableId = next.Tables[0].Id;
  }

  return next;
}

export function getTable(schema, tableId) {
  const normalized = normalize(schema);
  if (tableId?.trim()) {
    return normalized.Tables.find((table) => table.Id === tableId) ?? null;
  }

  return (
    normalized.Tables.find((table) => table.Id === normalized.ActiveTableId) ??
    normalized.Tables[0] ??
    null
  );
}

export function getActiveTable(schema) {
  const table = getTable(schema, schema.ActiveTableId);
  if (!table) {
    throw new Error('No active flex table found');
  }
  return table;
}

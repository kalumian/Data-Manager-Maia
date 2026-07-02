import fs from 'node:fs/promises';
import path from 'node:path';
import { LRUCache } from 'lru-cache';
import config from '../config.js';
import { normalize, getActiveTable, getTable } from './flexSchemaMigrator.js';

const CACHE_KEY = 'flex-schema';

function createMutex() {
  let locked = false;
  const waiters = [];

  return {
    async acquire() {
      if (!locked) {
        locked = true;
        return;
      }
      await new Promise((resolve) => waiters.push(resolve));
      locked = true;
    },
    release() {
      const next = waiters.shift();
      if (next) {
        next();
      } else {
        locked = false;
      }
    },
  };
}

function stripRuntimeFields(schema) {
  return {
    ActiveTableId: schema.ActiveTableId,
    Tables: (schema.Tables ?? []).map((table) => ({
      Id: table.Id,
      Name: table.Name,
      Columns: (table.Columns ?? []).map((column) => ({
        Label: column.Label,
        JsonPaths: column.JsonPaths ?? [],
        Order: column.Order,
      })),
      Filters: table.Filters ?? {},
    })),
  };
}

function fromFileSchema(parsed) {
  if (!parsed || typeof parsed !== 'object') {
    return { Tables: [], ActiveTableId: null };
  }

  return {
    ActiveTableId: parsed.ActiveTableId ?? parsed.activeTableId ?? null,
    Tables: (parsed.Tables ?? parsed.tables ?? []).map((table) => ({
      Id: table.Id ?? table.id,
      Name: table.Name ?? table.name ?? 'Default',
      Columns: (table.Columns ?? table.columns ?? []).map((column) => ({
        Label: column.Label ?? column.label ?? '',
        JsonPaths: column.JsonPaths ?? column.jsonPaths ?? [],
        Order: column.Order ?? column.order ?? 0,
        JsonPath: column.JsonPath ?? column.jsonPath ?? null,
      })),
      Filters: table.Filters ?? table.filters ?? {},
    })),
    Columns: parsed.Columns ?? parsed.columns ?? null,
  };
}

export class FlexSchemaStore {
  constructor(options = {}) {
    this.filePath =
      options.filePath ?? path.join(config.rootDir, 'App_Data', 'flex-schema.json');
    this.cache =
      options.cache ??
      new LRUCache({
        max: 1,
      });
    this.lock = createMutex();
  }

  async initializeAsync() {
    await this.lock.acquire();
    try {
      await fs.mkdir(path.dirname(this.filePath), { recursive: true });

      let schema;
      try {
        const raw = await fs.readFile(this.filePath, 'utf8');
        schema = fromFileSchema(JSON.parse(raw));
      } catch (error) {
        if (error.code !== 'ENOENT') {
          throw error;
        }
        schema = { Tables: [], ActiveTableId: null };
      }

      const normalized = normalize(schema);
      this.cache.set(CACHE_KEY, normalized);
      await this.persistInternalAsync(normalized);
    } finally {
      this.lock.release();
    }
  }

  get() {
    const schema = this.cache.get(CACHE_KEY) ?? { Tables: [], ActiveTableId: null };
    return normalize(schema);
  }

  getActiveTable() {
    return getActiveTable(this.get());
  }

  getTable(tableId) {
    return getTable(this.get(), tableId);
  }

  async replaceAsync(schema) {
    await this.lock.acquire();
    try {
      const normalized = normalize(schema);
      this.cache.set(CACHE_KEY, normalized);
      await this.persistInternalAsync(normalized);
      return normalized;
    } finally {
      this.lock.release();
    }
  }

  async persistInternalAsync(schema) {
    const persisted = stripRuntimeFields(schema);
    await fs.writeFile(this.filePath, `${JSON.stringify(persisted, null, 2)}\n`, 'utf8');
  }
}

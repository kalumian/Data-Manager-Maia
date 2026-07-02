import { LRUCache } from 'lru-cache';
import pool from '../db/pool.js';
import { flatten } from './jsonPathReader.js';

const CACHE_KEY = 'field-discovery';
const CACHE_DURATION_MS = 10 * 60 * 1000;

function truncateSample(value) {
  if (!value || String(value).trim() === '') {
    return value;
  }
  const text = String(value);
  return text.length <= 80 ? text : `${text.slice(0, 77)}...`;
}

export class FieldDiscoveryService {
  constructor(options = {}) {
    this.pool = options.pool ?? pool;
    this.cache =
      options.cache ??
      new LRUCache({
        max: 1,
        ttl: CACHE_DURATION_MS,
      });
  }

  async getDiscoveredFields(refresh = false) {
    if (!refresh) {
      const cached = this.cache.get(CACHE_KEY);
      if (cached) {
        return cached;
      }
    }

    const fields = await this.discoverFromDatabase();
    this.cache.set(CACHE_KEY, fields);
    return fields;
  }

  invalidateCache() {
    this.cache.delete(CACHE_KEY);
  }

  async discoverFromDatabase() {
    const result = await this.pool.query(
      `SELECT data_json
       FROM submissions
       ORDER BY created_at DESC
       LIMIT 500`
    );

    const aggregates = new Map();

    for (const row of result.rows) {
      const json = row.data_json;
      const doc =
        typeof json === 'string'
          ? JSON.parse(!json || json.trim() === '' ? '{}' : json)
          : json ?? {};
      const flat = flatten(doc);

      for (const [path, value] of Object.entries(flat)) {
        const key = path.toLowerCase();
        const existing = aggregates.get(key);
        if (existing) {
          aggregates.set(key, {
            Path: existing.Path,
            Count: existing.Count + 1,
            SampleValue: existing.SampleValue ?? value,
          });
        } else {
          aggregates.set(key, { Path: path, Count: 1, SampleValue: value });
        }
      }
    }

    return [...aggregates.values()]
      .map((entry) => ({
        Path: entry.Path,
        Count: entry.Count,
        SampleValue: truncateSample(entry.SampleValue),
      }))
      .sort((a, b) => {
        if (b.Count !== a.Count) {
          return b.Count - a.Count;
        }
        return a.Path.localeCompare(b.Path, undefined, { sensitivity: 'accent' });
      });
  }
}

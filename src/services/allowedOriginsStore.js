import fs from 'node:fs/promises';
import path from 'node:path';
import { LRUCache } from 'lru-cache';
import config from '../config.js';
import { normalize as normalizeOrigin } from './originUrlNormalizer.js';

const CACHE_KEY = 'allowed-origins';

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

function matchesAllowedOrigin(sourceDomain, originHeader, refererHeader, allowedOrigin) {
  try {
    const allowedUri = new URL(allowedOrigin);
    if (sourceDomain.localeCompare(allowedUri.hostname, undefined, { sensitivity: 'accent' }) === 0) {
      return true;
    }

    if (originHeader?.trim()) {
      const originUri = new URL(originHeader);
      if (originUri.hostname.localeCompare(allowedUri.hostname, undefined, { sensitivity: 'accent' }) === 0) {
        return true;
      }
    }

    if (refererHeader?.trim()) {
      const refererUri = new URL(refererHeader);
      if (refererUri.hostname.localeCompare(allowedUri.hostname, undefined, { sensitivity: 'accent' }) === 0) {
        return true;
      }
    }
  } catch {
    return sourceDomain.localeCompare(allowedOrigin.trim(), undefined, { sensitivity: 'accent' }) === 0;
  }

  return sourceDomain.localeCompare(allowedOrigin.trim(), undefined, { sensitivity: 'accent' }) === 0;
}

export class AllowedOriginsStore {
  constructor(options = {}) {
    this.filePath =
      options.filePath ?? path.join(config.rootDir, 'App_Data', 'allowed-origins.json');
    this.cache =
      options.cache ??
      new LRUCache({
        max: 1,
      });
    this.lock = createMutex();
  }

  async initializeAsync(configuration = config) {
    await this.lock.acquire();
    try {
      await fs.mkdir(path.dirname(this.filePath), { recursive: true });

      let origins;
      try {
        const raw = await fs.readFile(this.filePath, 'utf8');
        const parsed = JSON.parse(raw);
        origins = { Origins: parsed.Origins ?? parsed.origins ?? [] };
      } catch (error) {
        if (error.code !== 'ENOENT') {
          throw error;
        }
        origins = {
          Origins: configuration.allowedOrigins ?? [],
        };
        await this.persistInternalAsync(origins);
      }

      this.cache.set(CACHE_KEY, origins);
    } finally {
      this.lock.release();
    }
  }

  get() {
    return this.cache.get(CACHE_KEY) ?? { Origins: [] };
  }

  async replaceAsync(originsDefinition) {
    await this.lock.acquire();
    try {
      const seen = new Set();
      const normalizedOrigins = (originsDefinition.Origins ?? originsDefinition.origins ?? [])
        .filter((origin) => origin && String(origin).trim())
        .map((origin) => normalizeOrigin(String(origin).trim()))
        .filter((origin) => {
          const key = origin.toLowerCase();
          if (seen.has(key)) {
            return false;
          }
          seen.add(key);
          return true;
        });

      const next = { Origins: normalizedOrigins };
      this.cache.set(CACHE_KEY, next);
      await this.persistInternalAsync(next);
      return next;
    } finally {
      this.lock.release();
    }
  }

  async add(origin) {
    if (!origin || !String(origin).trim()) {
      return this.get();
    }

    const current = this.get();
    return this.replaceAsync({
      Origins: [...current.Origins, String(origin).trim()],
    });
  }

  async remove(origin) {
    const current = this.get();
    const nextOrigins = current.Origins.filter(
      (item) => item.localeCompare(origin, undefined, { sensitivity: 'accent' }) !== 0
    );
    return this.replaceAsync({ Origins: nextOrigins });
  }

  isVerified(sourceDomain, originHeader, refererHeader) {
    const allowed = this.get().Origins ?? [];
    if (allowed.length === 0) {
      return false;
    }

    return allowed.some((allowedOrigin) =>
      matchesAllowedOrigin(sourceDomain, originHeader, refererHeader, allowedOrigin)
    );
  }

  async persistInternalAsync(origins) {
    await fs.writeFile(this.filePath, `${JSON.stringify(origins, null, 2)}\n`, 'utf8');
  }
}

import { createHash } from 'node:crypto';

/**
 * Parse and re-serialize JSON compactly, preserving property order (matches
 * System.Text.Json JsonDocument parse + JsonSerializer.Serialize).
 */
export function canonicalizeJson(json) {
  const text = !json || String(json).trim() === '' ? '{}' : String(json);
  return JSON.stringify(JSON.parse(text));
}

export function computeContentHash(source, dataJson) {
  const canonicalData = canonicalizeJson(dataJson);
  const payload = `${source}|${canonicalData}`;
  return createHash('sha256').update(payload, 'utf8').digest('hex');
}

/** Equivalent to SubmissionHashHelper.SerializeJsonElement for a parsed value. */
export function serializeJsonElement(value) {
  return canonicalizeJson(JSON.stringify(value ?? {}));
}

export function mergeServerMetadata(dataJson, serverMeta) {
  const root = JSON.parse(!dataJson || String(dataJson).trim() === '' ? '{}' : dataJson);
  if (root === null || typeof root !== 'object' || Array.isArray(root)) {
    throw new TypeError('Submission data must be a JSON object');
  }

  const metaNode =
    root._meta && typeof root._meta === 'object' && !Array.isArray(root._meta)
      ? { ...root._meta }
      : {};

  for (const [key, value] of Object.entries(serverMeta)) {
    if (value === null || value === undefined) {
      metaNode[key] = null;
    } else if (
      typeof value === 'string' ||
      typeof value === 'boolean' ||
      typeof value === 'number'
    ) {
      metaNode[key] = value;
    } else {
      metaNode[key] = JSON.parse(JSON.stringify(value));
    }
  }

  root._meta = metaNode;
  return JSON.stringify(root);
}

export function resolveSourceDomain(req) {
  const origin = req.headers?.origin;
  if (origin && String(origin).trim()) {
    try {
      return new URL(origin).hostname;
    } catch {
      // fall through
    }
  }

  const referer = req.headers?.referer ?? req.headers?.referrer;
  if (referer && String(referer).trim()) {
    try {
      return new URL(referer).hostname;
    } catch {
      // fall through
    }
  }

  return 'unknown';
}

export function getClientIp(req) {
  const forwardedFor = req.headers?.['x-forwarded-for'];
  if (forwardedFor) {
    const first = String(forwardedFor)
      .split(',')
      .map((part) => part.trim())
      .find((part) => part.length > 0);
    if (first) {
      return first;
    }
  }

  return req.socket?.remoteAddress ?? req.connection?.remoteAddress ?? null;
}

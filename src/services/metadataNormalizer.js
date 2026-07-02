const META_ALIASES = new Map(
  Object.entries({
    clientIp: 'ip',
    userAgent: 'user_agent',
    acceptLanguage: 'accept_language',
    referer: 'referer',
    origin: 'origin',
    receivedAtUtc: 'received_at',
    timezone: 'timezone',
    screenResolution: 'screen',
    screen: 'screen',
    viewportSize: 'viewport',
    viewport: 'viewport',
    operatingSystem: 'os',
    os: 'os',
    browser: 'browser',
    deviceType: 'device',
    device: 'device',
    language: 'language',
    pageTitle: 'page_title',
    pageUrl: 'page_url',
    timeOnPageSeconds: 'time_on_page',
    time_on_page: 'time_on_page',
    utmSource: 'utm_source',
    utmMedium: 'utm_medium',
    utmCampaign: 'utm_campaign',
    utmTerm: 'utm_term',
    utmContent: 'utm_content',
    gclid: 'gclid',
    fbclid: 'fbclid',
    msclkid: 'msclkid',
  })
);

function aliasKey(key) {
  for (const [alias, canonical] of META_ALIASES) {
    if (alias.localeCompare(key, undefined, { sensitivity: 'accent' }) === 0) {
      return canonical;
    }
  }
  return toSnakeCase(key);
}

function toSnakeCase(input) {
  if (!input || String(input).trim() === '') {
    return input;
  }

  const chars = [];
  for (let i = 0; i < input.length; i++) {
    const c = input[i];
    if (c >= 'A' && c <= 'Z' && i > 0) {
      chars.push('_');
    }
    chars.push(c.toLowerCase());
  }
  return chars.join('');
}

function deepClone(value) {
  return value === undefined ? value : JSON.parse(JSON.stringify(value));
}

export function normalizeDataJson(dataJson) {
  const root = JSON.parse(!dataJson || String(dataJson).trim() === '' ? '{}' : dataJson);
  const rawMeta = root._meta;
  if (!rawMeta || typeof rawMeta !== 'object' || Array.isArray(rawMeta)) {
    return JSON.stringify(root);
  }

  const normalized = {};
  for (const [propertyKey, value] of Object.entries(rawMeta)) {
    if (value === null || value === undefined) {
      continue;
    }
    if (typeof value === 'string' && value.trim() === '') {
      continue;
    }

    const canonicalKey = aliasKey(propertyKey);
    normalized[canonicalKey] = deepClone(value);
  }

  root._meta = normalized;
  return JSON.stringify(root);
}

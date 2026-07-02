function elementToString(value) {
  if (value === null || value === undefined) {
    return null;
  }
  if (typeof value === 'string') {
    return value;
  }
  if (typeof value === 'number' || typeof value === 'boolean') {
    return String(value);
  }
  return JSON.stringify(value);
}

export function getValueByPath(doc, dotPath) {
  if (!dotPath || String(dotPath).trim() === '') {
    return null;
  }

  const segments = String(dotPath)
    .split('.')
    .map((segment) => segment.trim())
    .filter(Boolean);

  let current = doc;
  for (const segment of segments) {
    if (current === null || typeof current !== 'object' || Array.isArray(current)) {
      return null;
    }
    if (!Object.prototype.hasOwnProperty.call(current, segment)) {
      return null;
    }
    current = current[segment];
  }

  if (current === null || current === undefined) {
    return null;
  }
  if (typeof current === 'string') {
    return current;
  }
  if (typeof current === 'number' || typeof current === 'boolean') {
    return String(current);
  }
  if (Array.isArray(current) || typeof current === 'object') {
    return JSON.stringify(current);
  }

  return String(current);
}

function flattenElement(element, prefix, result) {
  if (element !== null && typeof element === 'object') {
    if (Array.isArray(element)) {
      element.forEach((item, index) => {
        const key = prefix ? `${prefix}.${index}` : String(index);
        flattenElement(item, key, result);
      });
      return;
    }

    for (const [propertyName, propertyValue] of Object.entries(element)) {
      const key = prefix ? `${prefix}.${propertyName}` : propertyName;
      flattenElement(propertyValue, key, result);
    }
    return;
  }

  if (prefix) {
    result[prefix] = elementToString(element) ?? '';
  }
}

export function flatten(doc, prefix = null) {
  const result = Object.create(null);
  flattenElement(doc, prefix, result);
  return result;
}

export function tryGetString(value) {
  if (typeof value === 'string') {
    return { ok: true, value };
  }
  return { ok: false, value: null };
}

export function tryGetNumber(value) {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return { ok: true, value };
  }
  return { ok: false, value: 0 };
}

export function tryGetBool(value) {
  if (value === true) {
    return { ok: true, value: true };
  }
  if (value === false) {
    return { ok: true, value: false };
  }
  return { ok: false, value: false };
}

export function getValueByPaths(doc, paths) {
  for (const path of paths) {
    if (!path || String(path).trim() === '') {
      continue;
    }
    const value = getValueByPath(doc, path);
    if (value !== null && value !== undefined && String(value).trim() !== '') {
      return value;
    }
  }
  return null;
}

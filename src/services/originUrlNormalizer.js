export function normalize(origin) {
  let value = String(origin ?? '').trim();
  if (!value) {
    return value;
  }

  const lower = value.toLowerCase();
  if (!lower.startsWith('http://') && !lower.startsWith('https://')) {
    value = `https://${value}`;
  }

  return value.replace(/\/+$/, '');
}

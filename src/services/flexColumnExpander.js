export function expand(columns) {
  const result = [];
  let order = 0;

  const sorted = [...columns].sort((a, b) => (a.Order ?? 0) - (b.Order ?? 0));
  for (const column of sorted) {
    const seen = new Set();
    const paths = (column.JsonPaths ?? [])
      .map((path) => path.trim())
      .filter((path) => path.length > 0)
      .filter((path) => {
        const key = path.toLowerCase();
        if (seen.has(key)) {
          return false;
        }
        seen.add(key);
        return true;
      });

    if (paths.length === 0) {
      continue;
    }

    if (paths.length === 1) {
      result.push({
        Key: buildKey(column.Label, paths[0]),
        Header: column.Label,
        JsonPath: paths[0],
        Order: order++,
      });
      continue;
    }

    for (const path of paths) {
      result.push({
        Key: buildKey(column.Label, path),
        Header: `${column.Label} · ${path}`,
        JsonPath: path,
        Order: order++,
      });
    }
  }

  return result;
}

export function buildKey(label, path) {
  return `${label}\0${path}`;
}

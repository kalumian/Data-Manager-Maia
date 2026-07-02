export function buildFilterClause(filters = {}, startParamIndex = 1) {
  const conditions = [];
  const params = [];
  let paramIndex = startParamIndex;

  if (filters.SourceContains?.trim()) {
    conditions.push(`source LIKE $${paramIndex++}`);
    params.push(`%${filters.SourceContains.trim()}%`);
  }

  if (filters.VerifiedOnly) {
    conditions.push('is_verified_origin = TRUE');
  }

  if (filters.FromUtc) {
    conditions.push(`created_at >= $${paramIndex++}`);
    params.push(filters.FromUtc);
  }

  if (filters.ToUtc) {
    conditions.push(`created_at <= $${paramIndex++}`);
    params.push(filters.ToUtc);
  }

  return { conditions, params, nextParamIndex: paramIndex };
}

export function applyFilters(baseSql, filters = {}, startParamIndex = 1) {
  const { conditions, params, nextParamIndex } = buildFilterClause(filters, startParamIndex);
  if (conditions.length === 0) {
    return { sql: baseSql, params, nextParamIndex };
  }

  const separator = /\bwhere\b/i.test(baseSql) ? ' AND ' : ' WHERE ';
  return {
    sql: `${baseSql}${separator}${conditions.join(' AND ')}`,
    params,
    nextParamIndex,
  };
}

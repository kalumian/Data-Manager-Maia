function formatShortDate(date) {
  const value = date instanceof Date ? date : new Date(date);
  return value.toLocaleString(undefined, {
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

function formatLongDate(date) {
  const value = date instanceof Date ? date : new Date(date);
  return value.toLocaleString(undefined, {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

function formatDateTimeLocal(date) {
  if (!date) {
    return '';
  }

  const value = date instanceof Date ? date : new Date(date);
  if (Number.isNaN(value.getTime())) {
    return '';
  }

  const pad = (n) => String(n).padStart(2, '0');
  return `${value.getFullYear()}-${pad(value.getMonth() + 1)}-${pad(value.getDate())}T${pad(value.getHours())}:${pad(value.getMinutes())}`;
}

function mapTableFilters(filters = {}) {
  return {
    sourceContains: filters.SourceContains ?? filters.sourceContains ?? '',
    verifiedOnly: Boolean(filters.VerifiedOnly ?? filters.verifiedOnly),
    fromUtc: formatDateTimeLocal(filters.FromUtc ?? filters.fromUtc),
    toUtc: formatDateTimeLocal(filters.ToUtc ?? filters.toUtc),
  };
}

function mapTable(table) {
  return {
    id: table.Id ?? table.id,
    name: table.Name ?? table.name,
    columns: (table.Columns ?? table.columns ?? []).map((column) => ({
      label: column.Label ?? column.label ?? '',
      jsonPaths: column.JsonPaths ?? column.jsonPaths ?? [],
      order: column.Order ?? column.order ?? 0,
    })),
    filters: mapTableFilters(table.Filters ?? table.filters ?? {}),
  };
}

function mapSchema(schema) {
  return {
    activeTableId: schema.ActiveTableId ?? schema.activeTableId,
    tables: (schema.Tables ?? schema.tables ?? []).map(mapTable),
  };
}

function mapDisplayColumn(column) {
  return {
    key: column.Key ?? column.key,
    header: column.Header ?? column.header,
    jsonPath: column.JsonPath ?? column.jsonPath,
    order: column.Order ?? column.order ?? 0,
  };
}

function mapRow(row, columnHeaders = {}) {
  const flexValuesRaw = row.FlexValues ?? row.flexValues ?? {};
  const flexValues = Object.create(null);

  for (const [key, value] of Object.entries(flexValuesRaw)) {
    flexValues[key] = value;
  }

  const createdAt = row.CreatedAt ?? row.createdAt;

  return {
    id: row.Id ?? row.id,
    createdAt,
    createdAtFormatted: formatShortDate(createdAt),
    source: row.Source ?? row.source ?? '',
    isVerifiedOrigin: Boolean(row.IsVerifiedOrigin ?? row.isVerifiedOrigin),
    primaryContact: row.PrimaryContact ?? row.primaryContact ?? '',
    flexValues,
    formattedJson: row.FormattedJson ?? row.formattedJson ?? '{}',
  };
}

function buildRowPreviews(rows, columns) {
  const columnHeaders = Object.fromEntries(
    columns.map((column) => [column.Key ?? column.key, column.Header ?? column.header])
  );

  return rows.map((row) => {
    const mapped = mapRow(row);
    const flexValues = {};

    for (const [key, value] of Object.entries(mapped.flexValues)) {
      const header = columnHeaders[key] ?? key;
      flexValues[header] = value ?? '—';
    }

    return {
      Id: mapped.id,
      timestamp: mapped.createdAtFormatted,
      Source: mapped.source,
      verified: mapped.isVerifiedOrigin ? 'Verified' : 'Unverified',
      primaryContact: mapped.primaryContact?.trim() ? mapped.primaryContact : '—',
      flexValues,
      FormattedJson: mapped.formattedJson,
    };
  });
}

export function controllerFromPath(pathname) {
  const segment = String(pathname || '/').split('/').filter(Boolean)[0] || 'Dashboard';
  return segment;
}

export function mapViewModel(view, data = {}) {
  const base = { ...data };

  if (view === 'dashboard/index') {
    const lastChecked = base.LastCheckedUtc ?? base.lastCheckedUtc ?? new Date();
    return {
      totalSubmissions: base.TotalSubmissions ?? base.totalSubmissions ?? 0,
      activeSources: base.ActiveSources ?? base.activeSources ?? 0,
      systemWarnings: base.SystemWarnings ?? base.systemWarnings ?? 0,
      lastCheckedFormatted: formatLongDate(lastChecked),
    };
  }

  if (view === 'account/login') {
    return {
      username: base.Username ?? base.username ?? '',
      returnUrl: base.ReturnUrl ?? base.returnUrl ?? '',
      errors: Array.isArray(base.errors) ? base.errors : [],
    };
  }

  if (view === 'origins/index') {
    return {
      origins: base.Origins ?? base.origins ?? [],
      newOrigin: base.NewOrigin ?? base.newOrigin ?? '',
    };
  }

  if (view === 'flexSchema/index') {
    const schema = mapSchema(base.Schema ?? base.schema ?? { Tables: [], ActiveTableId: null });
    const activeTable = mapTable(base.ActiveTable ?? base.activeTable ?? schema.tables[0] ?? {});
    const displayColumns = (base.DisplayColumns ?? base.displayColumns ?? []).map(mapDisplayColumn);
    const discoveredFields = base.DiscoveredFields ?? base.discoveredFields ?? [];
    const previewRows = (base.PreviewRows ?? base.previewRows ?? []).map((row) =>
      mapRow(row, Object.fromEntries(displayColumns.map((column) => [column.key, column.header])))
    );

    const fieldsJson = JSON.stringify(
      discoveredFields.map((field) => ({
        value: field.Path ?? field.path,
        text: `${field.Path ?? field.path} (${field.Count ?? field.count})`,
        sample: field.SampleValue ?? field.sampleValue ?? null,
      }))
    );

    const columnsJson = JSON.stringify(
      activeTable.columns.map((column) => ({
        label: column.label,
        paths: column.jsonPaths,
      }))
    );

    return {
      schema,
      activeTable,
      displayColumns,
      discoveredFields,
      previewRows,
      fieldsJson,
      columnsJson,
    };
  }

  if (view === 'submissions/index') {
    const columns = (base.Columns ?? base.columns ?? []).map(mapDisplayColumn);
    const rows = (base.Rows ?? base.rows ?? []).map((row) => mapRow(row));
    const rowPreviewsJson = JSON.stringify(buildRowPreviews(base.Rows ?? base.rows ?? [], base.Columns ?? base.columns ?? []));

    return {
      page: base.Page ?? base.page ?? 1,
      pageSize: base.PageSize ?? base.pageSize ?? 25,
      totalCount: base.TotalCount ?? base.totalCount ?? 0,
      totalPages: base.TotalPages ?? base.totalPages ?? 0,
      activeTableId: base.ActiveTableId ?? base.activeTableId ?? '',
      activeTableName: base.ActiveTableName ?? base.activeTableName ?? '',
      tables: (base.Tables ?? base.tables ?? []).map((table) => ({
        id: table.Id ?? table.id,
        name: table.Name ?? table.name,
      })),
      columns,
      rows,
      rowPreviewsJson,
    };
  }

  if (view === 'submissions/details') {
    const createdAt = base.CreatedAt ?? base.createdAt;
    const flattened = base.FlattenedFields ?? base.flattenedFields ?? {};

    return {
      id: base.Id ?? base.id,
      source: base.Source ?? base.source ?? '',
      isVerifiedOrigin: Boolean(base.IsVerifiedOrigin ?? base.isVerifiedOrigin),
      createdAtFormatted: formatLongDate(createdAt),
      formattedJson: base.FormattedJson ?? base.formattedJson ?? '{}',
      flattenedFields: flattened,
    };
  }

  if (view === 'shared/error') {
    return {
      message: base.message ?? 'An error occurred.',
    };
  }

  return base;
}

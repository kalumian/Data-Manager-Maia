import ExcelJS from 'exceljs';
import pool from '../db/pool.js';
import { expand } from './flexColumnExpander.js';
import { applyFilters } from './flexTableQueryHelper.js';
import { getTable } from './flexSchemaMigrator.js';
import { getValueByPath } from './jsonPathReader.js';
import { resolvePrimaryContact } from './submissionDisplayService.js';

export class ExcelExportService {
  constructor({ flexSchemaStore, dbPool = pool } = {}) {
    this.flexSchemaStore = flexSchemaStore;
    this.pool = dbPool;
  }

  async exportAsync(tableId) {
    const schema = this.flexSchemaStore.get();
    const table = getTable(schema, tableId) ?? this.flexSchemaStore.getActiveTable();
    const columns = expand(table.Columns);

    const baseSql = 'SELECT id, source, is_verified_origin, data_json, created_at FROM submissions';
    const filtered = applyFilters(baseSql, table.Filters);

    const result = await this.pool.query(
      `${filtered.sql} ORDER BY created_at DESC`,
      filtered.params
    );

    const workbook = new ExcelJS.Workbook();
    const sheetName = table.Name.length > 31 ? table.Name.slice(0, 31) : table.Name;
    const worksheet = workbook.addWorksheet(sheetName);

    const headers = ['Timestamp', 'Source', 'IsVerifiedOrigin', 'PrimaryContact', ...columns.map((column) => column.Header)];

    const headerRow = worksheet.addRow(headers);
    headerRow.eachCell((cell) => {
      cell.font = { bold: true, color: { argb: 'FFFFFFFF' } };
      cell.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: 'FF1E293B' },
      };
      cell.alignment = { horizontal: 'center', vertical: 'middle' };
    });

    let rowIndex = 2;
    for (const submission of result.rows) {
      const raw = submission.data_json;
      const doc = typeof raw === 'string' ? JSON.parse(raw || '{}') : raw ?? {};

      const values = [
        new Date(submission.created_at).toISOString().replace('T', ' ').replace(/\.\d{3}Z$/, 'Z'),
        submission.source,
        submission.is_verified_origin ? 'Yes' : 'No',
        resolvePrimaryContact(doc) ?? '',
        ...columns.map((column) => getValueByPath(doc, column.JsonPath) ?? ''),
      ];

      const row = worksheet.addRow(values);
      row.height = 20;
      row.eachCell((cell) => {
        cell.alignment = { vertical: 'middle' };
        if (rowIndex % 2 === 0) {
          cell.fill = {
            type: 'pattern',
            pattern: 'solid',
            fgColor: { argb: 'FFF8FAFC' },
          };
        }
      });
      rowIndex += 1;
    }

    worksheet.views = [{ state: 'frozen', ySplit: 1 }];
    worksheet.columns.forEach((column) => {
      let maxLength = 10;
      column.eachCell({ includeEmpty: true }, (cell) => {
        const length = String(cell.value ?? '').length;
        if (length > maxLength) {
          maxLength = length;
        }
      });
      column.width = Math.min(maxLength + 2, 60);
    });

    const buffer = await workbook.xlsx.writeBuffer();
    return Buffer.from(buffer);
  }
}

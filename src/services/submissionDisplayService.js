import { getValueByPath, getValueByPaths, flatten } from './jsonPathReader.js';

const PRIMARY_CONTACT_PATHS = [
  'email',
  'mail',
  'name',
  'username',
  'ism',
  'phone',
  'mobile',
  'contact.email',
  'contact.name',
];

export class SubmissionDisplayService {
  buildRow(submission, columns) {
    const doc = parseSubmissionData(submission);
    const flexValues = Object.create(null);
    const sortedColumns = [...columns].sort((a, b) => a.Order - b.Order);

    for (const column of sortedColumns) {
      flexValues[column.Key] = getValueByPath(doc, column.JsonPath);
    }

    return {
      Id: submission.id ?? submission.Id,
      CreatedAt: submission.created_at ?? submission.CreatedAt,
      Source: submission.source ?? submission.Source,
      IsVerifiedOrigin: submission.is_verified_origin ?? submission.IsVerifiedOrigin,
      PrimaryContact: resolvePrimaryContact(doc) ?? '',
      FlexValues: flexValues,
      FormattedJson: JSON.stringify(doc, null, 2),
    };
  }

  buildDetail(submission) {
    const doc = parseSubmissionData(submission);
    const flattened = flatten(doc);

    return {
      Id: submission.id ?? submission.Id,
      Source: submission.source ?? submission.Source,
      IsVerifiedOrigin: submission.is_verified_origin ?? submission.IsVerifiedOrigin,
      CreatedAt: submission.created_at ?? submission.CreatedAt,
      FormattedJson: JSON.stringify(doc, null, 2),
      FlattenedFields: flattened,
    };
  }
}

export function resolvePrimaryContact(doc) {
  return getValueByPaths(doc, PRIMARY_CONTACT_PATHS);
}

function parseSubmissionData(submission) {
  const raw = submission.data_json ?? submission.DataJson ?? '{}';
  return typeof raw === 'string' ? JSON.parse(raw || '{}') : raw ?? {};
}

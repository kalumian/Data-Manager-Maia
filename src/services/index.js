import { SubmissionQueue } from './submissionQueue.js';
import { FlexSchemaStore } from './flexSchemaStore.js';
import { AllowedOriginsStore } from './allowedOriginsStore.js';
import { SubmissionDisplayService } from './submissionDisplayService.js';
import { ExcelExportService } from './excelExportService.js';
import { FieldDiscoveryService } from './fieldDiscoveryService.js';
import { IngestionWorker } from './ingestionWorker.js';

export { SubmissionQueue } from './submissionQueue.js';
export { FlexSchemaStore } from './flexSchemaStore.js';
export { AllowedOriginsStore } from './allowedOriginsStore.js';
export { SubmissionDisplayService } from './submissionDisplayService.js';
export { ExcelExportService } from './excelExportService.js';
export { FieldDiscoveryService } from './fieldDiscoveryService.js';
export { IngestionWorker } from './ingestionWorker.js';

export * from './submissionHelpers.js';
export * from './metadataNormalizer.js';
export { normalize as normalizeOriginUrl } from './originUrlNormalizer.js';
export * from './jsonPathReader.js';
export * from './flexSchemaMigrator.js';
export * from './flexColumnExpander.js';
export * from './flexTableQueryHelper.js';

/** Singletons matching Program.cs DI registrations */
export const submissionQueue = new SubmissionQueue();
export const flexSchemaStore = new FlexSchemaStore();
export const allowedOriginsStore = new AllowedOriginsStore();
export const submissionDisplayService = new SubmissionDisplayService();
export const fieldDiscoveryService = new FieldDiscoveryService();

export const excelExportService = new ExcelExportService({
  flexSchemaStore,
});

export const ingestionWorker = new IngestionWorker({
  queue: submissionQueue,
});

/**
 * Initialize file-backed stores (call once at startup, like Program.cs scope).
 */
export async function initializeServices(configuration) {
  await flexSchemaStore.initializeAsync();
  await allowedOriginsStore.initializeAsync(configuration);
}

/**
 * Start background ingestion (like AddHostedService<IngestionBackgroundWorker>).
 */
export function startIngestionWorker() {
  ingestionWorker.start();
}

export async function stopIngestionWorker() {
  await ingestionWorker.stop();
}

export default {
  submissionQueue,
  flexSchemaStore,
  allowedOriginsStore,
  submissionDisplayService,
  excelExportService,
  fieldDiscoveryService,
  ingestionWorker,
  initializeServices,
  startIngestionWorker,
  stopIngestionWorker,
};

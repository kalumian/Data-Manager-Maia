import pool from '../db/pool.js';

export class IngestionWorker {
  constructor({ queue, dbPool = pool } = {}) {
    if (!queue) {
      throw new Error('IngestionWorker requires a submission queue');
    }

    this.queue = queue;
    this.pool = dbPool;
    this.running = false;
    this.workerPromise = null;
  }

  async persistQueuedSubmission(item) {
    await this.pool.query(
      `INSERT INTO submissions (id, source, is_verified_origin, content_hash, data_json, created_at)
       VALUES ($1, $2, $3, $4, $5::jsonb, $6)
       ON CONFLICT (content_hash) DO NOTHING`,
      [
        item.Id,
        item.Source,
        item.IsVerifiedOrigin,
        item.ContentHash,
        item.DataJson,
        item.CreatedAt,
      ]
    );
  }

  async runLoop() {
    while (this.running) {
      try {
        const item = await this.queue.dequeue();
        await this.persistQueuedSubmission(item);
      } catch (error) {
        if (!this.running) {
          break;
        }

        console.error('Failed to persist queued submission.', error);
        try {
          await this.pool.query(
            `INSERT INTO system_logs (log_level, message, exception, timestamp)
             VALUES ($1, $2, $3, $4)`,
            [
              'Error',
              'Failed to persist queued submission.',
              String(error?.stack || error),
              new Date(),
            ]
          );
        } catch (logError) {
          console.error('Failed to write system log after ingestion failure.', logError);
        }
      }
    }
  }

  start() {
    if (this.running) {
      return this.workerPromise;
    }

    this.running = true;
    this.workerPromise = this.runLoop();
    console.log('Ingestion background worker started.');
    return this.workerPromise;
  }

  async stop() {
    this.running = false;
    if (this.workerPromise) {
      await this.workerPromise;
    }
  }
}

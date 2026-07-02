const DEFAULT_CAPACITY = 10_000;

export class SubmissionQueue {
  constructor(capacity = DEFAULT_CAPACITY) {
    this.capacity = capacity;
    this.queue = [];
    this.waitingReaders = [];
    this.waitingWriters = [];
  }

  async queueSubmission(submission, signal) {
    if (signal?.aborted) {
      throw signal.reason ?? new Error('Aborted');
    }

    if (this.queue.length > 0 && this.waitingReaders.length > 0) {
      const resolve = this.waitingReaders.shift();
      resolve(submission);
      return;
    }

    if (this.queue.length >= this.capacity) {
      await new Promise((resolve, reject) => {
        const waiter = { resolve };
        this.waitingWriters.push(waiter);

        const onAbort = () => {
          const index = this.waitingWriters.indexOf(waiter);
          if (index >= 0) {
            this.waitingWriters.splice(index, 1);
          }
          reject(signal?.reason ?? new Error('Aborted'));
        };

        if (signal) {
          if (signal.aborted) {
            onAbort();
            return;
          }
          signal.addEventListener('abort', onAbort, { once: true });
        }
      });
    }

    this.queue.push(submission);

    if (this.waitingReaders.length > 0) {
      const resolve = this.waitingReaders.shift();
      resolve(this.queue.shift());
    }
  }

  async dequeue(signal) {
    if (signal?.aborted) {
      throw signal.reason ?? new Error('Aborted');
    }

    if (this.queue.length > 0) {
      const item = this.queue.shift();
      if (this.waitingWriters.length > 0) {
        const waiter = this.waitingWriters.shift();
        waiter.resolve();
      }
      return item;
    }

    return new Promise((resolve, reject) => {
      const onAbort = () => {
        const index = this.waitingReaders.indexOf(resolve);
        if (index >= 0) {
          this.waitingReaders.splice(index, 1);
        }
        reject(signal?.reason ?? new Error('Aborted'));
      };

      this.waitingReaders.push(resolve);

      if (signal) {
        if (signal.aborted) {
          onAbort();
          return;
        }
        signal.addEventListener('abort', onAbort, { once: true });
      }
    });
  }
}

import { describe, expect, it, vi } from 'vitest';
import { SqlTimeoutError, WorkerLike, WorkerRequest, WorkerResponse, WorkerSqlDb } from './worker-sql-db';

/** Attrappe: antwortet auf "exec" nur, wenn die SQL nicht "hang" enthaelt. */
class FakeWorker implements WorkerLike {
  onmessage: ((event: { data: WorkerResponse }) => void) | null = null;
  onerror: ((event: unknown) => void) | null = null;
  terminated = false;
  postMessage(message: WorkerRequest): void {
    queueMicrotask(() => {
      if (this.terminated) return;
      if (message.type === 'init') this.onmessage?.({ data: { type: 'ready' } });
      else if (message.sql.includes('fail')) this.onmessage?.({ data: { type: 'error', id: message.id, message: 'syntax error' } });
      else if (!message.sql.includes('hang')) this.onmessage?.({ data: { type: 'result', id: message.id, results: [{ fields: [{ name: 'n' }], rows: [[1]] }] } });
    });
  }
  terminate(): void { this.terminated = true; }
}

describe('WorkerSqlDb', () => {
  it('returns results and errors from the worker', async () => {
    const db = await WorkerSqlDb.start(new FakeWorker(), 'http://localhost/', 1000, () => undefined);
    await expect(db.exec('SELECT 1')).resolves.toEqual([{ fields: [{ name: 'n' }], rows: [[1]] }]);
    await expect(db.exec('fail')).rejects.toThrow('syntax error');
  });

  it('terminates a hanging query, rejects later calls and reports the dead instance', async () => {
    vi.useFakeTimers();
    try {
      const worker = new FakeWorker();
      const onDead = vi.fn();
      const db = await WorkerSqlDb.start(worker, 'http://localhost/', 5000, onDead);
      const hanging = db.exec('WITH RECURSIVE hang');
      const assertion = expect(hanging).rejects.toBeInstanceOf(SqlTimeoutError);
      await vi.advanceTimersByTimeAsync(5000);
      await assertion;
      expect(worker.terminated).toBe(true);
      expect(onDead).toHaveBeenCalledOnce();
      // z. B. das ROLLBACK im finally: darf nicht haengen bleiben
      await expect(db.exec('ROLLBACK')).rejects.toBeInstanceOf(SqlTimeoutError);
    } finally {
      vi.useRealTimers();
    }
  });
});

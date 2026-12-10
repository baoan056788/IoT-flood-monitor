import { backup, DatabaseSync } from 'node:sqlite';
import { closeSync, openSync } from 'node:fs';
import { resolve } from 'node:path';

const [dbPath, backupPath, mode, rawDays] = process.argv.slice(2);
if (!dbPath || !backupPath || (mode && mode !== '--prune') || (rawDays && !mode)) {
  throw new Error('Usage: history-maintenance.mjs DATABASE NEW_BACKUP [--prune [RETENTION_DAYS]]');
}
const retention = Number(rawDays ?? 90);
if (!Number.isSafeInteger(retention) || retention < 1 || retention > 3650 ||
    resolve(backupPath) === resolve(dbPath)) throw new Error('Invalid backup or retention');
const source = new DatabaseSync(dbPath, { readOnly: !mode, timeout: 2000 });
try {
  // Reserve a private file and refuse to replace any backup.
  closeSync(openSync(backupPath, 'wx', 0o600));
  await backup(source, backupPath);
  const copy = new DatabaseSync(backupPath, { readOnly: true });
  try {
    if (copy.prepare('PRAGMA quick_check').get().quick_check !== 'ok') throw new Error('Backup validation failed');
  } finally {
    copy.close();
  }
  if (mode) {
    const cutoff = Date.now() - retention * 86400000;
    source.exec('BEGIN IMMEDIATE');
    try {
      for (const table of ['telemetry', 'events', 'connections']) {
        source.prepare('DELETE FROM ' + table + ' WHERE at<?').run(cutoff);
      }
      source.exec('COMMIT');
    } catch (error) {
      source.exec('ROLLBACK');
      throw error;
    }
  }
  console.log(mode ? 'Backup verified and retention applied.' : 'Backup verified.');
} finally {
  source.close();
}

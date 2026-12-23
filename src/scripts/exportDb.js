import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import util from 'node:util';
import { execFile as eF } from 'node:child_process';

import appRoot from 'app-root-path';
import { DateTime } from 'luxon';
import { InternalServerError } from '../../.build/api/errors.js';
import { connectToDatabase } from '../../.build/api/db/connect.js';
import { getConfig } from '../../.build/config/config.js';
import { backupConfig } from './backupConfig.js';

const execFile = util.promisify(eF);

async function listCollections(config) {
  let db;
  try {
    db = await connectToDatabase(config);
    let collections = await db.connections[0].db.listCollections().toArray();
    collections = collections.map((col) => col.name);
    db.connection.close();
    return collections;
  } catch (err) {
    db.connection.close();
    throw new InternalServerError(err instanceof Error ? err.message : String(err));
  }
}

async function backupCollection(collection, options) {
  try {
    console.log(`\nBacking up ${options.db} -- ${collection}...`);
    const out = `${options.outputPath}/${options.db}--${collection}.json`;
    const { stdout, stderr } = await execFile(
      'mongoexport',
      [...options.connectionArgs, `--collection=${collection}`, '--type=json', `--out=${out}`],
      { maxBuffer: 64 * 1024 * 1024 },
    );
    console.log('stdout: ', redactCredentials(stdout));
    console.log('stderr: ', redactCredentials(stderr));
  } catch (err) {
    // err.message contains the full command line, incl. the credentialed --uri, so don't surface it
    const details = redactCredentials(err?.stderr || '').trim();
    throw new InternalServerError(
      `mongoexport failed for collection ${collection} (exit code ${err?.code ?? 'unknown'})` +
        (details ? `: ${details}` : ''),
    );
  }
}

// MongoDB Database Tools >= 100.3 can read the URI from a config file, which keeps the
// credentials out of the process arguments (visible to other local users via `ps`)
async function supportsConfigFile() {
  try {
    const { stdout } = await execFile('mongoexport', ['--help']);
    return stdout.includes('--config');
  } catch (err) {
    return String(err?.stdout ?? '').includes('--config');
  }
}

// Returns the mongoexport connection args, plus a cleanup fn for any temp config file
async function getConnectionArgs(dbUri) {
  if (!(await supportsConfigFile())) {
    console.warn(
      'WARNING: this mongoexport version does not support --config, so the DB URI will be ' +
        'passed as a process argument. Upgrade to MongoDB Database Tools >= 100.3 to avoid this.',
    );
    return { args: [`--uri=${dbUri}`], cleanup: () => {} };
  }
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'animl-export-'));
  const configPath = path.join(tmpDir, 'mongoexport.yaml');
  // a JSON string is a valid YAML double-quoted scalar
  fs.writeFileSync(configPath, `uri: ${JSON.stringify(dbUri)}\n`, { mode: 0o600 });
  const cleanup = () => fs.rmSync(tmpDir, { recursive: true, force: true });
  // `finally` doesn't run if the script is interrupted, so remove the credentials file
  // on Ctrl+C / SIGTERM too (an active mongoexport gets the same signal from the terminal)
  for (const [signal, code] of [
    ['SIGINT', 130],
    ['SIGTERM', 143],
  ]) {
    process.once(signal, () => {
      cleanup();
      console.error(`\nExport interrupted (${signal}); the backup directory is incomplete.`);
      process.exit(code);
    });
  }
  return { args: [`--config=${configPath}`], cleanup };
}

// Strip any user:password from connection strings in mongoexport output
function redactCredentials(text) {
  return String(text ?? '').replace(/(mongodb(?:\+srv)?:\/\/)[^@\s/]+@/g, '$1[REDACTED]@');
}

// Optional comma-separated list of collections to back up, e.g.
// COLLECTIONS=projects,users npm run export-db-dev. Defaults to all collections when unset.
function getRequestedCollections() {
  if (process.env.COLLECTIONS === undefined) return [];
  const collections = process.env.COLLECTIONS.split(',')
    .map((c) => c.trim())
    .filter(Boolean);
  if (!collections.length) {
    throw new InternalServerError(
      'COLLECTIONS was set but contains no collection names. Unset it to back up all collections.',
    );
  }
  return collections;
}

async function exportDb() {
  console.log('Fetching remote config...');
  const config = await getConfig();
  const stage = process.env.STAGE || 'dev';
  const db = `animl-${stage}`;
  const requestedCollections = getRequestedCollections();
  const dt = DateTime.now().setZone('utc').toFormat("yyyy-LL-dd'T'HHmmss'Z'");
  const backupsRoot = path.join(appRoot.path, backupConfig.BACKUP_DIR);
  const snapshotPath = path.join(backupsRoot, db, dt);

  // each run gets its own directory so files from different runs never mix
  fs.mkdirSync(path.dirname(snapshotPath), { recursive: true });
  if (fs.existsSync(snapshotPath)) {
    throw new InternalServerError(`Backup directory ${snapshotPath} already exists; try again.`);
  }
  // exports contain user & contact details, so keep them owner-only
  fs.mkdirSync(snapshotPath, { mode: 0o700 });

  const connection = await getConnectionArgs(config['/DB/MONGO_DB_URL'].split('?')[0]);
  const options = {
    db,
    connectionArgs: connection.args,
    outputPath: snapshotPath,
    collections: requestedCollections,
  };

  try {
    console.log(`backing up db: ${db}...`);
    const collections = await listCollections(config);
    if (!collections || collections.length === 0) {
      throw new InternalServerError(`Failed to find collections for db ${db}`);
    }
    const colCount = collections.length;
    console.log(`${colCount} collections found: ${collections.join(', ')}`);

    const unknown = options.collections.filter((c) => !collections.includes(c));
    if (unknown.length) {
      throw new InternalServerError(`Unknown collection(s) for db ${db}: ${unknown.join(', ')}`);
    }
    const collectionsToBackup = options.collections.length > 0 ? options.collections : collections;
    console.log(`Backing up ${collectionsToBackup.length} collection(s)...`);
    for (const collection of collectionsToBackup) {
      await backupCollection(collection, options);
    }

    // only written once every collection exported, so its presence marks a complete backup.
    // written to a temp file then renamed so a partial write can't look like a valid manifest
    const manifestPath = path.join(snapshotPath, 'backup-manifest.json');
    fs.writeFileSync(
      `${manifestPath}.tmp`,
      JSON.stringify(
        {
          db,
          completedAt: new Date().toISOString(),
          scope: options.collections.length > 0 ? 'partial' : 'full',
          collections: collectionsToBackup,
        },
        null,
        2,
      ),
    );
    fs.renameSync(`${manifestPath}.tmp`, manifestPath);
    console.log(`\nBackup complete: ${snapshotPath}`);

    // TODO: zip results

    // TODO: also create BSON backup w/ mongodump?
    // Not sure what the value would be of having BSON as well as JSON backups
  } catch (err) {
    console.error(
      `\nBACKUP FAILED - ${snapshotPath} is incomplete (no backup-manifest.json) and should not be used.`,
    );
    throw new InternalServerError(
      'An error occured while backing up the db: ' +
        (err instanceof Error ? err.message : String(err)),
    );
  } finally {
    connection.cleanup();
  }
  process.exit(0);
}

exportDb();

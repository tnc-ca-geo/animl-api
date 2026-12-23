import fs from 'node:fs';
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
      [`--uri=${options.dbUri}`, `--collection=${collection}`, '--type=json', `--out=${out}`],
      { maxBuffer: 64 * 1024 * 1024 },
    );
    console.log('stdout: ', stdout);
    console.log('stderr: ', stderr);
  } catch (err) {
    throw new InternalServerError(err instanceof Error ? err.message : String(err));
  }
}

// Optional comma-separated list of collections to back up, e.g.
// COLLECTIONS=projects,users npm run export-db-dev. Defaults to all collections.
function getRequestedCollections() {
  return (process.env.COLLECTIONS || '')
    .split(',')
    .map((c) => c.trim())
    .filter(Boolean);
}

async function exportDb() {
  console.log('Fetching remote config...');
  const config = await getConfig();
  const stage = process.env.STAGE || 'dev';
  const db = `animl-${stage}`;
  const dt = DateTime.now().setZone('utc').toFormat("yyyy-LL-dd'T'HHmm'Z'");
  const backupsRoot = path.join(appRoot.path, backupConfig.BACKUP_DIR);
  const snapshotPath = path.join(backupsRoot, db, dt);

  if (!fs.existsSync(snapshotPath)) {
    fs.mkdirSync(snapshotPath, { recursive: true });
  }

  const options = {
    db,
    dbUri: config['/DB/MONGO_DB_URL'].split('?')[0],
    outputPath: snapshotPath,
    collections: getRequestedCollections(),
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

    // TODO: zip results

    // TODO: also create BSON backup w/ mongodump?
    // Not sure what the value would be of having BSON as well as JSON backups

    process.exit(0);
  } catch (err) {
    throw new InternalServerError(
      'An error occured while backing up the db: ' +
        (err instanceof Error ? err.message : String(err)),
    );
  }
}

exportDb();

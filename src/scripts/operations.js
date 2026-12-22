import fs from 'node:fs';
import path from 'node:path';
import appRoot from 'app-root-path';
import Mongoose from 'mongoose';
import { DateTime } from 'luxon';
import fetch from 'node-fetch';
import sharp from 'sharp';
import Image from '../../.build/api/db/schemas/Image.js';
import Project from '../../.build/api/db/schemas/Project.js';
import { getQueryableLabelIds, isImageReviewed } from '../../.build/api/db/models/utils.js';
import { buildImgUrl } from '../../.build/api/db/models/utils.js';
import { backupConfig } from './backupConfig.js';
import { iso31661 } from 'iso-3166';

const ObjectId = Mongoose.Types.ObjectId;

// Pipelines for finding images affected by out-of-order mutation race condition
// See: https://github.com/tnc-ca-geo/animl-api/issues/316

// Case A: Objects that are unlocked but ALL labels have been invalidated
const pipelineCaseA = [
  {
    $match: {
      objects: {
        $elemMatch: {
          locked: false,
          labels: {
            $not: {
              $elemMatch: {
                $or: [{ validation: null }, { 'validation.validated': true }],
              },
            },
          },
        },
      },
    },
  },
];

// Case B: Objects that are unlocked but have at least one validated label
const pipelineCaseB = [
  {
    $match: {
      objects: {
        $elemMatch: {
          locked: false,
          labels: {
            $elemMatch: {
              'validation.validated': true,
            },
          },
        },
      },
    },
  },
];

async function getAffectedImageIds() {
  const [caseAResults, caseBResults] = await Promise.all([
    Image.aggregate([...pipelineCaseA, { $project: { _id: 1, projectId: 1 } }]),
    Image.aggregate([...pipelineCaseB, { $project: { _id: 1, projectId: 1 } }]),
  ]);

  // const caseAIds = new Set(caseAResults.map((img) => img._id));
  // const caseBIds = new Set(caseBResults.map((img) => img._id));

  // Deduplicate and tag each image with which case(s) it matches
  const allIds = new Map();
  for (const img of caseAResults) {
    allIds.set(img._id, { _id: img._id, projectId: img.projectId, case: 'A' });
  }
  for (const img of caseBResults) {
    const existing = allIds.get(img._id);
    if (existing) {
      existing.case = 'A+B';
    } else {
      allIds.set(img._id, { _id: img._id, projectId: img.projectId, case: 'B' });
    }
  }

  return { entries: [...allIds.values()], ids: [...allIds.keys()] };
}

const pipeline = [
  // {
  //   $match: {
  //     projectId: 'owpge',
  //   },
  // },
  {
    $set: {
      objects: {
        $map: {
          input: '$objects',
          as: 'obj',
          in: {
            $setField: {
              field: 'allValidatedLabels',
              input: '$$obj',
              value: {
                $filter: {
                  input: '$$obj.labels',
                  as: 'label',
                  cond: {
                    $or: [
                      { $eq: ['$$label.validation.validated', true] },
                      { $eq: ['$$label.validation.validated', false] },
                    ],
                  },
                },
              },
            },
          },
        },
      },
    },
  },
  {
    $match: {
      // image has an object that is locked,
      // but it doesn't have any validated (or invalidated) labels
      objects: {
        $elemMatch: {
          locked: true,
          allValidatedLabels: { $exists: true, $eq: [] },
        },
      },
    },
  },
];

const internalDescriptionBackfillFilter = {
  internalDescription: { $exists: false },
  description: { $type: 'string', $ne: '' },
};

// Canonical Project.country names are the common English names for ISO-3166
// countries. Must match countryOptions in animl-frontend's src/app/countries.js
const regionNames = new Intl.DisplayNames(['en'], { type: 'region' });
const CANONICAL_COUNTRY_NAMES = new Set(iso31661.map(({ alpha2 }) => regionNames.of(alpha2)));

// Common alternate names (incl. Mapbox's) not derivable from the ISO data
const COUNTRY_ALIASES = {
  US: ['USA', 'U.S.', 'U.S.A.', 'United States of America'],
  GB: ['UK', 'U.K.', 'Great Britain', 'Britain', 'England', 'Scotland', 'Wales'],
  CD: ['Democratic Republic of the Congo', 'DRC', 'DR Congo'],
  CG: ['Republic of the Congo'],
  CI: ['Ivory Coast', "Cote d'Ivoire"],
  TR: ['Turkey'],
  CZ: ['Czech Republic'],
  MM: ['Myanmar', 'Burma'],
  HK: ['Hong Kong'],
  MO: ['Macao', 'Macau'],
  PS: ['Palestine', 'State of Palestine'],
  KR: ['Republic of Korea'],
  KP: ['North Korea'],
  SZ: ['Swaziland'],
  MK: ['Macedonia'],
  CV: ['Cape Verde'],
  TL: ['East Timor'],
  VA: ['Vatican', 'Holy See'],
};

// normalized name/code/alias -> Set of canonical names it could refer to
const COUNTRY_LOOKUP = new Map();
for (const { alpha2, alpha3, name: isoName } of iso31661) {
  const canonical = regionNames.of(alpha2);
  const keys = [canonical, isoName, isoName.split(',')[0], alpha2, alpha3];
  for (const key of [...keys, ...(COUNTRY_ALIASES[alpha2] || [])]) {
    const normalized = normalizeNameKey(key);
    COUNTRY_LOOKUP.set(normalized, (COUNTRY_LOOKUP.get(normalized) || new Set()).add(canonical));
  }
}

const operations = {
  'add-tag-filter-to-views': {
    getIds: async () => await Project.find({}).select('_id'),
    update: async () => {
      console.log('Adding tag filter to all Project.views...');
      const projects = await Project.find({});
      try {
        const res = { nModified: 0 };
        for (const proj of projects) {
          for (const view of proj.views) {
            console.log(`Updating view ${view.name} in project ${proj.name}: ${view.filters}`);
            // if (view.filters.editable) {
            //   view.filters = {
            //     ...view.filters,
            //     tags: null,
            //   };
            // }
          }
          await proj.save();
          res.nModified++;
        }
        return res;
      } catch (err) {
        console.error(err);
        throw err;
      }
    },
  },
  'unlock-objects-with-all-non-validated-labels': {
    // Unlock all objects that don't have any validated or invalidated labels
    // (Label.validation === null or undefined), and mark image as not reviewed
    // https://github.com/tnc-ca-geo/animl-api/issues/256
    getIds: async () => {
      const aggregation = await Image.aggregate(pipeline);
      // console.log(aggregation);
      return aggregation.map((img) => img._id);
    },
    update: async () => {
      console.log('Unlocking objects with all non-validated labels...');
      const imagesToUpdate = await Image.aggregate(pipeline);
      try {
        const res = { nModified: 0 };
        for await (const img of imagesToUpdate) {
          const image = await Image.findOne({ _id: img._id });
          for (const [i, obj] of img.objects.entries()) {
            // unlock object if it has no validated labels
            if (obj.locked && obj.allValidatedLabels.length === 0) {
              image.objects[i].locked = false;
            }
          }
          // update reviewed state
          image.reviewed = isImageReviewed(image);
          await image.save();
          res.nModified++;
        }
        return res;
      } catch (err) {
        console.error(err);
        throw err;
      }
    },
  },

  'add-project-labels-ml-field': {
    getIds: async () => await Project.find({}).select('_id'),
    update: async () => {
      console.log('Adding ml field to all ProjectLabels...');
      const projects = await Project.find({});
      try {
        const res = { nModified: 0 };
        const isMl = async (proj, lbl) => {
          if (lbl.name === 'empty') return true;
          const imgs = await Image.find({
            projectId: proj._id,
            'objects.labels': { $elemMatch: { type: 'ml', labelId: lbl._id } },
          }).select('_id');
          return imgs.length > 0;
        };
        for (const proj of projects) {
          for (const lbl of proj.labels) {
            lbl.ml = await isMl(proj, lbl);
          }
          await proj.save();
          res.nModified++;
        }
        return res;
      } catch (err) {
        console.error(err);
        throw err;
      }
    },
  },

  'add-image-dimensions': {
    getIds: async () =>
      await Image.find({
        // projectId: 'wolf_data',
        imageWidth: { $exists: false },
      }).select('_id'),
    update: async (config) => {
      console.log('Adding image dimensions to all images...');

      const _getImageSize = async (image, config) => {
        const url = buildImgUrl(image, config);
        try {
          const res = await fetch(url);
          const body = await res.arrayBuffer();
          const imgBuffer = Buffer.from(body, 'binary');
          const sharpMetadata = await sharp(imgBuffer).metadata();
          // console.log('sharpMetadata', sharpMetadata);
          return { width: sharpMetadata.width, height: sharpMetadata.height };
        } catch (err) {
          throw new Error(err);
        }
      };

      const imgs = await Image.find({
        // projectId: 'wolf_data',
        imageWidth: { $exists: false },
      });
      try {
        const res = { nModified: 0 };
        for (const img of imgs) {
          const { width, height } = await _getImageSize(img, config);
          img.imageHeight = height;
          img.imageWidth = width;
          await img.save();
          res.nModified++;
        }
        return res;
      } catch (err) {
        console.error(err);
        throw err;
      }
    },
  },

  'change-label-id': {
    getIds: async () =>
      await Image.find({
        projectId: 'lord_howe_island',
        'objects.labels.labelId': '0',
      }).select('_id'),
    update: async () => {
      console.log(
        'changing labelId for "empty" labels from "0" to "empty" on lord_howe_island images',
      );
      const imgs = await Image.find({
        projectId: 'lord_howe_island',
        'objects.labels.labelId': '0',
      });
      try {
        const res = { nModified: 0 };
        for (const img of imgs) {
          for (const obj of img.objects) {
            for (const lbl of obj.labels) {
              if (lbl.labelId === '0') {
                lbl.labelId = 'empty';
              }
            }
          }
          await img.save();
          res.nModified++;
        }
        return res;
      } catch (err) {
        console.error(err);
        throw err;
      }
    },
  },

  'add-timezone-field': {
    getIds: async () => await Image.find({}).select('_id'),
    update: async () => {
      console.log('adding timezone field to all images');
      const tz = 'America/Los_Angeles';
      return await Image.updateMany({}, { $set: { timezone: tz } });
    },
  },

  'shift-dto': {
    getIds: async () => await Image.find({}).select('_id'),
    update: async () => {
      console.log('shifting all dateTimeOriginal fields from UTC+0 to America/Los_Angeles time');
      const operations = [];
      const imgs = await Image.find({}, ['_id', 'dateTimeOriginal']);
      try {
        for (const img of imgs) {
          // NOTE: 'Africa/Abidjan' is UTC+0.
          // I tried using { setZone: true } instead thinking that because the
          // ISO string stored in mongoDB had +0:00 it would be correctly set to
          // a UTC+0 offset, but this was not the case. It read the date in
          // my local Los Angeles time, so setting the zone didn't do anything
          const dtOriginal = DateTime.fromJSDate(img.dateTimeOriginal, { zone: 'Africa/Abidjan' });
          const newDT = dtOriginal.setZone('America/Los_Angeles', { keepLocalTime: true });
          const op = {
            updateOne: {
              filter: { _id: img._id },
              update: {
                dateTimeOriginal: newDT,
                dateTimeAdjusted: newDT,
              },
            },
          };
          operations.push(op);
        }
      } catch (err) {
        console.error(err);
        throw err;
      }

      try {
        return await Image.bulkWrite(operations);
      } catch (err) {
        console.error(err);
        throw err;
      }
    },
  },

  'remove-objects-w-no-labels': {
    getIds: async () => await Image.find({ 'objects.labels': { $size: 0 } }).select('_id'),
    update: async () => {
      console.log('Removing objects with empty labels arrays...');
      return await Image.updateMany({}, { $pull: { objects: { labels: { $size: 0 } } } });
    },
  },

  'pair-all-images-with-project': {
    getIds: async () => await Image.find({}).select('_id'),
    update: async () => {
      console.log('Associating all images with sci_biosecurity project...');
      return await Image.updateMany({}, { projectId: 'sci_biosecurity' });
    },
  },

  'update-labels-to-new-schema': {
    getIds: async () =>
      await Image.find({
        // 'projectId': 'sci_biosecurity',
        'objects.labels.type': 'ml',
      }).select('_id'),
    update: async () => {
      console.log('Updatind labels w/ new mlModel and mlModelVersion fields...');
      // TODO: these must be modified to match the model Ids in your target db
      const megadetectorId = '6163b013796cd67379391a59';
      const miraId = '6163b013796cd67379391a5a';

      const mergeExpression = {
        $mergeObjects: [
          '$$lbl',
          {
            mlModel: {
              $switch: {
                branches: [
                  {
                    case: { $eq: ['$$lbl.modelId', ObjectId(megadetectorId)] },
                    then: 'megadetector',
                  },
                  {
                    case: { $eq: ['$$lbl.modelId', ObjectId(miraId)] },
                    then: 'mira',
                  },
                ],
                default: '$$REMOVE',
              },
            },
          },
          {
            mlModelVersion: {
              $switch: {
                branches: [
                  {
                    case: { $eq: ['$$lbl.modelId', ObjectId(megadetectorId)] },
                    then: 'v4.1',
                  },
                  {
                    case: { $eq: ['$$lbl.modelId', ObjectId(miraId)] },
                    then: 'v1.0',
                  },
                ],
                default: '$$REMOVE',
              },
            },
          },
        ],
      };

      // updateMany with aggregation pipeline
      return await Image.updateMany(
        {
          // 'project': 'sci_biosecurity',
          'objects.labels.type': 'ml',
        },
        [
          {
            $set: {
              objects: {
                $map: {
                  input: '$objects',
                  as: 'obj',
                  in: {
                    // TODO AUTH - DOUBLE CHECK THIS IS WORKING.
                    // PREVIOUSLY I WIPED OUT object._id, object.locked, and object.bbox!!
                    _id: '$$obj._id',
                    locked: '$$obj.locked',
                    bbox: '$$obj.bbox',
                    labels: {
                      $map: {
                        input: '$$obj.labels',
                        as: 'lbl',
                        in: mergeExpression,
                      },
                    },
                  },
                },
              },
            },
          },
          { $unset: ['objects.labels.modelId'] },
        ],
      );
    },
  },

  'update-image-schema': {
    getIds: async () => await Image.find({}).select('_id'),
    update: async () => {
      console.log('Updating all images with new property keys...');
      return await Image.updateMany(
        {},
        {
          $rename: {
            cameraSn: 'cameraId',
            deployment: 'deploymentId',
          },
        },
        { strict: false },
      );
    },
  },

  'add-reviewed-field-to-images': {
    getIds: async () => await Image.find().select('_id'),
    update: async () => {
      console.log('Adding reviewed field to all images...');

      let skip = 0;
      const limit = 5000; // how many images to fetch at a time
      const count = await Image.countDocuments();
      console.log('Number of documents: ', count);
      let doneCount = 0;

      while (skip < count) {
        const documents = await Image.find().skip(skip).limit(limit);
        const operations = [];
        for (const image of documents) {
          operations.push({
            updateOne: {
              filter: { _id: image._id },
              update: { $set: { reviewed: isImageReviewed(image) } },
            },
          });
        }
        await Image.bulkWrite(operations);
        skip += limit;
        doneCount += documents.length;
        console.log('Done: ', doneCount);
      }
      return { nModified: doneCount };
    },
  },

  'backfill-datetime-adjusted': {
    getIds: async () => await Image.find({ dateTimeAdjusted: { $exists: false } }).select('_id'),
    update: async () => {
      console.log('Backfilling dateTimeAdjusted field from dateTimeOriginal...');

      const limit = 5000;
      let doneCount = 0;
      let hasMore = true;

      while (hasMore) {
        const documents = await Image.find({ dateTimeAdjusted: { $exists: false } }).limit(limit);

        if (documents.length === 0) {
          console.log('No more documents to process');
          hasMore = false;
          break;
        }

        const operations = [];
        for (const image of documents) {
          operations.push({
            updateOne: {
              filter: { _id: image._id },
              update: { $set: { dateTimeAdjusted: image.dateTimeOriginal } },
            },
          });
        }
        await Image.bulkWrite(operations);
        doneCount += operations.length;
        console.log('Done: ', doneCount);
      }
      return { nModified: doneCount };
    },
  },

  'add-queryable-label-ids-to-images': {
    getIds: async () => await Image.find().select('_id'),
    update: async () => {
      console.log('Adding queryableLabelIds to all images...');

      let skip = 0;
      const limit = 5000; // how many images to fetch at a time
      const count = await Image.countDocuments();
      console.log('Number of documents: ', count);
      let doneCount = 0;

      while (skip < count) {
        const documents = await Image.find().skip(skip).limit(limit);
        const operations = [];
        for (const image of documents) {
          operations.push({
            updateOne: {
              filter: { _id: image._id },
              update: {
                $set: { queryableLabelIds: getQueryableLabelIds(image) },
              },
            },
          });
        }
        await Image.bulkWrite(operations);
        skip += limit;
        doneCount += documents.length;
        console.log('Done: ', doneCount);
      }
      return { nModified: doneCount };
    },
  },

  'backfill-project-created': {
    getIds: async () => await Project.find({ created: { $exists: false } }).select('_id'),
    update: async () => {
      console.log('Backfilling created field on all projects...');
      const projects = await Project.find({ created: { $exists: false } });
      try {
        const res = { nModified: 0 };
        for (const proj of projects) {
          let created;
          const defaultView = proj.views.find((v) => v.name === 'All images');
          if (defaultView && defaultView._id) {
            created = defaultView._id.getTimestamp();
            console.log(
              `Project ${proj._id}: derived created date ${created} from "All images" view ObjectId`,
            );
          } else {
            created = new Date();
            console.warn(
              `Project ${proj._id}: no "All images" view found, falling back to current date`,
            );
          }
          proj.created = created;
          await proj.save();
          res.nModified++;
        }
        return res;
      } catch (err) {
        console.error(err);
        throw err;
      }
    },
  },

  'audit-unlocked-objects-with-reviewed-labels': {
    // Generate a CSV report and JSON backup of images affected by the
    // out-of-order mutation race condition (issue #316)
    getIds: async () => {
      const { ids } = await getAffectedImageIds();
      return ids;
    },
    update: async () => {
      console.log('Auditing images with incorrectly unlocked objects...');
      const { entries, ids } = await getAffectedImageIds();

      if (ids.length === 0) {
        console.log('No affected images found.');
        return { nModified: 0 };
      }

      // Fetch full image records for JSON backup
      const images = await Image.find({ _id: { $in: ids } });

      // Write outputs
      const stage = process.env.STAGE || 'dev';
      const dt = DateTime.now().setZone('utc').toFormat("yyyy-LL-dd'T'HHmm'Z'");
      const backupsRoot = path.join(appRoot.path, backupConfig.BACKUP_DIR);
      const outDir = path.join(backupsRoot, 'issue-316-backfill');

      if (!fs.existsSync(outDir)) {
        fs.mkdirSync(outDir, { recursive: true });
      }

      // CSV report
      const csvHeader = '_id,projectId,case';
      const csvRows = entries.map((e) => `${e._id},${e.projectId},${e.case}`);
      const csvContent = [csvHeader, ...csvRows].join('\n');
      const csvPath = path.join(outDir, `${stage}_affected-images_${dt}.csv`);
      fs.writeFileSync(csvPath, csvContent, 'utf8');
      console.log(`CSV report written to: ${csvPath}`);
      console.log(
        `  Case A (all labels invalidated, unlocked): ${entries.filter((e) => e.case.includes('A')).length}`,
      );
      console.log(
        `  Case B (has validated label, unlocked): ${entries.filter((e) => e.case.includes('B')).length}`,
      );

      // JSON backup of full records
      const jsonPath = path.join(outDir, `${stage}_affected-images-backup_${dt}.json`);
      fs.writeFileSync(jsonPath, JSON.stringify(images, null, 2), 'utf8');
      console.log(`JSON backup written to: ${jsonPath}`);

      return { nModified: ids.length };
    },
  },

  'fix-unlocked-objects-with-reviewed-labels': {
    // Lock objects that should be locked and update image review status
    // for images affected by the out-of-order mutation race condition (issue #316)
    getIds: async () => {
      const { ids } = await getAffectedImageIds();
      return ids;
    },
    update: async () => {
      console.log('Fixing images with incorrectly unlocked objects...');
      const { ids } = await getAffectedImageIds();

      if (ids.length === 0) {
        console.log('No affected images found.');
        return { nModified: 0 };
      }

      try {
        const res = { nModified: 0 };
        for (const id of ids) {
          const image = await Image.findOne({ _id: id });
          if (!image) continue;

          for (const obj of image.objects) {
            if (obj.locked) continue;

            const hasValidatedLabel = obj.labels.some(
              (lbl) => lbl.validation && lbl.validation.validated === true,
            );
            const allLabelsInvalidated =
              obj.labels.length > 0 &&
              obj.labels.every((lbl) => lbl.validation && lbl.validation.validated === false);

            if (hasValidatedLabel || allLabelsInvalidated) {
              obj.locked = true;
            }
          }

          image.reviewed = isImageReviewed(image);
          image.queryableLabelIds = getQueryableLabelIds(image);
          await image.save();
          res.nModified++;
        }
        return res;
      } catch (err) {
        console.error(err);
        throw err;
      }
    },
  },

  'backfill-project-internal-description': {
    collection: 'projects',
    getIds: async () =>
      await Project.find(internalDescriptionBackfillFilter).select('_id description'),
    update: async () => {
      console.log('Copying Project.description to Project.internalDescription...');
      const res = await Project.updateMany(internalDescriptionBackfillFilter, [
        { $set: { internalDescription: '$description' } },
      ]);
      return { nModified: res.modifiedCount };
    },
  },


  // Step 1 of organization de-duplication. Prints every distinct organization
  // (with Project counts), flags groups of names that normalize to the same key,
  // and writes a suggested old -> canonical mapping to backups/ for manual
  // review. Never modifies documents.
  'report-project-organizations': {
    collection: 'projects',
    getIds: async () => {
      const orgCounts = await countDistinctValues('organization');

      console.log(`\n${orgCounts.length} distinct organizations:`);
      for (const { _id, count } of orgCounts) console.log(`  ${JSON.stringify(_id)} (${count})`);

      const groups = new Map();
      for (const org of orgCounts) {
        const key = normalizeNameKey(org._id);
        groups.set(key, [...(groups.get(key) || []), org]);
      }

      const suggestedMap = {};
      console.log('\nLikely duplicates (same normalized name):');
      for (const variants of groups.values()) {
        if (variants.length < 2) continue;
        // suggest the most-used variant as canonical
        const canonical = [...variants].sort((a, b) => b.count - a.count)[0]._id.trim();
        console.log(`  -> ${JSON.stringify(canonical)}`);
        for (const { _id, count } of variants) {
          console.log(`       ${JSON.stringify(_id)} (${count})`);
          if (_id !== canonical) suggestedMap[_id] = canonical;
        }
      }
      // whitespace-only variants without a sibling still need trimming
      for (const { _id } of orgCounts) {
        if (_id !== _id.trim() && !suggestedMap[_id]) suggestedMap[_id] = _id.trim();
      }

      writeSuggestedMap(
        'organization',
        suggestedMap,
        'add any abbreviations or misspellings not caught above',
      );
      return [];
    },
    update: async () => ({ nModified: 0 }),
  },

  // Step 2 of organization de-duplication. Applies the reviewed mapping file
  // written by report-project-organizations.
  'normalize-project-organizations': buildNormalizeOperation('organization', {
    reportOp: 'report-project-organizations',
  }),

  // Step 1 of country normalization. Lists every distinct Project.country that
  // isn't one of the canonical names offered by the create/edit Project forms,
  // and writes a suggested old -> canonical mapping to backups/ for manual
  // review. Never modifies documents.
  'report-project-countries': {
    collection: 'projects',
    getIds: async () => {
      const countryCounts = await countDistinctValues('country');
      const nonCanonical = countryCounts.filter(({ _id }) => !CANONICAL_COUNTRY_NAMES.has(_id));

      console.log(
        `\n${countryCounts.length} distinct countries, ${nonCanonical.length} not in the canonical list:`,
      );
      const suggestedMap = {};
      for (const { _id, count } of nonCanonical) {
        const suggestion = suggestCountry(_id);
        suggestedMap[_id] = suggestion ?? '';
        console.log(
          `  ${JSON.stringify(_id)} (${count}) -> ${
            suggestion ? JSON.stringify(suggestion) : 'NO MATCH, fill in manually'
          }`,
        );
      }

      writeSuggestedMap(
        'country',
        suggestedMap,
        'fill in any empty values with a canonical country name',
      );
      return [];
    },
    update: async () => ({ nModified: 0 }),
  },

  // Step 2 of country normalization. Applies the reviewed mapping file written
  // by report-project-countries.
  'normalize-project-countries': buildNormalizeOperation('country', {
    reportOp: 'report-project-countries',
    validateTarget: (name) => {
      if (!CANONICAL_COUNTRY_NAMES.has(name)) {
        throw new Error(`${JSON.stringify(name)} is not a canonical country name`);
      }
    },
  }),
};

// Loose comparison key used to group likely-duplicate names.
// Keep in sync with normalizeOrgKey in animl-frontend's projectFormConfig.js
function normalizeNameKey(name) {
  return name
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\b(the|inc|incorporated|llc|ltd|corp|corporation)\b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

// Returns the canonical country name for a non-canonical value, or null if
// there is no unambiguous match
function suggestCountry(value) {
  const matches = COUNTRY_LOOKUP.get(normalizeNameKey(value));
  return matches?.size === 1 ? [...matches][0] : null;
}

async function countDistinctValues(field) {
  return await Project.collection
    .aggregate([
      { $match: { [field]: { $type: 'string' } } },
      { $group: { _id: `$${field}`, count: { $sum: 1 } } },
      { $sort: { _id: 1 } },
    ])
    .toArray();
}

function getMappingPath(field) {
  const stage = process.env.STAGE || 'dev';
  return path.join(appRoot.path, backupConfig.BACKUP_DIR, `${field}-map--animl-${stage}.json`);
}

function writeSuggestedMap(field, suggestedMap, reviewHint) {
  const mapPath = getMappingPath(field);
  if (fs.existsSync(mapPath)) {
    console.log(`\n${mapPath} already exists; not overwriting it.`);
  } else {
    fs.mkdirSync(path.dirname(mapPath), { recursive: true });
    fs.writeFileSync(mapPath, JSON.stringify(suggestedMap, null, 2) + '\n', 'utf8');
    console.log(`\nWrote suggested mapping to ${mapPath}`);
  }
  console.log(
    `Review/edit that file (keys = existing values, values = canonical values; ${reviewHint}), ` +
      `then run normalize-project-${field === 'country' ? 'countries' : `${field}s`}.\n`,
  );
}

function loadMapping(field, { reportOp, validateTarget }) {
  const mapPath = getMappingPath(field);
  if (!fs.existsSync(mapPath)) {
    throw new Error(`${mapPath} not found. Run ${reportOp} first.`);
  }
  const raw = JSON.parse(fs.readFileSync(mapPath, 'utf8'));
  const mapping = {};
  for (const [oldValue, canonical] of Object.entries(raw)) {
    if (typeof canonical !== 'string' || !canonical.trim()) {
      throw new Error(`Missing canonical ${field} for ${JSON.stringify(oldValue)} in ${mapPath}`);
    }
    validateTarget?.(canonical.trim());
    if (oldValue !== canonical.trim()) mapping[oldValue] = canonical.trim();
  }
  const sourceValues = new Set(Object.keys(mapping));
  for (const [oldValue, canonical] of Object.entries(mapping)) {
    if (sourceValues.has(canonical)) {
      throw new Error(
        `Chained or cyclic ${field} mapping: ${JSON.stringify(oldValue)} -> ${JSON.stringify(canonical)}. ` +
          'Map each source directly to its final canonical value.',
      );
    }
  }
  return mapping;
}

// Builds an operation that rewrites Project[field] values per a reviewed
// old -> canonical mapping file in backups/
function buildNormalizeOperation(field, opts) {
  return {
    collection: 'projects',
    getIds: async () => {
      const mapping = loadMapping(field, opts);
      console.log(`Applying ${field} mapping:`, mapping);
      // use the raw collection so Mongoose setters (e.g. `trim`) aren't applied
      // to the query filter, which would prevent matching untrimmed values
      return await Project.collection
        .find({ [field]: { $in: Object.keys(mapping) } }, { projection: { _id: 1, [field]: 1 } })
        .toArray();
    },
    update: async () => {
      const mapping = loadMapping(field, opts);
      const res = { nModified: 0 };
      for (const [oldValue, canonical] of Object.entries(mapping)) {
        const { modifiedCount } = await Project.collection.updateMany(
          { [field]: oldValue },
          { $set: { [field]: canonical } },
        );
        console.log(`${JSON.stringify(oldValue)} -> ${JSON.stringify(canonical)}: ${modifiedCount}`);
        res.nModified += modifiedCount;
      }
      return res;
    },
  };
}

export { operations };

import tape from 'tape';
import { applyFilters } from '../.build/api/db/models/PlatformStats.js';

const project = (projectId, usernames = []) => ({
  projectId,
  projectName: projectId,
  imageCount: 10,
  imagesReviewed: 5,
  imagesNotReviewed: 5,
  cameraCount: 1,
  wirelessCameraCount: 0,
  userCount: usernames.length,
  usernames,
  imagesAddedSinceLastSnapshot: 0,
});

const snapshot = {
  _id: 's1',
  snapshotDate: new Date('2026-12-20'),
  projects: [project('a', ['u1']), project('b', ['u1', 'u2']), project('c'), project('d')],
};

const projectMeta = new Map([
  [
    'a',
    {
      type: 'external',
      stage: 'production',
      organization: 'The Nature Conservancy',
      country: 'Chile',
      useCases: ['research'],
    },
  ],
  [
    'b',
    {
      type: 'external',
      stage: 'demo',
      organization: ' the  Nature   conservancy ',
      country: 'Chile',
      useCases: ['biosecurity', 'other'],
    },
  ],
  [
    'c',
    {
      type: 'external',
      stage: 'production',
      organization: 'NPS',
      country: 'United States',
      useCases: [],
    },
  ],
  ['d', { type: 'internal', stage: 'demo', organization: null, country: null }],
]);

const ids = (res) => res.projects.map((p) => p.projectId);

tape('applyFilters: use cases match any listed use case', (t) => {
  const res = applyFilters(snapshot, projectMeta, { useCases: ['research', 'other'] });
  t.deepEqual(ids(res), ['a', 'b']);
  t.end();
});

tape('applyFilters: includeUnspecifiedUseCases adds Projects with no use cases', (t) => {
  const res = applyFilters(snapshot, projectMeta, {
    useCases: ['research'],
    includeUnspecifiedUseCases: true,
  });
  t.deepEqual(ids(res), ['a', 'c', 'd']);

  const onlyUnspecified = applyFilters(snapshot, projectMeta, {
    useCases: [],
    includeUnspecifiedUseCases: true,
  });
  t.deepEqual(ids(onlyUnspecified), ['c', 'd']);
  t.end();
});

tape('applyFilters: omitting useCases skips use-case filtering', (t) => {
  const res = applyFilters(snapshot, projectMeta, { types: ['external'] });
  t.deepEqual(ids(res), ['a', 'b', 'c']);
  t.end();
});

tape('applyFilters: counts distinct organizations and countries in the filtered set', (t) => {
  const all = applyFilters(snapshot, projectMeta, null);
  t.equal(
    all.platform.totalOrganizations,
    2,
    'case & whitespace variants count once; null ignored',
  );
  t.equal(all.platform.totalCountries, 2);
  t.equal(all.platform.totalUsers, 2);

  const filtered = applyFilters(snapshot, projectMeta, { stages: ['production'] });
  t.equal(filtered.platform.totalOrganizations, 2);
  t.equal(filtered.platform.totalCountries, 2);
  t.end();
});

tape('applyFilters: an explicitly empty stage list matches nothing', (t) => {
  const res = applyFilters(snapshot, projectMeta, { stages: [] });
  t.deepEqual(ids(res), []);
  t.deepEqual(res.platform, {
    totalProjects: 0,
    totalImages: 0,
    totalImagesReviewed: 0,
    totalImagesNotReviewed: 0,
    totalUsers: 0,
    totalCameras: 0,
    totalWirelessCameras: 0,
    totalOrganizations: 0,
    totalCountries: 0,
  });
  t.end();
});

import { ForbiddenError, InternalServerError } from '../../errors.js';
import PlatformStats, { PlatformStatsSchemaType } from '../schemas/PlatformStats.js';
import Project from '../schemas/Project.js';
import { BaseAuthedModel, MethodParams } from './utils.js';
import { Context } from '../../handler.js';
import type * as gql from '../../../@types/graphql.js';

interface ProjectMetadata {
  type?: string | null;
  stage?: string | null;
  location?: gql.Location | null;
  organization?: string | null;
  description?: string | null;
  internalDescription?: string | null;
  pointOfContact?: { name?: string | null; email?: string | null } | null;
  useCases?: string[] | null;
  country?: string | null;
  state_province?: string | null;
}

/**
 * Fetch a lightweight map of projectId -> current Project metadata from the live Project collection.
 * Snapshots only store metrics, so descriptive fields always reflect the Project's current state.
 */
async function getProjectMetadataMap(): Promise<Map<string, ProjectMetadata>> {
  const projects = await Project.find(
    {},
    {
      _id: 1,
      type: 1,
      stage: 1,
      location: 1,
      organization: 1,
      description: 1,
      internalDescription: 1,
      pointOfContact: 1,
      useCases: 1,
      country: 1,
      state_province: 1,
    },
  ).lean();
  console.log(`getProjectMetadataMap: fetched metadata for ${projects.length} projects`);
  return new Map(
    projects.map((p) => [
      p._id,
      {
        type: p.type,
        stage: p.stage,
        location: p.location as gql.Location | null | undefined,
        organization: p.organization,
        description: p.description,
        internalDescription: p.internalDescription,
        pointOfContact: p.pointOfContact,
        useCases: p.useCases,
        country: p.country,
        state_province: p.state_province,
      },
    ]),
  );
}

// Distinct count of non-empty values, ignoring case and whitespace differences
function countDistinct(values: (string | null | undefined)[]): number {
  return new Set(values.map((v) => v?.replace(/\s+/g, ' ').trim().toLowerCase()).filter((v) => !!v))
    .size;
}

function matchesUseCaseFilter(
  useCases: string[] | null | undefined,
  filter: gql.PlatformStatsFilterInput,
): boolean {
  if (!useCases?.length) return !!filter.includeUnspecifiedUseCases;
  return useCases.some((uc) => filter.useCases!.includes(uc as gql.ProjectUseCase));
}

/**
 * Apply type/stage/use-case filters to a snapshot's project list and recompute platform totals.
 * Returns a new object (does not mutate the original).
 */
export function applyFilters(
  snapshot: PlatformStatsSchemaType,
  projectMeta: Map<string, ProjectMetadata>,
  filter?: gql.PlatformStatsFilterInput | null,
) {
  // Augment projects with current metadata from live Project docs
  const augmentedProjects = snapshot.projects.map((p) => {
    const meta = projectMeta.get(p.projectId);
    return {
      ...('toObject' in p ? (p as any).toObject() : p),
      type: meta?.type ?? null,
      stage: meta?.stage ?? null,
      location: meta?.location ?? null,
      organization: meta?.organization ?? null,
      description: meta?.description ?? null,
      internalDescription: meta?.internalDescription ?? null,
      pointOfContact: meta?.pointOfContact ?? null,
      useCases: meta?.useCases ?? [],
      country: meta?.country ?? null,
      state_province: meta?.state_province ?? null,
    };
  });

  let filteredProjects = augmentedProjects;
  // An explicitly provided empty type/stage list matches nothing
  if (
    (filter?.types && filter.types.length === 0) ||
    (filter?.stages && filter.stages.length === 0)
  ) {
    filteredProjects = [];
  }
  if (filter?.types?.length) {
    filteredProjects = filteredProjects.filter(
      (p) => p.type && filter.types!.includes(p.type as gql.ProjectType),
    );
  }
  if (filter?.stages?.length) {
    filteredProjects = filteredProjects.filter(
      (p) => p.stage && filter.stages!.includes(p.stage as gql.ProjectStage),
    );
  }
  if (filter?.useCases) {
    filteredProjects = filteredProjects.filter((p) => matchesUseCaseFilter(p.useCases, filter));
  }

  // Recompute platform totals from filtered project subset
  // Deduplicate totalUsers across projects (users can belong to multiple projects)
  let totalUsers: number;
  const hasUsernames = filteredProjects.some((p) => p.usernames?.length);
  if (hasUsernames) {
    const allUsers = new Set<string>();
    for (const p of filteredProjects) {
      for (const u of p.usernames || []) {
        allUsers.add(u);
      }
    }
    totalUsers = allUsers.size;
  } else {
    // Fallback for old snapshots that don't have usernames stored
    totalUsers = filteredProjects.reduce((sum, p) => sum + p.userCount, 0);
  }

  const platform = {
    totalProjects: filteredProjects.length,
    totalImages: filteredProjects.reduce((sum, p) => sum + p.imageCount, 0),
    totalImagesReviewed: filteredProjects.reduce((sum, p) => sum + p.imagesReviewed, 0),
    totalImagesNotReviewed: filteredProjects.reduce((sum, p) => sum + p.imagesNotReviewed, 0),
    totalUsers,
    totalCameras: filteredProjects.reduce((sum, p) => sum + p.cameraCount, 0),
    totalWirelessCameras: filteredProjects.reduce((sum, p) => sum + p.wirelessCameraCount, 0),
    totalOrganizations: countDistinct(filteredProjects.map((p) => p.organization)),
    totalCountries: countDistinct(filteredProjects.map((p) => p.country)),
  };

  return {
    _id: snapshot._id,
    snapshotDate: snapshot.snapshotDate,
    platform,
    projects: filteredProjects,
  };
}

/**
 * PlatformStats stores weekly snapshots of platform-wide and per-project metrics.
 * Only superusers can access these stats.
 * @class
 */
export class PlatformStatsModel {
  /**
   * Get the most recent platform stats snapshot, optionally filtered by project type/stage.
   */
  static async getLatest(
    input: Maybe<gql.PlatformStatsInput> | undefined,
    context: Pick<Context, 'user'>,
  ) {
    if (!context.user['is_superuser']) {
      throw new ForbiddenError('Only superusers can access platform stats');
    }

    try {
      // fetch the previous snapshot too, so the dashboard can show changes since then
      const [snapshot, previous] = await PlatformStats.find()
        .sort({ snapshotDate: -1 })
        .limit(2)
        .lean();
      if (!snapshot) return null;

      const projectMeta = await getProjectMetadataMap();
      return {
        ...applyFilters(snapshot, projectMeta, input?.filter),
        previousPlatform: previous
          ? applyFilters(previous, projectMeta, input?.filter).platform
          : null,
      };
    } catch (err) {
      throw new InternalServerError(err instanceof Error ? err.message : String(err));
    }
  }

  /**
   * Get platform stats snapshots within a date range, optionally filtered by project type/stage.
   */
  static async getHistory(input: gql.PlatformStatsHistoryInput, context: Pick<Context, 'user'>) {
    if (!context.user['is_superuser']) {
      throw new ForbiddenError('Only superusers can access platform stats');
    }

    try {
      const snapshots = await PlatformStats.find({
        snapshotDate: {
          $gte: input.start,
          $lte: input.end,
        },
      })
        .sort({ snapshotDate: 1 })
        .lean();

      const projectMeta = await getProjectMetadataMap();
      return snapshots.map((s) => applyFilters(s, projectMeta, input.filter));
    } catch (err) {
      throw new InternalServerError(err instanceof Error ? err.message : String(err));
    }
  }
}

export default class AuthedPlatformStatsModel extends BaseAuthedModel {
  // No role check needed — superuser check is done inside the static methods
  // because platform stats are not project-scoped
  getLatest(...args: MethodParams<typeof PlatformStatsModel.getLatest>) {
    return PlatformStatsModel.getLatest(...args);
  }

  getHistory(...args: MethodParams<typeof PlatformStatsModel.getHistory>) {
    return PlatformStatsModel.getHistory(...args);
  }
}

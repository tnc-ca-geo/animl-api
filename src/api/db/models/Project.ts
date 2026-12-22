import mongoose, { HydratedDocument, HydratedSingleSubdocument } from 'mongoose';
import _ from 'lodash';
import { TaskModel } from './Task.js';
import GraphQLError, {
  AuthenticationError,
  InternalServerError,
  NotFoundError,
  DeleteLabelError,
  ForbiddenError,
  DBValidationError,
  DeleteTagError,
} from '../../errors.js';
import { DateTime } from 'luxon';
import Project, {
  AutomationRuleSchema,
  CameraConfigSchema,
  IAutomationRule,
  ProjectLabelSchema,
  ProjectSchema,
  ProjectTagSchema,
  ViewSchema,
} from '../schemas/Project.js';
import { UserModel } from './User.js';
import { ImageModel } from './Image.js';
import Image, { ImageSchema } from '../schemas/Image.js';
import { sortDeps, idMatch, BaseAuthedModel, MethodParams, roleCheck } from './utils.js';
import { MLModelModel } from './MLModel.js';
import retry from 'async-retry';
import {
  WRITE_PROJECT_ROLES,
  WRITE_DEPLOYMENTS_ROLES,
  WRITE_VIEWS_ROLES,
  WRITE_AUTOMATION_RULES_ROLES,
} from '../../auth/roles.js';
import { Context } from '../../handler.js';
import * as gql from '../../../@types/graphql.js';
import { TaskSchema } from '../schemas/Task.js';

// The max number of tagged images that can be deleted
// when removing a tag from a project
const MAX_TAG_DELETE = 50000;

const ObjectId = mongoose.Types.ObjectId;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const ADMIN_ONLY_PROJECT_FIELDS = [
  'timezone',
  'availableMLModels',
  'internalDescription',
  'pointOfContact',
  'useCases',
] as const;

// Validates the admin metadata fields on create/update inputs. Fields that are
// undefined are skipped so partial updates are allowed, but explicit nulls or
// blank values are rejected since these fields are required once set
function validateProjectAdminFields(
  input: Pick<
    gql.CreateProjectInput | gql.UpdateProjectInput,
    'internalDescription' | 'pointOfContact' | 'useCases'
  >,
) {
  if (input.internalDescription !== undefined && !input.internalDescription?.trim()) {
    throw new DBValidationError('An internal description is required');
  }
  if (input.pointOfContact !== undefined) {
    const { name, email } = input.pointOfContact ?? {};
    if (!name?.trim()) throw new DBValidationError('A point of contact name is required');
    if (!email || !EMAIL_PATTERN.test(email.trim())) {
      throw new DBValidationError('A valid point of contact email is required');
    }
  }
  if (input.useCases !== undefined && !input.useCases?.length) {
    throw new DBValidationError('At least 1 use case must be selected');
  }
}

export class ProjectModel {
  static async queryById(_id: string) {
    const query = { _id: { $eq: _id } };
    try {
      const project = await Project.findOne(query);
      if (!project) throw new NotFoundError('Project not found');

      return project;
    } catch (err) {
      if (err instanceof GraphQLError) throw err;
      throw new InternalServerError(err as string);
    }
  }

  static async getProjects(
    input: Maybe<gql.QueryProjectsInput> | undefined,
    context: Pick<Context, 'user'>,
  ): Promise<HydratedDocument<ProjectSchema>[]> {
    console.log('Project.getProjects - input: ', input);
    let query = {};
    if (context.user['is_superuser']) {
      query = input?._ids ? { _id: { $in: input._ids } } : {};
    } else {
      const availIds = Object.keys(context.user['projects']);
      const filteredIds = input?._ids && input._ids.filter((_id) => availIds.includes(_id));
      query = { _id: { $in: filteredIds || availIds } };
    }

    try {
      const projects = await Project.find(query);
      return projects;
    } catch (err) {
      if (err instanceof GraphQLError) throw err;
      throw new InternalServerError(err as string);
    }
  }

  static async getOrganizations(context: Pick<Context, 'user'>): Promise<string[]> {
    if (!context.user['is_superuser']) {
      throw new ForbiddenError('Only superusers can list organizations');
    }
    try {
      const orgs: (string | null)[] = await Project.distinct('organization');
      const unique = new Set(orgs.map((o) => o?.trim()).filter((o): o is string => !!o));
      return [...unique].sort((a, b) => a.localeCompare(b, undefined, { sensitivity: 'base' }));
    } catch (err) {
      if (err instanceof GraphQLError) throw err;
      throw new InternalServerError(err as string);
    }
  }

  static async createProject(
    input: gql.CreateProjectInput,
    context: Pick<Context, 'user' | 'config'>,
  ): Promise<HydratedDocument<ProjectSchema>> {
    if (!context.user['cognito:username']) {
      // If projects are created by a "machine" user they will end up orphaned
      // in that no users will have permission to see the project
      throw new AuthenticationError('Projects must be created by an authenticated user');
    }
    if (!context.user['is_superuser']) {
      throw new ForbiddenError('Only superusers can create projects');
    }

    if (!input.availableMLModels.length)
      throw new DBValidationError('At least 1 MLModel must be enabled for a project');
    validateProjectAdminFields(input);
    const models = (
      await MLModelModel.getMLModels({
        _ids: input.availableMLModels,
      })
    ).map((model) => {
      return model._id;
    });

    for (const m of input.availableMLModels) {
      if (!models.includes(m)) throw new DBValidationError(`${m} is not a valid model identifier`);
    }

    try {
      const _id = input.name
        .toLowerCase()
        .replace(/\s/g, '_')
        .replace(/[^0-9a-z_]/gi, '');

      const project = await retry(
        async () => {
          const newProject = new Project({
            ...input,
            _id,
            views: [
              {
                _id: new ObjectId(),
                name: 'All images',
                filters: {},
                description: 'Default view of all images. This view is not editable.',
                editable: false,
              },
            ],
          });
          await newProject.save();
          return newProject;
        },
        { retries: 2 },
      );

      await UserModel.createGroups({ name: _id }, context);

      context.user['curr_project'] = _id;

      await UserModel.update(
        {
          username: context.user['cognito:username'],
          roles: ['manager'] as gql.UserRole[],
        },
        context,
      );

      return project;
    } catch (err) {
      if (err instanceof GraphQLError) throw err;
      throw new InternalServerError(err as string);
    }
  }

  static async updateProject(
    input: gql.UpdateProjectInput,
    context: Pick<Context, 'user'>,
  ): Promise<HydratedDocument<ProjectSchema>> {
    try {
      const project = await this.queryById(context.user['curr_project']!);

      // prevent editing of default Project
      if (project._id === 'default_project') {
        throw new ForbiddenError('The default project cannot be edited');
      }

      // timezone, availableMLModels, and admin metadata are superuser-only fields
      const adminFields = ADMIN_ONLY_PROJECT_FIELDS.filter((f) => input[f] !== undefined);
      if (adminFields.length && !context.user['is_superuser']) {
        throw new ForbiddenError(`Only superusers can update ${adminFields.join(', ')}`);
      }
      validateProjectAdminFields(input);

      // Merge availableMLModels (union only — models can be added but not removed)
      if (input.availableMLModels) {
        const newModels = input.availableMLModels.filter(
          (m) => !project.availableMLModels.includes(m),
        );
        if (newModels.length) {
          const validModels = (await MLModelModel.getMLModels({ _ids: newModels })).map(
            (model) => model._id,
          );
          for (const m of newModels) {
            if (!validModels.includes(m))
              throw new DBValidationError(`${m} is not a valid model identifier`);
          }
          project.availableMLModels.push(...newModels);
        }
        const { availableMLModels: _, ...rest } = input;
        Object.assign(project, rest);
      } else {
        Object.assign(project, input);
      }

      await project.save();

      return project;
    } catch (err) {
      if (err instanceof GraphQLError) throw err;
      throw new InternalServerError(err as string);
    }
  }

  static async createCameraConfig(
    input: { projectId: string; cameraId: string },
    _: Pick<Context, 'user'>,
  ): Promise<HydratedDocument<ProjectSchema>> {
    console.log('Project.createCameraConfig - input: ', input);
    const { projectId, cameraId } = input;
    try {
      return await retry(
        async () => {
          let project = await Project.findOne({ _id: projectId });
          if (!project) throw new NotFoundError('Project not found');
          console.log('originalProject: ', project);

          const newCamConfig = {
            _id: cameraId,
            deployments: [
              {
                _id: new mongoose.Types.ObjectId(),
                name: 'default',
                timezone: project.timezone,
                description: 'This is the default deployment. It is not editable',
                editable: false,
              },
            ],
          };

          // NOTE: using findOneAndUpdate() with an aggregation pipeline to update
          // Projects to preserve atomicity of the operation and avoid race conditions
          // during bulk upload image ingestion.
          // https://github.com/tnc-ca-geo/animl-api/issues/112
          const updatedProject = await Project.findOneAndUpdate(
            { _id: projectId },
            [
              { $addFields: { camIds: '$cameraConfigs._id' } },
              {
                $set: {
                  cameraConfigs: {
                    $cond: {
                      if: { $in: [cameraId, '$camIds'] },
                      then: '$cameraConfigs',
                      else: { $concatArrays: ['$cameraConfigs', [newCamConfig]] },
                    },
                  },
                },
              },
            ],
            { returnDocument: 'after' },
          );

          console.log('updatedProject: ', updatedProject);

          if (updatedProject!.cameraConfigs.length > project.cameraConfigs.length) {
            console.log(
              "Couldn't find a camera config with that _id, so added one to project: ",
              updatedProject,
            );
          }

          return updatedProject!;
        },
        { retries: 2 },
      );
    } catch (err) {
      if (err instanceof GraphQLError) throw err;
      throw new InternalServerError(err as string);
    }
  }

  static async deleteCameraConfig(
    input: { cameraId: string },
    context: Pick<Context, 'user'>,
  ): Promise<HydratedDocument<ProjectSchema>> {
    try {
      return await retry(
        async () => {
          let project = await Project.findOne({ _id: context.user['curr_project'] });
          if (!project) throw new NotFoundError('Project not found');
          console.log('originalProject: ', project);

          console.log('Deleting camera config with _id: ', input.cameraId);
          // NOTE: using findOneAndUpdate() to update Projects to preserve atomicity of the
          // operation and avoid race conditions
          const updatedProject = await Project.findOneAndUpdate(
            { _id: context.user['curr_project'] },
            {
              $pull: { cameraConfigs: { _id: input.cameraId } },
            },
            { returnDocument: 'after' },
          );

          console.log('updatedProject: ', updatedProject);
          return updatedProject!;
        },
        { retries: 2 },
      );
    } catch (err) {
      if (err instanceof GraphQLError) throw err;
      throw new InternalServerError(err as string);
    }
  }

  static async createView(
    input: gql.CreateViewInput,
    context: Pick<Context, 'user'>,
  ): Promise<HydratedSingleSubdocument<ViewSchema>> {
    try {
      return await retry(
        async () => {
          // find project, add new view, and save
          const [project] = await ProjectModel.getProjects(
            { _ids: [context.user['curr_project']!] },
            context,
          );
          const newView = {
            _id: new ObjectId(),
            name: input.name,
            filters: input.filters,
            ...(input.description && { description: input.description }),
            editable: input.editable,
          };
          project.views.push(newView);
          const updatedProj = await project.save();
          return updatedProj.views.find(
            (v): v is HydratedSingleSubdocument<ViewSchema> => v.name === newView.name,
          )!;
        },
        { retries: 2 },
      );
    } catch (err) {
      if (err instanceof GraphQLError) throw err;
      throw new InternalServerError(err as string);
    }
  }

  static async updateView(
    input: gql.UpdateViewInput,
    context: Pick<Context, 'user'>,
  ): Promise<HydratedSingleSubdocument<ViewSchema>> {
    try {
      return await retry(
        async (bail) => {
          // find view
          const [project] = await ProjectModel.getProjects(
            { _ids: [context.user['curr_project']!] },
            context,
          );
          const view = project.views.find((v) => idMatch(v._id!, input.viewId))!;
          if (!view.editable) {
            bail(new ForbiddenError(`View ${view?.name} is not editable`));
          }

          // apply updates & save project
          Object.assign(view, input.diffs);
          const updatedProj = await project.save();
          return updatedProj.views.find((v): v is HydratedSingleSubdocument<ViewSchema> =>
            idMatch(v._id!, input.viewId),
          )!;
        },
        { retries: 2 },
      );
    } catch (err) {
      if (err instanceof GraphQLError) throw err;
      throw new InternalServerError(err as string);
    }
  }

  static async deleteView(
    input: gql.DeleteViewInput,
    context: Pick<Context, 'user'>,
  ): Promise<HydratedDocument<ProjectSchema>> {
    try {
      return await retry(
        async (bail) => {
          // find view
          const [project] = await ProjectModel.getProjects(
            { _ids: [context.user['curr_project']!] },
            context,
          );
          const view = project.views.find((v) => idMatch(v._id!, input.viewId));
          if (!view?.editable) {
            bail(new ForbiddenError(`View ${view?.name} is not editable`));
          }

          // remove view from project and save
          project.views = project.views.filter(
            (v) => !idMatch(v._id!, input.viewId),
          ) as mongoose.Types.DocumentArray<ViewSchema>;
          return project.save();
        },
        { retries: 2 },
      );
    } catch (err) {
      if (err instanceof GraphQLError) throw err;
      throw new InternalServerError(err as string);
    }
  }

  static async removeCameraFromViews(
    input: { cameraId: string },
    context: Pick<Context, 'user'>,
  ): Promise<HydratedDocument<ProjectSchema>> {
    try {
      return await retry(
        async () => {
          // find project
          let project = await Project.findOne({ _id: context.user['curr_project'] });
          if (!project) throw new NotFoundError('Project not found');

          // get all deployment ids for the camera
          const projectDeps =
            project.cameraConfigs
              .find((cc) => cc._id === input.cameraId)
              ?.deployments.map((d) => d._id.toString()) ?? [];

          console.log('deployments to be removed from views: ', projectDeps);

          project.views.forEach((v, index) => {
            // if view filters has the camera id or any of the deployment ids
            if (
              v.filters.cameras?.includes(input.cameraId) ||
              projectDeps.some((d) => v.filters.deployments?.includes(d))
            ) {
              v.filters.cameras = v.filters.cameras?.filter((c) => c !== input.cameraId);
              v.filters.deployments = v.filters.deployments?.filter(
                (d) => !projectDeps.includes(d),
              );
              project.views[index] = v;
            }
          });

          return project.save();
        },
        { retries: 2 },
      );
    } catch (err) {
      if (err instanceof GraphQLError) throw err;
      throw new InternalServerError(err as string);
    }
  }

  static async updateAutomationRules(
    { automationRules }: gql.UpdateAutomationRulesInput,
    context: Pick<Context, 'user'>,
  ): Promise<mongoose.Types.DocumentArray<AutomationRuleSchema>> {
    try {
      return await retry(
        async () => {
          console.log(
            'attempting to update automation rules with: ',
            JSON.stringify(automationRules),
          );
          const [project] = await ProjectModel.getProjects(
            { _ids: [context.user['curr_project']!] },
            context,
          );
          project.automationRules =
            automationRules as any as mongoose.Types.DocumentArray<IAutomationRule>;
          await project.save();
          return project.automationRules;
        },
        { retries: 2 },
      );
    } catch (err) {
      if (err instanceof GraphQLError) throw err;
      throw new InternalServerError(err as string);
    }
  }

  // NOTE: this function is only called as part of CRUD ops on deployments,
  // or if we are merging one camera into another in updateCameraSerialNumber,
  // all of which are themselves called by the async task handler
  static async reMapImagesToDeps({
    projId,
    camConfig,
  }: {
    projId: string;
    camConfig: CameraConfigSchema;
  }) {
    try {
      console.time('reMapImagesToDeps');
      await retry(
        async () => {
          // build array of operations from camConfig.deployments:
          // for each deployment, build filter, build update, then perform bulkWrite
          // NOTE: this function expects deps to be in chronological order!
          const operations = [];
          for (const [index, dep] of camConfig.deployments.entries()) {
            const createdStart = dep.startDate || null;
            const createdEnd = camConfig.deployments[index + 1]
              ? camConfig.deployments[index + 1].startDate
              : null;

            const filter: Record<any, any> = { projectId: projId, cameraId: camConfig._id };
            if (createdStart || createdEnd) {
              filter.dateTimeAdjusted = {
                ...(createdStart && { $gte: createdStart }),
                ...(createdEnd && { $lt: createdEnd }),
              };
            }

            for await (const img of Image.find(filter)) {
              const update: Partial<ImageSchema> = {};
              if (img.deploymentId.toString() !== dep._id!.toString()) {
                update.deploymentId = dep._id;
              }

              if (img.timezone !== dep.timezone) {
                const dtOriginal = DateTime.fromJSDate(img.dateTimeOriginal as any as Date).setZone(
                  img.timezone,
                );
                const newDT = dtOriginal.setZone(dep.timezone, { keepLocalTime: true });
                update.dateTimeOriginal = newDT.toJSDate();
                const dtAdjusted = DateTime.fromJSDate(img.dateTimeAdjusted).setZone(img.timezone);
                const newDTA = dtAdjusted.setZone(dep.timezone, { keepLocalTime: true });
                update.dateTimeAdjusted = newDTA.toJSDate();
                update.timezone = dep.timezone;
              }

              if (Object.entries(update).length > 0) {
                const op = {
                  updateOne: { filter: { _id: img._id }, update },
                };
                operations.push(op);
              }
            }
          }
          await Image.bulkWrite(operations);
        },
        { retries: 3 },
      );
      console.timeEnd('reMapImagesToDeps');
    } catch (err) {
      if (err instanceof GraphQLError) throw err;
      throw new InternalServerError(err as string);
    }
  }

  static async createDeploymentTask(
    input: gql.CreateDeploymentInput,
    context: Pick<Context, 'user' | 'config'>,
  ): Promise<HydratedDocument<TaskSchema>> {
    try {
      return await TaskModel.create(
        {
          type: 'CreateDeployment',
          projectId: context.user['curr_project'],
          user: context.user.sub,
          config: input,
        },
        context,
      );
    } catch (err) {
      if (err instanceof GraphQLError) throw err;
      throw new InternalServerError(err as string);
    }
  }

  // NOTE: this function is called by the async task handler
  static async createDeployment(
    input: gql.CreateDeploymentInput,
    context: Pick<Context, 'user'>,
  ): Promise<HydratedSingleSubdocument<CameraConfigSchema>> {
    try {
      const { cameraId, deployment } = input;
      const projId = context.user['curr_project']!;

      // mirrors the access check getProjects() was applying before
      if (!context.user['is_superuser'] && !(projId in (context.user['projects'] ?? {}))) {
        throw new NotFoundError('Project not found');
      }

      const project = await Project.findOneAndUpdate(
        { _id: { $eq: projId }, 'cameraConfigs._id': cameraId },
        {
          $push: {
            'cameraConfigs.$.deployments': { $each: [deployment], $sort: { startDate: 1 } },
          },
        },
        // only project back the camera config we just updated ($elemMatch rather than a
        // positional projection, which mongo doesn't allow alongside returnDocument: 'after')
        {
          returnDocument: 'after',
          runValidators: true,
          projection: { cameraConfigs: { $elemMatch: { _id: cameraId } } },
        },
      );

      // nothing matched, so either the project is gone or the camera config is
      if (!project) {
        if (!(await Project.exists({ _id: { $eq: projId } }))) {
          throw new NotFoundError('Project not found');
        }
        throw new NotFoundError('Camera config not found');
      }

      const camConfig = project.cameraConfigs[0];

      // TODO: we need to reverse the above operation if reMapImagesToDeps fails!
      await ProjectModel.reMapImagesToDeps({ projId, camConfig });
      return camConfig;
    } catch (err) {
      if (err instanceof GraphQLError) throw err;
      throw new InternalServerError(err as string);
    }
  }

  static async updateDeploymentTask(
    input: gql.UpdateDeploymentInput,
    context: Pick<Context, 'user' | 'config'>,
  ): Promise<HydratedDocument<TaskSchema>> {
    try {
      return await TaskModel.create(
        {
          type: 'UpdateDeployment',
          projectId: context.user['curr_project'],
          user: context.user.sub,
          config: input,
        },
        context,
      );
    } catch (err) {
      if (err instanceof GraphQLError) throw err;
      throw new InternalServerError(err as string);
    }
  }

  // NOTE: this function is called by the async task handler
  static async updateDeployment(
    input: gql.UpdateDeploymentInput,
    context: Pick<Context, 'user'>,
  ): Promise<CameraConfigSchema> {
    const { cameraId, deploymentId, diffs } = input;
    try {
      const { project, camConfig } = await retry(
        async (bail) => {
          // find deployment
          const [project] = await ProjectModel.getProjects(
            { _ids: [context.user['curr_project']!] },
            context,
          );
          const camConfig = project.cameraConfigs.find((cc) => idMatch(cc._id, cameraId));
          if (!camConfig) throw new NotFoundError('Camera config not found');
          const deployment = camConfig!.deployments.find((dep) => idMatch(dep._id!, deploymentId));
          if (deployment!.name === 'default') {
            bail(new ForbiddenError(`View ${deployment!.name} is not editable`));
          }

          // apply updates, sort deployments, and save project
          Object.assign(deployment!, diffs);
          camConfig.deployments = sortDeps(camConfig.deployments);
          await project.save();
          return { project, camConfig };
        },
        { retries: 2 },
      );
      // TODO: we need to reverse the above operation if reMapImagesToDeps fails!
      if (Object.keys(input.diffs).includes('startDate')) {
        await ProjectModel.reMapImagesToDeps({ projId: project._id, camConfig: camConfig });
      }
      return camConfig;
    } catch (err) {
      if (err instanceof GraphQLError) throw err;
      throw new InternalServerError(err as string);
    }
  }

  static async deleteDeploymentTask(
    input: gql.DeleteDeploymentInput,
    context: Pick<Context, 'user' | 'config'>,
  ): Promise<HydratedDocument<TaskSchema>> {
    try {
      return await TaskModel.create(
        {
          type: 'DeleteDeployment',
          projectId: context.user['curr_project'],
          user: context.user.sub,
          config: input,
        },
        context,
      );
    } catch (err) {
      if (err instanceof GraphQLError) throw err;
      throw new InternalServerError(err as string);
    }
  }

  // NOTE: this function is called by the async task handler
  static async deleteDeployment(
    { cameraId, deploymentId }: gql.DeleteDeploymentInput,
    context: Pick<Context, 'user'>,
  ): Promise<CameraConfigSchema> {
    try {
      const { project, camConfig } = await retry(
        async () => {
          // find camera config
          const [project] = await ProjectModel.getProjects(
            { _ids: [context.user['curr_project']!] },
            context,
          );
          const camConfig = project.cameraConfigs.find((cc) => idMatch(cc._id, cameraId))!;

          // filter out deployment, sort remaining ones, and save project
          camConfig.deployments = sortDeps(
            camConfig!.deployments.filter((dep) => !idMatch(dep._id!, deploymentId)),
          );

          await project.save();
          return { project, camConfig };
        },
        { retries: 2 },
      );
      // TODO: we need to reverse the above operation if reMapImagesToDeps fails!
      await ProjectModel.reMapImagesToDeps({ projId: project._id, camConfig: camConfig });
      return camConfig;
    } catch (err) {
      if (err instanceof GraphQLError) throw err;
      throw new InternalServerError(err as string);
    }
  }

  static async createTag(
    input: gql.CreateProjectTagInput,
    context: Pick<Context, 'user'>,
  ): Promise<{ tags: mongoose.Types.DocumentArray<ProjectTagSchema> }> {
    try {
      const projectId = context.user['curr_project']!;

      const project = await Project.findOneAndUpdate(
        {
          _id: { $eq: projectId },
          'tags.name': { $not: new RegExp(`^${_.escapeRegExp(input.name)}$`, 'i') },
        },
        { $push: { tags: { ...input, _id: new ObjectId() } } },
        {
          returnDocument: 'after',
          runValidators: true,
          projection: { tags: 1 },
        },
      );

      // nothing matched, so either the project is gone or the name is already taken
      if (!project) {
        if (!(await Project.exists({ _id: { $eq: projectId } }))) {
          throw new NotFoundError('Project not found');
        }
        throw new DBValidationError(
          'A tag with that name already exists, avoid creating tags with duplicate names',
        );
      }

      return { tags: project.tags };
    } catch (err) {
      if (err instanceof GraphQLError) throw err;
      throw new InternalServerError(err as string);
    }
  }

  static async deleteTag(
    input: gql.DeleteProjectTagInput,
    context: Pick<Context, 'user'>,
  ): Promise<{ tags: mongoose.Types.DocumentArray<ProjectTagSchema> }> {
    try {
      // only the tags are needed for the pre-flight checks below
      const project = await Project.findOne(
        { _id: { $eq: context.user['curr_project'] } },
        { tags: 1 },
      );
      if (!project) throw new NotFoundError('Project not found');

      const tag = project.tags?.find((t) => t._id.toString() === input._id.toString());
      if (!tag) throw new DeleteTagError('Tag not found on project');

      const toRemoveCount = await ImageModel.countProjectTag({ tagId: input._id }, context);

      if (toRemoveCount > MAX_TAG_DELETE) {
        const msg =
          `This tag is already in extensive use (>${MAX_TAG_DELETE} images) and cannot be ` +
          ' automatically deleted. Please contact nathaniel[dot]rindlaub@tnc[dot]org to request that it be manually deleted.';
        throw new DeleteTagError(msg);
      }

      await ImageModel.deleteProjectTag({ tagId: input._id }, context);

      // NOTE: using a single atomic update (rather than a read-modify-write) to remove the tag
      // and strip it from every view's filters at once, so concurrent project edits
      // (new views, deployments, etc.) can't be clobbered
      const updated = await Project.findOneAndUpdate(
        { _id: { $eq: context.user['curr_project'] } },
        {
          $pull: {
            tags: { _id: input._id },
            'views.$[view].filters.tags': input._id,
          },
        },
        {
          returnDocument: 'after',
          runValidators: true,
          projection: { tags: 1 },
          // only target views whose tag filters are non-empty arrays
          arrayFilters: [{ 'view.filters.tags.0': { $exists: true } }],
        },
      );
      if (!updated) throw new NotFoundError('Project not found');

      return { tags: updated.tags };
    } catch (err) {
      if (err instanceof GraphQLError) throw err;
      throw new InternalServerError(err as string);
    }
  }

  static async updateTag(
    input: gql.UpdateProjectTagInput,
    context: Pick<Context, 'user'>,
  ): Promise<{ tags: mongoose.Types.DocumentArray<ProjectTagSchema> }> {
    try {
      const projectId = context.user['curr_project']!;

      const project = await Project.findOneAndUpdate(
        { _id: { $eq: projectId }, 'tags._id': input._id },
        { $set: { 'tags.$.name': input.name, 'tags.$.color': input.color } },
        {
          returnDocument: 'after',
          runValidators: true,
          projection: { tags: 1 },
        },
      );

      // nothing matched, so either the project is gone or the tag is
      if (!project) {
        if (!(await Project.exists({ _id: { $eq: projectId } }))) {
          throw new NotFoundError('Project not found');
        }
        throw new NotFoundError('Tag not found on project');
      }

      return { tags: project.tags };
    } catch (err) {
      if (err instanceof GraphQLError) throw err;
      throw new InternalServerError(err as string);
    }
  }

  static async createLabel(
    input: gql.CreateProjectLabelInput,
    context: Pick<Context, 'user'>,
  ): Promise<{ labels: mongoose.Types.DocumentArray<ProjectLabelSchema> }> {
    try {
      const project = await this.queryById(context.user['curr_project']!);

      if (
        project.labels.filter((label) => {
          return label.name.toLowerCase() === input.name.toLowerCase();
        }).length
      )
        throw new DBValidationError(
          'A label with that name already exists, avoid creating labels with duplicate names',
        );

      project.labels.push(input);

      await project.save();

      return { labels: project.labels };
    } catch (err) {
      if (err instanceof GraphQLError) throw err;
      throw new InternalServerError(err as string);
    }
  }

  static async deleteLabel(
    { _id: labelId, processAsTask }: gql.DeleteProjectLabelInput,
    context: Pick<Context, 'user' | 'config'>,
  ): Promise<gql.DeleteProjectLabelPayload> {
    try {
      const project = await this.queryById(context.user['curr_project']!);

      const label = project.labels?.find((p) => p._id.toString() === labelId.toString());
      if (!label) throw new DeleteLabelError('Label not found on project');

      const { isOk, movingToTask, task } = await ImageModel.deleteLabelsFromImages(
        { labelId, processAsTask },
        context,
      );

      if (movingToTask || !isOk) {
        // let the frontend know that the label deletion is being handled by a Task,
        // so return the Task ID so that it can poll for progress
        return { isOk, movingToTask, task };
      }

      project.labels.splice(project.labels.indexOf(label), 1);

      const views = project.views.map((view) => {
        if (!Array.isArray(view.filters.labels)) return view;
        return {
          ...view,
          filters: {
            ...view.filters,
            labels: view.filters.labels.filter((label) =>
              project.labels.some((l) => l._id === label),
            ),
          },
        };
      });
      project.views = views as typeof project.views;

      await project.save();

      return { isOk: true };
    } catch (err) {
      if (err instanceof GraphQLError) throw err;
      throw new InternalServerError(err as string);
    }
  }

  static async updateLabel(
    input: gql.UpdateProjectLabelInput,
    context: Pick<Context, 'user'>,
  ): Promise<{ labels: mongoose.Types.DocumentArray<ProjectLabelSchema> }> {
    try {
      const project = await this.queryById(context.user['curr_project']!);

      const label = project.labels.find((p) => p._id.toString() === input._id.toString());
      if (!label) throw new NotFoundError('Label not found on project');
      if (label.ml === true && input.name !== label.name) {
        throw new ForbiddenError('Cannot update the name of a ML label');
      }

      Object.assign(label, input);

      await project.save();

      return { labels: project.labels };
    } catch (err) {
      if (err instanceof GraphQLError) throw err;
      throw new InternalServerError(err as string);
    }
  }
}

export default class AuthedProjectModel extends BaseAuthedModel {
  getProjects(...args: MethodParams<typeof ProjectModel.getProjects>) {
    return ProjectModel.getProjects(...args);
  }

  // No role check needed — superuser check is done inside the static method
  createProject(...args: MethodParams<typeof ProjectModel.createProject>) {
    return ProjectModel.createProject(...args);
  }

  // No role check needed — superuser check is done inside the static method
  getOrganizations(...args: MethodParams<typeof ProjectModel.getOrganizations>) {
    return ProjectModel.getOrganizations(...args);
  }

  @roleCheck(WRITE_PROJECT_ROLES)
  deleteTag(...args: MethodParams<typeof ProjectModel.deleteTag>) {
    return ProjectModel.deleteTag(...args);
  }

  @roleCheck(WRITE_PROJECT_ROLES)
  createTag(...args: MethodParams<typeof ProjectModel.createTag>) {
    return ProjectModel.createTag(...args);
  }

  @roleCheck(WRITE_PROJECT_ROLES)
  updateTag(...args: MethodParams<typeof ProjectModel.updateTag>) {
    return ProjectModel.updateTag(...args);
  }

  @roleCheck(WRITE_PROJECT_ROLES)
  deleteLabel(...args: MethodParams<typeof ProjectModel.deleteLabel>) {
    return ProjectModel.deleteLabel(...args);
  }

  @roleCheck(WRITE_PROJECT_ROLES)
  createLabel(...args: MethodParams<typeof ProjectModel.createLabel>) {
    return ProjectModel.createLabel(...args);
  }

  @roleCheck(WRITE_PROJECT_ROLES)
  updateLabel(...args: MethodParams<typeof ProjectModel.updateLabel>) {
    return ProjectModel.updateLabel(...args);
  }

  @roleCheck(WRITE_PROJECT_ROLES)
  updateProject(...args: MethodParams<typeof ProjectModel.updateProject>) {
    return ProjectModel.updateProject(...args);
  }

  @roleCheck(WRITE_VIEWS_ROLES)
  createView(...args: MethodParams<typeof ProjectModel.createView>) {
    return ProjectModel.createView(...args);
  }

  @roleCheck(WRITE_VIEWS_ROLES)
  updateView(...args: MethodParams<typeof ProjectModel.updateView>) {
    return ProjectModel.updateView(...args);
  }

  @roleCheck(WRITE_VIEWS_ROLES)
  deleteView(...args: MethodParams<typeof ProjectModel.deleteView>) {
    return ProjectModel.deleteView(...args);
  }

  @roleCheck(WRITE_AUTOMATION_RULES_ROLES)
  updateAutomationRules(...args: MethodParams<typeof ProjectModel.updateAutomationRules>) {
    return ProjectModel.updateAutomationRules(...args);
  }

  @roleCheck(WRITE_DEPLOYMENTS_ROLES)
  createDeployment(...args: MethodParams<typeof ProjectModel.createDeploymentTask>) {
    return ProjectModel.createDeploymentTask(...args);
  }

  @roleCheck(WRITE_DEPLOYMENTS_ROLES)
  updateDeployment(...args: MethodParams<typeof ProjectModel.updateDeploymentTask>) {
    return ProjectModel.updateDeploymentTask(...args);
  }

  @roleCheck(WRITE_DEPLOYMENTS_ROLES)
  deleteDeployment(...args: MethodParams<typeof ProjectModel.deleteDeploymentTask>) {
    return ProjectModel.deleteDeploymentTask(...args);
  }
}

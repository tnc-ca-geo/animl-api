import tape from 'tape';
import Sinon from 'sinon';
import MockConfig from './lib/config.js';
import ProjectSchema from '../.build/api/db/schemas/Project.js';
import { ProjectModel } from '../.build/api/db/models/Project.js';
import Fields from '../.build/api/resolvers/Fields.js';

const superuser = { 'cognito:username': 'admin', is_superuser: true, curr_project: 'proj' };
const manager = { 'cognito:username': 'manager', is_superuser: false, curr_project: 'proj' };

const stubProject = () => {
  const project = new ProjectSchema({ _id: 'proj', name: 'Proj', views: [] });
  Sinon.stub(ProjectSchema, 'findOne').resolves(project);
  const save = Sinon.stub(project, 'save').resolves(project);
  return { project, save };
};

const expectError = async (t, promise, code, msg) => {
  try {
    await promise;
    t.fail(msg);
  } catch (err) {
    t.equal(err.extensions?.code, code, msg);
  }
};

tape('ProjectModel.updateProject: admin metadata fields are superuser-only', async (t) => {
  Sinon.restore();
  MockConfig(t);
  const { save } = stubProject();

  for (const input of [
    { internalDescription: 'who, what, where' },
    { pointOfContact: { name: 'A', email: 'a@example.com' } },
    { useCases: ['research'] },
  ]) {
    await expectError(
      t,
      ProjectModel.updateProject(input, { user: manager }),
      'FORBIDDEN',
      `non-superuser cannot set ${Object.keys(input)[0]}`,
    );
  }
  t.ok(save.notCalled, 'project was not saved');

  Sinon.restore();
  t.end();
});

tape('ProjectModel.updateProject: validates admin metadata fields', async (t) => {
  Sinon.restore();
  MockConfig(t);
  const { project, save } = stubProject();

  for (const [input, msg] of [
    [{ internalDescription: '   ' }, 'blank internal description'],
    [{ internalDescription: null }, 'null internal description'],
    [{ pointOfContact: { name: 'A', email: 'not-an-email' } }, 'invalid email'],
    [{ pointOfContact: { name: ' ', email: 'a@example.com' } }, 'blank contact name'],
    [{ useCases: [] }, 'empty use cases'],
  ]) {
    await expectError(
      t,
      ProjectModel.updateProject(input, { user: superuser }),
      'DB_VALIDATION_FAILED',
      `rejects ${msg}`,
    );
  }
  t.ok(save.notCalled, 'project was not saved');

  await ProjectModel.updateProject(
    {
      internalDescription: 'TNC biosecurity cameras on Santa Cruz Island',
      pointOfContact: { name: 'Jane Doe', email: ' Jane@Example.com ' },
      useCases: ['biosecurity', 'monitoring_conservation_interventions'],
    },
    { user: superuser },
  );
  t.ok(save.calledOnce, 'valid update is saved');
  t.equal(project.pointOfContact.email, 'jane@example.com', 'email is trimmed and lowercased');
  t.deepEqual(project.useCases, ['biosecurity', 'monitoring_conservation_interventions']);

  Sinon.restore();
  t.end();
});

tape('ProjectModel.createProject: superuser-only and requires use cases', async (t) => {
  Sinon.restore();
  MockConfig(t);
  const save = Sinon.stub(ProjectSchema.prototype, 'save');

  const input = {
    name: 'New',
    description: 'd',
    internalDescription: 'i',
    pointOfContact: { name: 'A', email: 'a@example.com' },
    useCases: ['research'],
    timezone: 'UTC',
    availableMLModels: ['megadetector'],
  };

  await expectError(
    t,
    ProjectModel.createProject(input, { user: manager, config: {} }),
    'FORBIDDEN',
    'non-superuser cannot create a project',
  );
  await expectError(
    t,
    ProjectModel.createProject({ ...input, useCases: [] }, { user: superuser, config: {} }),
    'DB_VALIDATION_FAILED',
    'rejects empty useCases',
  );
  t.ok(save.notCalled, 'no project was saved');

  Sinon.restore();
  t.end();
});

tape('ProjectModel.getOrganizations: superuser-only, trimmed, deduped & sorted', async (t) => {
  Sinon.restore();
  MockConfig(t);
  Sinon.stub(ProjectSchema, 'distinct').resolves(['zoo', 'Acme ', null, 'Acme', '', 'beta']);

  await expectError(
    t,
    ProjectModel.getOrganizations({ user: manager }),
    'FORBIDDEN',
    'non-superuser is forbidden',
  );
  t.deepEqual(await ProjectModel.getOrganizations({ user: superuser }), ['Acme', 'beta', 'zoo']);

  Sinon.restore();
  t.end();
});

tape('Project field resolvers: hide admin metadata from non-superusers', (t) => {
  const parent = {
    internalDescription: 'secret',
    pointOfContact: { name: 'A', email: 'a@example.com' },
  };
  t.equal(Fields.Project.internalDescription(parent, {}, { user: manager }), null);
  t.equal(Fields.Project.pointOfContact(parent, {}, { user: manager }), null);
  t.equal(Fields.Project.internalDescription(parent, {}, { user: superuser }), 'secret');
  t.deepEqual(Fields.Project.pointOfContact(parent, {}, { user: superuser }), parent.pointOfContact);
  t.end();
});

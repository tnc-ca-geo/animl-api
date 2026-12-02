import tape from 'tape';
import { generateKeyPairSync, sign } from 'node:crypto';
import { getUserInfo, getIdTokenVerifier } from '../.build/api/auth/authorization.js';

const POOL_ID = 'us-west-2_TestPool1';
const ISSUER = `https://cognito-idp.us-west-2.amazonaws.com/${POOL_ID}`;
const KID = 'test-key';
const config = { '/APPLICATION/COGNITO/USERPOOLID': POOL_ID, APIKEY: 'api-key' };

const trusted = generateKeyPairSync('rsa', { modulusLength: 2048 });
const attacker = generateKeyPairSync('rsa', { modulusLength: 2048 });
getIdTokenVerifier(POOL_ID).cacheJwks({
  keys: [{ ...trusted.publicKey.export({ format: 'jwk' }), kid: KID, alg: 'RS256', use: 'sig' }],
});

const b64 = (obj) => Buffer.from(JSON.stringify(obj)).toString('base64url');
function makeToken(claims = {}, privateKey = trusted.privateKey) {
  const now = Math.floor(Date.now() / 1000);
  const header = b64({ alg: 'RS256', kid: KID, typ: 'JWT' });
  const payload = b64({
    sub: 'user-1',
    iss: ISSUER,
    aud: 'client-1',
    token_use: 'id',
    iat: now,
    exp: now + 3600,
    'cognito:username': 'user1',
    'cognito:groups': ['animl/proj_a/project_manager', 'animl/proj_b/observer'],
    ...claims,
  });
  const signature = sign('RSA-SHA256', Buffer.from(`${header}.${payload}`), privateKey);
  return `${header}.${payload}.${signature.toString('base64url')}`;
}

const event = (resource, headers) => ({ resource, headers });

const silence = (t) => {
  const { warn } = console;
  console.warn = () => {};
  t.teardown(() => (console.warn = warn));
};

tape('getUserInfo: valid ID token on /external', async (t) => {
  const user = await getUserInfo(
    event('/external', { Authorization: `Bearer ${makeToken()}`, 'x-selected-project': 'proj_a' }),
    config,
  );
  t.equal(user.sub, 'user-1');
  t.equal(user.curr_project, 'proj_a');
  t.deepEqual(user.curr_project_roles, ['project_manager']);
  t.deepEqual(Object.keys(user.projects).sort(), ['proj_a', 'proj_b']);
  t.equal(user.is_superuser, false);
});

tape('getUserInfo: rejects tokens that fail verification', async (t) => {
  silence(t);
  const now = Math.floor(Date.now() / 1000);
  const cases = {
    'signed with an untrusted key': makeToken({ 'cognito:groups': ['animl_superuser'] }, attacker.privateKey),
    expired: makeToken({ iat: now - 7200, exp: now - 3600 }),
    'wrong issuer': makeToken({ iss: 'https://cognito-idp.us-west-2.amazonaws.com/us-west-2_Other' }),
    'access token': makeToken({ token_use: 'access' }),
    'tampered payload': (() => {
      const [h, , s] = makeToken().split('.');
      return [h, b64({ sub: 'user-1', iss: ISSUER, token_use: 'id', exp: now + 3600, 'cognito:groups': ['animl_superuser'] }), s].join('.');
    })(),
  };
  for (const [name, token] of Object.entries(cases)) {
    t.equal(await getUserInfo(event('/external', { Authorization: `Bearer ${token}` }), config), null, name);
  }
});

tape('getUserInfo: API key is only honored on /internal', async (t) => {
  silence(t);
  const internal = await getUserInfo(event('/internal', { 'x-api-key': 'api-key' }), config);
  t.equal(internal.aud, 'internal');
  t.equal(internal.is_superuser, true);

  t.equal(await getUserInfo(event('/internal', { 'x-api-key': 'wrong' }), config), null, 'wrong key');
  t.equal(
    await getUserInfo(event('/internal', { Authorization: `Bearer ${makeToken()}` }), config),
    null,
    'bearer token not accepted on /internal',
  );
  t.equal(await getUserInfo(event('/external', { 'x-api-key': 'api-key' }), config), null, 'key ignored on /external');
  t.equal(await getUserInfo(event('/', { 'x-api-key': 'api-key' }), config), null, 'key ignored on /');
});

tape('getUserInfo: missing or malformed Authorization header', async (t) => {
  t.equal(await getUserInfo(event('/external', {}), config), null);
  t.equal(await getUserInfo(event('/external', { Authorization: 'Basic abc' }), config), null);
});

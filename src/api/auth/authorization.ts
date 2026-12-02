import { CognitoJwtVerifier } from 'aws-jwt-verify';
import { Config } from '../../config/config.js';
import { type APIGatewayProxyEvent } from 'aws-lambda';

const BEARER_TOKEN_PATTERN = /^Bearer [-_=.0-9a-zA-Z]+$/i;

type IdTokenVerifier = { verify(token: string): Promise<Record<string, any>> };
const verifiers = new Map<string, IdTokenVerifier>();

// Cached per container so the user pool's JWKS is only fetched once
export function getIdTokenVerifier(userPoolId: string): IdTokenVerifier {
  let verifier = verifiers.get(userPoolId);
  if (!verifier) {
    verifier = CognitoJwtVerifier.create({ userPoolId, tokenUse: 'id', clientId: null });
    verifiers.set(userPoolId, verifier);
  }
  return verifier;
}

async function getUserInfo(req: APIGatewayProxyEvent, config: Config): Promise<User | null> {
  const token = req.headers.Authorization || req.headers.authorization;

  // The API key is only valid on /internal, where API Gateway also requires it
  if (req.resource === '/internal') {
    if (req.headers['x-api-key'] !== config['APIKEY']) return null;
    return {
      aud: 'internal',
      is_superuser: true,
    } as User;
  }

  if (!token || !BEARER_TOKEN_PATTERN.test(token)) {
    return null;
  }

  // Verify here too rather than trusting that every route has an API Gateway authorizer
  let user: Record<string, any>;
  try {
    user = await getIdTokenVerifier(config['/APPLICATION/COGNITO/USERPOOLID']).verify(
      token.substring('Bearer '.length),
    );
  } catch (err) {
    console.warn('JWT verification failed:', err instanceof Error ? err.message : err);
    return null;
  }

  // add selected project info to user
  const selectedProject = req.headers['x-selected-project'] || '';
  user['curr_project'] = selectedProject;

  // parse cognito groups into projects
  user['projects'] = [];
  if (user['cognito:groups']) {
    const projects = user['cognito:groups'].reduce((projects: User['projects'], group: string) => {
      const groupComponents = group.split('/');
      if (groupComponents.length !== 3) return projects;

      const proj = groupComponents[1];
      const role = groupComponents[2];
      if (projects[proj]) {
        projects[proj].roles.push(role);
      } else {
        projects[proj] = { roles: [role] };
      }
      return projects;
    }, {});

    user['is_superuser'] = user['cognito:groups'].includes('animl_superuser');
    user['projects'] = projects;
    user['curr_project_roles'] = projects[selectedProject] ? projects[selectedProject].roles : [];
  }

  return user as User;
}

export interface User {
  sub: string;
  aud: string;
  'cognito:username': string;
  is_superuser: boolean;
  curr_project: string;
  projects: Record<string, { roles: string[] }>;
  curr_project_roles: string[];
}

export { getUserInfo };

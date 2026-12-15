import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { getProjectDefaultAccount } = require('firebase-tools/lib/auth');
const { requireAuth } = require('firebase-tools/lib/requireAuth');
const { getAccessToken } = require('firebase-tools/lib/apiv2');
const { loadLocalEnvironment, readLiveConfig } = require('./firebase-environment.cjs');

export async function connectLiveDemo(workspace = '') {
  loadLocalEnvironment();
  const config = readLiveConfig();
  if (process.env.CUPORTAL_CONFIRM_PROJECT !== config.projectId ||
    ['FIREBASE_AUTH_EMULATOR_HOST','FIRESTORE_EMULATOR_HOST','FIREBASE_DATABASE_EMULATOR_HOST'].some((key) => process.env[key])) {
    throw new Error('Use a clean terminal and set CUPORTAL_CONFIRM_PROJECT to cuportal-eb37e before applying live demo data.');
  }
  const account = getProjectDefaultAccount(process.cwd());
  if (!account) throw new Error('Sign into the Firebase CLI before using the live demo importer.');
  await requireAuth({ project:config.projectId, ...account },true);
  const accessToken = await getAccessToken();
  const firestore = 'https://firestore.googleapis.com/v1/projects/' + config.projectId + '/databases/(default)';
  const directory = workspace ? workspace + '/' : '';
  const documentRoot = 'projects/' + config.projectId + '/databases/(default)/documents/' + directory;
  const identity = 'https://identitytoolkit.googleapis.com/v1/projects/' + config.projectId;

  async function request(url, { method = 'GET', data, headers = {}, expected = [] } = {}) {
    const response = await fetch(url, { method, redirect:'error', signal:AbortSignal.timeout(45000),
      headers:{ Authorization:'Bearer ' + accessToken, ...(data === undefined ? {} : { 'Content-Type':'application/json' }), ...headers },
      ...(data === undefined ? {} : { body:JSON.stringify(data) }) });
    if (!response.ok && !expected.includes(response.status)) {
      const error = await response.json().catch(() => null);
      const reason = error?.error?.status || 'REQUEST_FAILED';
      throw new Error(new URL(url).hostname + ' returned HTTP ' + response.status + ' (' + reason + ').');
    }
    return { status:response.status, data:await response.json(), headers:response.headers };
  }

  const doc = async (path) => request(firestore + '/documents/' + directory + path, { expected:[404] });
  const lookUp = async (email) => (await request(identity + '/accounts:lookup', { method:'POST',data:{ email:[email] } })).data.users?.[0];

  async function list(path) {
    const documents = [];
    let pageToken = '';
    do {
      const query = new URLSearchParams({ pageSize:'100', ...(pageToken ? { pageToken } : {}) });
      const { data } = await request(firestore + '/documents/' + directory + path + '?' + query);
      documents.push(...(data.documents || []));
      pageToken = data.nextPageToken;
    } while (pageToken);
    return documents;
  }

  async function commit(writes) {
    if (writes.length > 450) throw new Error('Demo import exceeds the single-commit safety limit.');
    if (writes.length) await request(firestore + '/documents:commit',{ method:'POST',data:{ writes } });
  }

  async function migrate(updates, creates) {
    if (workspace !== 'demoWorkspaces/academic') throw new Error('The refresh requires the isolated academic workspace.');
    await commit([
      ...updates.map(([document,fields]) => {
        if (!document.name?.startsWith(documentRoot) || !document.updateTime || !Object.keys(fields).length) {
          throw new Error('An academic refresh update is missing its scoped snapshot or field mask.');
        }
        return { update:{ name:document.name,fields:serializeFields(fields) },
          updateMask:{ fieldPaths:Object.keys(fields) },currentDocument:{ updateTime:document.updateTime } };
      }),
      ...creates.map(([path,fields]) => ({ update:{ name:documentRoot + path,fields:serializeFields(fields) },
        currentDocument:{ exists:false } })),
    ]);
  }

  async function createOnly(entries) {
    const pending = [];
    for (const [path, fields] of entries) {
      if (pending.some((entry) => entry[0] === path)) throw new Error('The demo manifest contains a repeated document path.');
      pending.push([path, fields]);
    }
    const existing = new Set();
    for (let offset = 0; offset < pending.length; offset += 100) {
      const documents = pending.slice(offset,offset + 100).map(([path]) => documentRoot + path);
      const { data } = await request(firestore + '/documents:batchGet',{ method:'POST',data:{ documents,mask:{ fieldPaths:[] } } });
      for (const row of data) if (row.found) existing.add(row.found.name);
    }
    const writes = pending.filter(([path]) => !existing.has(documentRoot + path)).map(([path, fields]) => ({
      update:{ name:documentRoot + path, fields:serializeFields(fields) },currentDocument:{ exists:false },
    }));
    await commit(writes);
    return { created:writes.length, preserved:existing.size };
  }

  async function putCampusIfAbsent(path, value) {
    const url = config.databaseURL + '/' + path + '.json';
    const result = await request(url, { method:'PUT',headers:{ 'If-Match':'null_etag' },data:value,expected:[412] });
    if (result.status === 412 && /^(?:demoCampusAccess|campusAccess)\//.test(path) && result.data !== value) {
      throw new Error('An existing campus authorization uses a different value. It was preserved.');
    }
    return result.status === 200;
  }

  return { config,doc,list,lookUp,createOnly,migrate,putCampusIfAbsent,
    updateProfileEmail:async (path,previous,next) => {
      const { data } = await doc(path);
      if (data.fields?.email?.stringValue === next) return;
      if (data.fields?.email?.stringValue !== previous || !data.updateTime) throw new Error('Unexpected demo profile identity.');
      const query = new URLSearchParams({ 'updateMask.fieldPaths':'email','currentDocument.updateTime':data.updateTime });
      await request(firestore + '/documents/' + directory + path + '?' + query,{
        method:'PATCH',data:{ fields:serializeFields({ email:next }) },
      });
    },
    updateCampusEmail:async (path,previous,next) => {
      const url = config.databaseURL + '/' + path + '.json';
      const current = await request(url,{ headers:{ 'X-Firebase-ETag':'true' } });
      if (current.data === next) return;
      const etag = current.headers.get('etag');
      if (current.data !== previous || !etag) throw new Error('Unexpected demo campus identity.');
      await request(url,{ method:'PUT',headers:{ 'If-Match':etag },data:next });
    },
    createIdentity:async (email,password,localId) => (await request(identity + '/accounts',{ method:'POST',
      data:{ email,password,emailVerified:false,...(localId ? { localId } : {}) } })).data,
    setDemoClaim:async (user,role,password,profileUid) => {
      const claims = JSON.parse(user.customAttributes || '{}');
      await request(identity + '/accounts:update',{ method:'POST',data:{ localId:user.localId,
        customAttributes:JSON.stringify({ ...claims,cuportalDemo:true,cuportalDemoRole:role,campusAdmin:role === 'admin',
          ...(profileUid ? { cuportalDemoProfileUid:profileUid } : {}) }),
        ...(password ? { password } : {}),
      } });
    },
    setAdminClaim:async (user) => {
      const claims = JSON.parse(user.customAttributes || '{}');
      if (!claims.campusAdmin) await request(identity + '/accounts:update',{ method:'POST',
        data:{ localId:user.localId,customAttributes:JSON.stringify({ ...claims,campusAdmin:true }) } });
    },
  };
}

export function serializeFields(record) {
  return Object.fromEntries(Object.entries(record).map(([key, value]) => [key, serialize(value)]));
}

function serialize(value) {
  if (value instanceof Date) return { timestampValue:value.toISOString() };
  if (typeof value === 'string') return { stringValue:value };
  if (typeof value === 'boolean') return { booleanValue:value };
  if (Number.isInteger(value)) return { integerValue:String(value) };
  if (typeof value === 'number' && Number.isFinite(value)) return { doubleValue:value };
  if (value === null) return { nullValue:null };
  if (Array.isArray(value)) return { arrayValue:{ values:value.map(serialize) } };
  if (typeof value === 'object') return { mapValue:{ fields:serializeFields(value) } };
  throw new Error('Unsupported value in demo document.');
}

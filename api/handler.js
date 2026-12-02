function jsonResponse(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json',
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, PATCH, PUT, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-View-As, X-View-As-Class',
    },
  });
}

const ALLOWED_USER_TYPES = new Set(['admin', 'teacher', 'student', 'non_teaching_staff']);

function normalizeUserType(value) {
  const key = String(value || '').trim().toLowerCase().replace(/\s+/g, '_');
  return ALLOWED_USER_TYPES.has(key) ? key : null;
}

function canWriteWorkspace(user) {
  const t = normalizeUserType(user?.user_type);
  return t === 'admin' || t === 'teacher';
}

const SESSION_TTL_MS = 30 * 60 * 1000;

function bearerToken(request) {
  const auth = request.headers.get('Authorization') || '';
  const m = auth.match(/^Bearer\s+(\S+)/i);
  return m ? m[1] : null;
}

async function createSession(env, userId) {
  const token = crypto.randomUUID();
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS).toISOString();
  await env.DB.prepare(
    'INSERT INTO sessions (token, user_id, expires_at) VALUES (?, ?, ?)'
  ).bind(token, userId, expiresAt).run();
  return token;
}

async function revokeSession(env, token) {
  if (!token) return;
  await env.DB.prepare('DELETE FROM sessions WHERE token = ?').bind(token).run();
}

// shortcut: D1 max row/BLOB is 2 MB, revisit if Cloudflare raises it
const MAX_DOCUMENT_BLOB_BYTES = 2 * 1024 * 1024;

async function getActorFromToken(env, token) {
  if (!token) return null;
  const session = await env.DB.prepare(
    'SELECT user_id, expires_at FROM sessions WHERE token = ?'
  ).bind(token).first();
  if (!session) return null;
  if (session.expires_at && new Date(session.expires_at) < new Date()) {
    await revokeSession(env, token);
    return null;
  }
  const newExpires = new Date(Date.now() + SESSION_TTL_MS).toISOString();
  await env.DB.prepare('UPDATE sessions SET expires_at = ? WHERE token = ?')
    .bind(newExpires, token)
    .run();
  const user = await env.DB.prepare('SELECT * FROM users WHERE id = ?').bind(session.user_id).first();
  if (!user) return null;
  return await syncUserTypeFromRoster(env, user);
}

async function getActor(request, env) {
  return getActorFromToken(env, bearerToken(request));
}

async function requireActor(request, env) {
  return getActor(request, env);
}

async function requireActorFromRequest(request, env) {
  const actor = await getActor(request, env);
  if (actor) return actor;
  const url = new URL(request.url);
  return getActorFromToken(env, url.searchParams.get('access_token') || '');
}

function viewAsFromRequest(request) {
  const url = new URL(request.url);
  const rawType = request.headers.get('X-View-As') || url.searchParams.get('view_as') || '';
  const type = normalizeUserType(rawType);
  if (!type || type === 'admin') return null;
  const classGrade = String(
    request.headers.get('X-View-As-Class') || url.searchParams.get('view_as_class') || ''
  ).trim();
  return { user_type: type, class_grade: classGrade };
}

function isAdminImpersonating(request, actor) {
  return normalizeUserType(actor?.user_type) === 'admin' && viewAsFromRequest(request) !== null;
}

function effectiveActorForAuthz(request, actor) {
  if (!actor) return null;
  if (normalizeUserType(actor.user_type) !== 'admin') return actor;
  const viewAs = viewAsFromRequest(request);
  if (!viewAs) return actor;
  return { ...actor, user_type: viewAs.user_type, class_grade: viewAs.class_grade || actor.class_grade || '' };
}

function decodeBase64ToBytes(b64) {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

function documentHasStoredFile(row) {
  if (!row) return false;
  const blob = row.file_blob;
  if (blob != null) {
    if (blob instanceof ArrayBuffer) return blob.byteLength > 0;
    if (blob instanceof Uint8Array) return blob.byteLength > 0;
    return true;
  }
  return Boolean(row.storage_key);
}

function stripDocumentForClient(row) {
  const { file_blob, ...rest } = row;
  return { ...rest, has_file: documentHasStoredFile(row) };
}

function fileBytesFromRow(row) {
  const blob = row.file_blob;
  if (blob == null) return null;
  if (blob instanceof Uint8Array) return blob;
  if (blob instanceof ArrayBuffer) return new Uint8Array(blob);
  return null;
}

async function verifyUserPassword(env, user, password) {
  const { hash } = await hashPassword(password, user.salt);
  return hash === user.password_hash;
}

function pathSuffixId(path, prefix) {
  if (!path.startsWith(`${prefix}/`)) return null;
  const id = path.slice(prefix.length + 1);
  return id && !id.includes('/') ? id : null;
}

function mapVaultSectionRow(row) {
  return {
    id: row.id,
    name: row.name,
    institution_id: row.institution_id,
    sort_order: row.sort_order ?? 0,
  };
}

function mapFolderRow(row) {
  return {
    id: row.id,
    institution_id: row.institution_id,
    vault_section_id: row.vault_section_id || null,
    parent_folder_id: row.parent_folder_id || null,
    name: row.name,
    path_label: row.path_label || '',
    deleted_at: row.deleted_at || null,
  };
}

async function resourceAclMapForIds(env, resourceType, resourceIds) {
  const map = new Map();
  for (const id of resourceIds) map.set(id, { roles: [], class_grades: [] });
  if (!resourceIds.length) return map;
  const placeholders = resourceIds.map(() => '?').join(',');
  const { results } = await env.DB.prepare(
    `SELECT resource_id, principal_type, principal_value, permission FROM resource_acl
     WHERE resource_type = ? AND resource_id IN (${placeholders})`
  ).bind(resourceType, ...resourceIds).all();
  for (const row of results || []) {
    if (row.permission !== 'read' && row.permission !== 'admin') continue;
    const entry = map.get(row.resource_id);
    if (!entry) continue;
    if (row.principal_type === 'user_type') entry.roles.push(row.principal_value);
    if (row.principal_type === 'class_grade') entry.class_grades.push(row.principal_value);
  }
  for (const [id, entry] of map) {
    map.set(id, {
      roles: [...new Set(entry.roles)],
      class_grades: [...new Set(entry.class_grades)],
    });
  }
  return map;
}

async function folderAclMapForIds(env, folderIds) {
  return resourceAclMapForIds(env, 'folder', folderIds);
}

async function mapDocumentsWithAccessRules(env, rows) {
  const ids = (rows || []).map((r) => r.id);
  const aclMap = await resourceAclMapForIds(env, 'document', ids);
  return (rows || []).map((row) => ({
    ...stripDocumentForClient(row),
    access_rules: aclMap.get(row.id) || { roles: [], class_grades: [] },
  }));
}

async function mapFoldersWithAccessRules(env, rows) {
  const ids = (rows || []).map((r) => r.id);
  const aclMap = await folderAclMapForIds(env, ids);
  return (rows || []).map((row) => ({
    ...mapFolderRow(row),
    access_rules: aclMap.get(row.id) || { roles: [], class_grades: [] },
  }));
}

async function isFolderCycle(env, folderId, newParentId) {
  if (!newParentId || newParentId === folderId) return true;
  let currentId = newParentId;
  const seen = new Set();
  while (currentId) {
    if (currentId === folderId) return true;
    if (seen.has(currentId)) break;
    seen.add(currentId);
    const row = await env.DB.prepare('SELECT parent_folder_id FROM folders WHERE id = ?').bind(currentId).first();
    if (!row) break;
    currentId = row.parent_folder_id;
  }
  return false;
}

function publicUser(row) {
  return {
    id: row.id,
    email: row.email,
    full_name: row.full_name,
    institution: row.institution,
    profile_image: row.profile_image || '',
    user_type: row.user_type || 'student',
    class_grade: row.class_grade || '',
    class_division: row.class_division || '',
  };
}

function actorInstitution(actor, requestedId) {
  const inst = (requestedId || actor.institution || '').trim();
  const actorInst = (actor.institution || '').trim();
  if (!inst || !actorInst || inst !== actorInst) return null;
  return inst;
}

export const TRASH_RETENTION_DAYS = 30;

export function trashPurgeCutoffIso(nowMs = Date.now(), retentionDays = TRASH_RETENTION_DAYS) {
  return new Date(nowMs - retentionDays * 86400000).toISOString();
}

async function purgeExpiredTrash(env, institutionId) {
  const cutoff = trashPurgeCutoffIso();
  await env.DB.prepare(
    'DELETE FROM documents WHERE institution = ? AND deleted_at IS NOT NULL AND deleted_at < ?'
  ).bind(institutionId, cutoff).run();
  await env.DB.prepare(
    'DELETE FROM folders WHERE institution_id = ? AND deleted_at IS NOT NULL AND deleted_at < ?'
  ).bind(institutionId, cutoff).run();
}

function documentsListFilter(actor, trashView) {
  const deletedClause = trashView ? 'deleted_at IS NOT NULL' : 'deleted_at IS NULL';
  const inst = (actor.institution || '').trim();
  if (!inst) return { sql: '1 = 0', binds: [] };
  return {
    sql: `institution = ? AND ${deletedClause}`,
    binds: [inst],
  };
}

async function collectActiveFolderDescendantIds(env, rootId, institutionId) {
  const ids = new Set([rootId]);
  let frontier = [rootId];
  while (frontier.length) {
    const placeholders = frontier.map(() => '?').join(',');
    const { results } = await env.DB.prepare(
      `SELECT id FROM folders WHERE institution_id = ? AND parent_folder_id IN (${placeholders}) AND deleted_at IS NULL`
    ).bind(institutionId, ...frontier).all();
    const next = [];
    for (const row of results || []) {
      if (!ids.has(row.id)) {
        ids.add(row.id);
        next.push(row.id);
      }
    }
    frontier = next;
  }
  return [...ids];
}

async function softTrashFolderTree(env, folderId, institutionId, deletedAt) {
  const treeIds = await collectActiveFolderDescendantIds(env, folderId, institutionId);
  if (!treeIds.length) return;
  const placeholders = treeIds.map(() => '?').join(',');
  await env.DB.prepare(
    `UPDATE folders SET deleted_at = ? WHERE id IN (${placeholders})`
  ).bind(deletedAt, ...treeIds).run();
  await env.DB.prepare(
    `UPDATE documents SET deleted_at = ? WHERE folder_id IN (${placeholders}) AND deleted_at IS NULL`
  ).bind(deletedAt, ...treeIds).run();
}

function actorMatchesPrincipal(actor, principalType, principalValue) {
  const principal = String(principalValue || '').trim();
  if (!principal) return false;
  if (principalType === 'user_type') {
    return normalizeUserType(actor.user_type) === principal;
  }
  if (principalType === 'class_grade') {
    return String(actor.class_grade || '').trim() === principal;
  }
  if (principalType === 'user') {
    return actor.id === principal || String(actor.email || '').toLowerCase() === principal.toLowerCase();
  }
  return false;
}

async function aclRowCount(env, resourceType, resourceId) {
  if (!resourceId) return 0;
  const row = await env.DB.prepare(
    'SELECT COUNT(*) AS c FROM resource_acl WHERE resource_type = ? AND resource_id = ?'
  ).bind(resourceType, resourceId).first();
  return Number(row?.c) || 0;
}

async function chainHasAnyAcl(env, doc) {
  let total = await aclRowCount(env, 'document', doc.id);
  total += await aclRowCount(env, 'folder', doc.folder_id);
  total += await aclRowCount(env, 'vault_section', doc.vault_section_id);
  return total > 0;
}

async function actorMatchesAnyAclInChain(env, doc, actor) {
  const chain = [['document', doc.id]];
  if (doc.folder_id) chain.push(['folder', doc.folder_id]);
  if (doc.vault_section_id) chain.push(['vault_section', doc.vault_section_id]);
  for (const [resourceType, resourceId] of chain) {
    const { results } = await env.DB.prepare(
      `SELECT principal_type, principal_value, permission FROM resource_acl
       WHERE resource_type = ? AND resource_id = ?`
    ).bind(resourceType, resourceId).all();
    const readable = (results || []).filter((r) => r.permission === 'read' || r.permission === 'admin');
    if (readable.some((r) => actorMatchesPrincipal(actor, r.principal_type, r.principal_value))) {
      return true;
    }
  }
  return false;
}

function normalizeAccessRulesPayload(body) {
  const rawRoles = body?.roles || body?.user_types || [];
  const roles = rawRoles.map((r) => normalizeUserType(r)).filter(Boolean);
  const classGrades = (body?.class_grades || []).map((g) => String(g || '').trim()).filter(Boolean);
  return { roles: [...new Set(roles)], class_grades: [...new Set(classGrades)] };
}

async function replaceResourceAcl(env, resourceType, resourceId, rules) {
  const { roles, class_grades: classGrades } = normalizeAccessRulesPayload(rules);
  await env.DB.prepare(
    'DELETE FROM resource_acl WHERE resource_type = ? AND resource_id = ?'
  ).bind(resourceType, resourceId).run();
  const stmt = env.DB.prepare(
    `INSERT INTO resource_acl (id, resource_type, resource_id, principal_type, principal_value, permission)
     VALUES (?, ?, ?, ?, ?, 'read')`
  );
  for (const role of roles) {
    await stmt.bind(`acl-${crypto.randomUUID()}`, resourceType, resourceId, 'user_type', role).run();
  }
  for (const grade of classGrades) {
    await stmt.bind(`acl-${crypto.randomUUID()}`, resourceType, resourceId, 'class_grade', grade).run();
  }
  return { roles, class_grades: classGrades };
}

async function replaceDocumentAcl(env, documentId, rules) {
  return replaceResourceAcl(env, 'document', documentId, rules);
}

async function getResourceAclRules(env, resourceType, resourceId) {
  const { results } = await env.DB.prepare(
    `SELECT principal_type, principal_value, permission FROM resource_acl
     WHERE resource_type = ? AND resource_id = ?`
  ).bind(resourceType, resourceId).all();
  const roles = [];
  const classGrades = [];
  for (const row of results || []) {
    if (row.permission !== 'read' && row.permission !== 'admin') continue;
    if (row.principal_type === 'user_type') roles.push(row.principal_value);
    if (row.principal_type === 'class_grade') classGrades.push(row.principal_value);
  }
  return {
    roles: [...new Set(roles)],
    class_grades: [...new Set(classGrades)],
  };
}

async function getDocumentAclRules(env, documentId) {
  return getResourceAclRules(env, 'document', documentId);
}

async function resourceChainHasAnyAcl(env, chain) {
  let total = 0;
  for (const [resourceType, resourceId] of chain) {
    total += await aclRowCount(env, resourceType, resourceId);
  }
  return total > 0;
}

async function actorMatchesResourceChain(env, chain, actor) {
  for (const [resourceType, resourceId] of chain) {
    const { results } = await env.DB.prepare(
      `SELECT principal_type, principal_value, permission FROM resource_acl
       WHERE resource_type = ? AND resource_id = ?`
    ).bind(resourceType, resourceId).all();
    const readable = (results || []).filter((r) => r.permission === 'read' || r.permission === 'admin');
    if (readable.some((r) => actorMatchesPrincipal(actor, r.principal_type, r.principal_value))) {
      return true;
    }
  }
  return false;
}

async function canReadFolder(env, actor, folder) {
  const actorInst = String(actor.institution || '').trim();
  const folderInst = String(folder.institution_id || '').trim();
  if (!folderInst || folderInst !== actorInst) return false;

  const role = normalizeUserType(actor.user_type);
  if (role === 'admin' || role === 'teacher') return true;

  const chain = [['folder', folder.id]];
  if (folder.vault_section_id) chain.push(['vault_section', folder.vault_section_id]);
  if (await resourceChainHasAnyAcl(env, chain)) {
    return actorMatchesResourceChain(env, chain, actor);
  }
  return true;
}

async function canReadDocument(env, actor, doc) {
  const docInst = String(doc.institution || '').trim();
  const actorInst = String(actor.institution || '').trim();
  if (!docInst || docInst !== actorInst) return false;

  const role = normalizeUserType(actor.user_type);
  if (role === 'admin' || role === 'teacher') return true;

  if (doc.folder_id) {
    const folder = await env.DB.prepare('SELECT * FROM folders WHERE id = ?').bind(doc.folder_id).first();
    if (folder && !(await canReadFolder(env, actor, folder))) return false;
  }

  if (await chainHasAnyAcl(env, doc)) {
    return actorMatchesAnyAclInChain(env, doc, actor);
  }

  if (role === 'student') {
    const grade = String(actor.class_grade || '').trim();
    if (!grade) return false;
    return String(doc.class_grade || '').trim() === grade;
  }
  if (role === 'non_teaching_staff') {
    return doc.role !== 'students';
  }
  return false;
}

async function lookupDirectoryUser(env, email) {
  return env.DB.prepare(
    'SELECT email, user_type, institution, class_grade, class_division FROM user_directory WHERE email = ?'
  ).bind(email.toLowerCase()).first();
}

const VALID_CLASS_GRADES = new Set(Array.from({ length: 12 }, (_, i) => `class-${i + 1}`));

function isAdminActor(actor) {
  return normalizeUserType(actor?.user_type) === 'admin';
}

async function listAdminUsers(env) {
  const { results: directoryRows } = await env.DB.prepare(
    'SELECT email, user_type, institution, class_grade, class_division FROM user_directory ORDER BY email'
  ).all();
  const { results: userRows } = await env.DB.prepare(
    'SELECT email, full_name, user_type, institution, class_grade, class_division FROM users ORDER BY email'
  ).all();
  const usersByEmail = new Map();
  for (const row of userRows || []) {
    usersByEmail.set(String(row.email || '').toLowerCase(), row);
  }
  const seen = new Set();
  const data = [];
  for (const d of directoryRows || []) {
    const key = String(d.email || '').toLowerCase();
    seen.add(key);
    const u = usersByEmail.get(key);
    data.push({
      email: d.email,
      full_name: u?.full_name || '',
      user_type: d.user_type,
      institution: d.institution || u?.institution || '',
      class_grade: d.class_grade || u?.class_grade || '',
      class_division: d.class_division || u?.class_division || '',
      registered: Boolean(u),
    });
  }
  for (const u of userRows || []) {
    const key = String(u.email || '').toLowerCase();
    if (seen.has(key)) continue;
    data.push({
      email: u.email,
      full_name: u.full_name || '',
      user_type: u.user_type || '',
      institution: u.institution || '',
      class_grade: u.class_grade || '',
      class_division: u.class_division || '',
      registered: true,
    });
  }
  data.sort((a, b) => String(a.email).localeCompare(String(b.email)));
  return data;
}

async function syncUserTypeFromRoster(env, userRow) {
  const directoryEntry = await lookupDirectoryUser(env, userRow.email);
  if (!directoryEntry) return userRow;

  const rosterType = normalizeUserType(directoryEntry.user_type);
  const nextType = rosterType || userRow.user_type;
  const nextGrade = directoryEntry.class_grade ?? userRow.class_grade ?? '';
  const nextDivision = directoryEntry.class_division ?? userRow.class_division ?? '';
  const nextInst = directoryEntry.institution || userRow.institution || '';

  const unchanged = nextType === userRow.user_type
    && String(nextGrade) === String(userRow.class_grade || '')
    && String(nextDivision) === String(userRow.class_division || '')
    && String(nextInst) === String(userRow.institution || '');
  if (!unchanged) {
    await env.DB.prepare(
      `UPDATE users SET user_type = ?, class_grade = ?, class_division = ?, institution = ?
       WHERE id = ?`
    ).bind(nextType, nextGrade, nextDivision, nextInst, userRow.id).run();
  }

  return {
    ...userRow,
    user_type: nextType,
    class_grade: nextGrade,
    class_division: nextDivision,
    institution: nextInst,
  };
}

async function hashPassword(password, saltHex = null) {
  const enc = new TextEncoder();
  const salt = saltHex
    ? new Uint8Array(saltHex.match(/.{1,2}/g).map(byte => parseInt(byte, 16)))
    : crypto.getRandomValues(new Uint8Array(16));

  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    enc.encode(password),
    { name: 'PBKDF2' },
    false,
    ['deriveBits', 'deriveKey']
  );

  const derivedKey = await crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt,
      iterations: 100000,
      hash: 'SHA-256',
    },
    keyMaterial,
    256
  );

  const hashArray = Array.from(new Uint8Array(derivedKey));
  const hashHex = hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
  const finalSaltHex = Array.from(salt).map(b => b.toString(16).padStart(2, '0')).join('');

  return { hash: hashHex, salt: finalSaltHex };
}

export async function handleApi(request, env) {
  const url = new URL(request.url);
  const path = url.pathname.replace(/^\/api/, '');

  if (request.method === 'OPTIONS') {
    return new Response(null, {
      status: 204,
      headers: {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET, POST, PATCH, PUT, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-View-As, X-View-As-Class',
      },
    });
  }

  if (!env.DB) {
    return jsonResponse({ error: 'D1 database binding (DB) is not configured.' }, 500);
  }

  try {
    if (path === '/documents' && request.method === 'GET') {
      const actor = await requireActor(request, env);
      if (!actor) return jsonResponse({ error: 'Authentication required' }, 401);
      const authzActor = effectiveActorForAuthz(request, actor);
      const institutionId = url.searchParams.get('institution_id') || '';
      const inst = actorInstitution(actor, institutionId);
      if (!inst) return jsonResponse({ error: 'Invalid institution' }, 403);
      await purgeExpiredTrash(env, inst);
      const trashView = url.searchParams.get('trash') === '1';
      const filter = documentsListFilter(actor, trashView);
      const { results } = await env.DB.prepare(
        `SELECT * FROM documents WHERE ${filter.sql} ORDER BY created_at DESC LIMIT 200`
      ).bind(...filter.binds).all();
      const rows = results || [];
      const role = normalizeUserType(authzActor.user_type);
      if ((role === 'admin' || role === 'teacher') && !isAdminImpersonating(request, actor)) {
        return jsonResponse({ data: await mapDocumentsWithAccessRules(env, rows) });
      }
      const visible = [];
      for (const doc of rows) {
        if (await canReadDocument(env, authzActor, doc)) visible.push(doc);
      }
      return jsonResponse({ data: await mapDocumentsWithAccessRules(env, visible) });
    }

    if (path === '/documents' && request.method === 'POST') {
      const body = await request.json();
      const actor = await requireActor(request, env);
      if (!actor) {
        return jsonResponse({ error: 'Authentication required' }, 401);
      }
      if (!canWriteWorkspace(actor)) {
        return jsonResponse({ error: 'You have read-only access' }, 403);
      }
      const id = body.id || `doc-${Date.now()}`;
      const folderId = body.folder_id || body.folderId || null;
      const vaultSectionId = body.vault_section_id || body.vaultSectionId || null;
      await env.DB.prepare(
        `INSERT INTO documents (
          id, title, institution, academic_year, class_grade, subject, timeline, file_type, file_size, owner, section, role, folder_id, vault_section_id
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).bind(
        id,
        body.title || 'Untitled Document',
        body.institution || actor.institution || '',
        body.academic_year || body.year || '',
        body.class_grade || body.class || '',
        body.subject || '',
        body.timeline || '',
        body.file_type || body.type || 'pdf',
        body.file_size || body.size || '1.0 MB',
        body.owner || actor.email,
        body.section || 'Section A',
        body.role || 'students',
        folderId,
        vaultSectionId
      ).run();

      if (body.access_rules) {
        await replaceDocumentAcl(env, id, body.access_rules);
      }

      return jsonResponse({ success: true, data: { id, ...body, folder_id: folderId, vault_section_id: vaultSectionId } });
    }

    const aclDocId = path.match(/^\/documents\/([^/]+)\/acl$/)?.[1];
    if (aclDocId && request.method === 'GET') {
      const actor = await requireActor(request, env);
      if (!actor) return jsonResponse({ error: 'Authentication required' }, 401);
      if (!canWriteWorkspace(actor)) return jsonResponse({ error: 'You have read-only access' }, 403);
      const existing = await env.DB.prepare('SELECT institution FROM documents WHERE id = ?').bind(aclDocId).first();
      if (!existing) return jsonResponse({ error: 'Document not found' }, 404);
      const inst = actorInstitution(actor, existing.institution);
      if (!inst) return jsonResponse({ error: 'Invalid institution' }, 403);
      const rules = await getDocumentAclRules(env, aclDocId);
      return jsonResponse({ data: rules });
    }

    if (aclDocId && request.method === 'PUT') {
      const actor = await requireActor(request, env);
      if (!actor) return jsonResponse({ error: 'Authentication required' }, 401);
      if (!canWriteWorkspace(actor)) return jsonResponse({ error: 'You have read-only access' }, 403);
      const existing = await env.DB.prepare('SELECT institution FROM documents WHERE id = ?').bind(aclDocId).first();
      if (!existing) return jsonResponse({ error: 'Document not found' }, 404);
      const inst = actorInstitution(actor, existing.institution);
      if (!inst) return jsonResponse({ error: 'Invalid institution' }, 403);
      const body = await request.json();
      const rules = await replaceDocumentAcl(env, aclDocId, body);
      return jsonResponse({ success: true, data: rules });
    }

    if (path === '/roster/class-grades' && request.method === 'GET') {
      const actor = await requireActor(request, env);
      if (!actor) return jsonResponse({ error: 'Authentication required' }, 401);
      const institutionId = url.searchParams.get('institution_id') || '';
      const inst = actorInstitution(actor, institutionId);
      if (!inst) return jsonResponse({ error: 'Invalid institution' }, 403);
      const classes = Array.from({ length: 12 }, (_, i) => `class-${i + 1}`);
      return jsonResponse({ data: classes });
    }

    if (path === '/admin/users' && request.method === 'GET') {
      const actor = await requireActor(request, env);
      if (!actor) return jsonResponse({ error: 'Authentication required' }, 401);
      if (!isAdminActor(actor)) return jsonResponse({ error: 'Admin access required' }, 403);
      return jsonResponse({ data: await listAdminUsers(env) });
    }

    if (path === '/admin/users' && request.method === 'POST') {
      const actor = await requireActor(request, env);
      if (!actor) return jsonResponse({ error: 'Authentication required' }, 401);
      if (!isAdminActor(actor)) return jsonResponse({ error: 'Admin access required' }, 403);

      const body = await request.json();
      const email = String(body.email || '').toLowerCase().trim();
      const fullName = String(body.full_name || body.fullName || '').trim();
      const userType = normalizeUserType(body.user_type || body.userType);
      const institution = String(body.institution || '').trim();
      const classGrade = String(body.class_grade || body.classGrade || '').trim();
      const classDivision = String(body.class_division || body.classDivision || '').trim();

      if (!email) return jsonResponse({ error: 'Email is required' }, 400);
      if (!userType) return jsonResponse({ error: 'Valid user type is required' }, 400);
      if (userType === 'student' && !VALID_CLASS_GRADES.has(classGrade)) {
        return jsonResponse({ error: 'Class is required for students (class-1 through class-12)' }, 400);
      }

      const existingDirectory = await lookupDirectoryUser(env, email);
      if (existingDirectory) {
        return jsonResponse({ error: 'A roster user with this email already exists' }, 409);
      }
      const existingUser = await env.DB.prepare('SELECT id FROM users WHERE email = ?').bind(email).first();
      if (existingUser) {
        return jsonResponse({ error: 'A registered user with this email already exists' }, 409);
      }

      const rosterGrade = userType === 'student' ? classGrade : '';
      await env.DB.prepare(
        `INSERT INTO user_directory (email, user_type, institution, class_grade, class_division)
         VALUES (?, ?, ?, ?, ?)`
      ).bind(email, userType, institution || null, rosterGrade || null, classDivision || null).run();

      return jsonResponse({
        success: true,
        data: {
          email,
          full_name: fullName,
          user_type: userType,
          institution: institution || '',
          class_grade: rosterGrade,
          class_division: classDivision,
          registered: false,
        },
      }, 201);
    }

    const adminUserEmail = path.match(/^\/admin\/users\/([^/]+)$/)?.[1];
    if (adminUserEmail && request.method === 'PUT') {
      const actor = await requireActor(request, env);
      if (!actor) return jsonResponse({ error: 'Authentication required' }, 401);
      if (!isAdminActor(actor)) return jsonResponse({ error: 'Admin access required' }, 403);

      const emailKey = decodeURIComponent(adminUserEmail).toLowerCase().trim();
      const body = await request.json();
      const email = String(body.email || emailKey).toLowerCase().trim();
      const fullName = String(body.full_name || body.fullName || '').trim();
      const userType = normalizeUserType(body.user_type || body.userType);
      const institution = String(body.institution || '').trim();
      const classGrade = String(body.class_grade || body.classGrade || '').trim();
      const classDivision = String(body.class_division || body.classDivision || '').trim();

      if (!email) return jsonResponse({ error: 'Email is required' }, 400);
      if (!userType) return jsonResponse({ error: 'Valid user type is required' }, 400);
      if (userType === 'student' && !VALID_CLASS_GRADES.has(classGrade)) {
        return jsonResponse({ error: 'Class is required for students (class-1 through class-12)' }, 400);
      }

      const directoryEntry = await lookupDirectoryUser(env, emailKey);
      const userRow = await env.DB.prepare(
        'SELECT id, email FROM users WHERE email = ?'
      ).bind(emailKey).first();
      if (!directoryEntry && !userRow) {
        return jsonResponse({ error: 'User not found' }, 404);
      }

      if (email !== emailKey) {
        const dupDirectory = await lookupDirectoryUser(env, email);
        if (dupDirectory) return jsonResponse({ error: 'A roster user with this email already exists' }, 409);
        const dupUser = await env.DB.prepare('SELECT id FROM users WHERE email = ?').bind(email).first();
        if (dupUser) return jsonResponse({ error: 'A registered user with this email already exists' }, 409);
      }

      const rosterGrade = userType === 'student' ? classGrade : '';
      if (directoryEntry) {
        await env.DB.prepare(
          `UPDATE user_directory
           SET email = ?, user_type = ?, institution = ?, class_grade = ?, class_division = ?
           WHERE email = ?`
        ).bind(email, userType, institution || null, rosterGrade || null, classDivision || null, emailKey).run();
      } else {
        await env.DB.prepare(
          `INSERT INTO user_directory (email, user_type, institution, class_grade, class_division)
           VALUES (?, ?, ?, ?, ?)`
        ).bind(email, userType, institution || null, rosterGrade || null, classDivision || null).run();
      }

      if (userRow) {
        await env.DB.prepare(
          `UPDATE users
           SET email = ?, full_name = ?, user_type = ?, institution = ?, class_grade = ?, class_division = ?
           WHERE id = ?`
        ).bind(
          email,
          fullName || null,
          userType,
          institution || null,
          rosterGrade || null,
          classDivision || null,
          userRow.id,
        ).run();
      }

      return jsonResponse({
        success: true,
        data: {
          email,
          full_name: fullName,
          user_type: userType,
          institution: institution || '',
          class_grade: rosterGrade,
          class_division: classDivision,
          registered: Boolean(userRow),
        },
      });
    }

    const blobDocId = path.match(/^\/documents\/([^/]+)\/blob$/)?.[1];
    if (blobDocId && request.method === 'POST') {
      const actor = await requireActor(request, env);
      if (!actor) return jsonResponse({ error: 'Authentication required' }, 401);
      if (!canWriteWorkspace(actor)) return jsonResponse({ error: 'You have read-only access' }, 403);

      const existing = await env.DB.prepare('SELECT * FROM documents WHERE id = ?').bind(blobDocId).first();
      if (!existing) return jsonResponse({ error: 'Document not found' }, 404);

      const body = await request.json();
      const dataB64 = body.data || body.file_base64 || '';
      if (!dataB64) return jsonResponse({ error: 'File data is required' }, 400);

      let bytes;
      try {
        bytes = decodeBase64ToBytes(dataB64);
      } catch {
        return jsonResponse({ error: 'Invalid file encoding' }, 400);
      }
      if (bytes.byteLength > MAX_DOCUMENT_BLOB_BYTES) {
        return jsonResponse({ error: 'File is too large (max 2 MB for D1 storage)' }, 400);
      }

      const contentType = body.content_type || existing.content_type || 'application/octet-stream';
      await env.DB.prepare(
        'UPDATE documents SET file_blob = ?, content_type = ?, storage_key = NULL WHERE id = ?'
      ).bind(bytes, contentType, blobDocId).run();

      return jsonResponse({
        success: true,
        data: { id: blobDocId, has_file: true, content_type: contentType },
      });
    }

    const downloadDocId = path.match(/^\/documents\/([^/]+)\/download$/)?.[1];
    if (downloadDocId && request.method === 'GET') {
      const actor = await requireActorFromRequest(request, env);
      if (!actor) return jsonResponse({ error: 'Authentication required' }, 401);
      const authzActor = effectiveActorForAuthz(request, actor);

      const existing = await env.DB.prepare('SELECT * FROM documents WHERE id = ?').bind(downloadDocId).first();
      if (!existing) return jsonResponse({ error: 'Document not found' }, 404);
      if (!(await canReadDocument(env, authzActor, existing))) {
        return jsonResponse({ error: 'Access denied' }, 403);
      }

      const fileBytes = fileBytesFromRow(existing);
      if (!fileBytes?.byteLength) {
        if (existing.storage_key) {
          return jsonResponse({ error: 'File was stored externally; re-upload to store in D1' }, 404);
        }
        return jsonResponse({ error: 'No file stored for this document' }, 404);
      }

      const headers = new Headers({
        'Access-Control-Allow-Origin': '*',
        'Content-Type': existing.content_type || 'application/octet-stream',
        'Content-Disposition': `attachment; filename="${encodeURIComponent(existing.title || 'download')}"`,
      });
      return new Response(fileBytes, { status: 200, headers });
    }

    const documentPatchId = pathSuffixId(path, '/documents');
    if (documentPatchId && request.method === 'PATCH') {
      const body = await request.json();
      const actor = await requireActor(request, env);
      if (!actor) return jsonResponse({ error: 'Authentication required' }, 401);
      if (!canWriteWorkspace(actor)) return jsonResponse({ error: 'You have read-only access' }, 403);

      const existing = await env.DB.prepare('SELECT * FROM documents WHERE id = ?').bind(documentPatchId).first();
      if (!existing) return jsonResponse({ error: 'Document not found' }, 404);

      const folderId = body.folder_id !== undefined
        ? (body.folder_id || body.folderId || null)
        : existing.folder_id;
      let vaultSectionId = body.vault_section_id !== undefined
        ? (body.vault_section_id || body.vaultSectionId || null)
        : existing.vault_section_id;
      const title = body.title !== undefined ? String(body.title).trim() : existing.title;
      let deletedAt = existing.deleted_at;
      if (body.trash === true) deletedAt = new Date().toISOString();
      if (body.restore === true) {
        if (existing.folder_id) {
          const parentFolder = await env.DB.prepare('SELECT deleted_at FROM folders WHERE id = ?')
            .bind(existing.folder_id).first();
          if (parentFolder?.deleted_at) {
            return jsonResponse({ error: 'Restore the folder first, then restore this file.' }, 400);
          }
        }
        deletedAt = null;
      }

      if (body.folder_id !== undefined || body.folderId !== undefined) {
        const fid = folderId;
        if (fid) {
          const folder = await env.DB.prepare('SELECT vault_section_id FROM folders WHERE id = ?').bind(fid).first();
          if (!folder) return jsonResponse({ error: 'Destination folder not found' }, 400);
          vaultSectionId = folder.vault_section_id || null;
        }
      }

      await env.DB.prepare(
        `UPDATE documents SET folder_id = ?, vault_section_id = ?, title = ?, deleted_at = ?
         WHERE id = ?`
      ).bind(folderId, vaultSectionId, title || existing.title, deletedAt, documentPatchId).run();

      return jsonResponse({
        success: true,
        data: {
          ...existing,
          title: title || existing.title,
          folder_id: folderId,
          vault_section_id: vaultSectionId,
          deleted_at: deletedAt,
        },
      });
    }

    if (path === '/vault-sections' && request.method === 'GET') {
      const actor = await requireActor(request, env);
      if (!actor) return jsonResponse({ error: 'Authentication required' }, 401);
      const institutionId = url.searchParams.get('institution_id') || '';
      const inst = actorInstitution(actor, institutionId);
      if (!inst) return jsonResponse({ error: 'Invalid institution' }, 403);
      const { results } = await env.DB.prepare(
        'SELECT * FROM vault_sections WHERE institution_id = ? ORDER BY sort_order ASC, created_at ASC'
      ).bind(inst).all();
      return jsonResponse({ data: (results || []).map(mapVaultSectionRow) });
    }

    if (path === '/vault-sections' && request.method === 'POST') {
      const body = await request.json();
      const actor = await requireActor(request, env);
      if (!actor) return jsonResponse({ error: 'Authentication required' }, 401);
      if (!canWriteWorkspace(actor)) return jsonResponse({ error: 'You have read-only access' }, 403);

      const name = String(body.name || '').trim();
      const institutionId = body.institution_id || body.institutionId || actor.institution || '';
      if (!name || !institutionId) {
        return jsonResponse({ error: 'name and institution_id are required' }, 400);
      }

      const id = body.id || `section-${Date.now()}`;
      await env.DB.prepare(
        `INSERT INTO vault_sections (id, institution_id, name, sort_order, created_by)
         VALUES (?, ?, ?, ?, ?)`
      ).bind(id, institutionId, name, Number(body.sort_order) || 0, actor.id).run();

      return jsonResponse({ success: true, data: mapVaultSectionRow({ id, institution_id: institutionId, name, sort_order: 0 }) });
    }

    if (path === '/vault-sections/delete' && request.method === 'POST') {
      const body = await request.json();
      const actor = await requireActor(request, env);
      if (!actor) return jsonResponse({ error: 'Authentication required' }, 401);
      if (!canWriteWorkspace(actor)) return jsonResponse({ error: 'You have read-only access' }, 403);
      if (!body.password || !(await verifyUserPassword(env, actor, body.password))) {
        return jsonResponse({ error: 'Password is incorrect' }, 401);
      }

      const sectionId = body.id;
      if (!sectionId) return jsonResponse({ error: 'Section id is required' }, 400);

      const section = await env.DB.prepare(
        'SELECT id FROM vault_sections WHERE id = ? AND institution_id = ?'
      ).bind(sectionId, body.institution_id || body.institutionId || actor.institution || '').first();
      if (!section) return jsonResponse({ error: 'Section not found' }, 404);

      await env.DB.batch([
        env.DB.prepare(
          `DELETE FROM documents WHERE vault_section_id = ?
           OR folder_id IN (SELECT id FROM folders WHERE vault_section_id = ?)`
        ).bind(sectionId, sectionId),
        env.DB.prepare('DELETE FROM folders WHERE vault_section_id = ?').bind(sectionId),
        env.DB.prepare('DELETE FROM vault_sections WHERE id = ?').bind(sectionId),
      ]);

      return jsonResponse({ success: true });
    }

    if (path === '/folders' && request.method === 'GET') {
      const actor = await requireActor(request, env);
      if (!actor) return jsonResponse({ error: 'Authentication required' }, 401);
      const authzActor = effectiveActorForAuthz(request, actor);
      const institutionId = url.searchParams.get('institution_id') || '';
      const inst = actorInstitution(actor, institutionId);
      if (!inst) return jsonResponse({ error: 'Invalid institution' }, 403);
      await purgeExpiredTrash(env, inst);
      const trashView = url.searchParams.get('trash') === '1';
      const deletedClause = trashView ? 'deleted_at IS NOT NULL' : 'deleted_at IS NULL';
      const { results } = await env.DB.prepare(
        `SELECT * FROM folders WHERE institution_id = ? AND ${deletedClause} ORDER BY deleted_at DESC, created_at DESC`
      ).bind(inst).all();
      const rows = results || [];
      const role = normalizeUserType(authzActor.user_type);
      if ((role === 'admin' || role === 'teacher') && !isAdminImpersonating(request, actor)) {
        return jsonResponse({ data: await mapFoldersWithAccessRules(env, rows) });
      }
      const visible = [];
      for (const folder of rows) {
        if (await canReadFolder(env, authzActor, folder)) visible.push(folder);
      }
      return jsonResponse({ data: await mapFoldersWithAccessRules(env, visible) });
    }

    const folderAclId = path.match(/^\/folders\/([^/]+)\/acl$/)?.[1];
    if (folderAclId && request.method === 'GET') {
      const actor = await requireActor(request, env);
      if (!actor) return jsonResponse({ error: 'Authentication required' }, 401);
      if (!canWriteWorkspace(actor)) return jsonResponse({ error: 'You have read-only access' }, 403);
      const existing = await env.DB.prepare('SELECT institution_id FROM folders WHERE id = ?').bind(folderAclId).first();
      if (!existing) return jsonResponse({ error: 'Folder not found' }, 404);
      const inst = actorInstitution(actor, existing.institution_id);
      if (!inst) return jsonResponse({ error: 'Invalid institution' }, 403);
      return jsonResponse({ data: await getResourceAclRules(env, 'folder', folderAclId) });
    }

    if (folderAclId && request.method === 'PUT') {
      const actor = await requireActor(request, env);
      if (!actor) return jsonResponse({ error: 'Authentication required' }, 401);
      if (!canWriteWorkspace(actor)) return jsonResponse({ error: 'You have read-only access' }, 403);
      const existing = await env.DB.prepare('SELECT institution_id FROM folders WHERE id = ?').bind(folderAclId).first();
      if (!existing) return jsonResponse({ error: 'Folder not found' }, 404);
      const inst = actorInstitution(actor, existing.institution_id);
      if (!inst) return jsonResponse({ error: 'Invalid institution' }, 403);
      const body = await request.json();
      const rules = await replaceResourceAcl(env, 'folder', folderAclId, body);
      return jsonResponse({ success: true, data: rules });
    }

    if (path === '/folders' && request.method === 'POST') {
      const body = await request.json();
      const actor = await requireActor(request, env);
      if (!actor) return jsonResponse({ error: 'Authentication required' }, 401);
      if (!canWriteWorkspace(actor)) return jsonResponse({ error: 'You have read-only access' }, 403);

      const name = String(body.name || '').trim();
      const institutionId = body.institution_id || body.institutionId || actor.institution || '';
      if (!name || !institutionId) {
        return jsonResponse({ error: 'name and institution_id are required' }, 400);
      }

      const parentFolderId = body.parent_folder_id || body.parentFolderId || null;
      let vaultSectionId = body.vault_section_id || body.vaultSectionId || null;

      if (parentFolderId) {
        const parent = await env.DB.prepare('SELECT institution_id, vault_section_id FROM folders WHERE id = ?')
          .bind(parentFolderId).first();
        if (!parent || parent.institution_id !== institutionId) {
          return jsonResponse({ error: 'Parent folder not found' }, 400);
        }
        vaultSectionId = parent.vault_section_id || null;
      }

      const id = body.id || `folder-${Date.now()}`;
      const pathLabel = body.path_label || body.path || '';

      await env.DB.prepare(
        `INSERT INTO folders (id, institution_id, vault_section_id, parent_folder_id, name, path_label)
         VALUES (?, ?, ?, ?, ?, ?)`
      ).bind(id, institutionId, vaultSectionId, parentFolderId, name, pathLabel).run();

      const savedRules = body.access_rules
        ? await replaceResourceAcl(env, 'folder', id, body.access_rules)
        : { roles: [], class_grades: [] };

      return jsonResponse({
        success: true,
        data: {
          ...mapFolderRow({
            id,
            institution_id: institutionId,
            vault_section_id: vaultSectionId,
            parent_folder_id: parentFolderId,
            name,
            path_label: pathLabel,
          }),
          access_rules: savedRules,
        },
      });
    }

    const folderPatchId = pathSuffixId(path, '/folders');
    if (folderPatchId && request.method === 'PATCH') {
      const body = await request.json();
      const actor = await requireActor(request, env);
      if (!actor) return jsonResponse({ error: 'Authentication required' }, 401);
      if (!canWriteWorkspace(actor)) return jsonResponse({ error: 'You have read-only access' }, 403);

      const existing = await env.DB.prepare('SELECT * FROM folders WHERE id = ?').bind(folderPatchId).first();
      if (!existing) return jsonResponse({ error: 'Folder not found' }, 404);

      const parentFolderId = body.parent_folder_id !== undefined
        ? (body.parent_folder_id || body.parentFolderId || null)
        : existing.parent_folder_id;
      let vaultSectionId = body.vault_section_id !== undefined
        ? (body.vault_section_id || body.vaultSectionId || null)
        : existing.vault_section_id;

      if (body.parent_folder_id !== undefined || body.parentFolderId !== undefined) {
        if (parentFolderId && await isFolderCycle(env, folderPatchId, parentFolderId)) {
          return jsonResponse({ error: 'Invalid folder move' }, 400);
        }
        if (parentFolderId) {
          const parent = await env.DB.prepare('SELECT vault_section_id FROM folders WHERE id = ?')
            .bind(parentFolderId).first();
          if (!parent) return jsonResponse({ error: 'Parent folder not found' }, 400);
          vaultSectionId = parent.vault_section_id || null;
        } else if (body.vault_section_id !== undefined || body.vaultSectionId !== undefined) {
          vaultSectionId = body.vault_section_id || body.vaultSectionId || null;
        }
      }

      const name = body.name !== undefined ? String(body.name).trim() : existing.name;
      let deletedAt = existing.deleted_at;

      if (body.trash === true) {
        deletedAt = new Date().toISOString();
        await softTrashFolderTree(env, folderPatchId, existing.institution_id, deletedAt);
      } else if (body.restore === true) {
        deletedAt = null;
        await env.DB.prepare('UPDATE folders SET deleted_at = NULL WHERE id = ?').bind(folderPatchId).run();
        await env.DB.prepare(
          'UPDATE documents SET deleted_at = NULL WHERE folder_id = ? AND deleted_at IS NOT NULL'
        ).bind(folderPatchId).run();
      } else {
        await env.DB.prepare(
          `UPDATE folders SET parent_folder_id = ?, vault_section_id = ?, name = ?, deleted_at = ?
           WHERE id = ?`
        ).bind(parentFolderId, vaultSectionId, name || existing.name, deletedAt, folderPatchId).run();
      }

      const latest = await env.DB.prepare('SELECT * FROM folders WHERE id = ?').bind(folderPatchId).first();
      return jsonResponse({
        success: true,
        data: mapFolderRow(latest || {
          ...existing,
          parent_folder_id: parentFolderId,
          vault_section_id: vaultSectionId,
          name: name || existing.name,
          deleted_at: deletedAt,
        }),
      });
    }

    if (path === '/auth/signup' && request.method === 'POST') {
      const { email, password, full_name, institution } = await request.json();
      if (!email || !password) {
        return jsonResponse({ error: 'Email and password are required' }, 400);
      }

      const normalizedEmail = email.toLowerCase().trim();
      const existing = await env.DB.prepare('SELECT id FROM users WHERE email = ?').bind(normalizedEmail).first();
      if (existing) {
        return jsonResponse({ error: 'User already exists' }, 409);
      }

      const directoryEntry = await lookupDirectoryUser(env, normalizedEmail);
      if (!directoryEntry) {
        return jsonResponse({
          error: 'This email is not on your school roster. Contact an administrator to be added before signing up.',
        }, 403);
      }

      const userType = normalizeUserType(directoryEntry.user_type);
      if (!userType) {
        return jsonResponse({ error: 'Roster entry has an invalid user type. Contact an administrator.' }, 500);
      }

      const rosterInstitution = directoryEntry.institution || institution || '';
      const rosterGrade = directoryEntry.class_grade || '';
      const rosterDivision = directoryEntry.class_division || '';

      const { hash, salt } = await hashPassword(password);
      const userId = `usr_${Date.now()}`;

      await env.DB.prepare(
        `INSERT INTO users (
          id, email, password_hash, salt, full_name, institution, user_type, class_grade, class_division
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).bind(
        userId, normalizedEmail, hash, salt, full_name || '',
        rosterInstitution, userType, rosterGrade, rosterDivision
      ).run();

      const token = await createSession(env, userId);

      return jsonResponse({
        success: true,
        token,
        user: publicUser({
          id: userId,
          email: normalizedEmail,
          full_name: full_name || '',
          institution: rosterInstitution,
          profile_image: '',
          user_type: userType,
          class_grade: rosterGrade,
          class_division: rosterDivision,
        }),
      });
    }

    if (path === '/auth/login' && request.method === 'POST') {
      const { email, password } = await request.json();
      if (!email || !password) {
        return jsonResponse({ error: 'Email and password are required' }, 400);
      }

      const user = await env.DB.prepare('SELECT * FROM users WHERE email = ?').bind(email.toLowerCase()).first();
      if (!user) {
        return jsonResponse({ error: 'Invalid email or password' }, 401);
      }

      const { hash } = await hashPassword(password, user.salt);
      if (hash !== user.password_hash) {
        return jsonResponse({ error: 'Invalid email or password' }, 401);
      }

      const syncedUser = await syncUserTypeFromRoster(env, user);
      const token = await createSession(env, syncedUser.id);

      return jsonResponse({
        success: true,
        token,
        user: publicUser(syncedUser),
      });
    }

    if (path === '/auth/logout' && request.method === 'POST') {
      await revokeSession(env, bearerToken(request));
      return jsonResponse({ success: true });
    }

    if (path === '/auth/update-profile' && request.method === 'POST') {
      const actor = await requireActor(request, env);
      if (!actor) return jsonResponse({ error: 'Authentication required' }, 401);
      const { full_name } = await request.json();
      const trimmed = (full_name || '').trim();
      if (!trimmed) {
        return jsonResponse({ error: 'Name is required' }, 400);
      }

      await env.DB.prepare('UPDATE users SET full_name = ? WHERE id = ?').bind(trimmed, actor.id).run();
      const updated = { ...actor, full_name: trimmed };
      return jsonResponse({ success: true, user: publicUser(updated) });
    }

    if (path === '/auth/profile-image' && request.method === 'POST') {
      const actor = await requireActor(request, env);
      if (!actor) return jsonResponse({ error: 'Authentication required' }, 401);
      const { image_data } = await request.json();
      if (!image_data) {
        return jsonResponse({ error: 'Image is required' }, 400);
      }
      const isDataUrl = /^data:image\/(jpeg|jpg|png|webp|gif);base64,/i.test(image_data);
      if (!isDataUrl) {
        return jsonResponse({ error: 'Upload a JPEG, PNG, WebP, or GIF image' }, 400);
      }
      // shortcut: ~450KB data URL cap, revisit if avatars move to R2
      if (image_data.length > 450000) {
        return jsonResponse({ error: 'Image is too large (max about 400KB)' }, 400);
      }

      await env.DB.prepare('UPDATE users SET profile_image = ? WHERE id = ?').bind(image_data, actor.id).run();
      const updated = { ...actor, profile_image: image_data };
      return jsonResponse({ success: true, user: publicUser(updated) });
    }

    if (path === '/auth/change-password' && request.method === 'POST') {
      const actor = await requireActor(request, env);
      if (!actor) return jsonResponse({ error: 'Authentication required' }, 401);
      const { current_password, new_password } = await request.json();
      if (!current_password || !new_password) {
        return jsonResponse({ error: 'Current and new password are required' }, 400);
      }
      if (new_password.length < 8) {
        return jsonResponse({ error: 'New password must be at least 8 characters' }, 400);
      }

      const { hash: currentHash } = await hashPassword(current_password, actor.salt);
      if (currentHash !== actor.password_hash) {
        return jsonResponse({ error: 'Current password is incorrect' }, 401);
      }

      const { hash, salt } = await hashPassword(new_password);
      await env.DB.prepare(
        'UPDATE users SET password_hash = ?, salt = ? WHERE id = ?'
      ).bind(hash, salt, actor.id).run();

      return jsonResponse({ success: true });
    }

    if (path === '/auth/delete-account' && request.method === 'POST') {
      const actor = await requireActor(request, env);
      if (!actor) return jsonResponse({ error: 'Authentication required' }, 401);
      const { password } = await request.json();
      if (!password) {
        return jsonResponse({ error: 'Password is required to delete your account' }, 400);
      }

      const { hash } = await hashPassword(password, actor.salt);
      if (hash !== actor.password_hash) {
        return jsonResponse({ error: 'Password is incorrect' }, 401);
      }

      if (normalizeUserType(actor.user_type) !== 'admin') {
        return jsonResponse({ error: 'Only administrators can delete accounts' }, 403);
      }

      await env.DB.prepare('DELETE FROM sessions WHERE user_id = ?').bind(actor.id).run();
      await env.DB.prepare('DELETE FROM users WHERE id = ?').bind(actor.id).run();
      return jsonResponse({ success: true });
    }

    return jsonResponse({ error: `Not found: ${path}` }, 404);
  } catch (err) {
    return jsonResponse({ error: err.message || 'Internal Server Error' }, 500);
  }
}

export { actorMatchesPrincipal };

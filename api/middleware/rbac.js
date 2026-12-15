import { normalizeUserType } from './auth.js';

export function actorMatchesPrincipal(actor, principalType, principalValue) {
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

export async function resourceAclMapForIds(env, resourceType, resourceIds) {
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

export async function folderAclMapForIds(env, folderIds) {
  return resourceAclMapForIds(env, 'folder', folderIds);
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

export function normalizeAccessRulesPayload(body) {
  const rawRoles = body?.roles || body?.user_types || [];
  const roles = rawRoles.map((r) => normalizeUserType(r)).filter(Boolean);
  const classGrades = (body?.class_grades || []).map((g) => String(g || '').trim()).filter(Boolean);
  return { roles: [...new Set(roles)], class_grades: [...new Set(classGrades)] };
}

export async function replaceResourceAcl(env, resourceType, resourceId, rules) {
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

export async function replaceDocumentAcl(env, documentId, rules) {
  return replaceResourceAcl(env, 'document', documentId, rules);
}

export async function getResourceAclRules(env, resourceType, resourceId) {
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

export async function getDocumentAclRules(env, documentId) {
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

export async function canReadFolder(env, actor, folder) {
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

export async function canReadDocument(env, actor, doc) {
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

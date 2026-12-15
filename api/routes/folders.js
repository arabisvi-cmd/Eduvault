import { jsonResponse, pathSuffixId } from '../lib/http.js';
import { verifyUserPassword } from '../lib/crypto.js';
import {
  requireActor,
  canWriteWorkspace,
  actorInstitution,
  effectiveActorForAuthz,
  isAdminImpersonating,
  normalizeUserType,
} from '../middleware/auth.js';
import {
  canReadFolder,
  getResourceAclRules,
  replaceResourceAcl,
} from '../middleware/rbac.js';
import {
  purgeExpiredTrash,
  softTrashFolderTree,
} from '../services/trash.js';
import {
  mapVaultSectionRow,
  mapFolderRow,
  mapFoldersWithAccessRules,
  isFolderCycle,
} from '../services/mappers.js';

export async function handleFolderRoutes(request, env, url, path) {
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
    const institutionId = actorInstitution(actor, body.institution_id || body.institutionId);
    if (!name) {
      return jsonResponse({ error: 'name and institution_id are required' }, 400);
    }
    if (!institutionId) {
      return jsonResponse({ error: 'Invalid institution' }, 403);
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
    if (!body.password || !(await verifyUserPassword(actor, body.password))) {
      return jsonResponse({ error: 'Password is incorrect' }, 401);
    }

    const sectionId = body.id;
    if (!sectionId) return jsonResponse({ error: 'Section id is required' }, 400);
    const inst = actorInstitution(actor, body.institution_id || body.institutionId);
    if (!inst) return jsonResponse({ error: 'Invalid institution' }, 403);

    const section = await env.DB.prepare(
      'SELECT id FROM vault_sections WHERE id = ? AND institution_id = ?'
    ).bind(sectionId, inst).first();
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
    const institutionId = actorInstitution(actor, body.institution_id || body.institutionId);
    if (!name) {
      return jsonResponse({ error: 'name and institution_id are required' }, 400);
    }
    if (!institutionId) {
      return jsonResponse({ error: 'Invalid institution' }, 403);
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
    if (!actorInstitution(actor, existing.institution_id)) {
      return jsonResponse({ error: 'Invalid institution' }, 403);
    }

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

  return null;
}

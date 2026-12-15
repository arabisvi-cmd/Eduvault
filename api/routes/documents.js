import { jsonResponse, pathSuffixId, decodeBase64ToBytes } from '../lib/http.js';
import {
  requireActor,
  requireActorFromRequest,
  canWriteWorkspace,
  actorInstitution,
  effectiveActorForAuthz,
  isAdminImpersonating,
  normalizeUserType,
} from '../middleware/auth.js';
import {
  canReadDocument,
  getDocumentAclRules,
  replaceDocumentAcl,
} from '../middleware/rbac.js';
import {
  purgeExpiredTrash,
  documentsListFilter,
} from '../services/trash.js';
import {
  mapDocumentsWithAccessRules,
  fileBytesFromRow,
} from '../services/mappers.js';

// shortcut: D1 max row/BLOB is 2 MB, revisit if Cloudflare raises it
const MAX_DOCUMENT_BLOB_BYTES = 2 * 1024 * 1024;

export async function handleDocumentRoutes(request, env, url, path) {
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
    const inst = actorInstitution(actor, body.institution);
    if (!inst) {
      return jsonResponse({ error: 'Invalid institution' }, 403);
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
      inst,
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

  const blobDocId = path.match(/^\/documents\/([^/]+)\/blob$/)?.[1];
  if (blobDocId && request.method === 'POST') {
    const actor = await requireActor(request, env);
    if (!actor) return jsonResponse({ error: 'Authentication required' }, 401);
    if (!canWriteWorkspace(actor)) return jsonResponse({ error: 'You have read-only access' }, 403);

    const existing = await env.DB.prepare('SELECT * FROM documents WHERE id = ?').bind(blobDocId).first();
    if (!existing) return jsonResponse({ error: 'Document not found' }, 404);
    if (!actorInstitution(actor, existing.institution)) {
      return jsonResponse({ error: 'Invalid institution' }, 403);
    }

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
    if (!actorInstitution(actor, existing.institution)) {
      return jsonResponse({ error: 'Invalid institution' }, 403);
    }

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

  return null;
}

import { resourceAclMapForIds, folderAclMapForIds } from '../middleware/rbac.js';

export function documentHasStoredFile(row) {
  if (!row) return false;
  const blob = row.file_blob;
  if (blob != null) {
    if (blob instanceof ArrayBuffer) return blob.byteLength > 0;
    if (blob instanceof Uint8Array) return blob.byteLength > 0;
    return true;
  }
  return Boolean(row.storage_key);
}

export function stripDocumentForClient(row) {
  const { file_blob, ...rest } = row;
  return { ...rest, has_file: documentHasStoredFile(row) };
}

export function fileBytesFromRow(row) {
  const blob = row.file_blob;
  if (blob == null) return null;
  if (blob instanceof Uint8Array) return blob;
  if (blob instanceof ArrayBuffer) return new Uint8Array(blob);
  return null;
}

export function mapVaultSectionRow(row) {
  return {
    id: row.id,
    name: row.name,
    institution_id: row.institution_id,
    sort_order: row.sort_order ?? 0,
  };
}

export function mapFolderRow(row) {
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

export async function mapDocumentsWithAccessRules(env, rows) {
  const ids = (rows || []).map((r) => r.id);
  const aclMap = await resourceAclMapForIds(env, 'document', ids);
  return (rows || []).map((row) => ({
    ...stripDocumentForClient(row),
    access_rules: aclMap.get(row.id) || { roles: [], class_grades: [] },
  }));
}

export async function mapFoldersWithAccessRules(env, rows) {
  const ids = (rows || []).map((r) => r.id);
  const aclMap = await folderAclMapForIds(env, ids);
  return (rows || []).map((row) => ({
    ...mapFolderRow(row),
    access_rules: aclMap.get(row.id) || { roles: [], class_grades: [] },
  }));
}

export async function isFolderCycle(env, folderId, newParentId) {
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

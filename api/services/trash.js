export const TRASH_RETENTION_DAYS = 30;

export function trashPurgeCutoffIso(nowMs = Date.now(), retentionDays = TRASH_RETENTION_DAYS) {
  return new Date(nowMs - retentionDays * 86400000).toISOString();
}

export async function purgeExpiredTrash(env, institutionId) {
  const cutoff = trashPurgeCutoffIso();
  await env.DB.prepare(
    'DELETE FROM documents WHERE institution = ? AND deleted_at IS NOT NULL AND deleted_at < ?'
  ).bind(institutionId, cutoff).run();
  await env.DB.prepare(
    'DELETE FROM folders WHERE institution_id = ? AND deleted_at IS NOT NULL AND deleted_at < ?'
  ).bind(institutionId, cutoff).run();
}

export function documentsListFilter(actor, trashView) {
  const deletedClause = trashView ? 'deleted_at IS NOT NULL' : 'deleted_at IS NULL';
  const inst = (actor.institution || '').trim();
  if (!inst) return { sql: '1 = 0', binds: [] };
  return {
    sql: `institution = ? AND ${deletedClause}`,
    binds: [inst],
  };
}

export async function collectActiveFolderDescendantIds(env, rootId, institutionId) {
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

export async function softTrashFolderTree(env, folderId, institutionId, deletedAt) {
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

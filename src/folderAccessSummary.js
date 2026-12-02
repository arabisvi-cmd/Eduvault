/** Workspace tables: roles only (never class grades in the label). */
export function formatResourceAccessSummary(accessRules) {
  const roles = accessRules?.roles || [];
  const classGrades = accessRules?.class_grades || [];
  if (!roles.length && !classGrades.length) return 'Open';

  const parts = [];
  if (roles.includes('student') || classGrades.length > 0) parts.push('Students');
  if (roles.includes('non_teaching_staff')) parts.push('Non-teaching staff');
  return parts.length ? parts.join(' · ') : '—';
}

export function formatFolderAccessSummary(folder) {
  return formatResourceAccessSummary(folder?.accessRules);
}

/** Documents: use ACL when present; else legacy `role` on demo rows. */
export function formatDocumentAccessSummary(doc) {
  const rules = doc?.accessRules;
  const hasRules =
    rules && ((rules.roles?.length ?? 0) > 0 || (rules.class_grades?.length ?? 0) > 0);
  if (hasRules) return formatResourceAccessSummary(rules);

  const role = String(doc?.role || '').toLowerCase().replace(/\s+/g, '_');
  if (!role || role === 'all' || role === 'open') return 'Open';
  if (role.includes('student')) return 'Students';
  if (role.includes('non_teaching') || role === 'non_teaching_staff') return 'Non-teaching staff';
  return 'Open';
}
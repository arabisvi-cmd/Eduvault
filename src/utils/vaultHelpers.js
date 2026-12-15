import {
  WORKSPACE_CLASS_FILTER_OPTIONS,
  USER_TYPE_LABELS,
  ORGANIZE_LIBRARY_SECTION,
  TRASH_RETENTION_DAYS,
} from '../constants/vault';

export function formatClassFilterLabel(value) {
  if (!value || value === 'all') return 'All classes';
  const opt = WORKSPACE_CLASS_FILTER_OPTIONS.find((o) => o.value === value);
  return opt?.label || value;
}

export function getSelectedVaultSectionId(selectedNav) {
  if (!selectedNav?.startsWith('section:')) return null;
  return selectedNav.slice('section:'.length);
}

export function matchesVaultSectionFilter(selectedNav, vaultSectionId) {
  const activeSection = getSelectedVaultSectionId(selectedNav);
  if (!activeSection) return true;
  return vaultSectionId === activeSection;
}

export function folderInOrganizeSection(folder, sectionKey) {
  if (sectionKey === ORGANIZE_LIBRARY_SECTION) return !folder.vaultSectionId;
  return folder.vaultSectionId === sectionKey;
}

export function isFolderDescendantOf(folders, ancestorId, folderId) {
  let current = folders.find((f) => f.id === folderId);
  const seen = new Set();
  while (current?.parentFolderId) {
    if (current.parentFolderId === ancestorId) return true;
    if (seen.has(current.parentFolderId)) break;
    seen.add(current.parentFolderId);
    current = folders.find((f) => f.id === current.parentFolderId);
  }
  return false;
}

export function formatFolderPathLabel(folders, folder) {
  const parts = [];
  let current = folder;
  const seen = new Set();
  while (current) {
    parts.unshift(current.name);
    if (!current.parentFolderId || seen.has(current.parentFolderId)) break;
    seen.add(current.parentFolderId);
    current = folders.find((f) => f.id === current.parentFolderId);
  }
  return parts.join(' / ') || folder.path || 'My workspace';
}

export function formatDocOriginalPath(doc, folders) {
  if (!doc.folderId) return doc.path || 'My workspace';
  const folder = folders.find((f) => f.id === doc.folderId);
  return folder ? formatFolderPathLabel(folders, folder) : 'My workspace';
}

export function trashDaysRemaining(deletedAt) {
  if (!deletedAt) return TRASH_RETENTION_DAYS;
  const deletedMs = new Date(deletedAt).getTime();
  if (!Number.isFinite(deletedMs)) return TRASH_RETENTION_DAYS;
  const elapsedDays = Math.floor((Date.now() - deletedMs) / 86400000);
  return Math.max(0, TRASH_RETENTION_DAYS - elapsedDays);
}

export function mapFolderFromApi(row) {
  const accessRules = row.access_rules || row.accessRules;
  return {
    id: row.id,
    name: row.name,
    path: row.path_label || row.path || '',
    vaultSectionId: row.vault_section_id || undefined,
    parentFolderId: row.parent_folder_id || undefined,
    isTrash: Boolean(row.deleted_at),
    deletedAt: row.deleted_at || null,
    accessRules: accessRules
      ? {
          roles: accessRules.roles || [],
          class_grades: accessRules.class_grades || [],
        }
      : { roles: [], class_grades: [] },
  };
}

export function mapSectionFromApi(row) {
  return { id: row.id, name: row.name };
}

export function fileToBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const parts = String(reader.result || '').split(',');
      resolve(parts[1] || '');
    };
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

export function mapDocumentFromApi(doc) {
  const fileType = doc.file_type || doc.type || 'pdf';
  const created = doc.created_at ? new Date(doc.created_at) : null;
  const dateStr = created
    ? created.toLocaleDateString('en-US', { month: 'short', day: '2-digit', year: 'numeric' })
    : 'Recently';
  const activityShort = created
    ? created.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
    : 'Recently';
  return {
    id: doc.id,
    title: doc.title,
    institution: doc.institution,
    year: doc.academic_year || doc.year || '2026-2027',
    class: doc.class_grade || doc.class || 'class-10',
    subject: doc.subject || 'physics',
    timeline: doc.timeline || 'term-1',
    type: fileType,
    size: doc.file_size || doc.size || '1.0 MB',
    date: dateStr,
    activity: `Uploaded • ${activityShort}`,
    owner: doc.owner || 'me',
    section: doc.section || 'Section A',
    role: doc.role || 'students',
    folderId: doc.folder_id || doc.folderId || null,
    vaultSectionId: doc.vault_section_id || undefined,
    isTrash: Boolean(doc.deleted_at),
    deletedAt: doc.deleted_at || null,
    hasStorage: Boolean(doc.storage_key || doc.has_file || doc.file_blob),
    previewType: fileType === 'image' ? 'image-preview' : fileType === 'xlsx' ? 'sheet-preview' : fileType === 'code' ? 'code-preview' : 'pdf-text',
    accessRules: (() => {
      const accessRules = doc.access_rules || doc.accessRules;
      if (!accessRules) return undefined;
      return {
        roles: accessRules.roles || [],
        class_grades: accessRules.class_grades || [],
      };
    })(),
  };
}

export function normalizeUserTypeKey(userType) {
  return String(userType || 'student').trim().toLowerCase().replace(/\s+/g, '_');
}

export function isAdminUser(user) {
  return normalizeUserTypeKey(user?.user_type) === 'admin';
}

export function getEffectiveUserType(user, viewAsType) {
  if (!user) return 'student';
  const actual = normalizeUserTypeKey(user.user_type);
  if (isAdminUser(user) && viewAsType) {
    return normalizeUserTypeKey(viewAsType);
  }
  return actual;
}

export function canWriteWorkspace(user, viewAsType) {
  const role = getEffectiveUserType(user, viewAsType);
  return role === 'admin' || role === 'teacher';
}

export function formatUserTypeLabel(userType) {
  if (!userType) return USER_TYPE_LABELS.student;
  const key = String(userType).trim().toLowerCase().replace(/\s+/g, '_');
  if (USER_TYPE_LABELS[key]) return USER_TYPE_LABELS[key];
  return String(userType).trim();
}

export function sessionFromApiUser(user, fallbackEmail = '', fallbackName = '') {
  const email = (user?.email || fallbackEmail || '').trim();
  if (!email) return null;
  const full_name = (user?.full_name || fallbackName || '').trim();
  const profile_image = user?.profile_image || '';
  const user_type = user?.user_type || 'student';
  return {
    email,
    full_name,
    profile_image,
    user_type,
    class_grade: user?.class_grade || '',
    class_division: user?.class_division || '',
    institution: user?.institution || '',
  };
}

export function userDisplayName(user) {
  if (!user?.email) return 'Account';
  if (user.full_name) return user.full_name;
  return user.email.split('@')[0];
}

export function shouldFallbackFromApi(err) {
  if (err?.name === 'TypeError' || err?.name === 'SyntaxError') return true;
  const msg = err?.message || '';
  return /failed to fetch|API unavailable|not configured/i.test(msg);
}

export function persistUserLocal(user) {
  if (!user?.email) return;
  try {
    localStorage.setItem('eduvault_user', JSON.stringify({
      email: user.email,
      full_name: user.full_name || '',
      profile_image: user.profile_image || '',
      user_type: user.user_type || 'student',
    }));
  } catch {
    /* ignored */
  }
}

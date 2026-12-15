const ALLOWED_USER_TYPES = new Set(['admin', 'teacher', 'student', 'non_teaching_staff']);
const SESSION_TTL_MS = 30 * 60 * 1000;

export function normalizeUserType(value) {
  const key = String(value || '').trim().toLowerCase().replace(/\s+/g, '_');
  return ALLOWED_USER_TYPES.has(key) ? key : null;
}

export function canWriteWorkspace(user) {
  const t = normalizeUserType(user?.user_type);
  return t === 'admin' || t === 'teacher';
}

export function isAdminActor(actor) {
  return normalizeUserType(actor?.user_type) === 'admin';
}

export function bearerToken(request) {
  const auth = request.headers.get('Authorization') || '';
  const m = auth.match(/^Bearer\s+(\S+)/i);
  return m ? m[1] : null;
}

export async function createSession(env, userId) {
  const token = crypto.randomUUID();
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS).toISOString();
  await env.DB.prepare(
    'INSERT INTO sessions (token, user_id, expires_at) VALUES (?, ?, ?)'
  ).bind(token, userId, expiresAt).run();
  return token;
}

export async function revokeSession(env, token) {
  if (!token) return;
  await env.DB.prepare('DELETE FROM sessions WHERE token = ?').bind(token).run();
}

export async function lookupDirectoryUser(env, email) {
  return env.DB.prepare(
    'SELECT email, user_type, institution, class_grade, class_division FROM user_directory WHERE email = ?'
  ).bind(email.toLowerCase()).first();
}

export async function syncUserTypeFromRoster(env, userRow) {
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

export async function getActorFromToken(env, token) {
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
  return syncUserTypeFromRoster(env, user);
}

export async function getActor(request, env) {
  return getActorFromToken(env, bearerToken(request));
}

export async function requireActor(request, env) {
  return getActor(request, env);
}

export async function requireActorFromRequest(request, env) {
  const actor = await getActor(request, env);
  if (actor) return actor;
  const url = new URL(request.url);
  return getActorFromToken(env, url.searchParams.get('access_token') || '');
}

export function viewAsFromRequest(request) {
  const url = new URL(request.url);
  const rawType = request.headers.get('X-View-As') || url.searchParams.get('view_as') || '';
  const type = normalizeUserType(rawType);
  if (!type || type === 'admin') return null;
  const classGrade = String(
    request.headers.get('X-View-As-Class') || url.searchParams.get('view_as_class') || ''
  ).trim();
  return { user_type: type, class_grade: classGrade };
}

export function isAdminImpersonating(request, actor) {
  return normalizeUserType(actor?.user_type) === 'admin' && viewAsFromRequest(request) !== null;
}

export function effectiveActorForAuthz(request, actor) {
  if (!actor) return null;
  if (normalizeUserType(actor.user_type) !== 'admin') return actor;
  const viewAs = viewAsFromRequest(request);
  if (!viewAs) return actor;
  return { ...actor, user_type: viewAs.user_type, class_grade: viewAs.class_grade || actor.class_grade || '' };
}

export function publicUser(row) {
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

export function actorInstitution(actor, requestedId) {
  const inst = (requestedId || actor.institution || '').trim();
  const actorInst = (actor.institution || '').trim();
  if (!inst || !actorInst || inst !== actorInst) return null;
  return inst;
}

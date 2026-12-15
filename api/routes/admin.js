import { jsonResponse } from '../lib/http.js';
import {
  requireActor,
  actorInstitution,
  isAdminActor,
  normalizeUserType,
  lookupDirectoryUser,
} from '../middleware/auth.js';

const VALID_CLASS_GRADES = new Set(Array.from({ length: 12 }, (_, i) => `class-${i + 1}`));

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

export async function handleAdminRoutes(request, env, url, path) {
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

  return null;
}

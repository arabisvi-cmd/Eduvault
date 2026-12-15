import { jsonResponse } from '../lib/http.js';
import { hashPassword } from '../lib/crypto.js';
import {
  bearerToken,
  createSession,
  revokeSession,
  requireActor,
  lookupDirectoryUser,
  syncUserTypeFromRoster,
  normalizeUserType,
  publicUser,
} from '../middleware/auth.js';

export async function handleAuthRoutes(request, env, _url, path) {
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

  return null;
}

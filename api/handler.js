import { jsonResponse } from './lib/http.js';
import { actorMatchesPrincipal } from './middleware/rbac.js';
import { TRASH_RETENTION_DAYS, trashPurgeCutoffIso } from './services/trash.js';
import { handleDocumentRoutes } from './routes/documents.js';
import { handleFolderRoutes } from './routes/folders.js';
import { handleAdminRoutes } from './routes/admin.js';
import { handleAuthRoutes } from './routes/auth.js';

export { TRASH_RETENTION_DAYS, trashPurgeCutoffIso, actorMatchesPrincipal };

const ROUTE_HANDLERS = [
  handleDocumentRoutes,
  handleFolderRoutes,
  handleAdminRoutes,
  handleAuthRoutes,
];

export async function handleApi(request, env) {
  const url = new URL(request.url);
  const path = url.pathname.replace(/^\/api/, '');

  if (request.method === 'OPTIONS') {
    return new Response(null, {
      status: 204,
      headers: {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET, POST, PATCH, PUT, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-View-As, X-View-As-Class',
      },
    });
  }

  if (!env.DB) {
    return jsonResponse({ error: 'D1 database binding (DB) is not configured.' }, 500);
  }

  try {
    for (const handle of ROUTE_HANDLERS) {
      const response = await handle(request, env, url, path);
      if (response) return response;
    }
    return jsonResponse({ error: `Not found: ${path}` }, 404);
  } catch (err) {
    return jsonResponse({ error: err.message || 'Internal Server Error' }, 500);
  }
}

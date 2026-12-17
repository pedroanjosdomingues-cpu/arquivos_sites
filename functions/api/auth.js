import { isAuthorized, jsonResponse } from '../../lib/cf-helpers.js';

export async function onRequestPost({ request, env }) {
  try {
    const body = await request.json().catch(() => ({}));
    if (isAuthorized(request, env, body.senha || '')) {
      return jsonResponse({ ok: true });
    }
    return jsonResponse({ ok: false, error: 'Senha incorreta.' }, 401);
  } catch (err) {
    return jsonResponse({ ok: false, error: err.message }, 500);
  }
}

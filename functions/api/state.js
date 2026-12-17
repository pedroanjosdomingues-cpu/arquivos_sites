import { isAuthorized, jsonResponse, readSiteState, requireR2, writeSiteState } from '../../lib/cf-helpers.js';

export async function onRequestGet({ env }) {
  try {
    const bucket = requireR2(env);
    const state = await readSiteState(bucket);
    return jsonResponse(state);
  } catch (err) {
    return jsonResponse({ error: err.message }, 500);
  }
}

export async function onRequestPost({ request, env }) {
  if (!isAuthorized(request, env)) {
    return jsonResponse({ error: 'Não autorizado. Ative o Modo Noivos novamente.' }, 401);
  }

  try {
    const bucket = requireR2(env);
    const body = await request.json();
    const state = await readSiteState(bucket);

    if (body.textos && typeof body.textos === 'object') {
      Object.assign(state.textos, body.textos);
    }
    if (body.midias && typeof body.midias === 'object') {
      Object.assign(state.midias, body.midias);
    }
    if (body.config && typeof body.config === 'object') {
      Object.assign(state.config, body.config);
    }

    await writeSiteState(bucket, state);
    return jsonResponse({ ok: true, state });
  } catch (err) {
    return jsonResponse({ error: err.message }, 500);
  }
}

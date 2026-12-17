import { isAuthorized, jsonResponse, MURAL_KEY, MURAL_PADRAO, requireR2 } from '../../lib/cf-helpers.js';

async function readMural(bucket) {
  const obj = await bucket.get(MURAL_KEY);
  if (!obj) return MURAL_PADRAO;
  try {
    const arr = await obj.json();
    return Array.isArray(arr) ? arr : MURAL_PADRAO;
  } catch {
    return MURAL_PADRAO;
  }
}

async function writeMural(bucket, recados) {
  await bucket.put(MURAL_KEY, JSON.stringify(recados), {
    httpMetadata: { contentType: 'application/json; charset=utf-8' },
  });
}

export async function onRequestGet({ env }) {
  try {
    const bucket = requireR2(env);
    const recados = await readMural(bucket);
    return jsonResponse({ recados });
  } catch (err) {
    return jsonResponse({ error: err.message }, 500);
  }
}

export async function onRequestPost({ request, env }) {
  try {
    const bucket = requireR2(env);
    const body = await request.json();
    const msg = String(body.msg || '').trim().slice(0, 600);
    const autor = String(body.autor || '').trim().slice(0, 120);
    const tom = String(body.tom || 'tom-verde-salvia').trim().slice(0, 40);

    if (!msg || !autor) {
      return jsonResponse({ error: 'Preencha o recado e sua assinatura.' }, 400);
    }

    const recados = await readMural(bucket);
    const novo = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      msg,
      autor,
      tom,
      criadoEm: new Date().toISOString(),
    };
    recados.unshift(novo);
    await writeMural(bucket, recados);
    return jsonResponse({ ok: true, recado: novo, recados });
  } catch (err) {
    return jsonResponse({ error: err.message }, 500);
  }
}

export async function onRequestDelete({ request, env }) {
  if (!isAuthorized(request, env)) {
    return jsonResponse({ error: 'Não autorizado. Ative o Modo Noivos novamente.' }, 401);
  }

  try {
    const bucket = requireR2(env);
    const body = await request.json().catch(() => ({}));
    const recados = await readMural(bucket);

    let filtrados = recados;
    if (body.id) {
      filtrados = recados.filter(r => r.id !== body.id);
    } else if (typeof body.index === 'number' && body.index >= 0 && body.index < recados.length) {
      filtrados = recados.filter((_, idx) => idx !== body.index);
    }

    await writeMural(bucket, filtrados);
    return jsonResponse({ ok: true, recados: filtrados });
  } catch (err) {
    return jsonResponse({ error: err.message }, 500);
  }
}

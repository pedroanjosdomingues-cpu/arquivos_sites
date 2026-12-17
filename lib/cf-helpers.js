// Helpers compartilhados para as Cloudflare Pages Functions do Site de Casamento

export const STATE_KEY = 'data/site_state.json';
export const MURAL_KEY = 'data/mural.json';

export const CAMPOS_MIDIA_PERMITIDOS = new Set([
  'video_intro_mobile',
  'video_intro_pc',
  'foto_capa_mobile',
  'foto_capa_pc',
  'imagem_monograma',
  'foto_countdown',
  'foto_mural',
  'foto_galeria_1',
  'foto_galeria_2',
  'foto_galeria_3',
  'pdf_convite',
]);

export const MURAL_PADRAO = [
  {
    id: 'padrao-1',
    msg: 'Que a presença de Deus seja o alicerce diário do novo lar de vocês. Com todo amor!',
    autor: 'Tia Ana & Tio Carlos',
    tom: 'tom-verde-salvia',
  },
  {
    id: 'padrao-2',
    msg: 'Contando os dias para celebrar esse amor!',
    autor: 'Mariana e Lucas',
    tom: 'tom-lavanda',
  },
];

export function jsonResponse(data, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      ...extraHeaders,
    },
  });
}

export function getExpectedPassword(env) {
  return (env && env.SENHA_NOIVOS && String(env.SENHA_NOIVOS).trim()) || 'vamocasar';
}

export function isAuthorized(request, env, senhaBody = null) {
  const expected = getExpectedPassword(env);
  const supplied = senhaBody !== null ? String(senhaBody) : String(request.headers.get('X-Admin-Password') || '');
  if (!supplied || supplied.length !== expected.length) return false;
  let diff = 0;
  for (let i = 0; i < expected.length; i++) {
    diff |= expected.charCodeAt(i) ^ supplied.charCodeAt(i);
  }
  return diff === 0;
}

export function requireR2(env) {
  if (!env || !env.CASAMENTO_R2) {
    throw new Error('Bucket R2 (CASAMENTO_R2) não configurado nas variáveis do Cloudflare Pages.');
  }
  return env.CASAMENTO_R2;
}

export async function readSiteState(bucket) {
  const obj = await bucket.get(STATE_KEY);
  if (!obj) {
    return { textos: {}, midias: {}, config: {} };
  }
  try {
    const parsed = await obj.json();
    return {
      textos: parsed.textos || {},
      midias: parsed.midias || {},
      config: parsed.config || {},
    };
  } catch {
    return { textos: {}, midias: {}, config: {} };
  }
}

export async function writeSiteState(bucket, state) {
  await bucket.put(STATE_KEY, JSON.stringify(state), {
    httpMetadata: { contentType: 'application/json; charset=utf-8' },
  });
}

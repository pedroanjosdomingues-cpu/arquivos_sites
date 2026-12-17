import {
  CAMPOS_MIDIA_PERMITIDOS,
  isAuthorized,
  jsonResponse,
  readSiteState,
  requireR2,
  writeSiteState,
} from '../../lib/cf-helpers.js';

function inferExtension(fileName, contentType) {
  const fromName = (fileName || '').split('.').pop()?.toLowerCase().replace(/[^a-z0-9]/g, '');
  if (fromName && fromName.length <= 5) return fromName;
  if (contentType.includes('mp4')) return 'mp4';
  if (contentType.includes('webm')) return 'webm';
  if (contentType.includes('quicktime')) return 'mov';
  if (contentType.includes('png')) return 'png';
  if (contentType.includes('webp')) return 'webp';
  if (contentType.includes('pdf')) return 'pdf';
  return 'jpg';
}

export async function onRequestPost({ request, env }) {
  if (!isAuthorized(request, env)) {
    return jsonResponse({ error: 'Não autorizado. Ative o Modo Noivos novamente.' }, 401);
  }

  try {
    const bucket = requireR2(env);
    const formData = await request.formData();
    const campo = String(formData.get('campo') || '').trim();
    const arquivo = formData.get('arquivo');

    if (!CAMPOS_MIDIA_PERMITIDOS.has(campo)) {
      return jsonResponse({ error: `Campo de mídia inválido: ${campo}` }, 400);
    }
    if (!arquivo || typeof arquivo.arrayBuffer !== 'function') {
      return jsonResponse({ error: 'Nenhum arquivo enviado.' }, 400);
    }

    const contentType = arquivo.type || 'application/octet-stream';
    const isPdfField = campo === 'pdf_convite';
    const isVideoField = campo.startsWith('video_');

    if (isPdfField && !contentType.includes('pdf')) {
      return jsonResponse({ error: 'Envie um arquivo PDF válido.' }, 400);
    }
    if (isVideoField && !contentType.startsWith('video/')) {
      return jsonResponse({ error: 'Envie um arquivo de vídeo (MP4 recomendado).' }, 400);
    }
    if (!isPdfField && !isVideoField && !contentType.startsWith('image/')) {
      return jsonResponse({ error: 'Envie um arquivo de imagem válido (JPG, PNG ou WebP).' }, 400);
    }

    const ext = inferExtension(arquivo.name, contentType);
    const key = `media/${campo}-${Date.now()}.${ext}`;
    const bytes = await arquivo.arrayBuffer();

    await bucket.put(key, bytes, {
      httpMetadata: {
        contentType,
        cacheControl: 'public, max-age=31536000, immutable',
      },
    });

    const state = await readSiteState(bucket);
    const prevUrl = state.midias[campo];
    const publicUrl = `/api/media/${key}`;
    state.midias[campo] = publicUrl;
    await writeSiteState(bucket, state);

    // Limpa arquivo antigo no R2 para evitar acúmulo de arquivos órfãos
    if (typeof prevUrl === 'string' && prevUrl.startsWith('/api/media/media/')) {
      const oldKey = prevUrl.replace(/^\/api\/media\//, '');
      if (oldKey !== key) {
        try {
          await bucket.delete(oldKey);
        } catch {
          // Ignora falha de limpeza não-crítica
        }
      }
    }

    return jsonResponse({ ok: true, campo, url: publicUrl, size: bytes.byteLength });
  } catch (err) {
    return jsonResponse({ error: err.message }, 500);
  }
}

import { requireR2 } from '../../../lib/cf-helpers.js';

function parseRange(rangeHeader, size) {
  if (!rangeHeader || !rangeHeader.startsWith('bytes=')) return null;
  const part = rangeHeader.replace(/^bytes=/, '').split(',')[0].trim();
  const [startStr, endStr] = part.split('-');
  let start = startStr === '' ? size - Number(endStr) : Number(startStr);
  let end = endStr === '' ? size - 1 : Number(endStr);

  if (Number.isNaN(start) || Number.isNaN(end) || start < 0 || end >= size || start > end) {
    return { invalid: true };
  }
  return { offset: start, length: end - start + 1, start, end };
}

async function handleMediaRequest(context, isHead = false) {
  try {
    const bucket = requireR2(context.env);
    const parts = context.params.path;
    const key = Array.isArray(parts) ? parts.join('/') : String(parts || '');
    if (!key || !key.startsWith('media/')) {
      return new Response('Arquivo não encontrado.', { status: 404 });
    }

    const headObj = await bucket.head(key);
    if (!headObj) {
      return new Response('Arquivo não encontrado.', { status: 404 });
    }

    const size = headObj.size;
    const contentType = headObj.httpMetadata?.contentType || 'application/octet-stream';
    const rangeHeader = context.request.headers.get('Range');
    const parsedRange = parseRange(rangeHeader, size);

    const headers = new Headers();
    headers.set('Content-Type', contentType);
    headers.set('Accept-Ranges', 'bytes');
    headers.set('Cache-Control', headObj.httpMetadata?.cacheControl || 'public, max-age=31536000, immutable');
    headers.set('ETag', headObj.httpEtag);

    if (parsedRange && parsedRange.invalid) {
      headers.set('Content-Range', `bytes */${size}`);
      return new Response(null, { status: 416, headers });
    }

    if (parsedRange) {
      headers.set('Content-Range', `bytes ${parsedRange.start}-${parsedRange.end}/${size}`);
      headers.set('Content-Length', String(parsedRange.length));
      if (isHead) {
        return new Response(null, { status: 206, headers });
      }
      const obj = await bucket.get(key, {
        range: { offset: parsedRange.offset, length: parsedRange.length },
      });
      if (!obj) return new Response('Arquivo não encontrado.', { status: 404 });
      return new Response(obj.body, { status: 206, headers });
    }

    headers.set('Content-Length', String(size));
    if (isHead) {
      return new Response(null, { status: 200, headers });
    }

    const obj = await bucket.get(key);
    if (!obj) return new Response('Arquivo não encontrado.', { status: 404 });
    return new Response(obj.body, { status: 200, headers });
  } catch (err) {
    return new Response(`Erro ao servir mídia: ${err.message}`, { status: 500 });
  }
}

export async function onRequestGet(context) {
  return handleMediaRequest(context, false);
}

export async function onRequestHead(context) {
  return handleMediaRequest(context, true);
}

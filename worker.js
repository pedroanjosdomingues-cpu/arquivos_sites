import { onRequestPost as authPost } from './functions/api/auth.js';
import { onRequestGet as stateGet, onRequestPost as statePost } from './functions/api/state.js';
import { onRequestPost as uploadPost } from './functions/api/upload.js';
import {
  onRequestGet as muralGet,
  onRequestPost as muralPost,
  onRequestDelete as muralDelete,
} from './functions/api/mural.js';
import {
  onRequestGet as mediaGet,
  onRequestHead as mediaHead,
} from './functions/api/media/[[path]].js';

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const path = url.pathname;
    const method = request.method.toUpperCase();

    if (path === '/api/auth' && method === 'POST') {
      return authPost({ request, env, ctx });
    }

    if (path === '/api/state') {
      if (method === 'GET') return stateGet({ request, env, ctx });
      if (method === 'POST') return statePost({ request, env, ctx });
    }

    if (path === '/api/upload' && method === 'POST') {
      return uploadPost({ request, env, ctx });
    }

    if (path === '/api/mural') {
      if (method === 'GET') return muralGet({ request, env, ctx });
      if (method === 'POST') return muralPost({ request, env, ctx });
      if (method === 'DELETE') return muralDelete({ request, env, ctx });
    }

    if (path.startsWith('/api/media/')) {
      const rawKey = decodeURIComponent(path.slice('/api/media/'.length));
      const params = { path: rawKey.split('/').filter(Boolean) };
      if (method === 'GET') return mediaGet({ request, env, ctx, params });
      if (method === 'HEAD') return mediaHead({ request, env, ctx, params });
    }

    if (env.ASSETS) {
      return env.ASSETS.fetch(request);
    }

    return new Response('Not found', { status: 404 });
  },
};

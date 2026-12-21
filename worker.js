import {
  onRequestPost as extractPost,
  onRequestOptions as extractOptions,
} from './functions/api/extract.js';
import { onRequestGet as imgProxyGet } from './functions/api/img-proxy.js';

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const context = { request, env, ctx };

    if (url.pathname === '/api/extract') {
      if (request.method === 'OPTIONS') return extractOptions(context);
      if (request.method === 'POST') return extractPost(context);
      return new Response(JSON.stringify({ error: { message: 'Method not allowed' } }), {
        status: 405,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    if (url.pathname === '/api/img-proxy') {
      if (request.method === 'GET') return imgProxyGet(context);
      return new Response('Method not allowed', { status: 405 });
    }

    return env.ASSETS.fetch(request);
  },
};

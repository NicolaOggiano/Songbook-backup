// Piccolo servizio di accesso per Songbook (Cloudflare Pages).
// Tiene al sicuro la chiave segreta di Google e permette un accesso che dura mesi.
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
    if (url.pathname === '/api/config') return json({ client_id: env.GOOGLE_CLIENT_ID || '' });
    if (url.pathname === '/api/token' || url.pathname === '/api/refresh') {
      const origin = request.headers.get('Origin');
      if (request.method !== 'POST' || (origin && origin !== url.origin)) return json({ error: 'non consentito' }, 403);
      if (!env.GOOGLE_CLIENT_ID || !env.GOOGLE_CLIENT_SECRET) return json({ error: 'configurazione mancante' }, 500);
      const b = await request.json().catch(() => ({}));
      const body = new URLSearchParams({ client_id: env.GOOGLE_CLIENT_ID, client_secret: env.GOOGLE_CLIENT_SECRET });
      if (url.pathname === '/api/token') {
        body.set('grant_type', 'authorization_code');
        body.set('code', b.code || ''); body.set('code_verifier', b.verifier || ''); body.set('redirect_uri', b.redirect_uri || '');
      } else {
        body.set('grant_type', 'refresh_token'); body.set('refresh_token', b.refresh_token || '');
      }
      const r = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body });
      return new Response(await r.text(), { status: r.status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
    }
    return env.ASSETS.fetch(request);
  }
};

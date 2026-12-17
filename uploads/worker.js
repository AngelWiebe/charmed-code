const origins = ['https://charmedcode.ca', 'https://www.charmedcode.ca']
const types = new Set(['stl', '3mf', 'obj', 'step', 'stp', 'jpg', 'jpeg', 'png'])

export default {
  async fetch(request, env) {
    const url = new URL(request.url)
    const origin = request.headers.get('Origin')
    const local = env.EMULATOR === 'true' && ['127.0.0.1', 'localhost'].includes(url.hostname)
    const allowed = local ? /^http:\/\/(127\.0\.0\.1|localhost):\d+$/.test(origin) : origins.includes(origin)
    if (url.pathname !== '/upload' || !allowed) return new Response(null, { status: 403 })

    const headers = {
      'Access-Control-Allow-Origin': origin,
      'Access-Control-Allow-Methods': 'POST',
      'Access-Control-Allow-Headers': 'Content-Type, X-File-Type, X-Turnstile-Token',
      'Cache-Control': 'no-store',
      'Vary': 'Origin',
    }
    const fail = status => new Response(null, { status, headers })
    if (request.method === 'OPTIONS') return fail(204)
    if (request.method !== 'POST') return fail(405)
    const extension = request.headers.get('X-File-Type')
    const size = Number(request.headers.get('Content-Length'))
    if (!types.has(extension)) return fail(415)
    if (!request.body || !Number.isSafeInteger(size) || size <= 0 || size > 25_000_000) return fail(413)

    if (!local) {
      const token = request.headers.get('X-Turnstile-Token')
      if (!env.TURNSTILE_SECRET || !token) return fail(403)
      const check = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
        method: 'POST',
        body: new URLSearchParams({ secret: env.TURNSTILE_SECRET, response: token }),
      })
      const result = await check.json()
      if (!result.success || result.hostname !== new URL(origin).hostname || result.action !== 'print_upload') {
        return fail(403)
      }
    }

    // Store opaque data only. No public read route or customer names in storage keys.
    const key = 'quotes/' + crypto.randomUUID() + '.' + extension
    await env.FILES.put(key, request.body, {
      httpMetadata: { contentType: 'application/octet-stream', contentDisposition: 'attachment' },
    })
    return Response.json({ key }, { headers })
  },
}

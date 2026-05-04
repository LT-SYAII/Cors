export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url)
    const target = url.searchParams.get("url")
    const cf = request.cf || {}

    // 🔥 helper logging
    const log = (data) => {
      console.log(JSON.stringify({
        time: new Date().toISOString(),
        ...data
      }))
    }

    // 🔥 ambil total request
    let total = parseInt(await env.COUNTER.get("total") || "0")

    // increment
    total++
    await env.COUNTER.put("total", total.toString())

    // 🔹 MODE PROXY
    if (target) {
      let targetUrl

      try {
        targetUrl = new URL(target)
      } catch {
        return new Response("url tidak valid", { status: 400 })
      }

      let body = null
      if (request.method !== "GET" && request.method !== "HEAD") {
        body = await request.text()
      }

      const res = await fetch(targetUrl.toString(), {
        method: request.method,
        headers: request.headers,
        body
      })

      log({
        type: "proxy",
        target: targetUrl.toString(),
        method: request.method,
        status: res.status,
        total_request: total,
        user_ip: request.headers.get("cf-connecting-ip"),
        colo: cf.colo
      })

      return new Response(res.body, {
        status: res.status,
        headers: {
          ...Object.fromEntries(res.headers),
          "x-total-request": total.toString()
        }
      })
    }

    // 🔹 MODE INFO
    const info = {
      message: "Cloudflare Worker aktif (PRO MODE)",
      usage: "?url=https://target.com",

      stats: {
        total_request: total
      },

      connection: {
        colo: cf.colo,
        country: cf.country,
        city: cf.city,
        tls: cf.tlsVersion,
        http: cf.httpProtocol
      },

      request: {
        ip: request.headers.get("cf-connecting-ip"),
        ua: request.headers.get("user-agent"),
        method: request.method
      }
    }

    log({
      type: "info",
      total_request: total,
      ip: info.request.ip,
      colo: cf.colo
    })

    return new Response(JSON.stringify(info, null, 2), {
      headers: {
        "content-type": "application/json",
        "Access-Control-Allow-Origin": "*"
      }
    })
  }
}
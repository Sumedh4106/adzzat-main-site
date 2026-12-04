/**
 * PostHog reverse proxy (EU region).
 *
 * Why this exists: ad-blockers like uBlock Origin / EasyList drop
 * requests to known analytics domains, silently losing 10-25% of
 * events. Routing them through this same-origin path on adzzat.com
 * recovers that traffic.
 *
 * Route is wired at api/proxy/function.json as `ingest/{*restOfPath}`
 * so any URL under https://adzzat.com/api/ingest/<anything> lands
 * here and gets forwarded.
 *
 * Path routing:
 *   /ingest/static/<x> -> https://eu-assets.i.posthog.com/static/<x>
 *                         (the bundled JS the SDK loads)
 *   /ingest/<x>        -> https://eu.i.posthog.com/<x>
 *                         (events / decide / etc.)
 *
 * Why two upstreams: PostHog serves the JS bundle from the assets
 * subdomain and the events API from the i.posthog.com host. Without
 * splitting on `static/`, the bundle requests would 404 against the
 * events host.
 *
 * Azure SWA sets `staticwebapp.config.json` route prefix to /api, so
 * the public URL becomes /api/ingest/<...> which is what the PostHog
 * client points at via `api_host: '/api/ingest'`.
 */

const POSTHOG_EVENTS = "https://eu.i.posthog.com";
const POSTHOG_ASSETS = "https://eu-assets.i.posthog.com";

const HOP_BY_HOP_REQUEST_HEADERS = new Set([
  "host",
  "connection",
  "content-length",
  "transfer-encoding",
  "x-forwarded-for",
  "x-forwarded-host",
  "x-forwarded-proto",
  "disguised-host",
  // Defense-in-depth: never forward credentials to the analytics
  // upstream. The PostHog SDK doesn't send any of these, but a same-
  // origin Service Worker or fetch interceptor injecting an
  // Authorization header (e.g. our own JWT) would otherwise leak it
  // to a third party. localStorage-stored tokens are safe today, but
  // architecture should not rely on that staying true.
  "authorization",
  "cookie",
  "set-cookie",
]);

// Cap the request body to prevent quota abuse on the SWA function.
// The PostHog SDK batches up to ~100 events per request and each event
// is small JSON; 512 KB is ~10× the largest legitimate batch we'd ever
// see. The proxy is publicly accessible at authLevel: anonymous, so
// without this cap a single attacker could exhaust the function quota
// just by POSTing 50 MB to /api/ingest/e/.
const MAX_BODY_BYTES = 512 * 1024;

const STRIPPED_RESPONSE_HEADERS = new Set([
  "content-length",
  "content-encoding", // fetch already decoded the body
  "transfer-encoding",
  "connection",
]);

module.exports = async function (context, req) {
  const restOfPath = (context.bindingData && context.bindingData.restOfPath) || "";
  const queryString = req.url && req.url.includes("?")
    ? "?" + req.url.split("?").slice(1).join("?")
    : "";

  // Static assets live on a different upstream host.
  const upstreamBase = restOfPath.startsWith("static/")
    ? POSTHOG_ASSETS
    : POSTHOG_EVENTS;
  const upstreamUrl = `${upstreamBase}/${restOfPath}${queryString}`;

  const forwardedHeaders = {};
  for (const [name, value] of Object.entries(req.headers || {})) {
    if (!HOP_BY_HOP_REQUEST_HEADERS.has(name.toLowerCase())) {
      forwardedHeaders[name] = value;
    }
  }
  // Re-set Host explicitly so the upstream's TLS / vhost routing works.
  forwardedHeaders.host = new URL(upstreamBase).host;

  const init = {
    method: req.method,
    headers: forwardedHeaders,
    redirect: "manual",
  };

  if (req.method !== "GET" && req.method !== "HEAD") {
    // Azure SWA gives us either a parsed object (when content-type is
    // JSON), a string, or undefined. Normalize back to a sendable body.
    let body;
    if (req.rawBody !== undefined) {
      body = req.rawBody;
    } else if (req.body !== undefined) {
      body =
        typeof req.body === "string" ? req.body : JSON.stringify(req.body);
    }

    // Enforce body cap. Buffer.byteLength handles strings (UTF-8) and
    // Buffer/typed-array inputs uniformly.
    if (body !== undefined) {
      const size = Buffer.byteLength(body);
      if (size > MAX_BODY_BYTES) {
        context.log.warn(
          `[posthog-proxy] rejecting oversized body: ${size} bytes > ${MAX_BODY_BYTES}`,
        );
        context.res = {
          status: 413,
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ error: "payload_too_large" }),
        };
        return;
      }
      init.body = body;
    }
  }

  let upstreamResponse;
  try {
    upstreamResponse = await fetch(upstreamUrl, init);
  } catch (err) {
    context.log.error(`[posthog-proxy] upstream fetch failed for ${upstreamUrl}: ${err.message}`);
    context.res = {
      status: 502,
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        error: "posthog_proxy_upstream_failed",
        message: err.message,
      }),
    };
    return;
  }

  const contentType = upstreamResponse.headers.get("content-type") || "";
  const isText = /^(text\/|application\/(?:json|javascript|xml|x-javascript))/i.test(
    contentType,
  );

  const responseBody = isText
    ? await upstreamResponse.text()
    : Buffer.from(await upstreamResponse.arrayBuffer());

  const responseHeaders = {};
  upstreamResponse.headers.forEach((value, key) => {
    if (!STRIPPED_RESPONSE_HEADERS.has(key.toLowerCase())) {
      responseHeaders[key] = value;
    }
  });

  context.res = {
    status: upstreamResponse.status,
    headers: responseHeaders,
    body: responseBody,
    isRaw: !isText,
  };
};

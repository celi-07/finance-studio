import handler from "vinext/server/fetch-handler";
import { configuredCloud } from "../app/lib/ledger-cloud-config";
import { handleDemoAssistant } from "../app/lib/ai-demo-server";
import { handleAssistant } from "../app/lib/ai-server";
import { handlePrices } from "../app/lib/price-server";

function documentPolicy(env: Cloudflare.Env) {
  const random = crypto.getRandomValues(new Uint8Array(16));
  const nonce = btoa(String.fromCharCode(...random));
  let projectOrigin = "";
  let googleSignIn = false;
  try {
    const cloud = configuredCloud(env);
    if (cloud) {
      projectOrigin = ` ${new URL(cloud.url).origin}`;
    }
    googleSignIn = Boolean(cloud?.googleClientId);
  } catch {
    // Invalid configuration renders the connection screen with same-origin access only.
  }

  const policy = [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}'${googleSignIn ? " https://accounts.google.com/gsi/client" : ""}`,
    `style-src 'self' 'unsafe-inline'${googleSignIn ? " https://accounts.google.com/gsi/style" : ""}`,
    "img-src 'self' data:",
    `connect-src 'self'${projectOrigin}${googleSignIn ? " https://accounts.google.com/gsi/" : ""}`,
    googleSignIn ? "frame-src https://accounts.google.com/gsi/" : "frame-src 'self'",
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join("; ");

  return { policy, googleSignIn };
}

const worker = {
  async fetch(request: Request, env: Cloudflare.Env, ctx: ExecutionContext) {
    const pathname = new URL(request.url).pathname;
    if (pathname === "/api/assistant") {
      return handleAssistant(request, env);
    }
    if (pathname === "/api/ai-demo") {
      return handleDemoAssistant(request, env);
    }
    if (pathname === "/api/prices") {
      return handlePrices(request, env);
    }
    // Ledger writes go directly to Supabase after the user reviews a preview.
    if (request.method !== "GET" && request.method !== "HEAD") {
      return new Response(null, { status: 405, headers: { Allow: "GET, HEAD" } });
    }
    if (/^\/(?:_next|_vinext)\/image\/?$/.test(pathname)) {
      return new Response(null, { status: 404 });
    }

    if (import.meta.env.DEV) {
      return handler.fetch(request, env, ctx);
    }

    // Vinext uses the request policy to apply the nonce to its hydration scripts.
    const { policy, googleSignIn } = documentPolicy(env);
    const requestHeaders = new Headers(request.headers);
    requestHeaders.set("Content-Security-Policy", policy);
    requestHeaders.delete("Content-Security-Policy-Report-Only");
    const scopedRequest = new Request(request, { headers: requestHeaders });
    const response = await handler.fetch(scopedRequest, env, ctx);
    if (!response.headers.get("Content-Type")?.startsWith("text/html")) {
      return response;
    }

    const headers = new Headers(response.headers);
    headers.set("Content-Security-Policy", policy);
    headers.set("Referrer-Policy", googleSignIn ? "strict-origin" : "no-referrer");
    headers.set("X-Content-Type-Options", "nosniff");
    headers.set("X-Frame-Options", "DENY");
    headers.set("Cross-Origin-Opener-Policy", "same-origin-allow-popups");
    headers.set("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
    headers.set("Cache-Control", "private, no-store");
    return new Response(response.body, {
      status: response.status,
      statusText: response.statusText,
      headers,
    });
  },
};

export default worker;

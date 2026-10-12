import "./lib/error-capture";

import { consumeLastCapturedError } from "./lib/error-capture";
import { renderErrorPage } from "./lib/error-page";

type ServerEntry = {
  fetch: (request: Request, env: unknown, ctx: unknown) => Promise<Response> | Response;
};

let serverEntryPromise: Promise<ServerEntry> | undefined;

async function getServerEntry(): Promise<ServerEntry> {
  if (!serverEntryPromise) {
    serverEntryPromise = import("@tanstack/react-start/server-entry").then(
      (m) => (m.default ?? m) as ServerEntry,
    );
  }
  return serverEntryPromise;
}

// h3 swallows in-handler throws into a normal 500 Response with body
// {"unhandled":true,"message":"HTTPError"} — try/catch alone never fires for those.
async function normalizeCatastrophicSsrResponse(response: Response): Promise<Response> {
  if (response.status < 500) return response;
  const contentType = response.headers.get("content-type") ?? "";
  if (!contentType.includes("application/json")) return response;

  const body = await response.clone().text();
  if (!isH3SwallowedErrorBody(body)) return response;

  console.error(consumeLastCapturedError() ?? new Error(`h3 swallowed SSR error: ${body}`));
  return new Response(renderErrorPage(), {
    status: 500,
    headers: { "content-type": "text/html; charset=utf-8" },
  });
}

function isH3SwallowedErrorBody(body: string): boolean {
  try {
    const payload = JSON.parse(body) as { unhandled?: unknown; message?: unknown };
    return payload.unhandled === true && payload.message === "HTTPError";
  } catch {
    return false;
  }
}

// Hosts like Vercel only expose dashboard settings at runtime (the .env file is
// read at build time). The public Supabase URL and publishable key are baked
// into the build as VITE_* values, so reuse them when the server-side names are
// not configured. Private keys (service role) are never derived this way.
function ensurePublicServerEnv() {
  if (typeof process === "undefined" || !process.env) return;
  const env = process.env;
  if (!env['SUPABASE_URL'] && import.meta.env['VITE_SUPABASE_URL']) {
    env['SUPABASE_URL'] = import.meta.env['VITE_SUPABASE_URL'];
  }
  if (!env['SUPABASE_PUBLISHABLE_KEY'] && import.meta.env['VITE_SUPABASE_PUBLISHABLE_KEY']) {
    env['SUPABASE_PUBLISHABLE_KEY'] = import.meta.env['VITE_SUPABASE_PUBLISHABLE_KEY'];
  }
}

export default {
  async fetch(request: Request, env: unknown, ctx: unknown) {
    try {
      ensurePublicServerEnv();
      const handler = await getServerEntry();
      const response = await handler.fetch(request, env, ctx);
      return await normalizeCatastrophicSsrResponse(response);
    } catch (error) {
      console.error(error);
      return new Response(renderErrorPage(), {
        status: 500,
        headers: { "content-type": "text/html; charset=utf-8" },
      });
    }
  },
};

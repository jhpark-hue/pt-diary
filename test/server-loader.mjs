/**
 * ESM loader for server-side integration tests.
 *
 * Intercepts module imports that would require live infrastructure
 * (OpenAI API, PostgreSQL, JWT secrets) and redirects them to lightweight
 * mocks so the route handler can be exercised in a plain Node.js environment.
 *
 * Usage (with tsx for TypeScript support):
 *   node --import tsx/esm --import ./test/server-loader-register.mjs --test <file>
 */
import { pathToFileURL } from "node:url";

const mockDir = new URL("./mocks/", import.meta.url);

export async function resolve(specifier, context, nextResolve) {
  // Bare `openai` package → inline mock
  if (specifier === "openai") {
    return {
      shortCircuit: true,
      url: new URL("openai.mjs", mockDir).href,
    };
  }

  // Resolve first so we get the canonical file URL
  let resolved;
  try {
    resolved = await nextResolve(specifier, context);
  } catch {
    return nextResolve(specifier, context);
  }

  const url = resolved.url;

  // server/db  → stub pool (avoids needing a real Postgres connection)
  if (/\/server\/db\.[jt]s($|\?)/.test(url)) {
    return { shortCircuit: true, url: new URL("server-db.mjs", mockDir).href };
  }

  // server/storage → stub storage object
  if (/\/server\/storage\.[jt]s($|\?)/.test(url)) {
    return {
      shortCircuit: true,
      url: new URL("server-storage.mjs", mockDir).href,
    };
  }

  // server/jwt → stub auth helpers
  if (/\/server\/jwt\.[jt]s($|\?)/.test(url)) {
    return {
      shortCircuit: true,
      url: new URL("server-jwt.mjs", mockDir).href,
    };
  }

  return resolved;
}

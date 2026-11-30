/**
 * Custom ESM loader that redirects `react-native` to a lightweight mock so
 * that lib/location.ts can be imported in a plain Node.js test environment.
 */
import { pathToFileURL } from 'node:url';

export async function resolve(specifier, context, nextResolve) {
  if (specifier === 'react-native') {
    const mock = new URL('./mocks/react-native.mjs', import.meta.url);
    return { shortCircuit: true, url: mock.href };
  }
  return nextResolve(specifier, context);
}

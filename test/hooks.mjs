/**
 * Preload with --import to register the module-resolution hook that mocks
 * react-native before any test module loads lib/location.ts.
 */
import { register } from 'node:module';
import { pathToFileURL } from 'node:url';

register('./loader.mjs', pathToFileURL('./test/'));

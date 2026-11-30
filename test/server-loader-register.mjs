/**
 * Preload hook: registers server-loader.mjs with the Node.js module system
 * before any test file is imported.
 *
 * Pass with --import to node:
 *   node --import tsx/esm --import ./test/server-loader-register.mjs --test <file>
 */
import { register } from "node:module";
import { pathToFileURL } from "node:url";

register("./server-loader.mjs", pathToFileURL("./test/"));

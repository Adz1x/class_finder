import { resolve } from "node:path";

/**
 * The frozen dataset the end-to-end tests run against. The web server is
 * pointed at it, and the specs read their expected values from it.
 */
export const FIXTURE_DATA_DIR = resolve(__dirname, "..", "fixtures", "data");

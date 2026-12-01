import { join, resolve } from "node:path";

/**
 * The folder the dataset is read from: the committed `data/`, unless
 * `CLASS_FINDER_DATA_DIR` names another one. Only the end-to-end tests set it,
 * to read a frozen copy that a data refresh cannot change. It has to be set
 * for `next build` as well as `next start`, because pages are prerendered from
 * the data. Server only.
 */
export function dataDir(): string {
  const override = process.env.CLASS_FINDER_DATA_DIR;
  // The default stays a literal path so that the build's file tracing still
  // ships data/ with the server functions. next.config.ts keeps the test
  // fixtures, which have the same file names, out of that trace.
  return override
    ? resolve(/* turbopackIgnore: true */ override)
    : join(process.cwd(), "data");
}

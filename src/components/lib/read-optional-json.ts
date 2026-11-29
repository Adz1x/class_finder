import { readFileSync } from "node:fs";

/**
 * Reads a JSON file that a campus may not have. Only a missing file is
 * null; an unreadable or malformed one throws, so published data is never
 * silently dropped. Server only.
 */
export function readOptionalJson<T>(path: string): T | null {
  try {
    return JSON.parse(readFileSync(path, "utf-8")) as T;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw error;
  }
}

import fs from "node:fs";
import path from "node:path";

/**
 * Screenshots are owner-supplied and may be absent in a fresh checkout. Detect
 * them on the server so the UI can render its placeholder frame without asking
 * the browser for a file that is not there (which would log a 404).
 *
 * Server components only. Re-run the build after dropping in new PNGs.
 */
export function getAvailableScreenshotFiles(): Set<string> {
  try {
    const directory = path.join(process.cwd(), "public", "screenshots");
    return new Set(
      fs
        .readdirSync(directory, { withFileTypes: true })
        .filter((entry) => entry.isFile() && /\.(png|jpe?g|webp)$/i.test(entry.name))
        .map((entry) => entry.name)
    );
  } catch {
    return new Set();
  }
}

export function screenshotIsAvailable(
  filename: string,
  files: Set<string> = getAvailableScreenshotFiles()
): boolean {
  return files.has(filename);
}

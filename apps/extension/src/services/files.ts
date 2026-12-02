/** Saves text as a file through the browser's normal download flow. */
export function downloadText(filename: string, text: string, type: string): void {
  const url = URL.createObjectURL(new Blob([text], { type: `${type};charset=utf-8` }));
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  // Give the download time to start before releasing the blob.
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

const MAX_IMPORT_BYTES = 25 * 1024 * 1024;

/** Reads an imported file as text, refusing anything unreasonably large. */
export async function readTextFile(file: File): Promise<string> {
  if (file.size > MAX_IMPORT_BYTES) {
    throw new Error("This file is larger than 25 MB, which is too big for a list of tabs.");
  }
  return file.text();
}

/** "2026-12-02" in local time, for file names. */
export function fileDate(date = new Date()): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function pad(value: number): string {
  return String(value).padStart(2, "0");
}

/// <reference types="astro/client" />

// The File System Access API's save picker, where the browser has it
// (Chromium). Used to stream a large ZIP straight to disk.
interface SaveFilePickerOptions {
  suggestedName?: string;
  types?: { description?: string; accept: Record<string, string[]> }[];
}

interface Window {
  showSaveFilePicker?: (options?: SaveFilePickerOptions) => Promise<FileSystemFileHandle>;
}

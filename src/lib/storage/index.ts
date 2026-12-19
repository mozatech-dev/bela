/**
 * BELA — singleton object storage berdasarkan konfigurasi (local default).
 */

import { getConfig } from "../config";
import { createLocalStorage } from "./local-storage";
import type { ObjectStorage } from "./storage";

let singleton: ObjectStorage | null = null;

export function getStorage(): ObjectStorage {
  if (singleton) return singleton;
  const config = getConfig();
  singleton = createLocalStorage(config.storageDir);
  return singleton;
}

export function resetStorageForTests(): void {
  singleton = null;
}

export { createLocalStorage };
export type { LocalStorage } from "./local-storage";
export type { ObjectStorage, PutObjectResult } from "./storage";
export { InvalidStorageKeyError } from "./local-storage";

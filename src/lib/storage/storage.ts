/**
 * BELA — antarmuka object storage privat (lokal default; adapter S3 menyusul).
 * Kunci mengikuti konvensi:
 *   incidents/{id}/evidence/{evidenceId}
 *   incidents/{id}/documents/{documentId}-{DRAFT|FINAL}.pdf
 *   incidents/{id}/followups/{followupId}.ics
 */

export interface PutObjectResult {
  key: string;
  size: number;
  sha256: string;
}

export interface ObjectStorage {
  put(
    key: string,
    data: Buffer | Uint8Array | string,
    contentType?: string,
  ): Promise<PutObjectResult>;
  get(key: string): Promise<Buffer | null>;
  delete(key: string): Promise<void>;
  list(prefix?: string): Promise<string[]>;
  deletePrefix(prefix: string): Promise<void>;
  /** Pemeriksaan readiness: storage dapat ditulis (probe kecil lalu dihapus). */
  checkWritable?(): Promise<void>;
}

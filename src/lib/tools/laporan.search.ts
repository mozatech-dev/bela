/**
 * BELA — tool `laporan.search`.
 *
 * Mencari riwayat laporan sintetis (rekening exact digit / telepon
 * ternormalisasi) lewat `repo.searchLaporan`. Tidak pernah melempar untuk
 * hasil kosong; kegagalan repository -> ToolError `unavailable`.
 */

import { z } from "zod";

import type {
  LaporanSearchInput,
  LaporanSearchOutput,
} from "../contracts/tools";
import { ToolError } from "./errors";
import type { ToolImpl } from "./tool";

export const LAPORAN_DISCLAIMER =
  "Temuan adalah indikasi untuk membantu pemeriksaan, bukan putusan hukum; basis data demo sintetis berlabel.";

const inputSchema = z.object({
  accounts: z
    .array(
      z.object({
        bank: z.string().optional(),
        accountNumber: z.string().min(1),
      }),
    )
    .optional(),
  phones: z.array(z.string().min(1)).optional(),
});

export const laporanSearchTool: ToolImpl<
  LaporanSearchInput,
  LaporanSearchOutput
> = {
  id: "laporan.search",
  description:
    "Cari riwayat laporan sintetis untuk rekening atau telepon tujuan.",
  status: "implemented",
  cacheable: false,
  liveCapable: false,
  autoFallback: false,
  inputSchema,
  async run(input, ctx) {
    const checkedAt = ctx.now().toISOString();
    try {
      const matches = await ctx.repo.searchLaporan({
        accounts: input.accounts ?? [],
        phones: input.phones ?? [],
      });
      return {
        checkedAt,
        matches,
        disclaimer: LAPORAN_DISCLAIMER,
      };
    } catch (err) {
      throw new ToolError(
        "unavailable",
        "Basis data laporan demo tidak tersedia; hasil pencarian tidak dapat dipastikan kosong.",
        { retryable: true, cause: err },
      );
    }
  },
};

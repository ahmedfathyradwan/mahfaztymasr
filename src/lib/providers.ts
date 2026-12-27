import { BUILT_IN_PROVIDERS } from "@/lib/constants";
import { WalletProvider } from "@/models";

let seeded = false;

export async function ensureSystemProviders(): Promise<void> {
  if (seeded) return;

  for (const p of BUILT_IN_PROVIDERS) {
    await WalletProvider.updateOne(
      { shopId: null, code: p.code },
      {
        $setOnInsert: {
          shopId: null,
          code: p.code,
          nameAr: p.nameAr,
          nameEn: p.nameEn,
          color: p.color,
          secondaryColor: p.secondaryColor,
          isSystem: true,
          isActive: true,
          defaultMonthlyLimitPiastres: p.defaultMonthlyLimitPiastres,
        },
      },
      { upsert: true }
    );
  }

  seeded = true;
}

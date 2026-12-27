import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import { BUILT_IN_PROVIDERS } from "../src/lib/constants";
import {
  CashLedger,
  CommissionRule,
  Shop,
  Subscription,
  User,
  Wallet,
  WalletCycle,
  WalletProvider,
} from "../src/models";
import { getMonthKey, getDateKey } from "../src/lib/utils";

async function runSeed() {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    throw new Error("Please set MONGODB_URI in your environment or .env.local");
  }

  await mongoose.connect(uri);
  console.log("Connected to MongoDB");

  // 1. Seed built-in wallet providers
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
  console.log("Built-in wallet providers ensured.");

  // 2. Seed initial Super Admin
  const adminName = process.env.SEED_ADMIN_NAME || "مدير النظام";
  const adminUsername = (process.env.SEED_ADMIN_USERNAME || "admin").toLowerCase();
  const adminPassword = process.env.SEED_ADMIN_PASSWORD || "ChangeMe123!";

  const existingAdmin = await User.findOne({ username: adminUsername });
  if (!existingAdmin) {
    const passwordHash = await bcrypt.hash(adminPassword, 10);
    await User.create({
      name: adminName,
      username: adminUsername,
      passwordHash,
      role: "super_admin",
      shopId: null,
      isActive: true,
    });
    console.log(`Super Admin created: username="${adminUsername}"`);
  } else {
    console.log(`Super Admin already exists: username="${adminUsername}"`);
  }

  // 3. Optional demo shop
  if (process.env.SEED_DEMO_SHOP === "true") {
    const demoSlug = "demo-shop";
    let demoShop = await Shop.findOne({ slug: demoSlug });
    if (!demoShop) {
      const openingCash = 25000 * 100; // 25,000 EGP
      demoShop = await Shop.create({
        name: "محل النور للخدمات المالية",
        slug: demoSlug,
        ownerName: "أحمد محمد",
        phone: "01000000000",
        address: "القاهرة - مصر",
        status: "active",
        openingCashPiastres: openingCash,
        currentCashPiastres: openingCash,
        lowBalanceThresholdPiastres: 2000 * 100,
      });

      const sub = await Subscription.create({
        shopId: demoShop._id,
        planName: "الباقة الاحترافية",
        pricePiastres: 300 * 100,
        startDate: new Date(),
        endDate: new Date(Date.now() + 90 * 24 * 60 * 60 * 1000),
        status: "active",
        maxWallets: 20,
      });
      demoShop.subscriptionId = sub._id as mongoose.Types.ObjectId;
      await demoShop.save();

      const ownerHash = await bcrypt.hash("Shop123456!", 10);
      const owner = await User.create({
        name: "أحمد محمد",
        username: "ahmed",
        passwordHash: ownerHash,
        role: "shop_owner",
        shopId: demoShop._id,
        isActive: true,
      });

      await CashLedger.create({
        shopId: demoShop._id,
        entryType: "opening",
        amountPiastres: openingCash,
        balanceAfterPiastres: openingCash,
        notes: "رصيد نقدي افتتاحي",
        entryDate: new Date(),
        dateKey: getDateKey(),
        createdBy: owner._id,
        createdByName: owner.name,
      });

      const monthKey = getMonthKey();
      const sampleWallets = [
        { provider: BUILT_IN_PROVIDERS[0], displayName: "فودافون كاش الرئيسي", phone: "01012345678", bal: 15000 * 100 },
        { provider: BUILT_IN_PROVIDERS[1], displayName: "أورنج كاش الفرع", phone: "01212345678", bal: 10000 * 100 },
        { provider: BUILT_IN_PROVIDERS[2], displayName: "اتصالات كاش", phone: "01112345678", bal: 8000 * 100 },
        { provider: BUILT_IN_PROVIDERS[3], displayName: "إنستاباي المحل", phone: "ahmed@instapay", bal: 20000 * 100 },
      ];

      for (const w of sampleWallets) {
        const created = await Wallet.create({
          shopId: demoShop._id,
          providerCode: w.provider.code,
          providerNameAr: w.provider.nameAr,
          displayName: w.displayName,
          phoneNumber: w.phone,
          openingBalancePiastres: w.bal,
          currentBalancePiastres: w.bal,
          monthlyLimitPiastres: w.provider.defaultMonthlyLimitPiastres,
          lowBalanceThresholdPiastres: 2000 * 100,
          color: w.provider.color,
          secondaryColor: w.provider.secondaryColor,
          status: "active",
        });

        await WalletCycle.create({
          shopId: demoShop._id,
          walletId: created._id,
          monthKey,
          limitPiastres: w.provider.defaultMonthlyLimitPiastres,
          openingBalancePiastres: w.bal,
          closingBalancePiastres: w.bal,
        });
      }

      // Default commission rules for demo shop
      await CommissionRule.insertMany([
        {
          shopId: demoShop._id,
          providerCode: "*",
          transactionType: "cash_withdrawal",
          mode: "percentage",
          percentageBps: 100, // 1%
          minPiastres: 500, // 5 EGP min
          transactionCostPiastres: 0,
          isActive: true,
          notes: "عمولة سحب نقدي 1% بحد أدنى 5 جنيه",
        },
        {
          shopId: demoShop._id,
          providerCode: "*",
          transactionType: "cash_deposit",
          mode: "percentage",
          percentageBps: 50, // 0.5%
          minPiastres: 500,
          transactionCostPiastres: 0,
          isActive: true,
          notes: "عمولة إيداع 0.5% بحد أدنى 5 جنيه",
        },
        {
          shopId: demoShop._id,
          providerCode: "*",
          transactionType: "wallet_transfer",
          mode: "fixed",
          fixedPiastres: 1000, // 10 EGP
          transactionCostPiastres: 0,
          isActive: true,
          notes: "عمولة تحويل ثابتة 10 جنيه",
        },
      ]);

      console.log('Demo shop created: username="ahmed"');
    } else {
      console.log("Demo shop already exists.");
    }
  }

  await mongoose.disconnect();
  console.log("Seed completed.");
}

runSeed().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});

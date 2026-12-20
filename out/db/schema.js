import { relations } from "drizzle-orm";
import { pgTable, varchar, text, timestamp, boolean, pgEnum, integer, doublePrecision, } from "drizzle-orm/pg-core";
export const roleEnum = pgEnum("role", ["ADMIN", "USER"]);
export const documentTypeEnum = pgEnum("document_type", [
    "ID_CARD",
    "DRIVERS_LICENSE",
    "PASSPORT",
    "OTHER",
]);
export const statusEnum = pgEnum("status", [
    "PENDING",
    "PROCESSING",
    "APPROVED",
    "REJECTED",
    "FAILED",
    "ACTIVE",
    "COMPLETED",
    "CANCELLED",
]);
export const currencyEnum = pgEnum("currency", [
    "BTC",
    "ETH",
    "USDT",
    "SOL",
    "BNB",
    "LTC",
]);
export const transferTypeEnum = pgEnum("transfer_type", [
    "INTERNAL",
    "INTER_USER",
]);
export const user = pgTable("user", {
    id: text("id").primaryKey(),
    name: text("name").notNull(),
    email: text("email").notNull().unique(),
    emailVerified: boolean("email_verified").notNull(),
    image: text("image"),
    createdAt: timestamp("created_at").notNull(),
    updatedAt: timestamp("updated_at").notNull(),
    role: text("role"),
    kyc_verified: boolean("kyc_verified"),
    is_npo: boolean("is_npo"),
    phone: text("phone"),
    country: text("country"),
    address: text("address"),
    postalCode: text("postal_code"),
    dateOfBirth: timestamp("date_of_birth"),
    failedWithdrawalCount: integer("failed_withdrawal_count").notNull().default(0),
    withdrawalLockedUntil: timestamp("withdrawal_locked_until"),
});
export const referrals = pgTable("referrals", {
    id: varchar("id", { length: 36 })
        .primaryKey()
        .$defaultFn(() => crypto.randomUUID()),
    referrerId: varchar("referrer_id", { length: 36 })
        .notNull()
        .references(() => user.id, { onDelete: "cascade" }),
    referreeId: varchar("referree_id", { length: 36 })
        .notNull()
        .references(() => user.id, { onDelete: "cascade" }),
    rewardAmount: varchar("reward_amount", { length: 255 }).notNull().default("50"),
    status: varchar("status", { length: 20 }).notNull().default("PENDING"),
    createdAt: timestamp("created_at").notNull(),
});
export const referralsRelations = relations(referrals, ({ one }) => ({
    referrer: one(user, {
        fields: [referrals.referrerId],
        references: [user.id],
        relationName: "referrer",
    }),
    referree: one(user, {
        fields: [referrals.referreeId],
        references: [user.id],
        relationName: "referree",
    }),
}));
export const beneficiaries = pgTable("beneficiaries", {
    id: varchar("id", { length: 36 })
        .primaryKey()
        .$defaultFn(() => crypto.randomUUID()),
    userId: varchar("user_id", { length: 36 })
        .notNull()
        .references(() => user.id, { onDelete: "cascade" }),
    fullName: text("full_name").notNull(),
    relationship: text("relationship").notNull(),
    email: text("email"),
    phone: text("phone"),
    address: text("address"),
    city: text("city"),
    country: text("country"),
    postalCode: text("postal_code"),
    dateOfBirth: timestamp("date_of_birth"),
    bankName: text("bank_name"),
    bankAccountNumber: text("bank_account_number"),
    bankAccountName: text("bank_account_name"),
    createdAt: timestamp("created_at").notNull(),
    updatedAt: timestamp("updated_at").notNull(),
});
export const beneficiariesRelations = relations(beneficiaries, ({ one }) => ({
    user: one(user, {
        fields: [beneficiaries.userId],
        references: [user.id],
    }),
}));
export const session = pgTable("session", {
    id: text("id").primaryKey(),
    expiresAt: timestamp("expires_at").notNull(),
    token: text("token").notNull().unique(),
    createdAt: timestamp("created_at").notNull(),
    updatedAt: timestamp("updated_at").notNull(),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    userId: text("user_id")
        .notNull()
        .references(() => user.id, { onDelete: "cascade" }),
});
export const account = pgTable("account", {
    id: text("id").primaryKey(),
    accountId: text("account_id").notNull(),
    providerId: text("provider_id").notNull(),
    userId: text("user_id")
        .notNull()
        .references(() => user.id, { onDelete: "cascade" }),
    accessToken: text("access_token"),
    refreshToken: text("refresh_token"),
    idToken: text("id_token"),
    accessTokenExpiresAt: timestamp("access_token_expires_at"),
    refreshTokenExpiresAt: timestamp("refresh_token_expires_at"),
    scope: text("scope"),
    password: text("password"),
    createdAt: timestamp("created_at").notNull(),
    updatedAt: timestamp("updated_at").notNull(),
});
export const verification = pgTable("verification", {
    id: text("id").primaryKey(),
    identifier: text("identifier").notNull(),
    value: text("value").notNull(),
    expiresAt: timestamp("expires_at").notNull(),
    createdAt: timestamp("created_at"),
    updatedAt: timestamp("updated_at"),
});
export const kyc = pgTable("kyc", {
    id: varchar("id", { length: 36 })
        .primaryKey()
        .$defaultFn(() => crypto.randomUUID()),
    userId: varchar("user_id", { length: 36 })
        .notNull()
        .references(() => user.id, { onDelete: "cascade" }),
    documentType: documentTypeEnum("document_type").notNull(),
    frontImage: text("front_image").notNull(),
    backImage: text("back_image").notNull(),
    selfieImage: text("selfie_image").notNull(),
    status: statusEnum("status").notNull().default("PENDING"),
    rejectionReason: text("rejection_reason"),
    createdAt: timestamp("created_at").notNull(),
    updatedAt: timestamp("updated_at").notNull(),
});
export const wallet = pgTable("wallet", {
    id: varchar("id", { length: 36 })
        .primaryKey()
        .$defaultFn(() => crypto.randomUUID()),
    userId: varchar("user_id", { length: 36 })
        .notNull()
        .references(() => user.id, { onDelete: "cascade" }),
    currency: currencyEnum("currency").notNull(),
    address: text("address").notNull(),
    qrCode: text("qr_code").notNull(),
    createdAt: timestamp("created_at").notNull(),
    updatedAt: timestamp("updated_at").notNull(),
});
export const walletRelations = relations(wallet, ({ one }) => ({
    user: one(user, {
        fields: [wallet.userId],
        references: [user.id],
    }),
}));
export const kycRelations = relations(kyc, ({ one }) => ({
    user: one(user, {
        fields: [kyc.userId],
        references: [user.id],
    }),
}));
export const systemWallet = pgTable("system_wallet", {
    id: varchar("id", { length: 36 })
        .primaryKey()
        .$defaultFn(() => crypto.randomUUID()),
    currency: currencyEnum("currency").notNull(),
    address: text("address").notNull(),
    qrCode: text("qr_code").notNull(),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at").notNull(),
    updatedAt: timestamp("updated_at").notNull(),
});
export const userWallet = pgTable("user_wallet", {
    id: varchar("id", { length: 36 })
        .primaryKey()
        .$defaultFn(() => crypto.randomUUID()),
    userId: varchar("user_id", { length: 36 })
        .notNull()
        .references(() => user.id, { onDelete: "cascade" }),
    currency: currencyEnum("currency").notNull(),
    address: text("address").notNull(),
    createdAt: timestamp("created_at").notNull(),
    updatedAt: timestamp("updated_at").notNull(),
});
export const plans = pgTable("plans", {
    id: varchar("id", { length: 36 })
        .primaryKey()
        .$defaultFn(() => crypto.randomUUID()),
    type: varchar("type", { length: 255 }).notNull(),
    price: integer("price").notNull(),
    minRoiAmount: doublePrecision("min_roi_amount").notNull(),
    maxRoiAmount: doublePrecision("max_roi_amount").notNull(),
    commission: doublePrecision("commission").notNull(),
    percentage: doublePrecision("percentage").notNull(),
    duration: integer("duration").notNull(),
    description: text("description").notNull(),
    createdAt: timestamp("created_at"),
    updatedAt: timestamp("updated_at"),
});
export const investments = pgTable("investments", {
    id: varchar("id", { length: 36 })
        .primaryKey()
        .$defaultFn(() => crypto.randomUUID()),
    userId: varchar("user_id", { length: 36 })
        .notNull()
        .references(() => user.id, { onDelete: "cascade" }),
    planId: varchar("plan_id", { length: 36 })
        .notNull()
        .references(() => plans.id, { onDelete: "cascade" }),
    currency: currencyEnum("currency").notNull(),
    txn: varchar("txn", { length: 255 }).notNull(),
    amount: doublePrecision("amount").notNull(),
    targetProfit: doublePrecision("target_profit").notNull(),
    currentProfit: doublePrecision("current_profit").notNull(),
    status: statusEnum("status").notNull().default("PENDING"),
    noOfROI: integer("no_of_roi").notNull(),
    profitPercent: doublePrecision("profit_percent").notNull(),
    nextProfit: doublePrecision("next_profit").notNull(),
    createdAt: timestamp("created_at").notNull(),
    updatedAt: timestamp("updated_at").notNull(),
});
export const investmentsRelations = relations(investments, ({ one }) => ({
    user: one(user, {
        fields: [investments.userId],
        references: [user.id],
    }),
    plan: one(plans, {
        fields: [investments.planId],
        references: [plans.id],
    }),
}));
export const plansRelations = relations(plans, ({ many }) => ({
    investments: many(investments),
}));
export const systemWalletRelations = relations(systemWallet, ({ one }) => ({
    user: one(user, {
        fields: [systemWallet.id],
        references: [user.id],
    }),
}));
export const userWalletRelations = relations(userWallet, ({ one }) => ({
    user: one(user, {
        fields: [userWallet.userId],
        references: [user.id],
    }),
}));
export const balance = pgTable("balance", {
    id: varchar("id", { length: 36 })
        .primaryKey()
        .$defaultFn(() => crypto.randomUUID()),
    userId: varchar("user_id", { length: 36 })
        .notNull()
        .references(() => user.id, { onDelete: "cascade" }),
    currency: currencyEnum("currency").notNull(),
    amount: varchar("amount", { length: 255 }).notNull().default("0"),
    createdAt: timestamp("created_at").notNull(),
    updatedAt: timestamp("updated_at").notNull(),
});
export const deposit = pgTable("deposit", {
    id: varchar("id", { length: 36 })
        .primaryKey()
        .$defaultFn(() => crypto.randomUUID()),
    userId: varchar("user_id", { length: 36 })
        .notNull()
        .references(() => user.id, { onDelete: "cascade" }),
    systemWalletId: varchar("system_wallet_id", { length: 36 })
        .notNull()
        .references(() => systemWallet.id, { onDelete: "cascade" }),
    currency: currencyEnum("currency").notNull(),
    amount: varchar("amount", { length: 255 }).notNull(),
    status: statusEnum("status").notNull().default("PENDING"),
    rejectionReason: text("rejection_reason"),
    approvedAt: timestamp("approved_at"),
    rejectedAt: timestamp("rejected_at"),
    createdAt: timestamp("created_at").notNull(),
    updatedAt: timestamp("updated_at").notNull(),
});
export const cashapp = pgTable("cashapp", {
    id: varchar("id", { length: 36 })
        .primaryKey()
        .$defaultFn(() => crypto.randomUUID()),
    userId: varchar("user_id", { length: 36 })
        .notNull()
        .references(() => user.id, { onDelete: "cascade" }),
    amount: varchar("amount", { length: 255 }).notNull(),
    cashtag: text("cashtag").notNull(),
    cashappName: text("cashapp_name").notNull(),
    adminCashtag: text("admin_cashtag"),
    adminCashappName: text("admin_cashapp_name"),
    instructionsSent: boolean("instructions_sent").notNull().default(false),
    paymentProof: text("payment_proof"),
    status: statusEnum("status").notNull().default("PENDING"),
    rejectionReason: text("rejection_reason"),
    approvedAt: timestamp("approved_at"),
    rejectedAt: timestamp("rejected_at"),
    createdAt: timestamp("created_at").notNull(),
    updatedAt: timestamp("updated_at").notNull(),
});
export const paypal = pgTable("paypal", {
    id: varchar("id", { length: 36 })
        .primaryKey()
        .$defaultFn(() => crypto.randomUUID()),
    userId: varchar("user_id", { length: 36 })
        .notNull()
        .references(() => user.id, { onDelete: "cascade" }),
    amount: varchar("amount", { length: 255 }).notNull(),
    paypalEmail: text("paypal_email").notNull(),
    paypalName: text("paypal_name").notNull(),
    adminPaypalEmail: text("admin_paypal_email"),
    adminPaypalName: text("admin_paypal_name"),
    instructionsSent: boolean("instructions_sent").notNull().default(false),
    paymentProof: text("payment_proof"),
    status: statusEnum("status").notNull().default("PENDING"),
    rejectionReason: text("rejection_reason"),
    approvedAt: timestamp("approved_at"),
    rejectedAt: timestamp("rejected_at"),
    createdAt: timestamp("created_at").notNull(),
    updatedAt: timestamp("updated_at").notNull(),
});
export const bank = pgTable("bank", {
    id: varchar("id", { length: 36 })
        .primaryKey()
        .$defaultFn(() => crypto.randomUUID()),
    userId: varchar("user_id", { length: 36 })
        .notNull()
        .references(() => user.id, { onDelete: "cascade" }),
    amount: varchar("amount", { length: 255 }).notNull(),
    bankName: text("bank_name").notNull(),
    bankAccountNumber: text("bank_account_number").notNull(),
    bankAccountName: text("bank_account_name").notNull(),
    adminBankName: text("admin_bank_name"),
    adminBankAccountNumber: text("admin_bank_account_number"),
    adminBankAccountName: text("admin_bank_account_name"),
    instructionsSent: boolean("instructions_sent").notNull().default(false),
    paymentProof: text("payment_proof"),
    status: statusEnum("status").notNull().default("PENDING"),
    rejectionReason: text("rejection_reason"),
    approvedAt: timestamp("approved_at"),
    rejectedAt: timestamp("rejected_at"),
    createdAt: timestamp("created_at").notNull(),
    updatedAt: timestamp("updated_at").notNull(),
});
export const balanceRelations = relations(balance, ({ one }) => ({
    user: one(user, {
        fields: [balance.userId],
        references: [user.id],
    }),
}));
export const depositRelations = relations(deposit, ({ one }) => ({
    user: one(user, {
        fields: [deposit.userId],
        references: [user.id],
    }),
    systemWallet: one(systemWallet, {
        fields: [deposit.systemWalletId],
        references: [systemWallet.id],
    }),
}));
export const withdrawal = pgTable("withdrawal", {
    id: varchar("id", { length: 36 })
        .primaryKey()
        .$defaultFn(() => crypto.randomUUID()),
    userId: varchar("user_id", { length: 36 })
        .notNull()
        .references(() => user.id, { onDelete: "cascade" }),
    currency: currencyEnum("currency").notNull(),
    amount: varchar("amount", { length: 255 }).notNull(),
    status: statusEnum("status").notNull().default("PENDING"),
    destinationAddress: text("destination_address").notNull(),
    rejectionReason: text("rejection_reason"),
    approvedAt: timestamp("approved_at"),
    rejectedAt: timestamp("rejected_at"),
    createdAt: timestamp("created_at").notNull(),
    updatedAt: timestamp("updated_at").notNull(),
});
export const cashappWithdrawal = pgTable("cashapp_withdrawal", {
    id: varchar("id", { length: 36 })
        .primaryKey()
        .$defaultFn(() => crypto.randomUUID()),
    userId: varchar("user_id", { length: 36 })
        .notNull()
        .references(() => user.id, { onDelete: "cascade" }),
    currency: currencyEnum("currency").notNull(),
    amount: varchar("amount", { length: 255 }).notNull(),
    status: statusEnum("status").notNull().default("PENDING"),
    cashtag: text("cashtag").notNull(),
    cashappName: text("cashapp_name").notNull(),
    rejectionReason: text("rejection_reason"),
    approvedAt: timestamp("approved_at"),
    rejectedAt: timestamp("rejected_at"),
    createdAt: timestamp("created_at").notNull(),
    updatedAt: timestamp("updated_at").notNull(),
});
export const paypalWithdrawal = pgTable("paypal_withdrawal", {
    id: varchar("id", { length: 36 })
        .primaryKey()
        .$defaultFn(() => crypto.randomUUID()),
    userId: varchar("user_id", { length: 36 })
        .notNull()
        .references(() => user.id, { onDelete: "cascade" }),
    currency: currencyEnum("currency").notNull(),
    amount: varchar("amount", { length: 255 }).notNull(),
    status: statusEnum("status").notNull().default("PENDING"),
    paypalEmail: text("paypal_email").notNull(),
    paypalName: text("paypal_name").notNull(),
    rejectionReason: text("rejection_reason"),
    approvedAt: timestamp("approved_at"),
    rejectedAt: timestamp("rejected_at"),
    createdAt: timestamp("created_at").notNull(),
    updatedAt: timestamp("updated_at").notNull(),
});
export const bankWithdrawal = pgTable("bank_withdrawal", {
    id: varchar("id", { length: 36 })
        .primaryKey()
        .$defaultFn(() => crypto.randomUUID()),
    userId: varchar("user_id", { length: 36 })
        .notNull()
        .references(() => user.id, { onDelete: "cascade" }),
    currency: currencyEnum("currency").notNull(),
    amount: varchar("amount", { length: 255 }).notNull(),
    status: statusEnum("status").notNull().default("PENDING"),
    bankName: text("bank_name").notNull(),
    bankAccountNumber: text("bank_account_number").notNull(),
    bankAccountName: text("bank_account_name").notNull(),
    rejectionReason: text("rejection_reason"),
    approvedAt: timestamp("approved_at"),
    rejectedAt: timestamp("rejected_at"),
    createdAt: timestamp("created_at").notNull(),
    updatedAt: timestamp("updated_at").notNull(),
});
export const withdrawalRelations = relations(withdrawal, ({ one }) => ({
    user: one(user, {
        fields: [withdrawal.userId],
        references: [user.id],
    }),
}));
export const transfer = pgTable("transfer", {
    id: varchar("id", { length: 36 })
        .primaryKey()
        .$defaultFn(() => crypto.randomUUID()),
    senderId: varchar("sender_id", { length: 36 })
        .notNull()
        .references(() => user.id, { onDelete: "cascade" }),
    recipientId: varchar("recipient_id", { length: 36 })
        .notNull()
        .references(() => user.id, { onDelete: "cascade" }),
    fromCurrency: currencyEnum("from_currency").notNull(),
    toCurrency: currencyEnum("to_currency").notNull(),
    amount: varchar("amount", { length: 255 }).notNull(),
    type: transferTypeEnum("type").notNull(),
    status: statusEnum("status").notNull().default("PENDING"),
    rejectionReason: text("rejection_reason"),
    approvedAt: timestamp("approved_at"),
    rejectedAt: timestamp("rejected_at"),
    createdAt: timestamp("created_at").notNull(),
    updatedAt: timestamp("updated_at").notNull(),
});
export const transferRelations = relations(transfer, ({ one }) => ({
    sender: one(user, {
        fields: [transfer.senderId],
        references: [user.id],
        relationName: "sender",
    }),
    recipient: one(user, {
        fields: [transfer.recipientId],
        references: [user.id],
        relationName: "recipient",
    }),
}));
export const userRelations = relations(user, ({ one, many }) => ({
    kyc: one(kyc, {
        fields: [user.id],
        references: [kyc.userId],
    }),
    userWallets: many(userWallet),
    balances: many(balance),
    deposits: many(deposit),
    withdrawals: many(withdrawal),
    referralsMade: many(referrals, { relationName: "referrer" }),
    referralsReceived: many(referrals, { relationName: "referree" }),
    investments: many(investments),
    beneficiaries: many(beneficiaries),
    academyPurchases: many(academyPurchases),
}));
export const productCategory = pgTable("product_category", {
    id: varchar("id", { length: 36 })
        .primaryKey()
        .$defaultFn(() => crypto.randomUUID()),
    code: varchar("code", { length: 50 }),
    name: varchar("name", { length: 255 }).notNull(),
    description: text("description"),
    createdAt: timestamp("created_at").notNull(),
    updatedAt: timestamp("updated_at").notNull(),
});
export const product = pgTable("product", {
    id: varchar("id", { length: 36 })
        .primaryKey()
        .$defaultFn(() => crypto.randomUUID()),
    name: varchar("name", { length: 255 }).notNull(),
    make: varchar("make", { length: 100 }),
    model: varchar("model", { length: 100 }),
    year: integer("year"),
    condition: varchar("condition", { length: 50 }).default("BRAND_NEW").notNull(),
    transactionType: varchar("transaction_type", { length: 50 }).default("BUY").notNull(),
    availability: varchar("availability", { length: 50 }).default("IN_STOCK").notNull(),
    price: varchar("price", { length: 255 }).notNull(),
    operatingHours: integer("operating_hours"),
    engineHp: integer("engine_hp"),
    locationCountry: varchar("location_country", { length: 100 }),
    locationCity: varchar("location_city", { length: 100 }),
    sellerVerification: varchar("seller_verification", { length: 50 }).default("VERIFIED_DEALER").notNull(),
    inspection: varchar("inspection", { length: 50 }).default("NOT_INSPECTED").notNull(),
    warranty: varchar("warranty", { length: 100 }).default("NONE").notNull(),
    delivery: varchar("delivery", { length: 100 }).default("BUYER_PICKUP").notNull(),
    inspectionReportUrl: text("inspection_report_url"),
    specifications: text("specifications"),
    status: varchar("status", { length: 50 }).default("ACTIVE").notNull(),
    featured: boolean("featured").default(false).notNull(),
    img: text("img").notNull(),
    description: text("description").notNull(),
    categoryId: varchar("category_id", { length: 36 })
        .notNull()
        .references(() => productCategory.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at").notNull(),
    updatedAt: timestamp("updated_at").notNull(),
});
export const productCategoryRelations = relations(productCategory, ({ many }) => ({
    products: many(product),
}));
export const productRelations = relations(product, ({ one }) => ({
    category: one(productCategory, {
        fields: [product.categoryId],
        references: [productCategory.id],
    }),
}));
// ==================== CROWDFUNDING SYSTEM ====================
// Crowdfunding pool status enum
export const crowdfundingPoolStatusEnum = pgEnum("crowdfunding_pool_status", [
    "PENDING",
    "ACTIVE",
    "COMPLETED",
    "CANCELLED",
]);
// Crowdfunding referral status enum
export const crowdfundingReferralStatusEnum = pgEnum("crowdfunding_referral_status", ["PENDING", "COMPLETED"]);
// Crowdfunding system settings (admin-configurable)
export const crowdfundingSettings = pgTable("crowdfunding_settings", {
    id: varchar("id", { length: 36 })
        .primaryKey()
        .$defaultFn(() => crypto.randomUUID()),
    minInvestmentAmount: doublePrecision("min_investment_amount")
        .notNull()
        .default(100),
    requiredReferrals: integer("required_referrals").notNull().default(10),
    systemTargetParticipants: integer("system_target_participants")
        .notNull()
        .default(1000),
    poolTargetParticipants: integer("pool_target_participants")
        .notNull()
        .default(100),
    referralBonusPercent: doublePrecision("referral_bonus_percent")
        .notNull()
        .default(5),
    qualifyingDepositAmount: doublePrecision("qualifying_deposit_amount")
        .notNull()
        .default(99),
    maxTeamDepth: integer("max_team_depth").notNull().default(3),
    cycleRequirement: integer("cycle_requirement").notNull().default(12),
    level1Points: integer("level1_points").notNull().default(10),
    level2Points: integer("level2_points").notNull().default(100),
    level3Points: integer("level3_points").notNull().default(1000),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at").notNull(),
    updatedAt: timestamp("updated_at").notNull(),
});
// Crowdfunding pools
export const crowdfundingPools = pgTable("crowdfunding_pools", {
    id: varchar("id", { length: 36 })
        .primaryKey()
        .$defaultFn(() => crypto.randomUUID()),
    name: varchar("name", { length: 255 }).notNull(),
    description: text("description"),
    beneficiaryFor: text("beneficiary_for"), // Optional field for name/reason/owner of crowdfunding
    targetParticipants: integer("target_participants").notNull().default(100),
    currentParticipants: integer("current_participants").notNull().default(0),
    totalInvested: doublePrecision("total_invested").notNull().default(0),
    minInvestmentAmount: doublePrecision("min_investment_amount").notNull(),
    status: crowdfundingPoolStatusEnum("status").notNull().default("PENDING"),
    createdAt: timestamp("created_at").notNull(),
    updatedAt: timestamp("updated_at").notNull(),
});
// User investments in crowdfunding pools
export const crowdfundingInvestments = pgTable("crowdfunding_investments", {
    id: varchar("id", { length: 36 })
        .primaryKey()
        .$defaultFn(() => crypto.randomUUID()),
    userId: varchar("user_id", { length: 36 })
        .notNull()
        .references(() => user.id, { onDelete: "cascade" }),
    poolId: varchar("pool_id", { length: 36 })
        .notNull()
        .references(() => crowdfundingPools.id, { onDelete: "cascade" }),
    currency: currencyEnum("currency").notNull(),
    amount: doublePrecision("amount").notNull(),
    currentProfit: doublePrecision("current_profit").notNull().default(0),
    status: statusEnum("status").notNull().default("ACTIVE"),
    completedReferrals: integer("completed_referrals").notNull().default(0),
    requiredReferrals: integer("required_referrals").notNull().default(10),
    isEligibleForAirdrop: boolean("is_eligible_for_airdrop")
        .notNull()
        .default(false),
    createdAt: timestamp("created_at").notNull(),
    updatedAt: timestamp("updated_at").notNull(),
});
// Track referrals specifically for crowdfunding
export const crowdfundingReferrals = pgTable("crowdfunding_referrals", {
    id: varchar("id", { length: 36 })
        .primaryKey()
        .$defaultFn(() => crypto.randomUUID()),
    referrerId: varchar("referrer_id", { length: 36 })
        .notNull()
        .references(() => user.id, { onDelete: "cascade" }),
    referreeId: varchar("referree_id", { length: 36 })
        .notNull()
        .references(() => user.id, { onDelete: "cascade" }),
    investmentId: varchar("investment_id", { length: 36 }).references(() => crowdfundingInvestments.id, { onDelete: "set null" }),
    status: crowdfundingReferralStatusEnum("status").notNull().default("PENDING"),
    createdAt: timestamp("created_at").notNull(),
    completedAt: timestamp("completed_at"),
});
// Crowdfunding relations
export const crowdfundingPoolsRelations = relations(crowdfundingPools, ({ many }) => ({
    investments: many(crowdfundingInvestments),
}));
export const crowdfundingInvestmentsRelations = relations(crowdfundingInvestments, ({ one }) => ({
    user: one(user, {
        fields: [crowdfundingInvestments.userId],
        references: [user.id],
    }),
    pool: one(crowdfundingPools, {
        fields: [crowdfundingInvestments.poolId],
        references: [crowdfundingPools.id],
    }),
}));
export const crowdfundingReferralsRelations = relations(crowdfundingReferrals, ({ one }) => ({
    referrer: one(user, {
        fields: [crowdfundingReferrals.referrerId],
        references: [user.id],
        relationName: "crowdfundingReferrer",
    }),
    referree: one(user, {
        fields: [crowdfundingReferrals.referreeId],
        references: [user.id],
        relationName: "crowdfundingReferree",
    }),
    investment: one(crowdfundingInvestments, {
        fields: [crowdfundingReferrals.investmentId],
        references: [crowdfundingInvestments.id],
    }),
}));
// Crowdfunding user achievement state
export const crowdfundingUserAchievements = pgTable("crowdfunding_user_achievements", {
    id: varchar("id", { length: 36 })
        .primaryKey()
        .$defaultFn(() => crypto.randomUUID()),
    userId: varchar("user_id", { length: 36 })
        .notNull()
        .references(() => user.id, { onDelete: "cascade" })
        .unique(),
    totalPoints: integer("total_points").notNull().default(0),
    directParticipants: integer("direct_participants").notNull().default(0),
    indirectParticipants: integer("indirect_participants").notNull().default(0),
    completedCycles: integer("completed_cycles").notNull().default(0),
    cycleRemainder: integer("cycle_remainder").notNull().default(0),
    starsEarned: integer("stars_earned").notNull().default(0),
    level1AchievedAt: timestamp("level1_achieved_at"),
    level2AchievedAt: timestamp("level2_achieved_at"),
    level3AchievedAt: timestamp("level3_achieved_at"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
});
// Crowdfunding ledger for points & fraud-proof audit
export const crowdfundingLedger = pgTable("crowdfunding_ledger", {
    id: varchar("id", { length: 36 })
        .primaryKey()
        .$defaultFn(() => crypto.randomUUID()),
    userId: varchar("user_id", { length: 36 })
        .notNull()
        .references(() => user.id, { onDelete: "cascade" }),
    sourceUserId: varchar("source_user_id", { length: 36 })
        .notNull()
        .references(() => user.id, { onDelete: "cascade" }),
    tier: integer("tier").notNull(), // 1 = direct, 2 = 2nd tier, 3 = 3rd tier
    eventType: varchar("event_type", { length: 50 }).notNull(), // "QUALIFYING_DEPOSIT", "REVERSAL", "ADMIN_ADJUSTMENT"
    pointsDelta: integer("points_delta").notNull().default(1),
    depositId: varchar("deposit_id", { length: 36 }),
    depositAmount: doublePrecision("deposit_amount"),
    note: text("note"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
});
// Crowdfunding cycle completion history
export const crowdfundingCycleHistory = pgTable("crowdfunding_cycle_history", {
    id: varchar("id", { length: 36 })
        .primaryKey()
        .$defaultFn(() => crypto.randomUUID()),
    userId: varchar("user_id", { length: 36 })
        .notNull()
        .references(() => user.id, { onDelete: "cascade" }),
    cycleNumber: integer("cycle_number").notNull(),
    starsAwarded: integer("stars_awarded").notNull().default(1),
    participantsCount: integer("participants_count").notNull().default(12),
    completedAt: timestamp("completed_at").notNull().defaultNow(),
});
// Crowdfunding achievement certificates
export const crowdfundingCertificates = pgTable("crowdfunding_certificates", {
    id: varchar("id", { length: 36 })
        .primaryKey()
        .$defaultFn(() => crypto.randomUUID()),
    userId: varchar("user_id", { length: 36 })
        .notNull()
        .references(() => user.id, { onDelete: "cascade" }),
    certificateCode: varchar("certificate_code", { length: 64 }).notNull().unique(),
    level: integer("level").notNull(), // 1, 2, 3
    title: varchar("title", { length: 255 }).notNull(),
    pointsThreshold: integer("points_threshold").notNull(),
    issuedAt: timestamp("issued_at").notNull().defaultNow(),
});
export const crowdfundingUserAchievementsRelations = relations(crowdfundingUserAchievements, ({ one }) => ({
    user: one(user, {
        fields: [crowdfundingUserAchievements.userId],
        references: [user.id],
    }),
}));
export const crowdfundingLedgerRelations = relations(crowdfundingLedger, ({ one }) => ({
    user: one(user, {
        fields: [crowdfundingLedger.userId],
        references: [user.id],
    }),
    sourceUser: one(user, {
        fields: [crowdfundingLedger.sourceUserId],
        references: [user.id],
    }),
}));
export const crowdfundingCycleHistoryRelations = relations(crowdfundingCycleHistory, ({ one }) => ({
    user: one(user, {
        fields: [crowdfundingCycleHistory.userId],
        references: [user.id],
    }),
}));
export const crowdfundingCertificatesRelations = relations(crowdfundingCertificates, ({ one }) => ({
    user: one(user, {
        fields: [crowdfundingCertificates.userId],
        references: [user.id],
    }),
}));
// ==================== ACADEMY SYSTEM ====================
export const academyItemTypeEnum = pgEnum("academy_item_type", ["BOOK", "COURSE"]);
export const academyItems = pgTable("academy_items", {
    id: varchar("id", { length: 36 })
        .primaryKey()
        .$defaultFn(() => crypto.randomUUID()),
    type: academyItemTypeEnum("type").notNull(),
    title: varchar("title", { length: 255 }).notNull(),
    description: text("description").notNull(),
    price: doublePrecision("price").notNull(),
    coverImage: text("cover_image").notNull(),
    deliveryLink: text("delivery_link").notNull(),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
});
export const academyPurchases = pgTable("academy_purchases", {
    id: varchar("id", { length: 36 })
        .primaryKey()
        .$defaultFn(() => crypto.randomUUID()),
    userId: varchar("user_id", { length: 36 })
        .notNull()
        .references(() => user.id, { onDelete: "cascade" }),
    itemId: varchar("item_id", { length: 36 })
        .notNull()
        .references(() => academyItems.id, { onDelete: "cascade" }),
    amount: doublePrecision("amount").notNull(),
    paymentProof: text("payment_proof").notNull(),
    status: statusEnum("status").notNull().default("PENDING"),
    rejectionReason: text("rejection_reason"),
    approvedAt: timestamp("approved_at"),
    rejectedAt: timestamp("rejected_at"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
});
export const academySettings = pgTable("academy_settings", {
    id: varchar("id", { length: 36 })
        .primaryKey()
        .$defaultFn(() => crypto.randomUUID()),
    bookWalletAddress: text("book_wallet_address"),
    bookWalletNetwork: text("book_wallet_network"),
    courseWalletAddress: text("course_wallet_address"),
    courseWalletNetwork: text("course_wallet_network"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
});
export const academyPurchasesRelations = relations(academyPurchases, ({ one }) => ({
    user: one(user, {
        fields: [academyPurchases.userId],
        references: [user.id],
    }),
    item: one(academyItems, {
        fields: [academyPurchases.itemId],
        references: [academyItems.id],
    }),
}));
export const academyItemsRelations = relations(academyItems, ({ many }) => ({
    purchases: many(academyPurchases),
}));
// ==================== MARKETER SYSTEM ====================
export const marketerStatusEnum = pgEnum("marketer_status", [
    "PENDING",
    "ACTIVE",
    "SUSPENDED",
]);
export const marketerCommissionSourceEnum = pgEnum("marketer_commission_source", [
    "DEPOSIT",
    "BOOK",
    "COURSE",
]);
export const marketers = pgTable("marketers", {
    id: varchar("id", { length: 36 })
        .primaryKey()
        .$defaultFn(() => crypto.randomUUID()),
    name: text("name").notNull(),
    email: text("email").notNull().unique(),
    phone: text("phone").notNull(),
    passwordHash: text("password_hash").notNull(),
    bio: text("bio"),
    socialLinks: text("social_links"), // JSON string
    marketerCode: varchar("marketer_code", { length: 20 }).notNull().unique(),
    status: marketerStatusEnum("status").notNull().default("PENDING"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
});
export const marketerReferrals = pgTable("marketer_referrals", {
    id: varchar("id", { length: 36 })
        .primaryKey()
        .$defaultFn(() => crypto.randomUUID()),
    marketerId: varchar("marketer_id", { length: 36 })
        .notNull()
        .references(() => marketers.id, { onDelete: "cascade" }),
    userId: varchar("user_id", { length: 36 })
        .notNull()
        .references(() => user.id, { onDelete: "cascade" }),
    isActive: boolean("is_active").notNull().default(false), // true when user completes KYC
    createdAt: timestamp("created_at").notNull().defaultNow(),
});
export const marketerCommissions = pgTable("marketer_commissions", {
    id: varchar("id", { length: 36 })
        .primaryKey()
        .$defaultFn(() => crypto.randomUUID()),
    marketerId: varchar("marketer_id", { length: 36 })
        .notNull()
        .references(() => marketers.id, { onDelete: "cascade" }),
    sourceType: marketerCommissionSourceEnum("source_type").notNull(),
    sourceId: varchar("source_id", { length: 36 }).notNull(), // ID of deposit or purchase
    userId: varchar("user_id", { length: 36 })
        .notNull()
        .references(() => user.id, { onDelete: "cascade" }),
    amount: doublePrecision("amount").notNull(),
    percentage: doublePrecision("percentage").notNull(),
    status: statusEnum("status").notNull().default("PENDING"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
});
export const marketerSettings = pgTable("marketer_settings", {
    id: varchar("id", { length: 36 })
        .primaryKey()
        .$defaultFn(() => crypto.randomUUID()),
    depositCommissionPercent: doublePrecision("deposit_commission_percent").notNull().default(5),
    bookCommissionPercent: doublePrecision("book_commission_percent").notNull().default(10),
    courseCommissionPercent: doublePrecision("course_commission_percent").notNull().default(10),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
});
export const marketersRelations = relations(marketers, ({ many }) => ({
    referrals: many(marketerReferrals),
    commissions: many(marketerCommissions),
}));
export const marketerReferralsRelations = relations(marketerReferrals, ({ one }) => ({
    marketer: one(marketers, {
        fields: [marketerReferrals.marketerId],
        references: [marketers.id],
    }),
    user: one(user, {
        fields: [marketerReferrals.userId],
        references: [user.id],
    }),
}));
export const marketerCommissionsRelations = relations(marketerCommissions, ({ one }) => ({
    marketer: one(marketers, {
        fields: [marketerCommissions.marketerId],
        references: [marketers.id],
    }),
    user: one(user, {
        fields: [marketerCommissions.userId],
        references: [user.id],
    }),
}));
export const nowpaymentsTransaction = pgTable("nowpayments_transaction", {
    id: varchar("id", { length: 36 })
        .primaryKey()
        .$defaultFn(() => crypto.randomUUID()),
    userId: text("user_id")
        .notNull()
        .references(() => user.id, { onDelete: "cascade" }),
    paymentId: varchar("payment_id", { length: 100 }).notNull().unique(),
    paymentStatus: varchar("payment_status", { length: 50 }).notNull().default("waiting"),
    payAddress: text("pay_address").notNull(),
    priceAmount: doublePrecision("price_amount").notNull(),
    priceCurrency: varchar("price_currency", { length: 10 }).notNull().default("usd"),
    payAmount: doublePrecision("pay_amount").notNull(),
    actuallyPaid: doublePrecision("actually_paid").default(0),
    payCurrency: varchar("pay_currency", { length: 20 }).notNull(),
    orderId: varchar("order_id", { length: 100 }),
    orderDescription: text("order_description"),
    ipnCallbackUrl: text("ipn_callback_url"),
    credited: boolean("credited").default(false),
    createdAt: timestamp("created_at").defaultNow(),
    updatedAt: timestamp("updated_at").defaultNow(),
});
export const nowpaymentsTransactionRelations = relations(nowpaymentsTransaction, ({ one }) => ({
    user: one(user, {
        fields: [nowpaymentsTransaction.userId],
        references: [user.id],
    }),
}));
// ==================== AIRDROP & TASK-TO-EARN SYSTEM ====================
export const airdropTasks = pgTable("airdrop_tasks", {
    id: varchar("id", { length: 36 })
        .primaryKey()
        .$defaultFn(() => crypto.randomUUID()),
    title: text("title").notNull(),
    description: text("description").notNull(),
    category: varchar("category", { length: 50 }).notNull().default("SOCIAL"), // SOCIAL, PLATFORM, DAILY, REFERRAL
    reward: integer("reward").notNull().default(100), // in $tECO
    actionUrl: text("action_url"),
    actionLabel: text("action_label").default("Start Task"),
    taskType: varchar("task_type", { length: 50 }).notNull().default("ONCE"), // ONCE, DAILY, RECURRING
    isActive: boolean("is_active").notNull().default(true),
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
});
export const airdropUserProfile = pgTable("airdrop_user_profile", {
    id: varchar("id", { length: 36 })
        .primaryKey()
        .$defaultFn(() => crypto.randomUUID()),
    userId: text("user_id")
        .notNull()
        .unique()
        .references(() => user.id, { onDelete: "cascade" }),
    testTokenBalance: integer("test_token_balance").notNull().default(0),
    xrplWalletAddress: text("xrpl_wallet_address"),
    xrplDestinationTag: text("xrpl_destination_tag"),
    currentStreak: integer("current_streak").notNull().default(0),
    lastCheckinAt: timestamp("last_checkin_at"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
});
export const userAirdropCompletions = pgTable("user_airdrop_completions", {
    id: varchar("id", { length: 36 })
        .primaryKey()
        .$defaultFn(() => crypto.randomUUID()),
    userId: text("user_id")
        .notNull()
        .references(() => user.id, { onDelete: "cascade" }),
    taskId: varchar("task_id", { length: 36 })
        .notNull()
        .references(() => airdropTasks.id, { onDelete: "cascade" }),
    status: varchar("status", { length: 50 }).notNull().default("COMPLETED"), // PENDING, COMPLETED
    rewardPaid: integer("reward_paid").notNull(),
    metadata: text("metadata"), // e.g. twitter handle, referral code, notes
    completedAt: timestamp("completed_at").defaultNow().notNull(),
});
export const airdropTasksRelations = relations(airdropTasks, ({ many }) => ({
    completions: many(userAirdropCompletions),
}));
export const userAirdropCompletionsRelations = relations(userAirdropCompletions, ({ one }) => ({
    user: one(user, {
        fields: [userAirdropCompletions.userId],
        references: [user.id],
    }),
    task: one(airdropTasks, {
        fields: [userAirdropCompletions.taskId],
        references: [airdropTasks.id],
    }),
}));
export const airdropUserProfileRelations = relations(airdropUserProfile, ({ one }) => ({
    user: one(user, {
        fields: [airdropUserProfile.userId],
        references: [user.id],
    }),
}));
// ==================== ICO (TOKEN PRESALE) SYSTEM ====================
export const icoRounds = pgTable("ico_rounds", {
    id: varchar("id", { length: 36 })
        .primaryKey()
        .$defaultFn(() => crypto.randomUUID()),
    name: varchar("name", { length: 100 }).notNull(), // e.g. "Stage 1 - Early Bird"
    stageNumber: integer("stage_number").notNull().default(1),
    priceUsd: doublePrecision("price_usd").notNull().default(0.05), // $0.05 per ECO
    totalTokens: doublePrecision("total_tokens").notNull().default(15000000), // 15,000,000 ECO
    soldTokens: doublePrecision("sold_tokens").notNull().default(0),
    minPurchaseUsd: doublePrecision("min_purchase_usd").notNull().default(20),
    maxPurchaseUsd: doublePrecision("max_purchase_usd").notNull().default(50000),
    status: varchar("status", { length: 50 }).notNull().default("ACTIVE"), // UPCOMING, ACTIVE, COMPLETED
    startDate: timestamp("start_date").defaultNow().notNull(),
    endDate: timestamp("end_date"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
});
export const icoPurchases = pgTable("ico_purchases", {
    id: varchar("id", { length: 36 })
        .primaryKey()
        .$defaultFn(() => crypto.randomUUID()),
    userId: text("user_id")
        .notNull()
        .references(() => user.id, { onDelete: "cascade" }),
    roundId: varchar("round_id", { length: 36 })
        .notNull()
        .references(() => icoRounds.id, { onDelete: "cascade" }),
    tokensAllocated: doublePrecision("tokens_allocated").notNull(),
    currencyPaid: varchar("currency_paid", { length: 20 }).notNull(), // USDT, XRP, BTC, etc.
    amountPaid: doublePrecision("amount_paid").notNull(),
    usdValue: doublePrecision("usd_value").notNull(),
    xrplWalletAddress: text("xrpl_wallet_address"),
    status: varchar("status", { length: 50 }).notNull().default("CONFIRMED"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
});
export const icoRoundsRelations = relations(icoRounds, ({ many }) => ({
    purchases: many(icoPurchases),
}));
export const icoPurchasesRelations = relations(icoPurchases, ({ one }) => ({
    user: one(user, {
        fields: [icoPurchases.userId],
        references: [user.id],
    }),
    round: one(icoRounds, {
        fields: [icoPurchases.roundId],
        references: [icoRounds.id],
    }),
}));
// ==================== JOINT ACCOUNTS & AUDIT TRAIL ====================
export const jointAccountEmails = pgTable("joint_account_emails", {
    id: varchar("id", { length: 36 })
        .primaryKey()
        .$defaultFn(() => crypto.randomUUID()),
    userId: text("user_id")
        .notNull()
        .references(() => user.id, { onDelete: "cascade" }),
    email: text("email").notNull().unique(),
    holderName: text("holder_name").notNull(),
    emailVerified: boolean("email_verified").notNull().default(false),
    verificationToken: text("verification_token").unique(),
    verificationTokenExpiresAt: timestamp("verification_token_expires_at"),
    addedByAdminId: text("added_by_admin_id"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
});
export const sessionActors = pgTable("session_actors", {
    sessionToken: text("session_token").primaryKey(),
    userId: text("user_id")
        .notNull()
        .references(() => user.id, { onDelete: "cascade" }),
    actorEmail: text("actor_email").notNull(),
    actorName: text("actor_name").notNull(),
    isJointHolder: boolean("is_joint_holder").notNull().default(false),
    createdAt: timestamp("created_at").defaultNow().notNull(),
});
export const accountAuditLogs = pgTable("account_audit_logs", {
    id: varchar("id", { length: 36 })
        .primaryKey()
        .$defaultFn(() => crypto.randomUUID()),
    userId: text("user_id")
        .notNull()
        .references(() => user.id, { onDelete: "cascade" }),
    actorEmail: text("actor_email").notNull(),
    actorName: text("actor_name").notNull(),
    isJointHolder: boolean("is_joint_holder").notNull().default(false),
    action: varchar("action", { length: 100 }).notNull(),
    category: varchar("category", { length: 50 }).notNull().default("OTHER"),
    summary: text("summary").notNull(),
    method: varchar("method", { length: 10 }),
    path: text("path"),
    metadata: text("metadata"),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
});
export const jointAccountEmailsRelations = relations(jointAccountEmails, ({ one }) => ({
    user: one(user, {
        fields: [jointAccountEmails.userId],
        references: [user.id],
    }),
}));
export const accountAuditLogsRelations = relations(accountAuditLogs, ({ one }) => ({
    user: one(user, {
        fields: [accountAuditLogs.userId],
        references: [user.id],
    }),
}));

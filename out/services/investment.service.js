import { eq, desc, inArray } from "drizzle-orm";
import db from "../db/index.js";
import { investments, plans, user } from "../db/schema.js";
import { BalanceService } from "./balance.service.js";
import { PlansService } from "./plans.service.js";
import { mailService } from "./mail.service.js";
import { v4 as uuidv4 } from "uuid";
const balanceService = BalanceService.getInstance();
const plansService = PlansService.getInstance();
export class InvestmentService {
    constructor() { }
    static getInstance() {
        if (!InvestmentService.instance) {
            InvestmentService.instance = new InvestmentService();
        }
        return InvestmentService.instance;
    }
    async createInvestment(userId, planId, currency) {
        // 1. Get plan details
        const plan = await plansService.getPlan(planId);
        if (!plan) {
            throw new Error("Plan not found");
        }
        // 2. Check user balance
        const userBalance = await balanceService.getUserBalance(userId, currency);
        const planPriceString = plan.price.toString(); // Convert plan price to string for BigInt comparison
        if (!userBalance || balanceService.safeAmountToBigInt(userBalance.amount) < balanceService.safeAmountToBigInt(planPriceString)) {
            throw new Error(`Insufficient ${currency} balance`);
        }
        // 3. Decrement user balance (Consider using a transaction here for atomicity)
        await balanceService.decrementBalance(userId, currency, planPriceString);
        // 4. Create investment record
        // --- TODO: Implement actual profit calculation logic ---
        const calculatedTargetProfit = plan.maxRoiAmount; // Example: Using max ROI as target
        const calculatedNoOfROI = plan.duration; // Example: Using plan duration
        const calculatedProfitPercent = plan.percentage; // Example: Using plan percentage
        const calculatedNextProfit = 0; // Example: Needs logic based on schedule
        // --- End TODO ---
        const newInvestment = {
            id: uuidv4(),
            userId,
            planId,
            currency,
            txn: `txn_${uuidv4()}`, // Generate a unique transaction ID
            amount: plan.price,
            targetProfit: calculatedTargetProfit,
            currentProfit: 0, // Starts at 0
            status: "ACTIVE", // Start as active
            noOfROI: calculatedNoOfROI,
            profitPercent: calculatedProfitPercent,
            nextProfit: calculatedNextProfit,
            createdAt: new Date(),
            updatedAt: new Date(),
        };
        await db.insert(investments).values(newInvestment);
        // Send email notification
        const userRecord = await this.getUserById(userId);
        if (userRecord && userRecord.email) {
            await mailService.sendInvestmentNotification(userRecord.email, plan.price.toString(), plan.type, currency, "ACTIVE");
        }
        // Return the created investment object (including ID)
        const created = await this.getInvestmentById(newInvestment.id);
        return created;
    }
    async updateInvestmentStatus(investmentId, status) {
        const investment = await this.getInvestmentById(investmentId);
        if (!investment) {
            throw new Error("Investment not found");
        }
        await db
            .update(investments)
            .set({ status, updatedAt: new Date() })
            .where(eq(investments.id, investmentId));
        // Get plan details for the notification
        const plan = await plansService.getPlan(investment.planId);
        // Send email notification
        const userRecord = await this.getUserById(investment.userId);
        if (userRecord && userRecord.email && plan) {
            await mailService.sendInvestmentNotification(userRecord.email, investment.amount.toString(), plan.type, investment.currency, status);
        }
        return { success: true };
    }
    async getInvestmentById(investmentId, userId) {
        const result = await db
            .select()
            .from(investments)
            .where(eq(investments.id, investmentId))
            .limit(1);
        const investment = result[0];
        if (!investment) {
            return null;
        }
        // If userId is provided (non-admin request), check ownership
        if (userId && investment.userId !== userId) {
            // Throw or return null based on desired behavior for unauthorized access
            throw new Error("Access denied: Investment does not belong to user");
            // return null;
        }
        return investment;
    }
    async getUserInvestments(userId) {
        return await db
            .select()
            .from(investments)
            .where(eq(investments.userId, userId))
            .orderBy(desc(investments.createdAt));
    }
    async getAllInvestments() {
        // Consider adding pagination (e.g., limit, offset) for large datasets
        // TODO: Add pagination logic
        return await db
            .select({
            // Select specific fields instead of '*' for performance and clarity
            id: investments.id,
            userId: investments.userId,
            planId: investments.planId,
            currency: investments.currency,
            amount: investments.amount,
            targetProfit: investments.targetProfit,
            currentProfit: investments.currentProfit,
            nextProfit: investments.nextProfit,
            profitPercent: investments.profitPercent,
            noOfROI: investments.noOfROI,
            status: investments.status,
            createdAt: investments.createdAt,
            updatedAt: investments.updatedAt,
            userName: user.name,
            userEmail: user.email,
            planType: plans.type,
        })
            .from(investments)
            .leftJoin(user, eq(investments.userId, user.id))
            .leftJoin(plans, eq(investments.planId, plans.id))
            .orderBy(desc(investments.createdAt));
    }
    async updateInvestmentProfit(investmentId, currentProfit, nextProfit, adminUserId) {
        const investment = await this.getInvestmentById(investmentId);
        if (!investment) {
            throw new Error("Investment not found");
        }
        await db
            .update(investments)
            .set({
            currentProfit,
            nextProfit,
            updatedAt: new Date(),
        })
            .where(eq(investments.id, investmentId));
        if (adminUserId) {
            console.log(`Admin (${adminUserId}) updated investment (${investmentId}) profit: currentProfit=${currentProfit}, nextProfit=${nextProfit}`);
        }
        return { success: true };
    }
    async adminCreateInvestment(userId, planId, currency, amount, createdAt) {
        const plan = await plansService.getPlan(planId);
        if (!plan) {
            throw new Error("Plan not found");
        }
        const userRecord = await this.getUserById(userId);
        if (!userRecord) {
            throw new Error("User not found");
        }
        const targetDate = createdAt !== null && createdAt !== void 0 ? createdAt : new Date();
        const newInvestment = {
            id: uuidv4(),
            userId,
            planId,
            currency,
            txn: `admin_${uuidv4()}`,
            amount,
            targetProfit: plan.maxRoiAmount,
            currentProfit: 0,
            status: "ACTIVE",
            noOfROI: plan.duration,
            profitPercent: plan.percentage,
            nextProfit: 0,
            createdAt: targetDate,
            updatedAt: targetDate,
        };
        await db.insert(investments).values(newInvestment);
        return await this.getInvestmentById(newInvestment.id);
    }
    async deleteInvestment(investmentId) {
        const investment = await this.getInvestmentById(investmentId);
        if (!investment) {
            throw new Error("Investment not found");
        }
        await db.delete(investments).where(eq(investments.id, investmentId));
        return { success: true };
    }
    async deleteInvestments(investmentIds) {
        const result = await db
            .delete(investments)
            .where(inArray(investments.id, investmentIds));
        return { success: true, deletedCount: result[0].affectedRows };
    }
    // Add simple statistics method for a specific user
    async getUserSimpleInvestmentStats(userId) {
        const userInvestments = await this.getUserInvestments(userId);
        const totalCount = userInvestments.length;
        const totalInvestedAmountByCurrency = {
            USDT: "0",
            BTC: "0",
            ETH: "0",
            SOL: "0",
            BNB: "0",
            LTC: "0",
        };
        for (const investment of userInvestments) {
            const currency = investment.currency;
            if (currency && totalInvestedAmountByCurrency.hasOwnProperty(currency)) {
                totalInvestedAmountByCurrency[currency] = balanceService.bigIntToAmount(balanceService.safeAmountToBigInt(totalInvestedAmountByCurrency[currency]) +
                    balanceService.safeAmountToBigInt(investment.amount.toString()));
            }
        }
        return {
            totalCount,
            totalInvestedAmountByCurrency,
        };
    }
    // Helper method to get user by ID
    async getUserById(userId) {
        const userRecord = await db
            .select()
            .from(user)
            .where(eq(user.id, userId))
            .limit(1);
        return userRecord[0] || null;
    }
}

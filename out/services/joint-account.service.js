import crypto from "crypto";
import { and, desc, eq, ilike, sql } from "drizzle-orm";
import db from "../db/index.js";
import { accountAuditLogs, jointAccountEmails, sessionActors, user, } from "../db/schema.js";
import { mailService } from "./mail.service.js";
export class JointAccountService {
    /**
     * Normalize email for consistent lookup and storage
     */
    static normalizeEmail(email) {
        return email.trim().toLowerCase();
    }
    /**
     * Resolve an email during sign-in or password reset.
     * Checks if it belongs to a joint account co-holder.
     */
    static async resolveEmailForAuth(email) {
        const normalized = this.normalizeEmail(email);
        const [joint] = await db
            .select({
            id: jointAccountEmails.id,
            userId: jointAccountEmails.userId,
            email: jointAccountEmails.email,
            holderName: jointAccountEmails.holderName,
            emailVerified: jointAccountEmails.emailVerified,
            primaryEmail: user.email,
        })
            .from(jointAccountEmails)
            .innerJoin(user, eq(jointAccountEmails.userId, user.id))
            .where(ilike(jointAccountEmails.email, normalized))
            .limit(1);
        if (joint) {
            return {
                isJoint: true,
                verified: joint.emailVerified,
                primaryEmail: joint.primaryEmail,
                userId: joint.userId,
                actorEmail: joint.email,
                actorName: joint.holderName,
            };
        }
        // Check if it's a primary user email
        const [primary] = await db
            .select({ id: user.id, email: user.email, name: user.name })
            .from(user)
            .where(ilike(user.email, normalized))
            .limit(1);
        if (primary) {
            return {
                isJoint: false,
                verified: true,
                primaryEmail: primary.email,
                userId: primary.id,
                actorEmail: primary.email,
                actorName: primary.name,
            };
        }
        return {
            isJoint: false,
            verified: false,
            actorEmail: normalized,
        };
    }
    /**
     * Admin: Add a secondary email to an existing user account (making it a joint account).
     */
    static async addJointMember(params) {
        const normalizedEmail = this.normalizeEmail(params.email);
        const trimmedName = params.holderName.trim();
        if (!normalizedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
            throw new Error("Please provide a valid email address");
        }
        if (!trimmedName) {
            throw new Error("Co-holder name is required");
        }
        // Ensure target user exists
        const [targetUser] = await db
            .select()
            .from(user)
            .where(eq(user.id, params.userId))
            .limit(1);
        if (!targetUser) {
            throw new Error("Target user account not found");
        }
        // Ensure email is not already used as any primary user email
        const [existingPrimary] = await db
            .select({ id: user.id })
            .from(user)
            .where(ilike(user.email, normalizedEmail))
            .limit(1);
        if (existingPrimary) {
            throw new Error("This email is already registered as a primary account");
        }
        // Ensure email is not already linked to any joint account
        const [existingJoint] = await db
            .select({ id: jointAccountEmails.id })
            .from(jointAccountEmails)
            .where(ilike(jointAccountEmails.email, normalizedEmail))
            .limit(1);
        if (existingJoint) {
            throw new Error("This email is already linked to a joint account");
        }
        const token = crypto.randomBytes(32).toString("hex");
        const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24 hours
        const id = crypto.randomUUID();
        const [created] = await db
            .insert(jointAccountEmails)
            .values({
            id,
            userId: params.userId,
            email: normalizedEmail,
            holderName: trimmedName,
            emailVerified: false,
            verificationToken: token,
            verificationTokenExpiresAt: expiresAt,
            addedByAdminId: params.adminId,
            createdAt: new Date(),
            updatedAt: new Date(),
        })
            .returning();
        const frontendUrl = (process.env.FRONTEND_URL || "https://ecohavest.org").replace(/\/$/, "");
        const verificationUrl = `${frontendUrl}/verify-joint-email?token=${token}`;
        await mailService.sendJointVerificationEmail(normalizedEmail, trimmedName, targetUser.name, verificationUrl);
        await this.logAuditEvent({
            userId: params.userId,
            actorEmail: params.adminEmail,
            actorName: "Admin",
            isJointHolder: false,
            action: "JOINT_MEMBER_ADDED",
            category: "JOINT_ACCOUNT",
            summary: `Admin added ${trimmedName} (${normalizedEmail}) as a joint account holder (verification sent)`,
            metadata: {
                memberId: id,
                memberEmail: normalizedEmail,
                holderName: trimmedName,
            },
            ipAddress: params.ipAddress,
            userAgent: params.userAgent,
        });
        return {
            id: created.id,
            userId: created.userId,
            email: created.email,
            holderName: created.holderName,
            emailVerified: created.emailVerified,
            createdAt: created.createdAt,
            updatedAt: created.updatedAt,
        };
    }
    /**
     * Public: Verify a joint account email using its verification token.
     */
    static async verifyJointEmail(token, ipAddress, userAgent) {
        if (!token || !token.trim()) {
            throw new Error("Verification token is required");
        }
        const [record] = await db
            .select({
            id: jointAccountEmails.id,
            userId: jointAccountEmails.userId,
            email: jointAccountEmails.email,
            holderName: jointAccountEmails.holderName,
            emailVerified: jointAccountEmails.emailVerified,
            verificationTokenExpiresAt: jointAccountEmails.verificationTokenExpiresAt,
            primaryEmail: user.email,
            primaryName: user.name,
        })
            .from(jointAccountEmails)
            .innerJoin(user, eq(jointAccountEmails.userId, user.id))
            .where(eq(jointAccountEmails.verificationToken, token.trim()))
            .limit(1);
        if (!record) {
            throw new Error("Invalid or already used verification link");
        }
        if (record.verificationTokenExpiresAt &&
            record.verificationTokenExpiresAt.getTime() < Date.now()) {
            throw new Error("Verification link has expired. Please ask an administrator to resend it.");
        }
        await db
            .update(jointAccountEmails)
            .set({
            emailVerified: true,
            verificationToken: null,
            verificationTokenExpiresAt: null,
            updatedAt: new Date(),
        })
            .where(eq(jointAccountEmails.id, record.id));
        await this.logAuditEvent({
            userId: record.userId,
            actorEmail: record.email,
            actorName: record.holderName,
            isJointHolder: true,
            action: "JOINT_MEMBER_VERIFIED",
            category: "JOINT_ACCOUNT",
            summary: `${record.holderName} (${record.email}) verified their email and activated joint account access`,
            metadata: { memberId: record.id, memberEmail: record.email },
            ipAddress,
            userAgent,
        });
        // Notify both primary and newly verified joint email
        await mailService.sendJointActivatedNotification(record.primaryEmail, record.holderName, record.email);
        return {
            email: record.email,
            holderName: record.holderName,
            primaryAccountName: record.primaryName,
        };
    }
    /**
     * Admin: Resend verification email for an unverified joint member.
     */
    static async resendVerificationEmail(memberId, adminEmail) {
        const [record] = await db
            .select({
            id: jointAccountEmails.id,
            userId: jointAccountEmails.userId,
            email: jointAccountEmails.email,
            holderName: jointAccountEmails.holderName,
            emailVerified: jointAccountEmails.emailVerified,
            primaryName: user.name,
        })
            .from(jointAccountEmails)
            .innerJoin(user, eq(jointAccountEmails.userId, user.id))
            .where(eq(jointAccountEmails.id, memberId))
            .limit(1);
        if (!record) {
            throw new Error("Joint account member not found");
        }
        if (record.emailVerified) {
            throw new Error("This email is already verified");
        }
        const token = crypto.randomBytes(32).toString("hex");
        const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
        await db
            .update(jointAccountEmails)
            .set({
            verificationToken: token,
            verificationTokenExpiresAt: expiresAt,
            updatedAt: new Date(),
        })
            .where(eq(jointAccountEmails.id, memberId));
        const frontendUrl = (process.env.FRONTEND_URL || "https://ecohavest.org").replace(/\/$/, "");
        const verificationUrl = `${frontendUrl}/verify-joint-email?token=${token}`;
        await mailService.sendJointVerificationEmail(record.email, record.holderName, record.primaryName, verificationUrl);
        await this.logAuditEvent({
            userId: record.userId,
            actorEmail: adminEmail,
            actorName: "Admin",
            isJointHolder: false,
            action: "JOINT_VERIFICATION_RESENT",
            category: "JOINT_ACCOUNT",
            summary: `Admin resent verification email to ${record.holderName} (${record.email})`,
            metadata: { memberId, memberEmail: record.email },
        });
        return { success: true };
    }
    /**
     * Admin: Remove a joint account member and revoke all their active sessions.
     */
    static async removeJointMember(memberId, adminEmail, ipAddress, userAgent) {
        const [record] = await db
            .select()
            .from(jointAccountEmails)
            .where(eq(jointAccountEmails.id, memberId))
            .limit(1);
        if (!record) {
            throw new Error("Joint account member not found");
        }
        // Revoke any active Better Auth sessions belonging to this joint holder
        const actorSessions = await db
            .select({ sessionToken: sessionActors.sessionToken })
            .from(sessionActors)
            .where(and(eq(sessionActors.userId, record.userId), ilike(sessionActors.actorEmail, record.email)));
        for (const s of actorSessions) {
            await db.execute(sql `DELETE FROM "session" WHERE token = ${s.sessionToken}`);
            await db
                .delete(sessionActors)
                .where(eq(sessionActors.sessionToken, s.sessionToken));
        }
        await db
            .delete(jointAccountEmails)
            .where(eq(jointAccountEmails.id, memberId));
        await this.logAuditEvent({
            userId: record.userId,
            actorEmail: adminEmail,
            actorName: "Admin",
            isJointHolder: false,
            action: "JOINT_MEMBER_REMOVED",
            category: "JOINT_ACCOUNT",
            summary: `Admin removed ${record.holderName} (${record.email}) from the joint account`,
            metadata: { memberId, memberEmail: record.email },
            ipAddress,
            userAgent,
        });
        return { success: true };
    }
    /**
     * List joint members for a user account.
     */
    static async getJointMembers(userId) {
        const [primary] = await db
            .select({
            id: user.id,
            name: user.name,
            email: user.email,
            emailVerified: user.emailVerified,
            createdAt: user.createdAt,
        })
            .from(user)
            .where(eq(user.id, userId))
            .limit(1);
        const members = await db
            .select({
            id: jointAccountEmails.id,
            userId: jointAccountEmails.userId,
            email: jointAccountEmails.email,
            holderName: jointAccountEmails.holderName,
            emailVerified: jointAccountEmails.emailVerified,
            createdAt: jointAccountEmails.createdAt,
            updatedAt: jointAccountEmails.updatedAt,
        })
            .from(jointAccountEmails)
            .where(eq(jointAccountEmails.userId, userId))
            .orderBy(desc(jointAccountEmails.createdAt));
        return {
            primary: primary || null,
            members,
        };
    }
    /**
     * Record which email signed in for a given session token.
     */
    static async recordSessionActor(params) {
        try {
            await db
                .insert(sessionActors)
                .values({
                sessionToken: params.sessionToken,
                userId: params.userId,
                actorEmail: this.normalizeEmail(params.actorEmail),
                actorName: params.actorName,
                isJointHolder: params.isJointHolder,
                createdAt: new Date(),
            })
                .onConflictDoUpdate({
                target: sessionActors.sessionToken,
                set: {
                    actorEmail: this.normalizeEmail(params.actorEmail),
                    actorName: params.actorName,
                    isJointHolder: params.isJointHolder,
                },
            });
        }
        catch (error) {
            console.error("Failed to record session actor:", error);
        }
    }
    /**
     * Look up which email/holder owns a given session token.
     */
    static async getSessionActor(sessionToken) {
        try {
            const [row] = await db
                .select()
                .from(sessionActors)
                .where(eq(sessionActors.sessionToken, sessionToken))
                .limit(1);
            if (!row)
                return null;
            return {
                userId: row.userId,
                actorEmail: row.actorEmail,
                actorName: row.actorName,
                isJointHolder: row.isJointHolder,
            };
        }
        catch (error) {
            console.error("Failed to lookup session actor:", error);
            return null;
        }
    }
    /**
     * Remove session actor record on sign-out.
     */
    static async deleteSessionActor(sessionToken) {
        try {
            await db
                .delete(sessionActors)
                .where(eq(sessionActors.sessionToken, sessionToken));
        }
        catch (error) {
            console.error("Failed to delete session actor:", error);
        }
    }
    /**
     * Write an entry to account_audit_logs.
     */
    static async logAuditEvent(params) {
        try {
            await db.insert(accountAuditLogs).values({
                id: crypto.randomUUID(),
                userId: params.userId,
                actorEmail: this.normalizeEmail(params.actorEmail),
                actorName: params.actorName,
                isJointHolder: params.isJointHolder,
                action: params.action,
                category: params.category,
                summary: params.summary,
                method: params.method || null,
                path: params.path || null,
                metadata: params.metadata ? JSON.stringify(params.metadata) : null,
                ipAddress: params.ipAddress || null,
                userAgent: params.userAgent || null,
                createdAt: new Date(),
            });
        }
        catch (error) {
            console.error("Failed to write audit log:", error);
        }
    }
    /**
     * Fetch paginated audit logs for an account, with optional category & actorEmail filters.
     */
    static async getAuditLogs(userId, options) {
        var _a;
        const limit = Math.min(Math.max((options === null || options === void 0 ? void 0 : options.limit) || 50, 1), 200);
        const offset = Math.max((options === null || options === void 0 ? void 0 : options.offset) || 0, 0);
        const conditions = [eq(accountAuditLogs.userId, userId)];
        if ((options === null || options === void 0 ? void 0 : options.category) && options.category !== "ALL") {
            conditions.push(eq(accountAuditLogs.category, options.category));
        }
        if ((options === null || options === void 0 ? void 0 : options.actorEmail) && options.actorEmail !== "ALL") {
            conditions.push(ilike(accountAuditLogs.actorEmail, this.normalizeEmail(options.actorEmail)));
        }
        const whereClause = conditions.length === 1 ? conditions[0] : and(...conditions);
        const [logs, countResult] = await Promise.all([
            db
                .select()
                .from(accountAuditLogs)
                .where(whereClause)
                .orderBy(desc(accountAuditLogs.createdAt))
                .limit(limit)
                .offset(offset),
            db
                .select({ count: sql `count(*)::int` })
                .from(accountAuditLogs)
                .where(whereClause),
        ]);
        return {
            logs: logs.map((l) => (Object.assign(Object.assign({}, l), { metadata: l.metadata ? safeJsonParse(l.metadata) : null }))),
            total: ((_a = countResult[0]) === null || _a === void 0 ? void 0 : _a.count) || 0,
            limit,
            offset,
        };
    }
}
function safeJsonParse(str) {
    try {
        return JSON.parse(str);
    }
    catch (_a) {
        return null;
    }
}

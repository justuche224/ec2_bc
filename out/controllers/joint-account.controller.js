import { JointAccountService } from "../services/joint-account.service.js";
function getClientIp(c) {
    var _a, _b;
    return (((_b = (_a = c.req.header("x-forwarded-for")) === null || _a === void 0 ? void 0 : _a.split(",")[0]) === null || _b === void 0 ? void 0 : _b.trim()) ||
        c.req.header("x-real-ip") ||
        undefined);
}
export class JointAccountController {
    /**
     * Public: GET /api/joint-account/verify?token=...
     */
    static async verifyEmail(c) {
        try {
            const token = c.req.query("token") || "";
            const result = await JointAccountService.verifyJointEmail(token, getClientIp(c), c.req.header("user-agent") || undefined);
            return c.json({
                success: true,
                message: "Your email has been verified. You can now sign in with your email and the shared account password.",
                data: result,
            });
        }
        catch (error) {
            return c.json({
                success: false,
                error: error instanceof Error
                    ? error.message
                    : "Failed to verify joint account email",
            }, 400);
        }
    }
    /**
     * Auth: GET /api/joint-account/me
     * Returns current actor identity + primary & linked joint holders for the signed-in account.
     */
    static async getMyJointAccount(c) {
        try {
            const currentUser = c.get("user");
            const actorEmail = c.get("actorEmail") || currentUser.email;
            const actorName = c.get("actorName") || currentUser.name;
            const isJointHolder = Boolean(c.get("isJointHolder"));
            const accountInfo = await JointAccountService.getJointMembers(currentUser.id);
            return c.json({
                success: true,
                data: {
                    currentActor: {
                        email: actorEmail,
                        name: actorName,
                        isJointHolder,
                    },
                    primary: accountInfo.primary,
                    members: accountInfo.members,
                },
            });
        }
        catch (error) {
            return c.json({
                success: false,
                error: error instanceof Error
                    ? error.message
                    : "Failed to load joint account details",
            }, 500);
        }
    }
    /**
     * Auth: GET /api/joint-account/audit-logs
     * Both primary and joint holders can view the full audit trail of who did what.
     */
    static async getMyAuditLogs(c) {
        try {
            const currentUser = c.get("user");
            const category = c.req.query("category");
            const actorEmail = c.req.query("actorEmail");
            const limit = Number(c.req.query("limit") || 50);
            const offset = Number(c.req.query("offset") || 0);
            const result = await JointAccountService.getAuditLogs(currentUser.id, {
                category,
                actorEmail,
                limit,
                offset,
            });
            return c.json({
                success: true,
                data: result,
            });
        }
        catch (error) {
            return c.json({
                success: false,
                error: error instanceof Error
                    ? error.message
                    : "Failed to fetch audit logs",
            }, 500);
        }
    }
    /**
     * Admin: GET /api/joint-account/admin/users/:userId/members
     */
    static async adminGetMembers(c) {
        try {
            const userId = c.req.param("userId");
            const result = await JointAccountService.getJointMembers(userId);
            return c.json({ success: true, data: result });
        }
        catch (error) {
            return c.json({
                success: false,
                error: error instanceof Error
                    ? error.message
                    : "Failed to fetch joint members",
            }, 500);
        }
    }
    /**
     * Admin: POST /api/joint-account/admin/users/:userId/members
     */
    static async adminAddMember(c) {
        try {
            const userId = c.req.param("userId");
            const adminUser = c.get("user");
            const adminEmail = c.get("actorEmail") || adminUser.email;
            const body = await c.req.json();
            if (!body.email || !body.holderName) {
                return c.json({ success: false, error: "email and holderName are required" }, 400);
            }
            const member = await JointAccountService.addJointMember({
                userId,
                email: body.email,
                holderName: body.holderName,
                adminId: adminUser.id,
                adminEmail,
                ipAddress: getClientIp(c),
                userAgent: c.req.header("user-agent") || undefined,
            });
            return c.json({
                success: true,
                message: "Joint account member added. A verification email has been sent.",
                data: member,
            }, 201);
        }
        catch (error) {
            return c.json({
                success: false,
                error: error instanceof Error
                    ? error.message
                    : "Failed to add joint member",
            }, 400);
        }
    }
    /**
     * Admin: POST /api/joint-account/admin/members/:memberId/resend-verification
     */
    static async adminResendVerification(c) {
        try {
            const memberId = c.req.param("memberId");
            const adminUser = c.get("user");
            const adminEmail = c.get("actorEmail") || adminUser.email;
            await JointAccountService.resendVerificationEmail(memberId, adminEmail);
            return c.json({
                success: true,
                message: "Verification email resent successfully.",
            });
        }
        catch (error) {
            return c.json({
                success: false,
                error: error instanceof Error
                    ? error.message
                    : "Failed to resend verification email",
            }, 400);
        }
    }
    /**
     * Admin: DELETE /api/joint-account/admin/members/:memberId
     */
    static async adminRemoveMember(c) {
        try {
            const memberId = c.req.param("memberId");
            const adminUser = c.get("user");
            const adminEmail = c.get("actorEmail") || adminUser.email;
            await JointAccountService.removeJointMember(memberId, adminEmail, getClientIp(c), c.req.header("user-agent") || undefined);
            return c.json({
                success: true,
                message: "Joint account member removed and active sessions revoked.",
            });
        }
        catch (error) {
            return c.json({
                success: false,
                error: error instanceof Error
                    ? error.message
                    : "Failed to remove joint member",
            }, 400);
        }
    }
    /**
     * Admin: GET /api/joint-account/admin/users/:userId/audit-logs
     */
    static async adminGetUserAuditLogs(c) {
        try {
            const userId = c.req.param("userId");
            const category = c.req.query("category");
            const actorEmail = c.req.query("actorEmail");
            const limit = Number(c.req.query("limit") || 50);
            const offset = Number(c.req.query("offset") || 0);
            const result = await JointAccountService.getAuditLogs(userId, {
                category,
                actorEmail,
                limit,
                offset,
            });
            return c.json({ success: true, data: result });
        }
        catch (error) {
            return c.json({
                success: false,
                error: error instanceof Error
                    ? error.message
                    : "Failed to fetch user audit logs",
            }, 500);
        }
    }
}

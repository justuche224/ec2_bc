import { auth } from "../lib/auth.js";
import { JointAccountService, } from "../services/joint-account.service.js";
const MUTATING_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);
const SENSITIVE_KEYS = new Set([
    "password",
    "newPassword",
    "currentPassword",
    "token",
    "secret",
    "pin",
    "otp",
]);
function sanitizeBody(obj) {
    if (!obj || typeof obj !== "object" || Array.isArray(obj))
        return undefined;
    const result = {};
    for (const [key, val] of Object.entries(obj)) {
        if (SENSITIVE_KEYS.has(key))
            continue;
        if (typeof val === "string" && val.length > 200) {
            result[key] = `${val.slice(0, 200)}...`;
        }
        else if (typeof val === "string" ||
            typeof val === "number" ||
            typeof val === "boolean") {
            result[key] = val;
        }
    }
    return Object.keys(result).length > 0 ? result : undefined;
}
function describeAction(method, path, body) {
    // Skip admin management routes and chatbot messages from user's own account audit trail
    if (path.startsWith("/api/joint-account/admin") ||
        path.startsWith("/api/admin/") ||
        path.startsWith("/api/chatbot")) {
        return null;
    }
    const amountStr = (body === null || body === void 0 ? void 0 : body.amount) !== undefined
        ? ` (${body.amount}${body.currency ? ` ${body.currency}` : ""})`
        : "";
    if (path.startsWith("/api/deposit")) {
        return {
            category: "DEPOSIT",
            action: method === "POST" ? "DEPOSIT_INITIATED" : "DEPOSIT_UPDATED",
            summary: method === "POST"
                ? `Initiated a deposit${amountStr}`
                : `Updated deposit details`,
        };
    }
    if (path.startsWith("/api/withdrawal")) {
        return {
            category: "WITHDRAWAL",
            action: method === "POST" ? "WITHDRAWAL_REQUESTED" : "WITHDRAWAL_UPDATED",
            summary: method === "POST"
                ? `Requested a withdrawal${amountStr}`
                : `Updated a withdrawal`,
        };
    }
    if (path.startsWith("/api/transfers")) {
        return {
            category: "TRANSFER",
            action: "TRANSFER_INITIATED",
            summary: `Initiated a transfer${amountStr}`,
        };
    }
    if (path.startsWith("/api/investments")) {
        return {
            category: "INVESTMENT",
            action: method === "POST" ? "INVESTMENT_CREATED" : "INVESTMENT_UPDATED",
            summary: method === "POST"
                ? `Created an investment${amountStr}`
                : `Updated an investment`,
        };
    }
    if (path.startsWith("/api/crowdfunding")) {
        return {
            category: "INVESTMENT",
            action: "CROWDFUNDING_ACTION",
            summary: `Participated in crowdfunding${amountStr}`,
        };
    }
    if (path.startsWith("/api/ico")) {
        return {
            category: "INVESTMENT",
            action: "ICO_PURCHASE",
            summary: `Submitted an ICO token purchase${amountStr}`,
        };
    }
    if (path.startsWith("/api/airdrop")) {
        return {
            category: "ACCOUNT",
            action: "AIRDROP_ACTION",
            summary: `Submitted an airdrop action`,
        };
    }
    if (path.startsWith("/api/kyc")) {
        return {
            category: "ACCOUNT",
            action: "KYC_SUBMITTED",
            summary: `Submitted or updated KYC verification`,
        };
    }
    if (path.startsWith("/api/users")) {
        return {
            category: "ACCOUNT",
            action: method === "DELETE" ? "ACCOUNT_DELETED" : "PROFILE_UPDATED",
            summary: method === "DELETE"
                ? `Deleted user record`
                : `Updated account profile information`,
        };
    }
    if (path.startsWith("/api/beneficiaries")) {
        const verb = method === "POST"
            ? "Added"
            : method === "DELETE"
                ? "Removed"
                : "Updated";
        return {
            category: "ACCOUNT",
            action: `BENEFICIARY_${verb.toUpperCase()}`,
            summary: `${verb} a beneficiary`,
        };
    }
    if (path.startsWith("/api/wallet")) {
        return {
            category: "ACCOUNT",
            action: "WALLET_UPDATED",
            summary: `Modified wallet settings`,
        };
    }
    if (path.startsWith("/api/academy")) {
        return {
            category: "OTHER",
            action: "ACADEMY_ACTION",
            summary: `Completed an academy action`,
        };
    }
    return {
        category: "OTHER",
        action: `${method}_ACTION`,
        summary: `Performed ${method} on ${path}`,
    };
}
export const requireAuth = async (c, next) => {
    var _a, _b, _c;
    const session = await auth.api.getSession(c.req.raw);
    if (!session || !session.user) {
        return c.json({ error: "Unauthorized" }, 401);
    }
    const actor = await JointAccountService.getSessionActor(session.session.token);
    const actorEmail = (actor === null || actor === void 0 ? void 0 : actor.actorEmail) || session.user.email;
    const actorName = (actor === null || actor === void 0 ? void 0 : actor.actorName) || session.user.name || session.user.email;
    const isJointHolder = (actor === null || actor === void 0 ? void 0 : actor.isJointHolder) || false;
    c.set("user", session.user);
    c.set("session", session.session);
    c.set("actorEmail", actorEmail);
    c.set("actorName", actorName);
    c.set("isJointHolder", isJointHolder);
    const method = c.req.method.toUpperCase();
    const path = new URL(c.req.url).pathname;
    // Snapshot sanitized JSON body before downstream handler consumes the stream
    let sanitizedBody;
    if (MUTATING_METHODS.has(method) &&
        ((_a = c.req.header("content-type")) === null || _a === void 0 ? void 0 : _a.includes("application/json"))) {
        try {
            const clonedJson = await c.req.raw.clone().json();
            sanitizedBody = sanitizeBody(clonedJson);
        }
        catch (_d) {
            // ignore non-JSON or empty bodies
        }
    }
    await next();
    // Record audit trail for successful mutating requests
    if (MUTATING_METHODS.has(method) &&
        c.res.status >= 200 &&
        c.res.status < 300) {
        const descriptor = describeAction(method, path, sanitizedBody);
        if (descriptor) {
            const ipAddress = ((_c = (_b = c.req.header("x-forwarded-for")) === null || _b === void 0 ? void 0 : _b.split(",")[0]) === null || _c === void 0 ? void 0 : _c.trim()) ||
                c.req.header("x-real-ip") ||
                undefined;
            const userAgent = c.req.header("user-agent") || undefined;
            // Fire-and-forget so it doesn't delay the response
            void JointAccountService.logAuditEvent({
                userId: session.user.id,
                actorEmail,
                actorName,
                isJointHolder,
                action: descriptor.action,
                category: descriptor.category,
                summary: descriptor.summary,
                method,
                path,
                metadata: sanitizedBody,
                ipAddress,
                userAgent,
            });
        }
    }
};
export const requireAdmin = async (c, next) => {
    const user = c.get("user");
    if (!user || user.role !== "ADMIN") {
        return c.json({ error: "Unauthorized: Admin access required" }, 403);
    }
    await next();
};

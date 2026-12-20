import { auth } from "./auth.js";
import { JointAccountService } from "../services/joint-account.service.js";
function getClientIp(c) {
    var _a, _b;
    return (((_b = (_a = c.req.header("x-forwarded-for")) === null || _a === void 0 ? void 0 : _a.split(",")[0]) === null || _b === void 0 ? void 0 : _b.trim()) ||
        c.req.header("x-real-ip") ||
        undefined);
}
function extractSessionTokenFromCookieHeader(setCookieHeader) {
    if (!setCookieHeader)
        return null;
    const match = setCookieHeader.match(/(?:__Secure-)?better-auth\.session_token=([^;]+)/);
    if (!match)
        return null;
    const rawValue = decodeURIComponent(match[1]);
    // Better Auth signs cookie values as "<token>.<signature>"
    return rawValue.split(".")[0] || null;
}
function buildRewrittenRequest(origReq, newBodyObj) {
    const headers = new Headers(origReq.headers);
    headers.delete("content-length");
    headers.set("content-type", "application/json");
    return new Request(origReq.url, {
        method: origReq.method,
        headers,
        body: JSON.stringify(newBodyObj),
    });
}
/**
 * Wraps Better Auth's handler to support:
 * 1. Signing in with a verified joint account email using the shared password
 * 2. Tracking which email signed into each session (session_actors)
 * 3. Resolving joint emails on password reset requests (with fan-out to both emails)
 * 4. Logging auth events (SIGN_IN, SIGN_OUT, PASSWORD_RESET_REQUESTED, PASSWORD_CHANGED)
 */
export async function handleAuthRequest(c) {
    var _a, _b;
    const url = new URL(c.req.url);
    const pathname = url.pathname;
    const method = c.req.method.toUpperCase();
    const ipAddress = getClientIp(c);
    const userAgent = c.req.header("user-agent") || undefined;
    // 1. Sign-in with email & password
    if (method === "POST" && pathname.endsWith("/sign-in/email")) {
        let body = null;
        try {
            body = (await c.req.raw.clone().json());
        }
        catch (_c) {
            return auth.handler(c.req.raw);
        }
        const inputEmail = typeof (body === null || body === void 0 ? void 0 : body.email) === "string" ? body.email.trim() : "";
        if (!inputEmail) {
            return auth.handler(c.req.raw);
        }
        const resolved = await JointAccountService.resolveEmailForAuth(inputEmail);
        // Block unverified joint account emails
        if (resolved.isJoint && !resolved.verified) {
            return c.json({
                code: "EMAIL_NOT_VERIFIED",
                message: "Please verify your email address before signing in to this joint account.",
            }, 403);
        }
        // Rewrite email to primary email if signing in via verified joint email
        const forwardedReq = resolved.isJoint && resolved.primaryEmail
            ? buildRewrittenRequest(c.req.raw, Object.assign(Object.assign({}, body), { email: resolved.primaryEmail }))
            : c.req.raw;
        const response = await auth.handler(forwardedReq);
        if (response.ok) {
            try {
                const cloned = response.clone();
                const data = (await cloned.json());
                const sessionToken = (data === null || data === void 0 ? void 0 : data.token) ||
                    extractSessionTokenFromCookieHeader(response.headers.get("set-cookie"));
                const userId = ((_a = data === null || data === void 0 ? void 0 : data.user) === null || _a === void 0 ? void 0 : _a.id) || resolved.userId;
                const actorEmail = resolved.actorEmail;
                const actorName = resolved.actorName || ((_b = data === null || data === void 0 ? void 0 : data.user) === null || _b === void 0 ? void 0 : _b.name) || resolved.actorEmail;
                if (sessionToken && userId) {
                    await JointAccountService.recordSessionActor({
                        sessionToken,
                        userId,
                        actorEmail,
                        actorName,
                        isJointHolder: resolved.isJoint,
                    });
                }
                if (userId) {
                    await JointAccountService.logAuditEvent({
                        userId,
                        actorEmail,
                        actorName,
                        isJointHolder: resolved.isJoint,
                        action: "SIGN_IN",
                        category: "AUTH",
                        summary: `${actorName} (${actorEmail}) signed in`,
                        method,
                        path: pathname,
                        ipAddress,
                        userAgent,
                    });
                }
            }
            catch (err) {
                console.error("Failed to record joint sign-in actor/audit:", err);
            }
        }
        return response;
    }
    // 2. Forgot password / Request password reset
    if (method === "POST" &&
        (pathname.endsWith("/forget-password") ||
            pathname.endsWith("/request-password-reset"))) {
        let body = null;
        try {
            body = (await c.req.raw.clone().json());
        }
        catch (_d) {
            return auth.handler(c.req.raw);
        }
        const inputEmail = typeof (body === null || body === void 0 ? void 0 : body.email) === "string" ? body.email.trim() : "";
        if (!inputEmail) {
            return auth.handler(c.req.raw);
        }
        const resolved = await JointAccountService.resolveEmailForAuth(inputEmail);
        if (resolved.isJoint && !resolved.verified) {
            return c.json({
                code: "EMAIL_NOT_VERIFIED",
                message: "Please verify your email address before requesting a password reset.",
            }, 403);
        }
        const forwardedReq = resolved.isJoint && resolved.primaryEmail
            ? buildRewrittenRequest(c.req.raw, Object.assign(Object.assign({}, body), { email: resolved.primaryEmail }))
            : c.req.raw;
        const response = await auth.handler(forwardedReq);
        if (response.ok && resolved.userId) {
            await JointAccountService.logAuditEvent({
                userId: resolved.userId,
                actorEmail: resolved.actorEmail,
                actorName: resolved.actorName || resolved.actorEmail,
                isJointHolder: resolved.isJoint,
                action: "PASSWORD_RESET_REQUESTED",
                category: "AUTH",
                summary: `${resolved.actorName || resolved.actorEmail} (${resolved.actorEmail}) requested a password reset (sent to all verified account emails)`,
                method,
                path: pathname,
                ipAddress,
                userAgent,
            });
        }
        return response;
    }
    // 3. Sign-out
    if (method === "POST" && pathname.endsWith("/sign-out")) {
        try {
            const session = await auth.api.getSession(c.req.raw);
            if ((session === null || session === void 0 ? void 0 : session.user) && (session === null || session === void 0 ? void 0 : session.session)) {
                const actor = await JointAccountService.getSessionActor(session.session.token);
                const actorEmail = (actor === null || actor === void 0 ? void 0 : actor.actorEmail) || session.user.email;
                const actorName = (actor === null || actor === void 0 ? void 0 : actor.actorName) || session.user.name || actorEmail;
                const isJointHolder = (actor === null || actor === void 0 ? void 0 : actor.isJointHolder) || false;
                const response = await auth.handler(c.req.raw);
                if (response.ok) {
                    await JointAccountService.deleteSessionActor(session.session.token);
                    await JointAccountService.logAuditEvent({
                        userId: session.user.id,
                        actorEmail,
                        actorName,
                        isJointHolder,
                        action: "SIGN_OUT",
                        category: "AUTH",
                        summary: `${actorName} (${actorEmail}) signed out`,
                        method,
                        path: pathname,
                        ipAddress,
                        userAgent,
                    });
                }
                return response;
            }
        }
        catch (err) {
            console.error("Failed to audit sign-out:", err);
        }
        return auth.handler(c.req.raw);
    }
    // 4. Change password
    if (method === "POST" && pathname.endsWith("/change-password")) {
        let sessionInfo = null;
        try {
            const session = await auth.api.getSession(c.req.raw);
            if ((session === null || session === void 0 ? void 0 : session.user) && (session === null || session === void 0 ? void 0 : session.session)) {
                const actor = await JointAccountService.getSessionActor(session.session.token);
                sessionInfo = {
                    userId: session.user.id,
                    actorEmail: (actor === null || actor === void 0 ? void 0 : actor.actorEmail) || session.user.email,
                    actorName: (actor === null || actor === void 0 ? void 0 : actor.actorName) || session.user.name || session.user.email,
                    isJointHolder: (actor === null || actor === void 0 ? void 0 : actor.isJointHolder) || false,
                };
            }
        }
        catch (_e) {
            // ignore
        }
        const response = await auth.handler(c.req.raw);
        if (response.ok && sessionInfo) {
            await JointAccountService.logAuditEvent({
                userId: sessionInfo.userId,
                actorEmail: sessionInfo.actorEmail,
                actorName: sessionInfo.actorName,
                isJointHolder: sessionInfo.isJointHolder,
                action: "PASSWORD_CHANGED",
                category: "AUTH",
                summary: `${sessionInfo.actorName} (${sessionInfo.actorEmail}) changed the shared account password`,
                method,
                path: pathname,
                ipAddress,
                userAgent,
            });
        }
        return response;
    }
    return auth.handler(c.req.raw);
}

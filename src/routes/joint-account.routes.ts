import { Hono } from "hono";
import { JointAccountController } from "../controllers/joint-account.controller.js";
import { requireAdmin, requireAuth } from "../middleware/auth.js";

const jointAccountRouter = new Hono();

// Public email verification endpoint
jointAccountRouter.get("/verify", JointAccountController.verifyEmail);

// Authenticated account holder routes (accessible to both primary and joint holders)
jointAccountRouter.get("/me", requireAuth, JointAccountController.getMyJointAccount);
jointAccountRouter.get(
  "/audit-logs",
  requireAuth,
  JointAccountController.getMyAuditLogs
);

// Admin-only joint account management routes
jointAccountRouter.get(
  "/admin/users/:userId/members",
  requireAuth,
  requireAdmin,
  JointAccountController.adminGetMembers
);
jointAccountRouter.post(
  "/admin/users/:userId/members",
  requireAuth,
  requireAdmin,
  JointAccountController.adminAddMember
);
jointAccountRouter.post(
  "/admin/members/:memberId/resend-verification",
  requireAuth,
  requireAdmin,
  JointAccountController.adminResendVerification
);
jointAccountRouter.delete(
  "/admin/members/:memberId",
  requireAuth,
  requireAdmin,
  JointAccountController.adminRemoveMember
);
jointAccountRouter.get(
  "/admin/users/:userId/audit-logs",
  requireAuth,
  requireAdmin,
  JointAccountController.adminGetUserAuditLogs
);

export default jointAccountRouter;

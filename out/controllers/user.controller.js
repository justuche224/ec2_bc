import { UserService } from "../services/user.service.js";
import { auth } from "../lib/auth.js";
const userService = UserService.getInstance();
export class UserController {
    static async getUser(c) {
        try {
            const user = c.get("user");
            if (!user) {
                return c.json({ error: "Unauthorized: No user found" }, 401);
            }
            const userId = c.req.param("id");
            const isAdmin = user.role === "ADMIN";
            const userData = await userService.getUser(userId, user.id, isAdmin);
            return c.json(userData, 200);
        }
        catch (error) {
            console.error("Error getting user:", error);
            return c.json({
                error: error instanceof Error ? error.message : "Failed to get user",
            }, error instanceof Error && error.message.includes("Unauthorized") ? 403 : 500);
        }
    }
    static async getPublicUser(c) {
        try {
            const userId = c.req.param("id");
            const userData = await userService.getPublicUser(userId);
            return c.json(userData, 200);
        }
        catch (error) {
            console.error("Error getting public user:", error);
            return c.json({
                error: error instanceof Error ? error.message : "Failed to get user",
            }, 404);
        }
    }
    static async getAllUsers(c) {
        try {
            const user = c.get("user");
            if (!user || user.role !== "ADMIN") {
                return c.json({ error: "Unauthorized: Admin access required" }, 403);
            }
            const users = await userService.getAllUsers();
            return c.json({ data: users }, 200);
        }
        catch (error) {
            console.error("Error getting all users:", error);
            return c.json({
                error: error instanceof Error ? error.message : "Failed to get users",
            }, 500);
        }
    }
    static async deleteUsers(c) {
        try {
            const user = c.get("user");
            if (!user || user.role !== "ADMIN") {
                return c.json({ error: "Unauthorized: Admin access required" }, 403);
            }
            const { userIds } = await c.req.json();
            if (!Array.isArray(userIds) || userIds.length === 0) {
                return c.json({ error: "Invalid request: userIds must be a non-empty array" }, 400);
            }
            const result = await userService.deleteUsers(userIds);
            return c.json(result, 200);
        }
        catch (error) {
            console.error("Error deleting users:", error);
            return c.json({
                error: error instanceof Error ? error.message : "Failed to delete users",
            }, 500);
        }
    }
    static async updateUserInfo(c) {
        try {
            const user = c.get("user");
            if (!user) {
                return c.json({ error: "Unauthorized: No user found" }, 401);
            }
            const userId = c.req.param("id");
            const isAdmin = user.role === "ADMIN";
            const updateData = await c.req.json();
            // Remove fields that shouldn't be updated
            delete updateData.email;
            delete updateData.emailVerified;
            delete updateData.role;
            delete updateData.twoFactorEnabled;
            delete updateData.kycVerified;
            // Parse dateOfBirth if it exists
            if (updateData.dateOfBirth) {
                const parsedDate = new Date(updateData.dateOfBirth);
                if (isNaN(parsedDate.getTime())) {
                    return c.json({ error: "Invalid date format" }, 400);
                }
                updateData.dateOfBirth = parsedDate;
            }
            const result = await userService.updateUserInfo(userId, user.id, isAdmin, updateData);
            return c.json(result, 200);
        }
        catch (error) {
            console.error("Error updating user info:", error);
            return c.json({
                error: error instanceof Error ? error.message : "Failed to update user info",
            }, error instanceof Error && error.message.includes("Unauthorized") ? 403 : 500);
        }
    }
    static async updateProfilePicture(c) {
        try {
            const user = c.get("user");
            if (!user) {
                return c.json({ error: "Unauthorized: No user found" }, 401);
            }
            const userId = c.req.param("id");
            const isAdmin = user.role === "ADMIN";
            const formData = await c.req.formData();
            const imageFile = formData.get("image");
            if (!imageFile) {
                return c.json({ error: "No image file provided" }, 400);
            }
            const result = await userService.updateProfilePicture(userId, user.id, isAdmin, imageFile);
            return c.json(result, 200);
        }
        catch (error) {
            console.error("Error updating profile picture:", error);
            return c.json({
                error: error instanceof Error ? error.message : "Failed to update profile picture",
            }, error instanceof Error && error.message.includes("Unauthorized") ? 403 : 500);
        }
    }
    static async getProfilePicture(c) {
        try {
            const filename = c.req.param("filename");
            const fileBuffer = await userService.getProfilePicture(filename);
            return new Response(fileBuffer, {
                status: 200,
                headers: {
                    "Content-Type": "image/jpeg",
                },
            });
        }
        catch (error) {
            console.error("Error getting profile picture:", error);
            return new Response(error instanceof Error ? error.message : "File not found", { status: 404 });
        }
    }
    static async resendVerificationEmail(c) {
        try {
            const adminUser = c.get("user");
            if (!adminUser || adminUser.role !== "ADMIN") {
                return c.json({ error: "Unauthorized: Admin access required" }, 403);
            }
            const userId = c.req.param("id");
            const targetUser = await userService.getUser(userId, adminUser.id, true);
            if (!targetUser) {
                return c.json({ error: "User not found" }, 404);
            }
            if (targetUser.emailVerified) {
                return c.json({ error: "User email is already verified" }, 400);
            }
            const frontendUrl = (process.env.FRONTEND_URL || "https://ecohavest.org").replace(/\/$/, "");
            await auth.api.sendVerificationEmail({
                body: {
                    email: targetUser.email,
                    callbackURL: `${frontendUrl}/dashboard`,
                },
            });
            return c.json({
                success: true,
                message: `Verification email resent to ${targetUser.email}`,
            }, 200);
        }
        catch (error) {
            console.error("Error resending verification email:", error);
            return c.json({
                error: error instanceof Error
                    ? error.message
                    : "Failed to resend verification email",
            }, 500);
        }
    }
}

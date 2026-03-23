import { Router } from "express";
import { register, login, logout, profile, refreshToken } from "../controllers/auth.controller.js";
import { forgotPassword, resetPassword } from "../controllers/password.controller.js";
import { getUsers, updateUser, deleteUser } from "../controllers/user.controller.js";

import { verifyToken } from "../middlewares/auth.js";
import { authorizeRoles } from "../middlewares/roles.js";
import { createIpRateLimiter } from "../middlewares/rateLimit.js";

const router = Router();

// Rate limiting (anti brute-force)
const loginLimiter = createIpRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 10,
  message: "Demasiados intentos de inicio de sesion. Intenta de nuevo mas tarde.",
});

const forgotPasswordLimiter = createIpRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 5,
  message: "Demasiadas solicitudes de recuperacion. Intenta de nuevo mas tarde.",
});

// autenticación
router.post("/register", register);
router.post("/login", loginLimiter, login);
router.post("/logout", logout);

// recovery password
router.post("/forgot-password", forgotPasswordLimiter, forgotPassword);
router.post("/reset-password", resetPassword);

// perfil (solo usuarios autenticados)
router.get("/profile", verifyToken, profile);

// refresh token (rol actualizado)
router.get("/refresh", verifyToken, refreshToken);

// ver usuarios (solo admin)
router.get("/users", verifyToken, authorizeRoles("admin"), getUsers);

// actualizar usuario (admin, director, maestro)
router.put(
  "/users/:id",
  verifyToken,
  authorizeRoles("admin", "director", "maestro"),
  updateUser
);

// eliminar usuario (admin y director)
router.delete(
  "/users/:id",
  verifyToken,
  authorizeRoles("admin", "director"),
  deleteUser
);

export default router;

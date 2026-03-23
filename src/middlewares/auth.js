import jwt from "jsonwebtoken";
import { config } from "../config.js";
import { pool } from "../db.js";

const buildRoleAliases = (role) => {
  if (!role) return [];

  // Teachers
  if (role === "teacher") return ["teacher", "maestro"];
  if (role === "maestro") return ["maestro", "teacher"];

  // Students
  if (role === "student") return ["student", "alumno"];
  if (role === "alumno") return ["alumno", "student"];

  // Parents
  if (role === "parent") return ["parent", "padre"];
  if (role === "padre") return ["padre", "parent"];

  return [role];
};

export const verifyToken = async (req, res, next) => {
  let token;

  // Header-only JWT auth (produccion): Authorization: Bearer <token>
  if (req.headers.authorization) {
    const authHeader = req.headers.authorization;
    const parts = String(authHeader).split(" ");
    if (parts.length === 2 && parts[0].toLowerCase() === "bearer") {
      token = parts[1];
    }
  }

  if (!token) {
    return res.status(401).json({
      message: "Token requerido",
    });
  }

  try {
    const decoded = jwt.verify(token, config.jwtSecret);

    // IMPORTANT: role can change in DB after token issuance.
    // Always hydrate the current role from DB so permissions match DB truth.
    const [rows] = await pool.query(
      "SELECT id, first_name, last_name, email, role, status FROM users WHERE id = ? LIMIT 1",
      [decoded.id]
    );

    const dbUser = rows && rows[0];
    if (!dbUser) {
      return res.status(401).json({ message: "Usuario no existe" });
    }

    if (dbUser.status && dbUser.status === "inactivo") {
      return res.status(403).json({ message: "Usuario inactivo" });
    }

    req.user = {
      ...decoded,
      id: dbUser.id,
      email: dbUser.email,
      first_name: dbUser.first_name,
      last_name: dbUser.last_name,
      role: dbUser.role,
      roleAliases: buildRoleAliases(dbUser.role),
    };

    next();
  } catch (error) {
    return res.status(403).json({
      message: "Token invalido",
    });
  }
};


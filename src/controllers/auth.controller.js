import { UserModel } from "../models/user.model.js";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import { pool } from "../db.js";
import { config } from "../config.js";
import { checkStrongPassword } from "../utils/passwordPolicy.js";

// Funcion auxiliar para manejar errores
const handleError = (res, error, message = "Error interno") => {
  console.error(error);
  res.status(500).json({ message });
};

const signUserToken = (user) => {
  return jwt.sign(
    {
      id: user.id,
      email: user.email,
      role: user.role,
      first_name: user.first_name,
      last_name: user.last_name,
    },
    config.jwtSecret,
    { expiresIn: "1h" }
  );
};

const normalizeRegisterBody = (body) => {
  // Acepta tanto llaves en espanol como en ingles
  return {
    first_name: body.first_name ?? body.nombre,
    last_name: body.last_name ?? body.apellido,
    dpi: body.dpi,
    phone: body.phone ?? body.telefono,
    birth_date: body.birth_date ?? body.fecha_nacimiento,
    gender: body.gender ?? body.genero,
    address: body.address ?? body.direccion,
    email: body.email,
    password: body.password,
  };
};

// REGISTRO
export const register = async (req, res) => {
  try {
    const userInput = normalizeRegisterBody(req.body);

    const {
      first_name,
      last_name,
      dpi,
      phone,
      birth_date,
      gender,
      address,
      email,
      password,
    } = userInput;

    if (!first_name || !last_name || !email || !password || !dpi) {
      return res.status(400).json({
        message:
          "Faltan campos obligatorios: first_name, last_name, email, password, dpi",
      });
    }

    const pw = checkStrongPassword(password);
    if (!pw.ok) {
      return res.status(400).json({ message: pw.message });
    }

    // verificar email existente
    const [emailExist] = await pool.query(
      "SELECT id FROM users WHERE email = ?",
      [email]
    );
    if (emailExist.length > 0) {
      return res.status(400).json({ message: "El email ya esta registrado" });
    }

    // verificar DPI existente
    const [dpiExist] = await pool.query("SELECT id FROM users WHERE dpi = ?", [
      dpi,
    ]);
    if (dpiExist.length > 0) {
      return res.status(400).json({ message: "El DPI ya esta registrado" });
    }

    const passwordHash = await bcrypt.hash(password, 10);

    const [rows] = await pool.query(
      `INSERT INTO users
      (first_name, last_name, dpi, phone, birth_date, gender, address, email, password)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        first_name,
        last_name,
        dpi,
        phone ?? null,
        birth_date ?? null,
        gender ?? null,
        address ?? null,
        email,
        passwordHash,
      ]
    );

    res.status(201).json({
      message: "Usuario registrado correctamente",
      userId: rows.insertId,
    });
  } catch (error) {
    handleError(res, error, "Error en registro");
  }
};

// LOGIN
export const login = async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ message: "Email y password son requeridos" });
    }

    const user = await UserModel.findByEmail(email);

    const validPassword = user ? await bcrypt.compare(password, user.password) : false;

    // No filtrar si el usuario existe o no (evita enumeracion).
    if (!user || !validPassword) {
      return res.status(401).json({ message: "Credenciales invalidas" });
    }

    const token = signUserToken(user);

    res.json({
      message: "Login exitoso",
      token,
      user: {
        id: user.id,
        email: user.email,
        role: user.role,
        first_name: user.first_name,
        last_name: user.last_name,
      },
    });
  } catch (error) {
    handleError(res, error, "Error en login");
  }
};

// REFRESH TOKEN (role actualizado desde DB via verifyToken)
export const refreshToken = async (req, res) => {
  try {
    const u = req.user;

    const token = jwt.sign(
      {
        id: u.id,
        email: u.email,
        role: u.role,
        first_name: u.first_name,
        last_name: u.last_name,
      },
      config.jwtSecret,
      { expiresIn: "1h" }
    );

    res.json({
      message: "Token refrescado",
      token,
      user: {
        id: u.id,
        email: u.email,
        role: u.role,
        first_name: u.first_name,
        last_name: u.last_name,
      },
    });
  } catch (error) {
    handleError(res, error, "Error refrescando token");
  }
};

// LOGOUT
export const logout = (req, res) => {
  res.clearCookie("token");
  res.json({ message: "Sesion cerrada" });
};

// PERFIL
export const profile = (req, res) => {
  res.json({
    message: "Perfil del usuario",
    user: req.user,
  });
};




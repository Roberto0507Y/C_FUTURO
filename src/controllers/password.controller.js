import jwt from "jsonwebtoken";
import bcrypt from "bcrypt";
import { pool } from "../db.js";
import { config } from "../config.js";
import { checkStrongPassword } from "../utils/passwordPolicy.js";

function buildResetToken(user) {
  const expiresIn = `${config.passwordReset.tokenMinutes}m`;
  return jwt.sign(
    {
      type: "password_reset",
      id: user.id,
      email: user.email,
    },
    config.jwtSecret,
    { expiresIn }
  );
}

function getFrontendBaseUrl() {
  if (config.passwordReset.appBaseUrl) return config.passwordReset.appBaseUrl;
  return config.clientOrigins[0] || "http://localhost:5173";
}

async function sendResetEmail({ to, resetUrl }) {
  const smtp = config.mail?.smtp;
  const hasSmtp =
    smtp &&
    smtp.user &&
    smtp.pass &&
    config.mail?.from &&
    (smtp.service || (smtp.host && smtp.port));

  if (!hasSmtp) {
    console.log("[password-reset] (no smtp configured) to:", to);
    console.log("[password-reset] url:", resetUrl);
    return;
  }

  try {
    // Lazy import so the app can still run even if nodemailer isn't installed yet.
    const mod = await import("nodemailer");
    const nodemailer = mod.default || mod;

    const transportOptions = smtp.service
      ? {
          service: smtp.service,
          auth: { user: smtp.user, pass: smtp.pass },
        }
      : {
          host: smtp.host,
          port: smtp.port,
          secure: !!smtp.secure,
          auth: { user: smtp.user, pass: smtp.pass },
        };

    const transporter = nodemailer.createTransport(transportOptions);

    const html = `
  <!doctype html>
  <html lang="es">
    <head>
      <meta charset="utf-8" />
      <meta name="viewport" content="width=device-width, initial-scale=1" />
      <meta name="x-apple-disable-message-reformatting" />
      <title>Restablecer contrasena</title>
    </head>
    <body style="margin:0;padding:0;background:#f1f5f9;">
      <!-- Preheader (oculto en el cuerpo) -->
      <div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;">
        Solicitud para restablecer tu contrasena en C.FUTURO.
      </div>

      <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="border-collapse:collapse;background:#f1f5f9;">
        <tr>
          <td align="center" style="padding:32px 16px;">
            <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="max-width:640px;border-collapse:collapse;">
              <tr>
                <td style="padding:0 0 12px 0;">
                  <div style="font-family: ui-sans-serif, -apple-system, Segoe UI, Roboto, Arial, sans-serif;font-weight:800;letter-spacing:-0.02em;color:#0f172a;font-size:18px;">
                    C.FUTURO
                  </div>
                </td>
              </tr>

              <tr>
                <td style="background:#ffffff;border-radius:16px;overflow:hidden;box-shadow:0 10px 25px rgba(2,6,23,0.08);">
                  <div style="background:linear-gradient(135deg,#2563eb,#3b82f6);padding:20px 22px;">
                    <div style="font-family: ui-sans-serif, -apple-system, Segoe UI, Roboto, Arial, sans-serif;font-weight:800;color:#ffffff;font-size:18px;">
                      Restablecer contrasena
                    </div>
                    <div style="margin-top:6px;font-family: ui-sans-serif, -apple-system, Segoe UI, Roboto, Arial, sans-serif;color:rgba(255,255,255,0.85);font-size:13px;">
                      Enlace valido por ${config.passwordReset.tokenMinutes} minutos.
                    </div>
                  </div>

                  <div style="padding:22px 22px 6px 22px;">
                    <p style="margin:0 0 12px 0;font-family: ui-sans-serif, -apple-system, Segoe UI, Roboto, Arial, sans-serif;color:#0f172a;font-size:14px;line-height:1.6;">
                      Recibimos una solicitud para cambiar tu contrasena. Si fuiste tu, usa el boton para continuar.
                    </p>

                    <div style="padding:10px 0 18px 0;">
                      <a href="${resetUrl}" style="display:inline-block;background:#2563eb;color:#ffffff;text-decoration:none;padding:12px 16px;border-radius:12px;font-family: ui-sans-serif, -apple-system, Segoe UI, Roboto, Arial, sans-serif;font-weight:800;font-size:14px;">
                        Cambiar contrasena
                      </a>
                    </div>

                    <p style="margin:0 0 12px 0;font-family: ui-sans-serif, -apple-system, Segoe UI, Roboto, Arial, sans-serif;color:#475569;font-size:12px;line-height:1.6;">
                      Si el boton no funciona, copia y pega este enlace en tu navegador:
                    </p>
                    <p style="margin:0 0 14px 0;word-break:break-all;font-family: ui-sans-serif, -apple-system, Segoe UI, Roboto, Arial, sans-serif;color:#2563eb;font-size:12px;line-height:1.6;">
                      ${resetUrl}
                    </p>

                    <div style="border-top:1px solid #e2e8f0;padding-top:14px;">
                      <p style="margin:0 0 12px 0;font-family: ui-sans-serif, -apple-system, Segoe UI, Roboto, Arial, sans-serif;color:#64748b;font-size:12px;line-height:1.6;">
                        Si no solicitaste este cambio, puedes ignorar este mensaje. Tu cuenta permanecera segura.
                      </p>
                    </div>
                  </div>

                  <div style="padding:0 22px 22px 22px;">
                    <p style="margin:0;font-family: ui-sans-serif, -apple-system, Segoe UI, Roboto, Arial, sans-serif;color:#94a3b8;font-size:12px;line-height:1.6;">
                      Este correo fue enviado automaticamente por C.FUTURO.
                    </p>
                  </div>
                </td>
              </tr>

              <tr>
                <td style="padding:14px 0 0 0;">
                  <div style="text-align:center;font-family: ui-sans-serif, -apple-system, Segoe UI, Roboto, Arial, sans-serif;color:#94a3b8;font-size:12px;">
                    © 2026 C.FUTURO
                  </div>
                </td>
              </tr>
            </table>
          </td>
        </tr>
      </table>
    </body>
  </html>
`;

    await transporter.sendMail({
      from: config.mail.from,
      to,
      subject: "Restablecer contrasena - C.FUTURO",
      html,
      text: `C.FUTURO - Restablecer contrasena\n\nAbre este enlace para cambiar tu contrasena (valido por ${config.passwordReset.tokenMinutes} minutos):\n${resetUrl}\n\nSi no solicitaste esto, ignora este mensaje.`,
    });

    console.log("[password-reset] sent to:", to);
  } catch (err) {
    console.error("[password-reset] smtp error:", err);

    // En dev, si quieres ver el enlace en consola/JSON, activa PASSWORD_RESET_RETURN_URL=true
    if (config.passwordReset.returnUrl) {
      console.log("[password-reset] fallback url:", resetUrl);
    }

    // Tip: Gmail normalmente requiere App Password (no la contrasena normal).
    if (String(err?.code || "") === "EAUTH") {
      console.error("[password-reset] tip: si usas Gmail, activa 2FA y usa un App Password en SMTP_PASS.");
    }
  }
}

// POST /api/auth/forgot-password
export const forgotPassword = async (req, res) => {
  try {
    const { email } = req.body;

    if (!email) {
      return res.status(400).json({ message: "Email es requerido" });
    }

    const [rows] = await pool.query(
      "SELECT id, email FROM users WHERE email = ? LIMIT 1",
      [email]
    );

    // Respuesta siempre igual para no filtrar si existe o no
    const genericResponse = {
      message:
        "Si el correo existe, se envio un enlace para restablecer la contrasena.",
    };

    if (!rows || rows.length === 0) {
      return res.json(genericResponse);
    }

    const user = rows[0];
    const token = buildResetToken(user);
    const baseUrl = getFrontendBaseUrl();
    const resetUrl = `${baseUrl}/reset-password?token=${encodeURIComponent(token)}`;

    // IMPORTANTE: override temporal para pruebas.
    // Cambia/elimina en `src/config.js` -> config.passwordReset.overrideTo
    const to = config.passwordReset.overrideTo || user.email;

    await sendResetEmail({ to, resetUrl });

    // Dev-friendly: devolvemos el enlace para probar rapido.
    // Si no quieres exponerlo, puedes quitar resetUrl del JSON.
    if (config.passwordReset.returnUrl) {
      return res.json({ ...genericResponse, resetUrl });
    }
    return res.json(genericResponse);
  } catch (error) {
    console.error(error);
    return res.status(500).json({ message: "Error enviando recovery" });
  }
};

// POST /api/auth/reset-password
export const resetPassword = async (req, res) => {
  try {
    const { token, password } = req.body;

    if (!token || !password) {
      return res
        .status(400)
        .json({ message: "token y password son requeridos" });
    }

    const decoded = jwt.verify(token, config.jwtSecret);

    if (!decoded || decoded.type !== "password_reset") {
      return res.status(400).json({ message: "Token invalido" });
    }

    const pw = checkStrongPassword(password);
    if (!pw.ok) {
      return res.status(400).json({ message: pw.message });
    }

    const passwordHash = await bcrypt.hash(password, 10);

    const [result] = await pool.query(
      "UPDATE users SET password = ? WHERE id = ?",
      [passwordHash, decoded.id]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ message: "Usuario no encontrado" });
    }

    return res.json({ message: "Contrasena actualizada" });
  } catch (error) {
    console.error(error);
    return res.status(400).json({ message: "Token invalido o expirado" });
  }
};


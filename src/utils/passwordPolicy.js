export function checkStrongPassword(password) {
  const p = String(password || "");

  if (p.length < 8) {
    return { ok: false, message: "La contrasena debe tener al menos 8 caracteres." };
  }
  if (!/[a-z]/.test(p)) {
    return { ok: false, message: "La contrasena debe incluir al menos una letra minuscula." };
  }
  if (!/[A-Z]/.test(p)) {
    return { ok: false, message: "La contrasena debe incluir al menos una letra mayuscula." };
  }
  if (!/[0-9]/.test(p)) {
    return { ok: false, message: "La contrasena debe incluir al menos un numero." };
  }
  if (!/[^A-Za-z0-9]/.test(p)) {
    return { ok: false, message: "La contrasena debe incluir al menos un caracter especial." };
  }

  return { ok: true, message: "" };
}

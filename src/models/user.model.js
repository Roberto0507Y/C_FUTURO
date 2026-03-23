import { pool } from "../db.js";

export const UserModel = {
  async createUser(user) {
    const [result] = await pool.query(
      `INSERT INTO users
      (first_name, last_name, dpi, phone, birth_date, gender, address, email, password, role)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        user.first_name,
        user.last_name,
        user.dpi,
        user.phone,
        user.birth_date,
        user.gender,
        user.address,
        user.email,
        user.password,
        user.role
      ]
    );
    return result;
  },

  async getUsers() {
    const [rows] = await pool.query(
      "SELECT id, first_name, last_name, email, role, status FROM users"
    );
    return rows;
  },

  async getUserById(id) {
    const [rows] = await pool.query("SELECT * FROM users WHERE id = ?", [id]);
    return rows[0];
  },

  async getUserByEmail(email) {
    const [rows] = await pool.query("SELECT * FROM users WHERE email = ?", [email]);
    return rows[0];
  },

  // alias para login
  async findByEmail(email) {
    return this.getUserByEmail(email);
  },

  async getUserByDpi(dpi) {
    const [rows] = await pool.query("SELECT * FROM users WHERE dpi = ?", [dpi]);
    return rows[0];
  },

    async updateUser(id, user) {
    const [result] = await pool.query(
      `UPDATE users
       SET
         first_name = COALESCE(?, first_name),
         last_name  = COALESCE(?, last_name),
         phone      = COALESCE(?, phone),
         email      = COALESCE(?, email),
         address    = COALESCE(?, address)
       WHERE id = ?`,
      [user.first_name, user.last_name, user.phone, user.email, user.address, id]
    );
    return result;
  },

  async updateRole(id, role) {
    const [result] = await pool.query("UPDATE users SET role=? WHERE id=?", [role, id]);
    return result;
  },

  async updateStatus(id, status) {
    const [result] = await pool.query("UPDATE users SET status=? WHERE id=?", [status, id]);
    return result;
  },

  async deleteUser(id) {
    const [result] = await pool.query("DELETE FROM users WHERE id=?", [id]);
    return result;
  }
};


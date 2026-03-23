/**
 * PM2 Ecosystem file (sin credenciales hardcodeadas).
 *
 * Uso:
 * 1) Define variables de entorno en tu servidor (recomendado) o en tu sistema de despliegue.
 * 2) Inicia con:
 *    pm2 start ecosystem.config.cjs --env production
 *
 * Variables esperadas para S3:
 * - AWS_ACCESS_KEY_ID
 * - AWS_SECRET_ACCESS_KEY
 * - AWS_REGION
 * - AWS_BUCKET_NAME
 *
 * Nota:
 * - Este proyecto no carga .env automaticamente (no usa dotenv por defecto).
 * - En produccion, define las variables en el entorno del servidor o en PM2.
 */

module.exports = {
  apps: [
    {
      name: "cfuturo-api",
      script: "src/index.js",
      exec_mode: "cluster",
      instances: process.env.WEB_CONCURRENCY || "max",
      time: true,
      max_restarts: 10,
      min_uptime: "10s",
      listen_timeout: 10000,
      kill_timeout: 5000,

      env: {
        NODE_ENV: "development",
        PORT: process.env.PORT || "4000",
      },

      // Produccion: las credenciales y secretos se leen del entorno del servidor.
      // No pongas claves aqui.
      env_production: {
        NODE_ENV: "production",
        PORT: process.env.PORT || "4000",

        JWT_SECRET: process.env.JWT_SECRET,
        CLIENT_ORIGIN: process.env.CLIENT_ORIGIN,
        APP_BASE_URL: process.env.APP_BASE_URL,

        DB_HOST: process.env.DB_HOST,
        DB_USER: process.env.DB_USER,
        DB_PASSWORD: process.env.DB_PASSWORD,
        DB_NAME: process.env.DB_NAME,
        DB_PORT: process.env.DB_PORT,

        COOKIE_SECURE: process.env.COOKIE_SECURE,
        COOKIE_SAMESITE: process.env.COOKIE_SAMESITE,

        SMTP_SERVICE: process.env.SMTP_SERVICE,
        SMTP_HOST: process.env.SMTP_HOST,
        SMTP_PORT: process.env.SMTP_PORT,
        SMTP_SECURE: process.env.SMTP_SECURE,
        SMTP_USER: process.env.SMTP_USER,
        SMTP_PASS: process.env.SMTP_PASS,
        MAIL_FROM: process.env.MAIL_FROM,

        // S3
        AWS_ACCESS_KEY_ID: process.env.AWS_ACCESS_KEY_ID,
        AWS_SECRET_ACCESS_KEY: process.env.AWS_SECRET_ACCESS_KEY,
        AWS_REGION: process.env.AWS_REGION,
        AWS_BUCKET_NAME: process.env.AWS_BUCKET_NAME,
      },
    },
  ],
};

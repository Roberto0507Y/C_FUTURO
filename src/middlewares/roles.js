// middleware para controlar roles

export const authorizeRoles = (...roles) => {
  return (req, res, next) => {
    try {
      if (!req.user) {
        return res.status(401).json({
          message: "Usuario no autenticado",
        });
      }

      const userRole = req.user.role;
      const aliases = Array.isArray(req.user.roleAliases) ? req.user.roleAliases : [];

      const hasRole = roles.includes(userRole) || roles.some((r) => aliases.includes(r));

      if (!hasRole) {
        console.warn("[authz] forbidden", {
          method: req.method,
          path: req.originalUrl,
          userId: req.user?.id,
          role: userRole,
          aliases,
          required: roles,
        });

        return res.status(403).json({
          message: "No tienes permisos para acceder a este recurso",
        });
      }

      next();
    } catch (error) {
      return res.status(500).json({
        message: "Error en autorizacion de roles",
      });
    }
  };
};


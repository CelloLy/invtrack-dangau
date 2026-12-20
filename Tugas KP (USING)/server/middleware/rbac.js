// Role-Based Access Control Middleware

const allowRoles = (...allowedRoles) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ message: 'Pengguna belum terautentikasi.' });
    }

    const userRole = req.user.role_name;

    // Strict Master Read-Only Rule:
    // Master is strictly monitoring/read-only. Master cannot make state mutations.
    if (userRole === 'Master' && req.method !== 'GET') {
      return res.status(403).json({ 
        message: 'Akses ditolak. Pengguna dengan peran Master bersifat READ ONLY dan tidak diizinkan melakukan transaksi.' 
      });
    }

    if (!allowedRoles.includes(userRole)) {
      return res.status(403).json({ 
        message: `Akses ditolak. Peran '${userRole}' tidak memiliki hak akses untuk tindakan ini.` 
      });
    }

    next();
  };
};

module.exports = { allowRoles };

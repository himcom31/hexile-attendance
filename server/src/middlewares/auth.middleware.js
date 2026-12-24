import jwt from 'jsonwebtoken';

// Token verify karta hai aur check karta hai ki wo sahi role ka hai
function requireRole(role) {
  return (req, res, next) => {
    try {
      const token = req.headers.authorization?.split(' ')[1];
      const payload = jwt.verify(token, process.env.JWT_SECRET);
      if (payload.role !== role) throw new Error('Wrong role');
      req[role] = payload; // req.admin ya req.employee
      next();
    } catch {
      res.status(401).json({ message: 'Please log in' });
    }
  };
}

export const requireAdmin = requireRole('admin');
export const requireEmployee = requireRole('employee');
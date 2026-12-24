import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import authRoutes from './src/routes/auth.routes.js';
import employeeRoutes from './src/routes/employee.routes.js';
import shiftRoutes from './src/routes/shift.routes.js';
import officeRoutes from './src/routes/office.routes.js';
import attendanceRoutes from './src/routes/attendance.routes.js';
import employeeAppRoutes from './src/routes/employeeApp.routes.js';
import dashboardRoutes from './src/routes/dashboard.routes.js';
import reportRoutes from './src/routes/report.routes.js';
// import enrollmentRoutes from './src/routes/enrollment.routes.js';
import enrollmentPublicRoutes from './src/routes/enrollmentPublic.routes.js';
import leaveRoutes from './src/routes/leave.routes.js';
import attendanceCorrectionRoutes from './src/routes/attendanceCorrection.routes.js';
import holidayRoutes from './src/routes/holiday.routes.js';
import { errorHandler } from './src/middlewares/error.middleware.js';

process.on('uncaughtException', (e) => console.error('UNCAUGHT:', e));
process.on('unhandledRejection', (e) => console.error('UNHANDLED:', e));

console.log('🚀 Booting server...');

if (!process.env.JWT_SECRET) throw new Error('Set JWT_SECRET in .env');

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();

app.use(cors({ origin: process.env.CORS_ORIGIN || 'http://localhost:5173' }));
app.use(express.json({ limit: '1mb' }));

// Admin panel APIs
app.use('/api/admin', authRoutes);
app.use('/api/admin/employees', employeeRoutes);
app.use('/api/admin/shift', shiftRoutes);
app.use('/api/admin/holidays', holidayRoutes);
app.use('/api/admin/office', officeRoutes);
app.use('/api/admin/attendance', attendanceRoutes);
app.use('/api/admin/dashboard', dashboardRoutes);
app.use('/api/admin/leaves', leaveRoutes);
app.use('/api/admin/corrections', attendanceCorrectionRoutes);
app.use('/api/admin/reports', reportRoutes);
// app.use('/api/admin/enrollments', enrollmentRoutes);

// Employee phone enrollment (QR se khulta hai, login nahi)
app.use('/api/enroll', enrollmentPublicRoutes);

// Employee app APIs (React Native)
app.use('/api/employee', employeeAppRoutes);

// Galat API URL par index.html na jaye
app.use('/api', (req, res) => res.status(404).json({ message: 'API route not found' }));

// Admin panel build (dist) serve karein, agar folder mojood ho
const possiblePaths = [
  path.join(__dirname, '../dist'),
  '/home/u873522560/domains/graminkcart.in/nodejs/dist',
  path.join(__dirname, '../../dist'),
];

let frontendDist = null;
for (const p of possiblePaths) {
  if (fs.existsSync(p) && fs.existsSync(path.join(p, 'index.html'))) {
    frontendDist = p;
    break;
  }
}

console.log('📁 __dirname:', __dirname);
console.log('📁 frontendDist resolved:', frontendDist);

if (frontendDist) {
  app.use(express.static(frontendDist));
  app.get('/{*path}', (req, res) => {
    // API routes should never fall through to index.html
    if (req.path.startsWith('/api/')) {
      return res.status(404).json({ error: 'API route not found' });
    }
    res.sendFile(path.join(frontendDist, 'index.html'));
  });
} else {
  console.error('❌ dist/index.html nahi mila kisi bhi path pe!');
  app.get('/{*path}', (req, res) => {
    res.status(500).send('Frontend build not found. Please upload dist/ folder.');
  });
}

app.use(errorHandler);

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`✅ Server started on port ${PORT}`));
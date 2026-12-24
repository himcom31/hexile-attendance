import bcrypt from 'bcryptjs';
import { db } from '../../config/db.js';
import { saveAdmin } from '../models/admin.model.js';

const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
const password = process.env.ADMIN_PASSWORD;

if (!email || !password || password.length < 8) {
  console.error('.env mein ADMIN_EMAIL aur 8+ character ka ADMIN_PASSWORD daalein');
  process.exit(1);
}

await saveAdmin(email, await bcrypt.hash(password, 12));
console.log('Admin ready:', email);
await db.end();
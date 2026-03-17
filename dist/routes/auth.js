"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const bcryptjs_1 = __importDefault(require("bcryptjs"));
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const crypto_1 = require("crypto");
const database_1 = __importDefault(require("../db/database"));
const auth_1 = require("../middleware/auth");
const router = (0, express_1.Router)();
// Create first superadmin if none exists
router.post('/init-superadmin', (req, res) => {
    const existing = database_1.default.prepare("SELECT id FROM users WHERE role = 'superadmin'").get();
    if (existing) {
        res.status(409).json({ error: 'Superadmin allaqachon mavjud' });
        return;
    }
    const { name, email, password } = req.body;
    if (!name || !email || !password) {
        res.status(400).json({ error: "Barcha maydonlarni to'ldiring" });
        return;
    }
    const uid = (0, crypto_1.randomUUID)();
    const password_hash = bcryptjs_1.default.hashSync(password, 10);
    database_1.default.prepare(`
    INSERT INTO users (uid, name, email, password_hash, role)
    VALUES (?, ?, ?, ?, 'superadmin')
  `).run(uid, name, email, password_hash);
    const user = database_1.default.prepare('SELECT id, uid, name, email, role, score, completed_tasks, created_at FROM users WHERE uid = ?').get(uid);
    const token = jsonwebtoken_1.default.sign({ userId: uid, userRole: 'superadmin', userEmail: email }, auth_1.JWT_SECRET, { expiresIn: '7d' });
    res.status(201).json({ token, user });
});
router.post('/register', (req, res) => {
    const { name, email, password } = req.body;
    if (!name || !email || !password) {
        res.status(400).json({ error: "Barcha maydonlarni to'ldiring" });
        return;
    }
    if (password.length < 6) {
        res.status(400).json({ error: 'Parol kamida 6 ta belgi' });
        return;
    }
    const existing = database_1.default.prepare('SELECT id FROM users WHERE email = ?').get(email);
    if (existing) {
        res.status(409).json({ error: "Bu email allaqachon ro'yxatdan o'tgan" });
        return;
    }
    const uid = (0, crypto_1.randomUUID)();
    const password_hash = bcryptjs_1.default.hashSync(password, 10);
    database_1.default.prepare(`
    INSERT INTO users (uid, name, email, password_hash, role)
    VALUES (?, ?, ?, ?, 'student')
  `).run(uid, name, email, password_hash);
    const token = jsonwebtoken_1.default.sign({ userId: uid, userRole: 'student', userEmail: email }, auth_1.JWT_SECRET, { expiresIn: '7d' });
    const user = database_1.default.prepare('SELECT id, uid, name, email, role, score, completed_tasks, created_at FROM users WHERE uid = ?').get(uid);
    res.status(201).json({ token, user });
});
router.post('/login', (req, res) => {
    const { email, password } = req.body;
    if (!email || !password) {
        res.status(400).json({ error: 'Email va parolni kiriting' });
        return;
    }
    const user = database_1.default.prepare('SELECT * FROM users WHERE email = ?').get(email);
    if (!user) {
        res.status(401).json({ error: "Email yoki parol noto'g'ri" });
        return;
    }
    const valid = bcryptjs_1.default.compareSync(password, user.password_hash);
    if (!valid) {
        res.status(401).json({ error: "Email yoki parol noto'g'ri" });
        return;
    }
    const token = jsonwebtoken_1.default.sign({ userId: user.uid, userRole: user.role, userEmail: user.email }, auth_1.JWT_SECRET, { expiresIn: '7d' });
    const { password_hash, ...safeUser } = user;
    res.json({ token, user: safeUser });
});
router.get('/me', auth_1.authMiddleware, (req, res) => {
    const user = database_1.default.prepare('SELECT id, uid, name, email, role, score, completed_tasks, created_at FROM users WHERE uid = ?').get(req.auth.userId);
    if (!user) {
        res.status(404).json({ error: 'Foydalanuvchi topilmadi' });
        return;
    }
    res.json(user);
});
exports.default = router;

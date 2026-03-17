"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const bcryptjs_1 = __importDefault(require("bcryptjs"));
const crypto_1 = require("crypto");
const database_1 = __importDefault(require("../db/database"));
const auth_1 = require("../middleware/auth");
const router = (0, express_1.Router)();
router.use(auth_1.authMiddleware);
// All users (superadmin sees all, others see list without passwords)
router.get('/', (_req, res) => {
    const users = database_1.default.prepare('SELECT id, uid, name, email, role, score, completed_tasks, created_at FROM users ORDER BY role, name').all();
    res.json(users);
});
// Create teacher — superadmin only
router.post('/teacher', auth_1.superadminOnly, (req, res) => {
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
    VALUES (?, ?, ?, ?, 'teacher')
  `).run(uid, name, email, password_hash);
    const user = database_1.default.prepare('SELECT id, uid, name, email, role, score, completed_tasks, created_at FROM users WHERE uid = ?').get(uid);
    res.status(201).json(user);
});
// Delete user — superadmin only
router.delete('/:uid', auth_1.superadminOnly, (req, res) => {
    const { uid } = req.params;
    if (uid === req.auth.userId) {
        res.status(400).json({ error: "O'zingizni o'chira olmaysiz" });
        return;
    }
    const user = database_1.default.prepare('SELECT id FROM users WHERE uid = ?').get(uid);
    if (!user) {
        res.status(404).json({ error: 'Foydalanuvchi topilmadi' });
        return;
    }
    database_1.default.prepare('DELETE FROM users WHERE uid = ?').run(uid);
    res.json({ success: true });
});
// Change user role — superadmin only
router.patch('/:uid/role', auth_1.superadminOnly, (req, res) => {
    const { uid } = req.params;
    const { role } = req.body;
    if (!['teacher', 'student'].includes(role)) {
        res.status(400).json({ error: "Role: 'teacher' yoki 'student' bo'lishi kerak" });
        return;
    }
    database_1.default.prepare('UPDATE users SET role = ? WHERE uid = ?').run(role, uid);
    const user = database_1.default.prepare('SELECT id, uid, name, email, role, score, completed_tasks FROM users WHERE uid = ?').get(uid);
    res.json(user);
});
// Update score — teacher or superadmin
router.put('/:uid/score', auth_1.teacherOnly, (req, res) => {
    const { uid } = req.params;
    const { score_delta, completed_tasks_delta } = req.body;
    database_1.default.prepare(`
    UPDATE users
    SET score = score + ?, completed_tasks = completed_tasks + ?
    WHERE uid = ?
  `).run(score_delta ?? 0, completed_tasks_delta ?? 0, uid);
    const user = database_1.default.prepare('SELECT id, uid, name, email, role, score, completed_tasks FROM users WHERE uid = ?').get(uid);
    res.json(user);
});
exports.default = router;

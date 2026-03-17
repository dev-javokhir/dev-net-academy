"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const database_1 = __importDefault(require("../db/database"));
const auth_1 = require("../middleware/auth");
const router = (0, express_1.Router)();
router.use(auth_1.authMiddleware);
router.get('/', auth_1.teacherOnly, (_req, res) => {
    const submissions = database_1.default.prepare('SELECT * FROM submissions ORDER BY created_at DESC').all();
    res.json(submissions);
});
router.get('/mine', (req, res) => {
    const submissions = database_1.default.prepare('SELECT * FROM submissions WHERE user_id = ? ORDER BY created_at DESC').all(req.auth.userId);
    res.json(submissions);
});
router.post('/', (req, res) => {
    const { task_id, task_title, device, code, score, verdict, feedback } = req.body;
    if (!code || score === undefined || !verdict) {
        res.status(400).json({ error: 'Majburiy maydonlar: code, score, verdict' });
        return;
    }
    const result = database_1.default.prepare(`
    INSERT INTO submissions (user_id, task_id, task_title, device, code, score, verdict, feedback)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(req.auth.userId, task_id ?? null, task_title ?? null, device ?? null, code, score, verdict, feedback ?? null);
    const pointsToAdd = Math.round(score / 10);
    database_1.default.prepare(`
    UPDATE users
    SET score = score + ?, completed_tasks = completed_tasks + 1
    WHERE uid = ?
  `).run(pointsToAdd, req.auth.userId);
    const submission = database_1.default.prepare('SELECT * FROM submissions WHERE id = ?').get(result.lastInsertRowid);
    res.status(201).json({ submission, pointsAdded: pointsToAdd });
});
exports.default = router;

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
router.get('/:roomId', (req, res) => {
    const { roomId } = req.params;
    const messages = database_1.default.prepare('SELECT * FROM messages WHERE room_id = ? ORDER BY created_at ASC').all(roomId);
    res.json(messages);
});
router.post('/:roomId', (req, res) => {
    const { roomId } = req.params;
    const { text } = req.body;
    if (!text || !text.trim()) {
        res.status(400).json({ error: 'Xabar matni bo\'sh bo\'lmasligi kerak' });
        return;
    }
    const user = database_1.default.prepare('SELECT name, email FROM users WHERE uid = ?').get(req.auth.userId);
    const fromName = user?.name || user?.email || 'Noma\'lum';
    const result = database_1.default.prepare(`
    INSERT INTO messages (room_id, from_uid, from_name, text)
    VALUES (?, ?, ?, ?)
  `).run(roomId, req.auth.userId, fromName, text.trim());
    const message = database_1.default.prepare('SELECT * FROM messages WHERE id = ?').get(result.lastInsertRowid);
    res.status(201).json(message);
});
exports.default = router;

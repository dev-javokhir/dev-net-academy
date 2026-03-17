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
// GET all groups (superadmin sees all, teacher sees own, student sees own groups)
router.get('/', (req, res) => {
    const role = req.auth.userRole;
    const uid = req.auth.userId;
    let groups;
    if (role === 'superadmin') {
        groups = database_1.default.prepare(`
      SELECT g.*, u.name AS teacher_name,
        (SELECT COUNT(*) FROM group_members gm WHERE gm.group_id = g.id) AS member_count
      FROM groups g
      LEFT JOIN users u ON u.uid = g.created_by
      ORDER BY g.created_at DESC
    `).all();
    }
    else if (role === 'teacher') {
        groups = database_1.default.prepare(`
      SELECT g.*,
        (SELECT COUNT(*) FROM group_members gm WHERE gm.group_id = g.id) AS member_count
      FROM groups g
      WHERE g.created_by = ?
      ORDER BY g.created_at DESC
    `).all(uid);
    }
    else {
        // student — groups they belong to
        groups = database_1.default.prepare(`
      SELECT g.*, u.name AS teacher_name,
        (SELECT COUNT(*) FROM group_members gm WHERE gm.group_id = g.id) AS member_count
      FROM groups g
      JOIN group_members gm2 ON gm2.group_id = g.id AND gm2.user_id = ?
      LEFT JOIN users u ON u.uid = g.created_by
      ORDER BY g.created_at DESC
    `).all(uid);
    }
    res.json(groups);
});
// GET single group with members
router.get('/:id', (req, res) => {
    const { id } = req.params;
    const group = database_1.default.prepare(`
    SELECT g.*, u.name AS teacher_name
    FROM groups g
    LEFT JOIN users u ON u.uid = g.created_by
    WHERE g.id = ?
  `).get(id);
    if (!group) {
        res.status(404).json({ error: 'Guruh topilmadi' });
        return;
    }
    const members = database_1.default.prepare(`
    SELECT u.uid, u.name, u.email, u.score, u.completed_tasks, gm.joined_at
    FROM group_members gm
    JOIN users u ON u.uid = gm.user_id
    WHERE gm.group_id = ?
    ORDER BY u.name
  `).all(id);
    res.json({ ...group, members });
});
// GET students not in a specific group (for adding)
router.get('/:id/available-students', auth_1.teacherOnly, (req, res) => {
    const { id } = req.params;
    const students = database_1.default.prepare(`
    SELECT u.id, u.uid, u.name, u.email, u.score
    FROM users u
    WHERE u.role = 'student'
      AND u.uid NOT IN (
        SELECT user_id FROM group_members WHERE group_id = ?
      )
    ORDER BY u.name
  `).all(id);
    res.json(students);
});
// POST create group — teacher or superadmin
router.post('/', auth_1.teacherOnly, (req, res) => {
    const { name, description } = req.body;
    if (!name || !name.trim()) {
        res.status(400).json({ error: 'Guruh nomi kiritilishi shart' });
        return;
    }
    const result = database_1.default.prepare(`
    INSERT INTO groups (name, description, created_by)
    VALUES (?, ?, ?)
  `).run(name.trim(), description ?? null, req.auth.userId);
    const group = database_1.default.prepare('SELECT * FROM groups WHERE id = ?').get(result.lastInsertRowid);
    res.status(201).json(group);
});
// PUT update group — owner teacher or superadmin
router.put('/:id', auth_1.teacherOnly, (req, res) => {
    const { id } = req.params;
    const { name, description } = req.body;
    const role = req.auth.userRole;
    const uid = req.auth.userId;
    const group = database_1.default.prepare('SELECT * FROM groups WHERE id = ?').get(id);
    if (!group) {
        res.status(404).json({ error: 'Guruh topilmadi' });
        return;
    }
    if (role !== 'superadmin' && group.created_by !== uid) {
        res.status(403).json({ error: 'Ruxsat yo\'q' });
        return;
    }
    database_1.default.prepare('UPDATE groups SET name = ?, description = ? WHERE id = ?')
        .run(name ?? group.name, description ?? null, id);
    const updated = database_1.default.prepare('SELECT * FROM groups WHERE id = ?').get(id);
    res.json(updated);
});
// DELETE group — owner teacher or superadmin
router.delete('/:id', auth_1.teacherOnly, (req, res) => {
    const { id } = req.params;
    const role = req.auth.userRole;
    const uid = req.auth.userId;
    const group = database_1.default.prepare('SELECT * FROM groups WHERE id = ?').get(id);
    if (!group) {
        res.status(404).json({ error: 'Guruh topilmadi' });
        return;
    }
    if (role !== 'superadmin' && group.created_by !== uid) {
        res.status(403).json({ error: 'Ruxsat yo\'q' });
        return;
    }
    database_1.default.prepare('DELETE FROM groups WHERE id = ?').run(id);
    res.json({ success: true });
});
// POST add student to group — teacher or superadmin
router.post('/:id/members', auth_1.teacherOnly, (req, res) => {
    const { id } = req.params;
    const { user_id } = req.body;
    const group = database_1.default.prepare('SELECT id FROM groups WHERE id = ?').get(id);
    if (!group) {
        res.status(404).json({ error: 'Guruh topilmadi' });
        return;
    }
    const student = database_1.default.prepare("SELECT uid FROM users WHERE uid = ? AND role = 'student'").get(user_id);
    if (!student) {
        res.status(404).json({ error: 'Talaba topilmadi' });
        return;
    }
    try {
        database_1.default.prepare('INSERT INTO group_members (group_id, user_id) VALUES (?, ?)').run(id, user_id);
    }
    catch {
        res.status(409).json({ error: 'Bu talaba guruhda allaqachon mavjud' });
        return;
    }
    res.status(201).json({ success: true });
});
// DELETE remove student from group — teacher or superadmin
router.delete('/:id/members/:userId', auth_1.teacherOnly, (req, res) => {
    const { id, userId } = req.params;
    database_1.default.prepare('DELETE FROM group_members WHERE group_id = ? AND user_id = ?').run(id, userId);
    res.json({ success: true });
});
exports.default = router;

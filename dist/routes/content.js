"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const multer_1 = __importDefault(require("multer"));
const path_1 = __importDefault(require("path"));
const fs_1 = __importDefault(require("fs"));
const database_1 = __importDefault(require("../db/database"));
const auth_1 = require("../middleware/auth");
const router = (0, express_1.Router)();
const VALID_TYPES = ['lecture', 'lab', 'task', 'test', 'video'];
// ─── Upload dir setup ────────────────────────────────────────────────────────
const UPLOAD_DIR = path_1.default.join(__dirname, '../../uploads');
if (!fs_1.default.existsSync(UPLOAD_DIR))
    fs_1.default.mkdirSync(UPLOAD_DIR, { recursive: true });
// Allowed MIME types per content type
const ALLOWED = {
    lecture: [
        'application/pdf',
        'application/vnd.ms-powerpoint',
        'application/vnd.openxmlformats-officedocument.presentationml.presentation',
        'application/msword',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    ],
    video: [
        'video/mp4',
        'video/webm',
        'video/ogg',
        'video/quicktime',
        'video/x-msvideo',
        'video/x-matroska',
    ],
};
// Multer storage: keep original extension, prefix with timestamp
const storage = multer_1.default.diskStorage({
    destination: (_req, _file, cb) => cb(null, UPLOAD_DIR),
    filename: (_req, file, cb) => {
        const ext = path_1.default.extname(file.originalname).toLowerCase();
        const base = path_1.default.basename(file.originalname, ext)
            .replace(/[^a-zA-Z0-9_\-]/g, '_')
            .substring(0, 60);
        cb(null, `${Date.now()}_${base}${ext}`);
    },
});
const upload = (0, multer_1.default)({
    storage,
    limits: { fileSize: 200 * 1024 * 1024 }, // 200 MB
    fileFilter: (req, file, cb) => {
        const type = req.params.type;
        const allowed = ALLOWED[type];
        if (!allowed)
            return cb(null, true); // no restriction for other types
        if (allowed.includes(file.mimetype))
            return cb(null, true);
        cb(new Error(`Bu fayl turi qabul qilinmaydi. Ruxsat: ${allowed.join(', ')}`));
    },
});
// Helper: delete a file from disk safely
function removeFile(filePath) {
    if (!filePath)
        return;
    const abs = path_1.default.join(UPLOAD_DIR, path_1.default.basename(filePath));
    if (fs_1.default.existsSync(abs))
        fs_1.default.unlinkSync(abs);
}
// ─── Routes ─────────────────────────────────────────────────────────────────
router.use(auth_1.authMiddleware);
router.get('/', (_req, res) => {
    const items = database_1.default.prepare('SELECT * FROM content ORDER BY created_at DESC').all();
    res.json(items);
});
router.get('/:type', (req, res) => {
    const { type } = req.params;
    const { device } = req.query;
    if (!VALID_TYPES.includes(type)) {
        res.status(400).json({ error: "Noto'g'ri kontent turi" });
        return;
    }
    const items = device
        ? database_1.default.prepare('SELECT * FROM content WHERE type = ? AND device = ? ORDER BY created_at DESC').all(type, device)
        : database_1.default.prepare('SELECT * FROM content WHERE type = ? ORDER BY created_at DESC').all(type);
    res.json(items);
});
// POST — create (with optional file)
router.post('/:type', auth_1.teacherOnly, upload.single('file'), (req, res) => {
    const { type } = req.params;
    if (!VALID_TYPES.includes(type)) {
        res.status(400).json({ error: "Noto'g'ri kontent turi" });
        return;
    }
    const { title, description, content, device, url } = req.body;
    if (!title) {
        res.status(400).json({ error: 'Sarlavha kiritilishi shart' });
        return;
    }
    const file = req.file;
    const filePath = file ? `/uploads/${file.filename}` : null;
    const fileName = file ? file.originalname : null;
    const fileSize = file ? file.size : null;
    const result = database_1.default.prepare(`
    INSERT INTO content (type, title, description, content, device, url, file_path, file_name, file_size, created_by)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(type, title, description ?? null, content ?? null, device ?? null, url ?? null, filePath, fileName, fileSize, req.auth.userId);
    const item = database_1.default.prepare('SELECT * FROM content WHERE id = ?').get(result.lastInsertRowid);
    res.status(201).json(item);
});
// PUT — update (with optional new file)
router.put('/:type/:id', auth_1.teacherOnly, upload.single('file'), (req, res) => {
    const { id } = req.params;
    const { title, description, content, device, url, remove_file } = req.body;
    if (!title) {
        res.status(400).json({ error: 'Sarlavha kiritilishi shart' });
        return;
    }
    const existing = database_1.default.prepare('SELECT * FROM content WHERE id = ?').get(id);
    if (!existing) {
        res.status(404).json({ error: 'Kontent topilmadi' });
        return;
    }
    // Determine file fields
    let filePath = existing.file_path;
    let fileName = existing.file_name;
    let fileSize = existing.file_size;
    if (req.file) {
        // New file uploaded — remove old one
        removeFile(existing.file_path);
        filePath = `/uploads/${req.file.filename}`;
        fileName = req.file.originalname;
        fileSize = req.file.size;
    }
    else if (remove_file === 'true') {
        // Explicitly remove file without uploading new one
        removeFile(existing.file_path);
        filePath = null;
        fileName = null;
        fileSize = null;
    }
    database_1.default.prepare(`
    UPDATE content
    SET title = ?, description = ?, content = ?, device = ?, url = ?,
        file_path = ?, file_name = ?, file_size = ?
    WHERE id = ?
  `).run(title, description ?? null, content ?? null, device ?? null, url ?? null, filePath, fileName, fileSize, id);
    const item = database_1.default.prepare('SELECT * FROM content WHERE id = ?').get(id);
    res.json(item);
});
// DELETE — also remove file from disk
router.delete('/:type/:id', auth_1.teacherOnly, (req, res) => {
    const { id } = req.params;
    const existing = database_1.default.prepare('SELECT * FROM content WHERE id = ?').get(id);
    if (!existing) {
        res.status(404).json({ error: 'Kontent topilmadi' });
        return;
    }
    removeFile(existing.file_path);
    database_1.default.prepare('DELETE FROM content WHERE id = ?').run(id);
    res.json({ success: true });
});
// Error handler for multer
router.use((err, _req, res, next) => {
    if (err instanceof multer_1.default.MulterError || err?.message?.includes('qabul qilinmaydi')) {
        res.status(400).json({ error: err.message });
        return;
    }
    next(err);
});
exports.default = router;

"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.JWT_SECRET = void 0;
exports.authMiddleware = authMiddleware;
exports.teacherOnly = teacherOnly;
exports.superadminOnly = superadminOnly;
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const JWT_SECRET = process.env.JWT_SECRET || 'netacademy_secret_key_2024';
exports.JWT_SECRET = JWT_SECRET;
function authMiddleware(req, res, next) {
    const header = req.headers.authorization;
    if (!header || !header.startsWith('Bearer ')) {
        res.status(401).json({ error: 'Token kerak' });
        return;
    }
    const token = header.slice(7);
    try {
        const payload = jsonwebtoken_1.default.verify(token, JWT_SECRET);
        req.auth = payload;
        next();
    }
    catch {
        res.status(401).json({ error: "Token noto'g'ri yoki muddati o'tgan" });
    }
}
function teacherOnly(req, res, next) {
    const role = req.auth?.userRole;
    if (role !== 'teacher' && role !== 'superadmin') {
        res.status(403).json({ error: "Faqat o'qituvchilar uchun" });
        return;
    }
    next();
}
function superadminOnly(req, res, next) {
    if (req.auth?.userRole !== 'superadmin') {
        res.status(403).json({ error: 'Faqat superadmin uchun' });
        return;
    }
    next();
}

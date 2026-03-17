"use strict";
/** @format */
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = __importDefault(require("express"));
const cors_1 = __importDefault(require("cors"));
const path_1 = __importDefault(require("path"));
const auth_1 = __importDefault(require("./routes/auth"));
const users_1 = __importDefault(require("./routes/users"));
const content_1 = __importDefault(require("./routes/content"));
const messages_1 = __importDefault(require("./routes/messages"));
const submissions_1 = __importDefault(require("./routes/submissions"));
const groups_1 = __importDefault(require("./routes/groups"));
const app = (0, express_1.default)();
const PORT = process.env.PORT || 8000;
app.use((0, cors_1.default)({
    origin: ["http://localhost:5173", "http://localhost:3000"],
    credentials: true,
}));
app.use(express_1.default.json());
app.use("/uploads", express_1.default.static(path_1.default.join(__dirname, "../uploads")));
// Serve static files from public
app.use(express_1.default.static(path_1.default.join(__dirname, "../public")));
app.get("/api/health", (_req, res) => {
    res.json({ status: "ok", message: "NetAcademy API ishlayapti" });
});
// Check if superadmin exists (for first-run setup)
app.get("/api/setup-status", (_req, res) => {
    const db = require("./db/database").default;
    const exists = db
        .prepare("SELECT id FROM users WHERE role = 'superadmin'")
        .get();
    res.json({ superadminExists: !!exists });
});
app.use("/api/auth", auth_1.default);
app.use("/api/users", users_1.default);
app.use("/api/content", content_1.default);
app.use("/api/messages", messages_1.default);
app.use("/api/submissions", submissions_1.default);
app.use("/api/groups", groups_1.default);
// Fallback to index.html (SPA routing)
app.get("*", (req, res) => {
    res.sendFile(path_1.default.join(__dirname, "../public", "index.html"));
});
app.use((req, res) => {
    res.status(404).json({ error: `Route topilmadi: ${req.method} ${req.path}` });
});
app.listen(PORT, () => {
    console.log(`NetAcademy backend http://localhost:${PORT} da ishlamoqda`);
});
exports.default = app;

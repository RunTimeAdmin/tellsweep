import express from 'express';
const app = express();

// ── Routes ──────────────────────────
app.get('/health', (req, res) => res.send('ok'));

// ════════════════════════════════════
app.listen(3000);

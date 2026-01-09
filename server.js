require('dotenv').config();
const express = require('express');
const sqlite3 = require('sqlite3').verbose();
const cors = require('cors');
const bodyParser = require('body-parser');
const path = require('path');
const bcrypt = require('bcrypt');
const crypto = require('crypto');
const nodemailer = require('nodemailer');

const app = express();
const PORT = process.env.PORT || 3000;

// Health check endpoint
app.get('/api/status', (req, res) => {
    res.json({ status: 'online', database: 'connected' });
});

// Log middleware for debugging
app.use((req, res, next) => {
    console.log(`${new Date().toISOString()} - ${req.method} ${req.url}`);
    next();
});

// Middleware
app.use(cors());
app.use(bodyParser.json());
app.use(express.static(path.join(__dirname, './')));

// Database setup
const db = new sqlite3.Database('./clorus.db', (err) => {
    if (err) {
        console.error('Error opening database:', err.message);
    } else {
        console.log('Connected to the SQLite database.');
        // Create users table if not exists with extra columns for password reset
        db.run(`CREATE TABLE IF NOT EXISTS users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            email TEXT UNIQUE NOT NULL,
            password TEXT NOT NULL,
            reset_token TEXT,
            reset_expiry DATETIME,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )`, (err) => {
            if (err) console.error('Error creating table:', err.message);
            else {
                // Migration check: Add columns if they didn't exist (handle existing users table from previous steps)
                db.run(`ALTER TABLE users ADD COLUMN reset_token TEXT`, () => { });
                db.run(`ALTER TABLE users ADD COLUMN reset_expiry DATETIME`, () => { });
            }
        });
    }
});

// Nodemailer Config
const transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: process.env.SMTP_PORT,
    secure: process.env.SMTP_PORT == 465, // true for 465, false for other ports
    auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
    },
});

// HTML Email Template Generator
const generateResetEmail = (userName, resetLink) => {
    return `
    <!DOCTYPE html>
    <html>
    <head>
        <style>
            body { font-family: 'Outfit', sans-serif; background-color: #f4f4f4; margin: 0; padding: 0; }
            .container { max-width: 600px; margin: 0 auto; background: #ffffff; border-radius: 8px; overflow: hidden; }
            .header { background-color: #111827; padding: 40px; text-align: center; }
            .content { padding: 40px; color: #374151; line-height: 1.6; }
            .footer { background-color: #f9fafb; padding: 20px; text-align: center; font-size: 12px; color: #9ca3af; }
            .btn { display: inline-block; padding: 14px 28px; background-color: #10b981; color: #ffffff !important; text-decoration: none; border-radius: 6px; font-weight: 600; margin-top: 20px; }
            .logo { width: 150px; }
            h1 { color: #111827; margin-bottom: 20px; }
        </style>
    </head>
    <body>
        <div class="container">
            <div class="header">
                <img src="https://i.ibb.co/vzYpYqY/clorus-logo.png" alt="Clorus Logo" class="logo">
            </div>
            <div class="content">
                <h1>Redefinição de Senha</h1>
                <p>Olá, <strong>${userName}</strong>,</p>
                <p>Recebemos uma solicitação para redefinir a senha da sua conta na <strong>Clorus Tool</strong>. Clique no botão abaixo para escolher uma nova senha:</p>
                <a href="${resetLink}" class="btn">Redefinir Senha</a>
                <p>Este link é válido por apenas 1 hora.</p>
                <p>Se você não solicitou essa mudança, pode ignorar este e-mail com segurança. Sua senha atual permanecerá a mesma.</p>
            </div>
            <div class="footer">
                <p>&copy; 2026 Clorus Tool. Todos os direitos reservados.</p>
            </div>
        </div>
    </body>
    </html>
    `;
};

// --- API Routes ---

// Register
app.post('/api/register', async (req, res) => {
    const { name, email, password } = req.body;
    if (!name || !email || !password) return res.status(400).json({ error: 'Todos os campos são obrigatórios' });

    try {
        const hashedPassword = await bcrypt.hash(password, 10);
        const insertQuery = `INSERT INTO users (name, email, password) VALUES (?, ?, ?)`;
        db.run(insertQuery, [name, email, hashedPassword], function (err) {
            if (err) {
                if (err.message.includes('UNIQUE')) return res.status(400).json({ error: 'E-mail já cadastrado' });
                return res.status(500).json({ error: err.message });
            }
            res.status(201).json({ message: 'Usuário cadastrado com sucesso!', userId: this.lastID });
        });
    } catch (e) {
        res.status(500).json({ error: 'Erro interno' });
    }
});

// Login
app.post('/api/login', (req, res) => {
    const { email, password } = req.body;
    db.get(`SELECT * FROM users WHERE email = ?`, [email], async (err, user) => {
        if (err) return res.status(500).json({ error: err.message });
        if (!user) return res.status(401).json({ error: 'Credenciais inválidas' });

        const match = await bcrypt.compare(password, user.password);
        if (!match) return res.status(401).json({ error: 'Credenciais inválidas' });

        res.json({
            message: 'Bem-vindo!',
            user: { id: user.id, name: user.name, email: user.email }
        });
    });
});

// Forgot Password
app.post('/api/forgot-password', (req, res) => {
    const { email } = req.body;
    db.get(`SELECT * FROM users WHERE email = ?`, [email], async (err, user) => {
        if (err) return res.status(500).json({ error: err.message });
        if (!user) return res.status(404).json({ error: 'E-mail não encontrado' });

        const token = crypto.randomBytes(32).toString('hex');
        const expiry = new Date(Date.now() + 3600000); // 1 hour from now

        db.run(`UPDATE users SET reset_token = ?, reset_expiry = ? WHERE id = ?`, [token, expiry, user.id], async (err) => {
            if (err) return res.status(500).json({ error: 'Erro ao gerar token' });

            const resetLink = `${process.env.FRONTEND_URL}/reset-password.html?token=${token}`;

            try {
                await transporter.sendMail({
                    from: '"Clorus Management" <no-reply@clorus.com>',
                    to: email,
                    subject: 'Redefinição de Senha - Clorus',
                    html: generateResetEmail(user.name, resetLink),
                });
                res.json({ message: 'E-mail enviado com sucesso!' });
            } catch (mailErr) {
                console.error('--- ERRO TÉCNICO DE SMTP ---');
                console.error('Mensagem:', mailErr.message);
                console.error('Código:', mailErr.code);
                console.error('Comando:', mailErr.command);
                console.error('Resposta:', mailErr.response);
                console.error('----------------------------');

                console.log('DICA: Se for Gmail, use "App Password". Se for desenvolvimento, use Mailtrap.');
                console.log('LINK DE EMERGÊNCIA (Terminal):', resetLink);

                res.status(500).json({
                    error: 'Erro ao enviar e-mail. Verifique o console do servidor para detalhes técnicos.',
                    code: mailErr.code
                });
            }
        });
    });
});

// Reset Password
app.post('/api/reset-password', (req, res) => {
    const { token, newPassword } = req.body;
    db.get(`SELECT * FROM users WHERE reset_token = ? AND reset_expiry > CURRENT_TIMESTAMP`, [token], async (err, user) => {
        if (err) return res.status(500).json({ error: err.message });
        if (!user) return res.status(400).json({ error: 'Token inválido ou expirado' });

        try {
            const hashedPassword = await bcrypt.hash(newPassword, 10);
            db.run(`UPDATE users SET password = ?, reset_token = NULL, reset_expiry = NULL WHERE id = ?`, [hashedPassword, user.id], (err) => {
                if (err) return res.status(500).json({ error: 'Erro ao salvar nova senha' });
                res.json({ message: 'Senha redefinida com sucesso!' });
            });
        } catch (e) {
            res.status(500).json({ error: 'Erro interno' });
        }
    });
});

// Start server
app.listen(PORT, () => {
    console.log(`Server is running on http://localhost:${PORT}`);
});

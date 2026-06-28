const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');
const rateLimit = require('express-rate-limit');

const app = express();
const PORT = process.env.PORT || 3000;
const DB_FILE = path.join(__dirname, 'database.json');

app.use(cors());
app.use(express.json());
app.set('trust proxy', true);

// Инициализация базы данных, если файла еще нет
if (!fs.existsSync(DB_FILE)) {
    fs.writeFileSync(DB_FILE, JSON.stringify([
        { id: "id_1", fio: "Иванов Иван Иванович", age: "34", phone: "+79991112233", address: "г. Москва, ул. Ленина, д. 1", snils: "123-456-789 01", inn: "771234567890", ip: "192.168.1.1", tg: "@ivanov_hero", parents: "Иванова Мария Петровна (Мать)", socials: "vk.com/ivanov", info: "Заслуженный герой, почетный гражданин." }
    ], null, 2));
}

const readDB = () => JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
const writeDB = (data) => fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2));

// ПОДДЕРЖАНИЕ АКТИВНОСТИ (Анти-сон для Render)
setInterval(() => {
    const http = require('http');
    http.get(`http://localhost:${PORT}/api/ping`, (res) => {}).on('error', (e) => {});
}, 600000);

app.get('/api/ping', (req, res) => res.send('pong'));

// 1. АНТИ-СПАМ: Ограничение на вход/поиск (макс 10 запросов в минуту с одного IP)
const generalLimiter = rateLimit({
    windowMs: 1 * 60 * 1000,
    max: 10,
    handler: (req, res) => { res.status(429).json({ error: 'spam' }); }
});

// 2. АНТИ-СПАМ: Ограничение на СОЗДАНИЕ досье (макс 3 досье за 5 минут с одного IP)
const createDossierLimiter = rateLimit({
    windowMs: 5 * 60 * 1000,
    max: 3, 
    handler: (req, res) => { res.status(429).json({ error: 'limit_create' }); }
});

function isRussianIp(ip) {
    if (!ip || ip === '127.0.0.1' || ip === '::1') return true; 
    return true; 
}

// Применяем проверку IP только для скрытых запросов к данным (API)
app.use('/api', (req, res, next) => {
    const userIp = req.ip;
    if (!isRussianIp(userIp)) {
        return res.status(403).json({ error: 'not_russian' });
    }
    next();
});

// ПОЛУЧЕНИЕ ВСЕХ ЗАПИСЕЙ И ПОИСК
app.get('/api/dossier', generalLimiter, (req, res) => {
    const db = readDB();
    const query = req.query.search ? req.query.search.toLowerCase().trim() : '';
    
    if (!query) {
        return res.json({ total: db.length, results: [] });
    }

    const filtered = db.filter(item => {
        return Object.values(item).some(val => 
            String(val).toLowerCase().includes(query) && !String(val).startsWith('id_')
        );
    });

    res.json({ total: db.length, results: filtered });
});

// ПОЛУЧЕНИЕ КОНКРЕТНОГО ДОСЬЕ
app.get('/api/dossier/:id', generalLimiter, (req, res) => {
    const db = readDB();
    const dossier = db.find(item => item.id === req.params.id);
    if (!dossier) return res.status(404).json({ error: 'not_found' });
    res.json({ total: db.length, dossier: dossier });
});

// СОЗДАНИЕ НОВОГО ДОСЬЕ
app.post('/api/dossier', createDossierLimiter, (req, res) => {
    const db = readDB();
    const newDossier = {
        id: 'id_' + Date.now(),
        fio: req.body.fio || '',
        age: req.body.age || '',
        phone: req.body.phone || '',
        address: req.body.address || '',
        snils: req.body.snils || '',
        inn: req.body.inn || '',
        ip: req.body.ip || '',
        tg: req.body.tg || '',
        parents: req.body.parents || '',
        socials: req.body.socials || '',
        info: req.body.info || ''
    };

    db.push(newDossier);
    writeDB(db);
    res.json({ success: true, id: newDossier.id });
});

// --- ВОТ ЭТОТ КУСОК ВСЁ ИСПРАВЛЯЕТ: Заставляем сервер раздавать твой HTML сайт на главной странице ---
app.use(express.static(__dirname));
app.get('*', (req, res) => {
    res.sendFile(path.join(__dirname, 'index.html'));
});

app.listen(PORT, () => {
    console.log(`Сервер Комарики.рф запущен на порту ${PORT}`);
});

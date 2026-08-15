require('dotenv').config();
const express = require('express');
const { Telegraf, Markup } = require('telegraf');
const cors = require('cors');
const fs = require('fs');
const path = require('path');

const app = express();

// 1. Middleware'lar
app.use(express.json());
app.use(cors());

// 2. Statik fayllarni xizmat ko'rsatish
app.use(express.static(__dirname));

const DATA_FILE = path.join(__dirname, 'bookings.json');
const bot = new Telegraf(process.env.BOT_TOKEN);
const ADMIN_ID = process.env.ADMIN_CHAT_ID;

// Ma'lumotlarni boshqarish
const getBookings = () => {
    try {
        if (!fs.existsSync(DATA_FILE)) fs.writeFileSync(DATA_FILE, "[]");
        return JSON.parse(fs.readFileSync(DATA_FILE, 'utf8') || "[]");
    } catch (e) { return []; }
};

const saveBookings = (data) => fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2));

// 3. API YO'LLARI
app.get('/api/booked-times', (req, res) => {
    res.json(getBookings().map(b => b.time));
});

app.post('/api/book', (req, res) => {
    const bookings = getBookings();
    const newOrder = { 
        ...req.body, 
        id: Date.now(), 
        status: 'pending', 
        date: new Date().toLocaleString() 
    };
    bookings.push(newOrder);
    saveBookings(bookings);

    bot.telegram.sendMessage(ADMIN_ID, `🚀 YANGI BUYURTMA!\n\n👤 ${newOrder.name}\n📞 ${newOrder.phone}\n🚗 ${newOrder.car}\n⏰ ${newOrder.time}\n📍 Manba: ${newOrder.source}`)
        .catch(e => console.log("TG Error"));

    res.json({ success: true });
});

app.get('/api/admin/bookings', (req, res) => {
    res.json(getBookings());
});

app.post('/api/admin/complete', (req, res) => {
    const b = getBookings();
    const order = b.find(x => x.id === req.body.id);
    if (order) order.status = 'completed';
    saveBookings(b);
    res.json({ success: true });
});

app.post('/api/admin/delete', (req, res) => {
    let b = getBookings().filter(x => x.id !== req.body.id);
    saveBookings(b);
    res.json({ success: true });
});

// 4. EXPRESS 5 CATCH-ALL (XATONI TO'G'IRLAYDIGAN QISM)
// Express 5 da "*" ishlamasa, middleware orqali index.html ni qaytaramiz
app.use((req, res, next) => {
    if (req.path.startsWith('/api')) {
        return next(); // API so'rovlarini o'tkazib yuborish
    }
    res.sendFile(path.join(__dirname, 'index.html'));
});

// 5. TELEGRAM BOT
bot.start((ctx) => ctx.reply("Assalomu alaykum! Moyka botiga xush kelibsiz. /book deb yozing."));

bot.command('book', (ctx) => {
    ctx.reply('Toifani tanlang:', Markup.inlineKeyboard([
        [Markup.button.callback('🚗 Shaxsiy', 't_p')],
        [Markup.button.callback('🚜 SUV', 't_s')],
        [Markup.button.callback('🚚 Truck', 't_t')]
    ]));
});

bot.on('callback_query', (ctx) => {
    ctx.answerCbQuery();
    ctx.reply("Ma'lumotlarni quyidagicha yuboring:\nIsm, Tel, Mashina, Vaqt\nMasalan: Ali, +998901234567, Malibu 2, 14:00");
});

bot.on('text', (ctx) => {
    if (ctx.message.text.startsWith('/')) return;
    const p = ctx.message.text.split(',').map(x => x.trim());
    if (p.length === 4) {
        const b = getBookings();
        const order = { id: Date.now(), name: p[0], phone: p[1], car: p[2], time: p[3], status: 'pending', source: 'Bot', date: new Date().toLocaleString() };
        b.push(order);
        saveBookings(b);
        ctx.reply("✅ Qabul qilindi!");
        bot.telegram.sendMessage(ADMIN_ID, `🚀 YANGI BUYURTMA (BOT)!\n\n👤 ${p[0]}\n🚗 ${p[2]}\n⏰ ${p[3]}`);
    } else {
        ctx.reply("⚠️ Namuna: Ism, Tel, Mashina, Vaqt");
    }
});

// 6. SERVERNI YOQISH
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`✅ SERVER: http://localhost:${PORT}`));

bot.launch({ dropPendingUpdates: true });

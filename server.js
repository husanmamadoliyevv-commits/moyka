require('dotenv').config();
const express = require('express');
const { Telegraf, Markup } = require('telegraf');
const cors = require('cors');
const fs = require('fs');
const path = require('path');

const app = express();
app.use(express.json());
app.use(cors());

const DATA_FILE = path.join(__dirname, 'bookings.json');
const bot = new Telegraf(process.env.BOT_TOKEN);
const ADMIN_ID = process.env.ADMIN_CHAT_ID;

// Ma'lumotlarni o'qish
const getBookings = () => {
    if (!fs.existsSync(DATA_FILE)) fs.writeFileSync(DATA_FILE, JSON.stringify([]));
    return JSON.parse(fs.readFileSync(DATA_FILE, 'utf8') || "[]");
};

// Ma'lumotlarni saqlash
const saveBookings = (data) => fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2));

// API YO'LLARI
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

    const msg = `🚀 YANGI BUYURTMA (WEB)!\n\n👤 Mijoz: ${newOrder.name}\n📞 Tel: ${newOrder.phone}\n🚗 Mashina: ${newOrder.car}\n⏰ Vaqt: ${newOrder.time}`;
    bot.telegram.sendMessage(ADMIN_ID, msg).catch(e => console.log("TG Send Error"));
    res.json({ success: true });
});

app.get('/api/admin/bookings', (req, res) => res.json(getBookings()));

app.post('/api/admin/complete', (req, res) => {
    const bookings = getBookings();
    const order = bookings.find(b => b.id === req.body.id);
    if (order) order.status = 'completed';
    saveBookings(bookings);
    res.json({ success: true });
});

app.post('/api/admin/delete', (req, res) => {
    let bookings = getBookings();
    bookings = bookings.filter(b => b.id !== req.body.id);
    saveBookings(bookings);
    res.json({ success: true });
});

// TELEGRAM BOT LOGIKASI
bot.start((ctx) => ctx.reply("Assalomu alaykum! Avtomoyka botiga xush kelibsiz.\nBand qilish uchun /book buyrug'ini bosing."));

bot.command('book', (ctx) => {
    ctx.reply('Toifani tanlang:', Markup.inlineKeyboard([
        [Markup.button.callback('🚗 Shaxsiy', 't_p')],
        [Markup.button.callback('🚜 SUV', 't_s')],
        [Markup.button.callback('🚚 Truck', 't_t')]
    ]));
});

bot.on('callback_query', (ctx) => {
    ctx.answerCbQuery();
    ctx.reply("Iltimos, ma'lumotlarni quyidagicha yuboring:\n\nIsm, Tel, Mashina modeli, Vaqt\n\nMasalan: Ali, +998901234567, Malibu 2, 14:00");
});

bot.on('text', (ctx) => {
    if (ctx.message.text.startsWith('/')) return;
    const parts = ctx.message.text.split(',').map(p => p.trim());
    
    if (parts.length === 4) {
        const bookings = getBookings();
        const isTaken = bookings.some(b => b.time === parts[3]);
        if (isTaken) return ctx.reply("⚠️ Kechirasiz, bu vaqt band.");

        const newOrder = {
            id: Date.now(),
            name: parts[0],
            phone: parts[1],
            car: parts[2],
            time: parts[3],
            status: 'pending',
            source: 'Telegram Bot',
            date: new Date().toLocaleString()
        };
        bookings.push(newOrder);
        saveBookings(bookings);

        ctx.reply("✅ Rahmat! Buyurtmangiz qabul qilindi.");
        bot.telegram.sendMessage(ADMIN_ID, `🚀 YANGI BUYURTMA (BOT)!\n\n👤 Mijoz: ${parts[0]}\n🚗 Mashina: ${parts[2]}\n⏰ Vaqt: ${parts[3]}`);
    } else {
        ctx.reply("⚠️ Format xato! Namuna:\nIsm, Tel, Mashina, Vaqt");
    }
});

// SERVERNI YOQISH
app.listen(3000, () => {
    console.log(`✅ Server http://localhost:3000 portida ishga tushdi`);
});

bot.launch({ dropPendingUpdates: true }).then(() => {
    console.log("✅ Telegram Bot polling boshladi");
}).catch(err => console.error("❌ Bot yoqilmadi:", err.message));
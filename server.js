const express = require("express");
const fs = require("fs");
const crypto = require("crypto");
const path = require("path");
const Database = require("better-sqlite3");
const TelegramBot = require("node-telegram-bot-api");

const BOT_TOKEN = process.env.BOT_TOKEN || "9290805998:AAFHrY-mJpa5xKjg9Uup4-4qtAA-Dnov-qA";
const SUPER_ADMIN_ID = Number(process.env.SUPER_ADMIN_ID || 8679907355);
const APP_URL = process.env.APP_URL || process.env.RENDER_EXTERNAL_URL || "https://your-domain.com";
const PORT = process.env.PORT || 3000;

const MAX_SUB_ADMINS = 10;
const PACKAGE_DAYS = 30;
const REMINDER_DAYS = 2;

const ETH_MONTHS = [
  "መስከረም", "ጥቅምት", "ኅዳር", "ታኅሣሥ", "ጥር", "የካቲት",
  "መጋቢት", "ሚያዝያ", "ግንቦት", "ሰኔ", "ሐምሌ", "ነሐሴ", "ጳጉሜን"
];

const DAILY_GYM_MOTIVATIONS = [
  "ዛሬ ጂም ሄደህ አርሱ! የመጀመሪያው ቀን የለውጥህ መነሻ ነው፤ ጥንካሬህን አሳይ።",
  "ዛሬ ጂም ሄደህ አርሱ! ትናንት የጀመርከውን ዛሬ በቁርጠኝነት አጠናክር።",
  "ዛሬ ጂም ሄደህ አርሱ! ሰበብን ወደ ጎን ትተህ ላብህን የምታፈስበት ቀን ነው።",
  "ዛሬ ጂም ሄደህ አርሱ! እያንዳንዱ ስብስብ (Set) ወደ ዓላማህ የሚያቀርብህ እርምጃ ነው።",
  "ዛሬ ጂም ሄደህ አርሱ! ድካም ጊዜያዊ ነው፤ የምታገኘው ጤና እና ጉልበት ግን ዘላቂ ነው።",
  "ዛሬ ጂም ሄደህ አርሱ! አካልህ ያሰብከውን ይችላል፤ አእምሮህን ብቻ አሳምነው።",
  "ዛሬ ጂም ሄደህ አርሱ! አንድ ሳምንት ሞላህ — ራስህን ተቆጣጥረህ ወደፊት ግፋ።",
  "ዛሬ ጂም ሄደህ አርሱ! ዛሬ የምትሰራው ልምምድ ነገ በራስ መተማመን ይሰጥሃል።",
  "ዛሬ ጂም ሄደህ አርሱ! ባለህ ነገር ጀምር፤ በምትሰራው ጥረት ደግሞ ተለወጥ።",
  "ዛሬ ጂም ሄደህ አርሱ! የአንድ ሶስተኛውን ጉዞ ጨርሰሃል — ፍጥነትህን አታቋርጥ።",
  "ዛሬ ጂም ሄደህ አርሱ! ጠንካራ ሰው የሚፈጠረው በቀላል ቀናት ሳይሆን በጥረት ውስጥ ነው።",
  "ዛሬ ጂም ሄደህ አርሱ! ውጤት የሚመጣው ከተከታታይነት እንጂ ከአንድ ቀን ጉልበት አይደለም።",
  "ዛሬ ጂም ሄደህ አርሱ! ዛሬም እንደ ሁልጊዜው ቁርጠኛ ሁን፤ ጂም ይጠብቅሃል።",
  "ዛሬ ጂም ሄደህ አርሱ! የዛሬው ላብህ የነገው ኩራትህ ነው።",
  "ዛሬ ጂም ሄደህ አርሱ! የ30 ቀን ጉዞህ አጋማሽ ላይ ነህ — በጣም ጥሩ እየሄድክ ነው።",
  "ዛሬ ጂም ሄደህ አርሱ! ዛሬ ትንሽ ቢከብድህ እንኳን አትመለስ፤ አጠናክር።",
  "ዛሬ ጂም ሄደህ አርሱ! ጤናማ እና ጠንካራ አካል ለሕይወትህ ትልቅ ስጦታ ነው።",
  "ዛሬ ጂም ሄደህ አርሱ! ስሜትህን ሳይሆን ቃልህን ተከተል — ዛሬ ቀንህ ነው።",
  "ዛሬ ጂም ሄደህ አርሱ! እያንዳንዱ ጠብታ ላብ የስኬትህ ምልክት ነው።",
  "ዛሬ ጂም ሄደህ አርሱ! 20ኛ ቀን ላይ ደርሰሃል — ዲሲፕሊንህን አጠናክር።",
  "ዛሬ ጂም ሄደህ አርሱ! ዛሬ ራስህን የምታሸንፍበት እና የምትበረታበት ቀን ነው።",
  "ዛሬ ጂም ሄደህ አርሱ! ወደ ግብህ እየተቃረብክ ነው፤ በምንም ምክንያት አትዘግይ።",
  "ዛሬ ጂም ሄደህ አርሱ! የጀመርከውን በክብር ለመጨረስ ዛሬ ጠንክረህ ስራ።",
  "ዛሬ ጂም ሄደህ አርሱ! ዛሬ የምታሳየው ትጋት ራስህን እንድታደንቅ ያደርግሃል።",
  "ዛሬ ጂም ሄደህ አርሱ! የመጨረሻዎቹ ቀናት ወሳኝ ናቸው — አይልህን አታጥፋ።",
  "ዛሬ ጂም ሄደህ አርሱ! ቀናት እየተቆጠሩ ነው፤ እያንዳንዱን ቀን በአግባቡ ተጠቀም።",
  "ዛሬ ጂም ሄደህ አርሱ! የ30 ቀን ግብህ ፍጻሜ ላይ እየደረሰ ነው — ጠንክር።",
  "ዛሬ ጂም ሄደህ አርሱ! ዛሬም አሸናፊ ሁን፤ የሰራኸው ድካም ከንቱ አይቀርም።",
  "ዛሬ ጂም ሄደህ አርሱ! ወደ 30ኛው ቀን ተቃርበሃል — በሙሉ ኃይል ቀጥል።",
  "ዛሬ ጂም ሄደህ አርሱ! የ30 ቀን ጉዞህ የመጨረሻ ቀን ላይ ነህ — ራስህን አኩራ!"
];

const UPLOADS_DIR = path.join(__dirname, "uploads");
if (!fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

const db = new Database(process.env.DB_PATH || path.join(__dirname, "gym.sqlite"));
db.pragma("journal_mode = WAL");

db.exec(`
  CREATE TABLE IF NOT EXISTS admins (
    id INTEGER PRIMARY KEY,
    role TEXT NOT NULL CHECK(role IN ('super', 'sub')),
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY,
    name TEXT NOT NULL,
    username TEXT DEFAULT '',
    phone TEXT DEFAULT '',
    registration_step TEXT DEFAULT 'done',
    status TEXT NOT NULL DEFAULT 'pending',
    start_date TEXT,
    end_date TEXT,
    reminded_before_expiry INTEGER NOT NULL DEFAULT 0,
    last_motivation_day INTEGER NOT NULL DEFAULT 0
  );

  CREATE TABLE IF NOT EXISTS pending_proofs (
    user_id INTEGER PRIMARY KEY,
    name TEXT NOT NULL,
    proof_text TEXT DEFAULT '',
    photo_path TEXT,
    sent_at TEXT NOT NULL
  );
`);

const userCols = db.prepare("PRAGMA table_info(users)").all().map((c) => c.name);
if (!userCols.includes("last_motivation_day")) {
  db.exec("ALTER TABLE users ADD COLUMN last_motivation_day INTEGER NOT NULL DEFAULT 0");
}
if (!userCols.includes("phone")) {
  db.exec("ALTER TABLE users ADD COLUMN phone TEXT DEFAULT ''");
}
if (!userCols.includes("registration_step")) {
  db.exec("ALTER TABLE users ADD COLUMN registration_step TEXT DEFAULT 'done'");
}

db.prepare(`
  INSERT OR IGNORE INTO admins (id, role, created_at)
  VALUES (?, 'super', ?)
`).run(SUPER_ADMIN_ID, new Date().toISOString());

function toEthiopianDate(dateInput = new Date()) {
  const d = new Date(dateInput);
  const utcMidnight = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
  const jdn = Math.floor(utcMidnight / 86400000) + 2440588;

  const ethEpoch = 1724221;
  const r = (jdn - ethEpoch) % 1461;
  const n = (r % 365) + 365 * Math.floor(r / 1460);

  const year = 4 * Math.floor((jdn - ethEpoch) / 1461) + Math.floor(r / 365) - Math.floor(r / 1460);
  const monthIndex = Math.floor(n / 30);
  const day = (n % 30) + 1;
  const monthName = ETH_MONTHS[monthIndex] || ETH_MONTHS[0];

  return {
    year,
    month: monthIndex + 1,
    monthName,
    day,
    formatted: `${monthName} ${day}፣ ${year} ዓ.ም.`
  };
}

function getCurrentDayNumber(startDateIso, now = new Date()) {
  if (!startDateIso) return 1;
  const startMs = new Date(startDateIso).getTime();
  const nowMs = new Date(now).getTime();
  const elapsedDays = Math.floor((nowMs - startMs) / (1000 * 60 * 60 * 24)) + 1;
  return Math.max(1, Math.min(PACKAGE_DAYS, elapsedDays));
}

function buildDailyMotivationMessage(user, now = new Date()) {
  const dayNum = getCurrentDayNumber(user.start_date, now);
  const quote = DAILY_GYM_MOTIVATIONS[dayNum - 1] || DAILY_GYM_MOTIVATIONS[0];
  const ethDate = toEthiopianDate(now);

  return (
    `🏋️ የጂም ሞቲቬሽን — ቀን ${dayNum} / ${PACKAGE_DAYS}\n\n` +
    `${quote}\n\n` +
    `📅 ቀን፡ ${ethDate.formatted}`
  );
}

const app = express();
app.use(express.json({ limit: "10mb" }));
// Only expose the two mini-app pages (not server.js or the database)
app.get("/", (req, res) => res.send("Gym bot is running ✅"));
app.get("/index.html", (req, res) => res.sendFile(path.join(__dirname, "index.html")));
app.get("/admin.html", (req, res) => res.sendFile(path.join(__dirname, "admin.html")));
app.use("/uploads", express.static(UPLOADS_DIR));

const adminAwaitingId = new Set();

function isSuperAdmin(userId) {
  return Number(userId) === Number(SUPER_ADMIN_ID);
}

function isAdmin(userId) {
  const row = db.prepare("SELECT 1 FROM admins WHERE id = ?").get(Number(userId));
  return Boolean(row);
}

function getSubAdminCount() {
  const row = db.prepare("SELECT COUNT(*) AS cnt FROM admins WHERE role = 'sub'").get();
  return row ? row.cnt : 0;
}

function computeMembership(user) {
  if (!user) {
    return { status: "pending", daysLeft: 0, currentDay: 0, startDate: null, endDate: null };
  }
  if (user.status !== "active" || !user.end_date) {
    return {
      status: user.status || "pending",
      daysLeft: 0,
      currentDay: 0,
      startDate: user.start_date || null,
      endDate: user.end_date || null
    };
  }
  const now = new Date();
  const end = new Date(user.end_date);
  const diffMs = end - now;
  if (diffMs <= 0) {
    return {
      status: "expired",
      daysLeft: 0,
      currentDay: PACKAGE_DAYS,
      startDate: user.start_date,
      endDate: user.end_date
    };
  }
  const daysLeft = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
  const currentDay = getCurrentDayNumber(user.start_date, now);
  return {
    status: "active",
    daysLeft,
    currentDay,
    startDate: user.start_date,
    endDate: user.end_date
  };
}

function syncUserState(user) {
  if (!user) return null;
  const mem = computeMembership(user);
  if (user.status === "active" && mem.status === "expired") {
    db.prepare("UPDATE users SET status = 'expired' WHERE id = ?").run(user.id);
    user.status = "expired";
  }
  return {
    id: user.id,
    name: user.name,
    username: user.username || "",
    phone: user.phone || "",
    registrationStep: user.registration_step || "done",
    status: mem.status,
    daysLeft: mem.daysLeft,
    currentDay: mem.currentDay,
    startDate: mem.startDate,
    endDate: mem.endDate,
    ethiopianDate: toEthiopianDate(new Date()).formatted
  };
}

function activate30Days(targetUserId) {
  const user = db.prepare("SELECT * FROM users WHERE id = ?").get(Number(targetUserId));
  if (!user) return null;

  const start = new Date();
  const end = new Date(start.getTime() + PACKAGE_DAYS * 24 * 60 * 60 * 1000);

  db.prepare(`
    UPDATE users
    SET status = 'active',
        start_date = ?,
        end_date = ?,
        reminded_before_expiry = 0,
        last_motivation_day = 0
    WHERE id = ?
  `).run(start.toISOString(), end.toISOString(), Number(targetUserId));

  db.prepare("DELETE FROM pending_proofs WHERE user_id = ?").run(Number(targetUserId));

  const updated = db.prepare("SELECT * FROM users WHERE id = ?").get(Number(targetUserId));
  return syncUserState(updated);
}

const bot = new TelegramBot(BOT_TOKEN, { polling: true });
bot.on("polling_error", (err) => console.error("Polling error:", err.message));
process.on("unhandledRejection", (err) => console.error("Unhandled:", err));
process.on("uncaughtException", (err) => console.error("Uncaught:", err));

async function sendDaily10AmMotivations(now = new Date()) {
  const eatTime = new Date(now.getTime() + 3 * 60 * 60 * 1000);
  const hour = eatTime.getUTCHours();
  if (hour !== 10) return; // 10:00 AM Ethiopia time

  const activeUsers = db.prepare("SELECT * FROM users WHERE status = 'active'").all();
  for (const u of activeUsers) {
    const mem = computeMembership(u);
    if (mem.status === "expired") {
      db.prepare("UPDATE users SET status = 'expired' WHERE id = ?").run(u.id);
      continue;
    }

    const dayNum = getCurrentDayNumber(u.start_date, now);
    if (Number(u.last_motivation_day) === dayNum) continue;

    const msgText = buildDailyMotivationMessage(u, now);
    db.prepare("UPDATE users SET last_motivation_day = ? WHERE id = ?").run(dayNum, u.id);

    try {
      await bot.sendMessage(u.id, msgText);
    } catch (_) {}
  }
}

async function runExpiryReminders() {
  const activeUsers = db.prepare("SELECT * FROM users WHERE status = 'active'").all();
  for (const u of activeUsers) {
    const mem = computeMembership(u);
    if (mem.status === "expired") {
      db.prepare("UPDATE users SET status = 'expired' WHERE id = ?").run(u.id);
      try {
        await bot.sendMessage(
          u.id,
          "❌ የ30 ቀን የጂም ፓኬጅዎ አልቋል (Expired)። ለማደስ ክፍያ ከፍለው ማረጋገጫ ይላኩ።"
        );
      } catch (_) {}
      continue;
    }

    if (mem.daysLeft <= REMINDER_DAYS && u.reminded_before_expiry === 0) {
      db.prepare("UPDATE users SET reminded_before_expiry = 1 WHERE id = ?").run(u.id);
      try {
        await bot.sendMessage(
          u.id,
          `⏳ ማሳሰቢያ፡ የጂም ፓኬጅዎ ሊያልቅ ${mem.daysLeft} ቀን ብቻ ቀርቶታል (የሚያበቃበት፡ ${mem.endDate.slice(0, 10)})።`
        );
      } catch (_) {}
    }
  }
}

setInterval(() => {
  sendDaily10AmMotivations(new Date());
}, 60 * 1000);

setInterval(runExpiryReminders, 60 * 60 * 1000);

bot.onText(/\/start/, async (msg) => {
  const userId = msg.from.id;
  const tgUsername = msg.from.username ? `@${msg.from.username}` : "";
  const existing = db.prepare("SELECT * FROM users WHERE id = ?").get(userId);

  if (!existing) {
    const fallbackName = [msg.from.first_name, msg.from.last_name].filter(Boolean).join(" ") || "አዲስ አባል";
    db.prepare(`
      INSERT INTO users (id, name, username, phone, registration_step, status)
      VALUES (?, ?, ?, '', 'awaiting_phone', 'pending')
    `).run(userId, fallbackName, tgUsername);

    return bot.sendMessage(
      msg.chat.id,
      `ሰላም! የቴሌግራም መለያዎ (${tgUsername || "ያለ ዩዘርኔም"}) ተለይቷል።\n\nመጀመሪያ የቴሌግራም ስልክ ቁጥርዎን (Contact) ከታች ባለው ቁልፍ ያጋሩ፡-`,
      {
        reply_markup: {
          keyboard: [[{ text: "📱 ስልክ ቁጥር አጋራ (Share Contact)", request_contact: true }]],
          resize_keyboard: true,
          one_time_keyboard: true
        }
      }
    );
  }

  db.prepare("UPDATE users SET username = ? WHERE id = ?").run(tgUsername, userId);
  const row = db.prepare("SELECT * FROM users WHERE id = ?").get(userId);

  if (!row.phone || row.registration_step === "awaiting_phone") {
    db.prepare("UPDATE users SET registration_step = 'awaiting_phone' WHERE id = ?").run(userId);
    return bot.sendMessage(
      msg.chat.id,
      "📱 እባክዎ የቴሌግራም ስልክ ቁጥርዎን በኮንታክት ቁልፍ ያጋሩ፡-",
      {
        reply_markup: {
          keyboard: [[{ text: "📱 ስልክ ቁጥር አጋራ (Share Contact)", request_contact: true }]],
          resize_keyboard: true,
          one_time_keyboard: true
        }
      }
    );
  }

  if (row.registration_step === "awaiting_name") {
    return bot.sendMessage(msg.chat.id, "የጂም መመዝገብ የፈለገበትን ስም እባክዎ ያስገቡ");
  }

  const state = syncUserState(row);
  const rows = [
    [{ text: "🏋️ የአባልነት ገጽ (Mini App)", web_app: { url: `${APP_URL}/index.html` } }]
  ];
  if (isAdmin(userId)) {
    rows.push([{ text: "🛡️ አድሚን ዳሽቦርድ (Admin)", web_app: { url: `${APP_URL}/admin.html` } }]);
  }
  if (isSuperAdmin(userId)) {
    rows.push([
      { text: "➕ አድሚን መድብ", callback_data: "super_prompt_add" },
      { text: "👥 አድሚኖች (10)", callback_data: "super_list_admins" }
    ]);
  }

  const keyboard = { reply_markup: { inline_keyboard: rows } };

  if (state.status === "active") {
    const motivationPreview = buildDailyMotivationMessage(row, new Date());
    await bot.sendMessage(
      msg.chat.id,
      `ሰላም ${state.name}!\n📞 ስልክ: ${state.phone}\n✅ ሁኔታ: ንቁ (Active) — ቀን ${state.currentDay}/${PACKAGE_DAYS}\n📅 የጀመሩበት: ${state.startDate.slice(0, 10)}\n⏳ የሚያበቃበት: ${state.endDate.slice(0, 10)}\n📆 የቀሩ ቀናት: ${state.daysLeft} ቀን\n\n${motivationPreview}`,
      keyboard
    );
  } else {
    const statusText = state.status === "expired" ? "❌ ፓኬጅ አልቋል (Expired)" : "⏳ ክፍያ በመጠባበቅ ላይ";
    await bot.sendMessage(
      msg.chat.id,
      `ሰላም ${state.name}!\n📞 ስልክ: ${state.phone}\nሁኔታ: ${statusText}\n📅 ቀን፡ ${state.ethiopianDate}\n\nወርሃዊ ክፍያ ከከፈሉ በኋላ የክፍያ ማረጋገጫ ፎቶ ወይም መልዕክት ይላኩ።`,
      keyboard
    );
  }
});

bot.onText(/\/addadmin/, async (msg) => {
  if (!isSuperAdmin(msg.from.id)) {
    return bot.sendMessage(msg.chat.id, "ይህ ትዕዛዝ ለዋናው አድሚን ብቻ ነው።");
  }
  const count = getSubAdminCount();
  if (count >= MAX_SUB_ADMINS) {
    return bot.sendMessage(msg.chat.id, `⚠️ ከፍተኛው የተጨማሪ አድሚኖች ቁጥር (${MAX_SUB_ADMINS}/${MAX_SUB_ADMINS}) ሞልቷል።`);
  }
  adminAwaitingId.add(msg.from.id);
  await bot.sendMessage(
    msg.chat.id,
    `የሚመድቡትን ሰው የቴሌግራም User ID ያስገቡ (አሁን ያሉ ንዑስ አድሚኖች: ${count}/${MAX_SUB_ADMINS}):`
  );
});

bot.onText(/\/admins/, async (msg) => {
  if (!isSuperAdmin(msg.from.id)) {
    return bot.sendMessage(msg.chat.id, "ይህ ትዕዛዝ ለዋናው አድሚን ብቻ ነው።");
  }
  const admins = db.prepare("SELECT id, role FROM admins ORDER BY CASE WHEN role='super' THEN 0 ELSE 1 END, id ASC").all();
  const lines = admins.map((a) => `• ID: ${a.id} (${a.role === "super" ? "ዋና አድሚን" : "ንዑስ አድሚን"})`);
  const buttons = admins
    .filter((a) => a.role === "sub")
    .map((a) => [{ text: `🗑️ አድሚን ${a.id} አንሳ`, callback_data: `rmadmin_${a.id}` }]);

  await bot.sendMessage(
    msg.chat.id,
    `👥 የአድሚኖች ዝርዝር (${getSubAdminCount()}/${MAX_SUB_ADMINS} ንዑስ አድሚኖች):\n\n${lines.join("\n")}`,
    { reply_markup: { inline_keyboard: buttons } }
  );
});

bot.on("contact", async (msg) => {
  const userId = msg.from.id;
  const contactPhone = msg.contact?.phone_number || "";
  const tgUsername = msg.from.username ? `@${msg.from.username}` : "";

  db.prepare(`
    INSERT INTO users (id, name, username, phone, registration_step, status)
    VALUES (?, 'አዲስ አባል', ?, ?, 'awaiting_name', 'pending')
    ON CONFLICT(id) DO UPDATE SET
      username = excluded.username,
      phone = excluded.phone,
      registration_step = 'awaiting_name'
  `).run(userId, tgUsername, contactPhone);

  await bot.sendMessage(
    msg.chat.id,
    `✅ የቴሌግራም ስልክ ቁጥርዎ (${contactPhone}) በቦቱ ተመዝግቧል።\n\nየጂም መመዝገብ የፈለገበትን ስም እባክዎ ያስገቡ`,
    { reply_markup: { remove_keyboard: true } }
  );
});

bot.on("message", async (msg) => {
  if (msg.contact) return;
  const userId = msg.from.id;

  if (isSuperAdmin(userId) && adminAwaitingId.has(userId) && msg.text && !msg.text.startsWith("/")) {
    adminAwaitingId.delete(userId);
    const newId = Number(msg.text.trim());
    if (!newId) {
      return bot.sendMessage(msg.chat.id, "❌ ትክክለኛ የቴሌግራም User ID (ቁጥር) ያስገቡ። እንደገና /addadmin ይበሉ።");
    }
    if (newId === SUPER_ADMIN_ID) {
      return bot.sendMessage(msg.chat.id, "ℹ️ ይህ ID የዋናው አድሚን ነው።");
    }
    if (getSubAdminCount() >= MAX_SUB_ADMINS) {
      return bot.sendMessage(msg.chat.id, `⚠️ ከፍተኛው የ${MAX_SUB_ADMINS} አድሚኖች ገደብ ሞልቷል።`);
    }
    db.prepare("INSERT OR IGNORE INTO admins (id, role, created_at) VALUES (?, 'sub', ?)").run(newId, new Date().toISOString());
    return bot.sendMessage(
      msg.chat.id,
      `✅ ተጠቃሚ ID ${newId} አድሚን ሆኖ ተመድቧል። (${getSubAdminCount()}/${MAX_SUB_ADMINS})`
    );
  }

  if (msg.text && msg.text.startsWith("/")) return;

  const currentUser = db.prepare("SELECT * FROM users WHERE id = ?").get(userId);
  if (currentUser && currentUser.registration_step === "awaiting_name" && msg.text) {
    const gymName = msg.text.trim();
    if (!gymName) {
      return bot.sendMessage(msg.chat.id, "የጂም መመዝገብ የፈለገበትን ስም እባክዎ ያስገቡ");
    }
    db.prepare(`
      UPDATE users
      SET name = ?, registration_step = 'done'
      WHERE id = ?
    `).run(gymName, userId);

    return bot.sendMessage(
      msg.chat.id,
      `✅ ምዝገባ ተጠናቋል!\nስም: ${gymName}\nስልክ: ${currentUser.phone || "-"}\n\nአሁን ክፍያ ከከፈሉ በኋላ የክፍያ ማረጋገጫ ፎቶ ወይም መልዕክት ይላኩ።`
    );
  }

  if (isAdmin(userId)) return;

  const fullName = currentUser?.name || [msg.from.first_name, msg.from.last_name].filter(Boolean).join(" ") || "አባል";
  db.prepare(`
    INSERT INTO users (id, name, username, status)
    VALUES (?, ?, ?, 'pending')
    ON CONFLICT(id) DO UPDATE SET name = excluded.name, username = excluded.username
  `).run(userId, fullName, msg.from.username ? `@${msg.from.username}` : "");

  let savedPhotoUrl = null;
  if (Array.isArray(msg.photo) && msg.photo.length > 0) {
    const bestPhoto = msg.photo[msg.photo.length - 1];
    try {
      const fileLink = await bot.getFileLink(bestPhoto.file_id);
      const resp = await fetch(fileLink);
      const buf = Buffer.from(await resp.arrayBuffer());
      const fileName = `proof_${userId}_${Date.now()}.jpg`;
      fs.writeFileSync(path.join(UPLOADS_DIR, fileName), buf);
      savedPhotoUrl = `/uploads/${fileName}`;
    } catch (_) {
      savedPhotoUrl = null;
    }
  }

  const proofText = msg.caption || msg.text || (savedPhotoUrl ? "[የክፍያ ፎቶ ተልኳል]" : "[የክፍያ ማረጋገጫ]");

  db.prepare(`
    INSERT INTO pending_proofs (user_id, name, proof_text, photo_path, sent_at)
    VALUES (?, ?, ?, ?, ?)
    ON CONFLICT(user_id) DO UPDATE SET
      name = excluded.name,
      proof_text = excluded.proof_text,
      photo_path = COALESCE(excluded.photo_path, pending_proofs.photo_path),
      sent_at = excluded.sent_at
  `).run(userId, fullName, proofText, savedPhotoUrl, new Date().toISOString());

  await bot.sendMessage(msg.chat.id, "✅ የክፍያ ማረጋገጫዎ ለአድሚኑ ተልኳል። ሲረጋገጥ የ30 ቀን ቆጠራዎ ይጀምራል።");

  const admins = db.prepare("SELECT id FROM admins").all();
  for (const adm of admins) {
    try {
      const caption = `💳 አዲስ የክፍያ ማረጋገጫ\nስም: ${fullName}\nስልክ: ${currentUser?.phone || "-"}\nID: ${userId}\nመልዕክት: ${proofText}`;
      const opts = {
        reply_markup: {
          inline_keyboard: [[
            { text: "✅ አጽድቅ (30 ቀን)", callback_data: `approve_${userId}` },
            { text: "❌ ውድቅ አድርግ", callback_data: `reject_${userId}` }
          ]]
        }
      };
      if (savedPhotoUrl) {
        await bot.sendPhoto(adm.id, path.join(__dirname, savedPhotoUrl), { caption, ...opts });
      } else {
        await bot.sendMessage(adm.id, caption, opts);
      }
    } catch (_) {}
  }
});

bot.on("callback_query", async (query) => {
  const actorId = query.from.id;

  if (query.data === "super_prompt_add") {
    if (!isSuperAdmin(actorId)) {
      return bot.answerCallbackQuery(query.id, { text: "ለዋናው አድሚን ብቻ ነው", show_alert: true });
    }
    if (getSubAdminCount() >= MAX_SUB_ADMINS) {
      return bot.answerCallbackQuery(query.id, { text: `የ${MAX_SUB_ADMINS} አድሚኖች ገደብ ሞልቷል`, show_alert: true });
    }
    adminAwaitingId.add(actorId);
    await bot.sendMessage(
      query.message.chat.id,
      `የሚመድቡትን ሰው የቴሌግራም User ID ያስገቡ (${getSubAdminCount()}/${MAX_SUB_ADMINS}):`
    );
    return bot.answerCallbackQuery(query.id);
  }

  if (query.data === "super_list_admins") {
    if (!isSuperAdmin(actorId)) {
      return bot.answerCallbackQuery(query.id, { text: "ለዋናው አድሚን ብቻ ነው", show_alert: true });
    }
    const admins = db.prepare("SELECT id, role FROM admins ORDER BY CASE WHEN role='super' THEN 0 ELSE 1 END, id ASC").all();
    const lines = admins.map((a) => `• ID: ${a.id} (${a.role === "super" ? "ዋና አድሚን" : "ንዑስ አድሚን"})`);
    const buttons = admins
      .filter((a) => a.role === "sub")
      .map((a) => [{ text: `🗑️ አድሚን ${a.id} አንሳ`, callback_data: `rmadmin_${a.id}` }]);

    await bot.sendMessage(
      query.message.chat.id,
      `👥 የአድሚኖች ዝርዝር (${getSubAdminCount()}/${MAX_SUB_ADMINS}):\n\n${lines.join("\n")}`,
      { reply_markup: { inline_keyboard: buttons } }
    );
    return bot.answerCallbackQuery(query.id);
  }

  if (query.data.startsWith("rmadmin_")) {
    if (!isSuperAdmin(actorId)) {
      return bot.answerCallbackQuery(query.id, { text: "ለዋናው አድሚን ብቻ ነው", show_alert: true });
    }
    const targetAdminId = Number(query.data.split("_")[1]);
    db.prepare("DELETE FROM admins WHERE id = ? AND role = 'sub'").run(targetAdminId);
    await bot.sendMessage(
      query.message.chat.id,
      `🗑️ አድሚን ${targetAdminId} ተነስቷል። (${getSubAdminCount()}/${MAX_SUB_ADMINS})`
    );
    return bot.answerCallbackQuery(query.id, { text: "ተነስቷል" });
  }

  if (!isAdmin(actorId)) {
    return bot.answerCallbackQuery(query.id, { text: "ለአድሚኖች ብቻ ነው", show_alert: true });
  }

  const [action, targetIdStr] = query.data.split("_");
  const targetId = Number(targetIdStr);
  const targetUser = db.prepare("SELECT * FROM users WHERE id = ?").get(targetId);

  if (!targetUser) {
    return bot.answerCallbackQuery(query.id, { text: "ተጠቃሚ አልተገኘም" });
  }

  if (action === "approve") {
    const updated = activate30Days(targetId);
    await bot.sendMessage(
      query.message.chat.id,
      `✅ የተጠቃሚ ${updated.name} (${targetId}) የ30 ቀን ፓኬጅ ተጀምሯል (እስከ ${updated.endDate.slice(0, 10)})።`
    );
    try {
      await bot.sendMessage(
        targetId,
        `🎉 ክፍያዎ ተረጋግጧል! የ30 ቀን የጂም ፓኬጅዎ ተጀምሯል። የሚያበቃበት ቀን: ${updated.endDate.slice(0, 10)}`
      );
    } catch (_) {}
    await bot.answerCallbackQuery(query.id, { text: "ጸድቋል!" });
  } else if (action === "reject") {
    db.prepare("DELETE FROM pending_proofs WHERE user_id = ?").run(targetId);
    await bot.sendMessage(query.message.chat.id, `❌ የተጠቃሚ ${targetUser.name} (${targetId}) ክፍያ ውድቅ ተደርጓል።`);
    try {
      await bot.sendMessage(targetId, "❌ የላኩት የክፍያ ማረጋገጫ ውድቅ ተደርጓል። እባክዎ እንደገና ያረጋግጡ።");
    } catch (_) {}
    await bot.answerCallbackQuery(query.id, { text: "ውድቅ ተደርጓል" });
  }
});

// AUTH-START
function verifyInitData(initData) {
  try {
    const p = new URLSearchParams(initData || "");
    const hash = p.get("hash");
    if (!hash) return null;
    p.delete("hash");
    const str = [...p.entries()].map(([k, v]) => `${k}=${v}`).sort().join("\n");
    const secret = crypto.createHmac("sha256", "WebAppData").update(BOT_TOKEN).digest();
    const calc = crypto.createHmac("sha256", secret).update(str).digest("hex");
    if (calc !== hash) return null;
    if (Date.now() / 1000 - Number(p.get("auth_date") || 0) > 86400) return null;
    return JSON.parse(p.get("user")).id;
  } catch (_) {
    return null;
  }
}
function auth(req, res, next) {
  const id = verifyInitData(req.get("x-init-data"));
  if (!id) return res.status(401).json({ error: "ማረጋገጫ አልተሳካም — ከቴሌግራም ቦት ውስጥ ይክፈቱ" });
  req.tgId = id;
  next();
}
function adminOnly(req, res, next) {
  if (!isAdmin(req.tgId)) return res.status(403).json({ error: "አድሚን አይደሉም" });
  next();
}
// AUTH-END

app.get("/api/member", auth, (req, res) => {
  const userId = req.tgId;
  const row = db.prepare("SELECT * FROM users WHERE id = ?").get(userId);
  if (!row) {
    return res.json({
      id: userId,
      name: "አዲስ አባል",
      phone: "",
      status: "pending",
      daysLeft: 0,
      currentDay: 0,
      startDate: null,
      endDate: null,
      ethiopianDate: toEthiopianDate(new Date()).formatted,
      motivationMessage: null
    });
  }
  const state = syncUserState(row);
  const motivationMessage = state.status === "active" ? buildDailyMotivationMessage(row, new Date()) : null;
  res.json({ ...state, motivationMessage });
});

app.post("/api/proof", auth, (req, res) => {
  const { name, proofText, photoBase64 } = req.body;
  const idNum = req.tgId;
  const existing = db.prepare("SELECT * FROM users WHERE id = ?").get(idNum);
  const memberName = name || existing?.name || `User ${idNum}`;

  db.prepare(`
    INSERT INTO users (id, name, username, status)
    VALUES (?, ?, '', 'pending')
    ON CONFLICT(id) DO UPDATE SET name = COALESCE(NULLIF(excluded.name, ''), users.name)
  `).run(idNum, memberName);

  let photoPath = null;
  if (photoBase64 && typeof photoBase64 === "string" && photoBase64.includes(",")) {
    const rawBase64 = photoBase64.split(",")[1];
    const buf = Buffer.from(rawBase64, "base64");
    const fileName = `proof_${idNum}_${Date.now()}.png`;
    fs.writeFileSync(path.join(UPLOADS_DIR, fileName), buf);
    photoPath = `/uploads/${fileName}`;
  }

  db.prepare(`
    INSERT INTO pending_proofs (user_id, name, proof_text, photo_path, sent_at)
    VALUES (?, ?, ?, ?, ?)
    ON CONFLICT(user_id) DO UPDATE SET
      name = excluded.name,
      proof_text = excluded.proof_text,
      photo_path = COALESCE(excluded.photo_path, pending_proofs.photo_path),
      sent_at = excluded.sent_at
  `).run(idNum, memberName, proofText || "ክፍያ ተከፍሏል", photoPath, new Date().toISOString());

  res.json({ ok: true, photoPath });
});

app.get("/api/admin/overview", auth, adminOnly, (req, res) => {
  const search = (req.query.search || "").trim().toLowerCase();
  const statusFilter = (req.query.status || "all").toLowerCase();

  const allUsersRows = db.prepare("SELECT * FROM users ORDER BY id DESC").all();
  const syncedUsers = allUsersRows.map(syncUserState);

  const filteredUsers = syncedUsers.filter((u) => {
    const matchesSearch =
      !search ||
      String(u.id).toLowerCase().includes(search) ||
      (u.name || "").toLowerCase().includes(search) ||
      (u.username || "").toLowerCase().includes(search) ||
      (u.phone || "").toLowerCase().includes(search);
    const matchesStatus = statusFilter === "all" || u.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  const admins = db.prepare("SELECT id, role, created_at FROM admins ORDER BY CASE WHEN role='super' THEN 0 ELSE 1 END, id ASC").all();
  const pendingProofs = db.prepare("SELECT * FROM pending_proofs ORDER BY sent_at DESC").all();

  res.json({
    superAdminId: SUPER_ADMIN_ID,
    admins,
    subAdminCount: getSubAdminCount(),
    maxSubAdmins: MAX_SUB_ADMINS,
    pendingProofs,
    users: filteredUsers
  });
});

app.post("/api/admin/start-user", auth, adminOnly, (req, res) => {
  const { targetUserId } = req.body;
  const updated = activate30Days(targetUserId);
  if (!updated) return res.status(404).json({ error: "ተጠቃሚ አልተገኘም" });

  res.json({ ok: true, user: updated });
});

app.post("/api/admin/add-subadmin", auth, (req, res) => {
  const { newAdminId } = req.body;
  if (!isSuperAdmin(req.tgId)) {
    return res.status(403).json({ error: "ዋናው አድሚን ብቻ አዲስ አድሚን መሰየም ይችላል" });
  }
  if (getSubAdminCount() >= MAX_SUB_ADMINS) {
    return res.status(400).json({ error: `ከፍተኛው የ${MAX_SUB_ADMINS} ተጨማሪ አድሚኖች ገደብ ሞልቷል` });
  }
  const idNum = Number(newAdminId);
  if (!idNum) return res.status(400).json({ error: "ትክክለኛ ID ያስገቡ" });
  if (isSuperAdmin(idNum)) return res.status(400).json({ error: "ዋናው አድሚን ቀድሞውኑ አለ" });

  db.prepare(`
    INSERT OR IGNORE INTO admins (id, role, created_at)
    VALUES (?, 'sub', ?)
  `).run(idNum, new Date().toISOString());

  res.json({
    ok: true,
    subAdminCount: getSubAdminCount(),
    admins: db.prepare("SELECT id, role FROM admins").all()
  });
});

app.post("/api/admin/remove-subadmin", auth, (req, res) => {
  const { targetAdminId } = req.body;
  if (!isSuperAdmin(req.tgId)) {
    return res.status(403).json({ error: "ዋናው አድሚን ብቻ ንዑስ አድሚን ማንሳት ይችላል" });
  }
  const idNum = Number(targetAdminId);
  if (isSuperAdmin(idNum)) {
    return res.status(400).json({ error: "ዋናውን አድሚን ማንሳት አይቻልም" });
  }

  db.prepare("DELETE FROM admins WHERE id = ? AND role = 'sub'").run(idNum);
  res.json({
    ok: true,
    subAdminCount: getSubAdminCount(),
    admins: db.prepare("SELECT id, role FROM admins").all()
  });
});

app.listen(PORT, "0.0.0.0", () => {
  console.log(`Gym server running on http://localhost:${PORT} | Super Admin: ${SUPER_ADMIN_ID}`);
});

const express = require("express");
const fs = require("fs");
const crypto = require("crypto");
const path = require("path");
const { createClient } = require("@libsql/client");
const Database = require("better-sqlite3");
const TelegramBot = require("node-telegram-bot-api");

const BOT_TOKEN = process.env.BOT_TOKEN || "9290805998:AAFHrY-mJpa5xKjg9Uup4-4qtAA-Dnov-qA";
const SUPER_ADMIN_ID = Number(process.env.SUPER_ADMIN_ID || 8679907355);
const APP_URL = process.env.APP_URL || process.env.RENDER_EXTERNAL_URL || "https://your-domain.com";
const PORT = process.env.PORT || 3000;

const TELEBIRR_INFO = process.env.TELEBIRR_INFO || "Telebirr: 09XXXXXXXX (ስም: የጂም ስም)";
const CBE_INFO = process.env.CBE_INFO || "CBE: 1000XXXXXXXXX (ስም: የጂም ስም)";

const PACKAGES = {
  "1m": { key: "1m", label: "1 ወር (30 ቀን)", days: 30, price: Number(process.env.PRICE_1M || 1500) },
  "3m": { key: "3m", label: "3 ወር (90 ቀን)", days: 90, price: Number(process.env.PRICE_3M || 4000) },
  "6m": { key: "6m", label: "6 ወር (180 ቀን)", days: 180, price: Number(process.env.PRICE_6M || 7500) }
};

const MAX_SUB_ADMINS = 10;
const REMINDER_DAYS = 2;
const ABSENT_DAYS_THRESHOLD = 3;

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

const useTurso = Boolean(process.env.TURSO_DATABASE_URL);
const localSqlite = useTurso ? null : new Database(process.env.DB_PATH || path.join(__dirname, "gym.sqlite"));
if (localSqlite) localSqlite.pragma("journal_mode = WAL");

const tursoClient = useTurso
  ? createClient({
      url: process.env.TURSO_DATABASE_URL,
      authToken: process.env.TURSO_AUTH_TOKEN
    })
  : null;

function convertSql(sql) {
  if (!useTurso) return sql;
  return sql.replace(/INTEGER PRIMARY KEY/gi, "INTEGER PRIMARY KEY AUTOINCREMENT");
}

const db = {
  async exec(sql) {
    if (useTurso) {
      const statements = sql
        .split(";")
        .map((s) => s.trim())
        .filter(Boolean);
      for (const st of statements) {
        await tursoClient.execute(convertSql(st));
      }
    } else {
      localSqlite.exec(sql);
    }
  },
  async get(sql, params = []) {
    if (useTurso) {
      const res = await tursoClient.execute({ sql, args: params });
      return res.rows[0] ? { ...res.rows[0] } : undefined;
    }
    return localSqlite.prepare(sql).get(...params);
  },
  async all(sql, params = []) {
    if (useTurso) {
      const res = await tursoClient.execute({ sql, args: params });
      return res.rows.map((r) => ({ ...r }));
    }
    return localSqlite.prepare(sql).all(...params);
  },
  async run(sql, params = []) {
    if (useTurso) {
      return tursoClient.execute({ sql, args: params });
    }
    return localSqlite.prepare(sql).run(...params);
  }
};

async function initDatabase() {
  await db.exec(`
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
      package_key TEXT NOT NULL DEFAULT '1m',
      package_days INTEGER NOT NULL DEFAULT 30,
      amount_paid INTEGER NOT NULL DEFAULT 1500,
      start_date TEXT,
      end_date TEXT,
      frozen_at TEXT,
      remaining_days_on_freeze INTEGER DEFAULT 0,
      reminded_before_expiry INTEGER NOT NULL DEFAULT 0,
      last_motivation_day INTEGER NOT NULL DEFAULT 0,
      streak_days INTEGER NOT NULL DEFAULT 0,
      last_checkin_date TEXT,
      last_absent_reminder_date TEXT,
      last_rejection_reason TEXT DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS pending_proofs (
      user_id INTEGER PRIMARY KEY,
      name TEXT NOT NULL,
      package_key TEXT NOT NULL DEFAULT '1m',
      proof_text TEXT DEFAULT '',
      photo_path TEXT,
      sent_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS payments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      package_key TEXT NOT NULL,
      days INTEGER NOT NULL,
      amount INTEGER NOT NULL,
      paid_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS checkins (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      checkin_date TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
  `);

  const safeAlter = async (sql) => {
    try {
      await db.exec(sql);
    } catch (_) {}
  };

  await safeAlter("ALTER TABLE users ADD COLUMN last_motivation_day INTEGER NOT NULL DEFAULT 0");
  await safeAlter("ALTER TABLE users ADD COLUMN phone TEXT DEFAULT ''");
  await safeAlter("ALTER TABLE users ADD COLUMN registration_step TEXT DEFAULT 'done'");
  await safeAlter("ALTER TABLE users ADD COLUMN package_key TEXT NOT NULL DEFAULT '1m'");
  await safeAlter("ALTER TABLE users ADD COLUMN package_days INTEGER NOT NULL DEFAULT 30");
  await safeAlter("ALTER TABLE users ADD COLUMN amount_paid INTEGER NOT NULL DEFAULT 1500");
  await safeAlter("ALTER TABLE users ADD COLUMN frozen_at TEXT");
  await safeAlter("ALTER TABLE users ADD COLUMN remaining_days_on_freeze INTEGER DEFAULT 0");
  await safeAlter("ALTER TABLE users ADD COLUMN streak_days INTEGER NOT NULL DEFAULT 0");
  await safeAlter("ALTER TABLE users ADD COLUMN last_checkin_date TEXT");
  await safeAlter("ALTER TABLE users ADD COLUMN last_absent_reminder_date TEXT");
  await safeAlter("ALTER TABLE users ADD COLUMN last_rejection_reason TEXT DEFAULT ''");
  await safeAlter("ALTER TABLE pending_proofs ADD COLUMN package_key TEXT NOT NULL DEFAULT '1m'");

  await db.run(
    `INSERT OR IGNORE INTO admins (id, role, created_at) VALUES (?, 'super', ?)`,
    [SUPER_ADMIN_ID, new Date().toISOString()]
  );
}

function getPackage(pkgKey) {
  return PACKAGES[pkgKey] || PACKAGES["1m"];
}

function toDateKey(d = new Date()) {
  const eat = new Date(new Date(d).getTime() + 3 * 60 * 60 * 1000);
  return eat.toISOString().slice(0, 10);
}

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

function getCurrentDayNumber(user, now = new Date()) {
  const pkgDays = Number(user.package_days) || 30;
  if (!user.start_date) return 1;
  const startMs = new Date(user.start_date).getTime();
  const nowMs = new Date(now).getTime();
  const elapsedDays = Math.floor((nowMs - startMs) / (1000 * 60 * 60 * 24)) + 1;
  return Math.max(1, Math.min(pkgDays, elapsedDays));
}

function buildDailyMotivationMessage(user, now = new Date()) {
  const pkgDays = Number(user.package_days) || 30;
  const dayNum = getCurrentDayNumber(user, now);
  const quote = DAILY_GYM_MOTIVATIONS[(dayNum - 1) % DAILY_GYM_MOTIVATIONS.length];
  const ethDate = toEthiopianDate(now);

  return (
    `🏋️ የጂም ሞቲቬሽን — ቀን ${dayNum} / ${pkgDays}\n\n` +
    `${quote}\n\n` +
    `📅 ቀን፡ ${ethDate.formatted}`
  );
}

function buildPaymentInfoText() {
  const pkgLines = Object.values(PACKAGES)
    .map((p) => `• ${p.label} — ${p.price.toLocaleString()} ብር`)
    .join("\n");
  return (
    `💳 የክፍያ መንገዶች፡-\n` +
    `${TELEBIRR_INFO}\n` +
    `${CBE_INFO}\n\n` +
    `📦 ፓኬጆች፡-\n${pkgLines}`
  );
}

const app = express();
app.use(express.json({ limit: "10mb" }));

app.get("/health", (req, res) => {
  res.status(200).json({ ok: true, status: "awake", timestamp: new Date().toISOString() });
});

app.get("/", (req, res) => res.send("Gym bot is running ✅"));
app.get("/index.html", (req, res) => res.sendFile(path.join(__dirname, "index.html")));
app.get("/admin.html", (req, res) => res.sendFile(path.join(__dirname, "admin.html")));
app.use("/uploads", express.static(UPLOADS_DIR));

const adminAwaitingId = new Set();
const adminAwaitingReject = new Map();
const adminAwaitingBroadcast = new Set();

function isSuperAdmin(userId) {
  return Number(userId) === Number(SUPER_ADMIN_ID);
}

async function isAdmin(userId) {
  const row = await db.get("SELECT 1 FROM admins WHERE id = ?", [Number(userId)]);
  return Boolean(row);
}

async function getSubAdminCount() {
  const row = await db.get("SELECT COUNT(*) AS cnt FROM admins WHERE role = 'sub'");
  return row ? Number(row.cnt) : 0;
}

function computeMembership(user) {
  const pkgDays = Number(user.package_days) || 30;
  if (!user) {
    return { status: "pending", daysLeft: 0, currentDay: 0, packageDays: pkgDays, startDate: null, endDate: null };
  }
  if (user.status === "frozen") {
    return {
      status: "frozen",
      daysLeft: Number(user.remaining_days_on_freeze) || 0,
      currentDay: getCurrentDayNumber(user),
      packageDays: pkgDays,
      startDate: user.start_date || null,
      endDate: user.end_date || null
    };
  }
  if (user.status !== "active" || !user.end_date) {
    return {
      status: user.status || "pending",
      daysLeft: 0,
      currentDay: 0,
      packageDays: pkgDays,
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
      currentDay: pkgDays,
      packageDays: pkgDays,
      startDate: user.start_date,
      endDate: user.end_date
    };
  }
  const daysLeft = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
  const currentDay = getCurrentDayNumber(user, now);
  return {
    status: "active",
    daysLeft,
    currentDay,
    packageDays: pkgDays,
    startDate: user.start_date,
    endDate: user.end_date
  };
}

async function syncUserState(user) {
  if (!user) return null;
  const mem = computeMembership(user);
  if (user.status === "active" && mem.status === "expired") {
    await db.run("UPDATE users SET status = 'expired' WHERE id = ?", [user.id]);
    user.status = "expired";
  }
  const todayKey = toDateKey(new Date());
  return {
    id: user.id,
    name: user.name,
    username: user.username || "",
    phone: user.phone || "",
    registrationStep: user.registration_step || "done",
    status: mem.status,
    packageKey: user.package_key || "1m",
    packageDays: mem.packageDays,
    amountPaid: Number(user.amount_paid) || getPackage(user.package_key).price,
    daysLeft: mem.daysLeft,
    currentDay: mem.currentDay,
    startDate: mem.startDate,
    endDate: mem.endDate,
    streakDays: Number(user.streak_days) || 0,
    checkedInToday: user.last_checkin_date === todayKey,
    lastCheckinDate: user.last_checkin_date || null,
    lastRejectionReason: user.last_rejection_reason || "",
    ethiopianDate: toEthiopianDate(new Date()).formatted
  };
}

async function activatePackage(targetUserId, pkgKey = "1m") {
  const user = await db.get("SELECT * FROM users WHERE id = ?", [Number(targetUserId)]);
  if (!user) return null;

  const pkg = getPackage(pkgKey || user.package_key || "1m");
  const start = new Date();
  const end = new Date(start.getTime() + pkg.days * 24 * 60 * 60 * 1000);

  await db.run(
    `UPDATE users
     SET status = 'active',
         package_key = ?,
         package_days = ?,
         amount_paid = ?,
         start_date = ?,
         end_date = ?,
         frozen_at = NULL,
         remaining_days_on_freeze = 0,
         reminded_before_expiry = 0,
         last_motivation_day = 0,
         last_rejection_reason = ''
     WHERE id = ?`,
    [pkg.key, pkg.days, pkg.price, start.toISOString(), end.toISOString(), Number(targetUserId)]
  );

  await db.run(
    `INSERT INTO payments (user_id, package_key, days, amount, paid_at)
     VALUES (?, ?, ?, ?, ?)`,
    [Number(targetUserId), pkg.key, pkg.days, pkg.price, start.toISOString()]
  );

  await db.run("DELETE FROM pending_proofs WHERE user_id = ?", [Number(targetUserId)]);

  const updated = await db.get("SELECT * FROM users WHERE id = ?", [Number(targetUserId)]);
  return syncUserState(updated);
}

async function freezeUserPackage(targetUserId) {
  const user = await db.get("SELECT * FROM users WHERE id = ?", [Number(targetUserId)]);
  if (!user || user.status !== "active" || !user.end_date) return null;
  const diffMs = new Date(user.end_date).getTime() - Date.now();
  const daysLeft = Math.max(1, Math.ceil(diffMs / (1000 * 60 * 60 * 24)));

  await db.run(
    `UPDATE users
     SET status = 'frozen',
         frozen_at = ?,
         remaining_days_on_freeze = ?
     WHERE id = ?`,
    [new Date().toISOString(), daysLeft, Number(targetUserId)]
  );
  const updated = await db.get("SELECT * FROM users WHERE id = ?", [Number(targetUserId)]);
  return syncUserState(updated);
}

async function unfreezeUserPackage(targetUserId) {
  const user = await db.get("SELECT * FROM users WHERE id = ?", [Number(targetUserId)]);
  if (!user || user.status !== "frozen") return null;
  const daysLeft = Math.max(1, Number(user.remaining_days_on_freeze) || 1);
  const newEnd = new Date(Date.now() + daysLeft * 24 * 60 * 60 * 1000);

  await db.run(
    `UPDATE users
     SET status = 'active',
         end_date = ?,
         frozen_at = NULL,
         remaining_days_on_freeze = 0
     WHERE id = ?`,
    [newEnd.toISOString(), Number(targetUserId)]
  );
  const updated = await db.get("SELECT * FROM users WHERE id = ?", [Number(targetUserId)]);
  return syncUserState(updated);
}

async function performCheckin(targetUserId) {
  const user = await db.get("SELECT * FROM users WHERE id = ?", [Number(targetUserId)]);
  if (!user) return { ok: false, error: "ተጠቃሚ አልተገኘም" };
  const mem = computeMembership(user);
  if (mem.status !== "active") {
    return { ok: false, error: "የጂም ፓኬጅዎ ንቁ (Active) አይደለም" };
  }

  const todayKey = toDateKey(new Date());
  if (user.last_checkin_date === todayKey) {
    return { ok: true, alreadyCheckedIn: true, streakDays: Number(user.streak_days) || 1, lastCheckinDate: todayKey };
  }

  const yesterdayDate = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const yesterdayKey = toDateKey(yesterdayDate);
  const newStreak = user.last_checkin_date === yesterdayKey ? (Number(user.streak_days) || 0) + 1 : 1;

  await db.run(
    `UPDATE users SET streak_days = ?, last_checkin_date = ? WHERE id = ?`,
    [newStreak, todayKey, Number(targetUserId)]
  );
  await db.run(
    `INSERT INTO checkins (user_id, checkin_date, created_at) VALUES (?, ?, ?)`,
    [Number(targetUserId), todayKey, new Date().toISOString()]
  );

  return { ok: true, alreadyCheckedIn: false, streakDays: newStreak, lastCheckinDate: todayKey };
}

async function broadcastToAllUsers(messageText) {
  const users = await db.all("SELECT id FROM users");
  let sent = 0;
  let failed = 0;
  for (const u of users) {
    try {
      await bot.sendMessage(u.id, `📢 ማሳወቂያ ከጂም፡-\n\n${messageText}`);
      sent += 1;
    } catch (_) {
      failed += 1;
    }
  }
  return { sent, failed, total: users.length };
}

async function rejectUserProof(targetUserId, reason = "የክፍያ ማረጋገጫው በትክክል አልታየም ወይም አልተሟላም") {
  const targetUser = await db.get("SELECT * FROM users WHERE id = ?", [Number(targetUserId)]);
  if (!targetUser) return null;

  const cleanReason = String(reason || "").trim() || "የክፍያ ማረጋገጫው በትክክል አልታየም";
  await db.run("DELETE FROM pending_proofs WHERE user_id = ?", [Number(targetUserId)]);
  await db.run("UPDATE users SET last_rejection_reason = ? WHERE id = ?", [cleanReason, Number(targetUserId)]);

  try {
    await bot.sendMessage(
      Number(targetUserId),
      `❌ የላኩት የክፍያ ማረጋገጫ ውድቅ ተደርጓል።\nምክንያት፡ ${cleanReason}\n\nእባክዎ አስተካክለው እንደገና ይላኩ።\n\n${buildPaymentInfoText()}`
    );
  } catch (_) {}

  return { id: Number(targetUserId), name: targetUser.name, reason: cleanReason };
}

const bot = new TelegramBot(BOT_TOKEN, { polling: true });
bot.on("polling_error", (err) => console.error("Polling error:", err.message));
process.on("unhandledRejection", (err) => console.error("Unhandled:", err));
process.on("uncaughtException", (err) => console.error("Uncaught:", err));

async function sendDaily10AmMotivations(now = new Date()) {
  const eatTime = new Date(now.getTime() + 3 * 60 * 60 * 1000);
  const hour = eatTime.getUTCHours();
  if (hour !== 10) return;

  const activeUsers = await db.all("SELECT * FROM users WHERE status = 'active'");
  for (const u of activeUsers) {
    const mem = computeMembership(u);
    if (mem.status === "expired") {
      await db.run("UPDATE users SET status = 'expired' WHERE id = ?", [u.id]);
      continue;
    }

    const dayNum = getCurrentDayNumber(u, now);
    if (Number(u.last_motivation_day) === dayNum) continue;

    const msgText = buildDailyMotivationMessage(u, now);
    await db.run("UPDATE users SET last_motivation_day = ? WHERE id = ?", [dayNum, u.id]);

    try {
      await bot.sendMessage(u.id, msgText);
    } catch (_) {}
  }
}

async function runExpiryAndAbsentReminders() {
  const activeUsers = await db.all("SELECT * FROM users WHERE status = 'active'");
  const expiringSoonList = [];
  const todayKey = toDateKey(new Date());

  for (const u of activeUsers) {
    const mem = computeMembership(u);
    if (mem.status === "expired") {
      await db.run("UPDATE users SET status = 'expired' WHERE id = ?", [u.id]);
      try {
        await bot.sendMessage(
          u.id,
          `❌ የጂም ፓኬጅዎ አልቋል (Expired)። ለማደስ ክፍያ ከፍለው ማረጋገጫ ይላኩ።\n\n${buildPaymentInfoText()}`
        );
      } catch (_) {}
      continue;
    }

    if (mem.daysLeft <= REMINDER_DAYS) {
      expiringSoonList.push(`${u.name} (ID: ${u.id}, ${u.phone || "-"}) — ${mem.daysLeft} ቀን ቀርቷል`);
      if (Number(u.reminded_before_expiry) === 0) {
        await db.run("UPDATE users SET reminded_before_expiry = 1 WHERE id = ?", [u.id]);
        try {
          await bot.sendMessage(
            u.id,
            `⏳ ማሳሰቢያ፡ የጂም ፓኬጅዎ ሊያልቅ ${mem.daysLeft} ቀን ብቻ ቀርቶታል (የሚያበቃበት፡ ${mem.endDate.slice(0, 10)})።`
          );
        } catch (_) {}
      }
    }

    const refDateStr = u.last_checkin_date || u.start_date;
    if (refDateStr) {
      const refMs = u.last_checkin_date
        ? new Date(`${u.last_checkin_date}T00:00:00+03:00`).getTime()
        : new Date(u.start_date).getTime();
      const absentDays = Math.floor((Date.now() - refMs) / (1000 * 60 * 60 * 24));
      if (absentDays > ABSENT_DAYS_THRESHOLD && u.last_absent_reminder_date !== todayKey) {
        await db.run("UPDATE users SET last_absent_reminder_date = ? WHERE id = ?", [todayKey, u.id]);
        try {
          await bot.sendMessage(
            u.id,
            `💪 ሰላም ${u.name}! ከ${absentDays} ቀናት በላይ ጂም አልገቡም (Streak: ${u.streak_days || 0} ቀን)። ዛሬ ጂም ገብተው Check-in ያድርጉ፤ ኃይልዎን እንቀጥል!`
          );
        } catch (_) {}
      }
    }
  }

  if (expiringSoonList.length > 0) {
    const admins = await db.all("SELECT id FROM admins");
    const adminMsg = `⏰ ፓኬጃቸው ሊያልቅ የተቃረቡ አባላት (${expiringSoonList.length}):-\n\n${expiringSoonList.join("\n")}`;
    for (const adm of admins) {
      try {
        await bot.sendMessage(adm.id, adminMsg);
      } catch (_) {}
    }
  }
}

setInterval(() => {
  sendDaily10AmMotivations(new Date()).catch(() => {});
}, 60 * 1000);

setInterval(() => {
  runExpiryAndAbsentReminders().catch(() => {});
}, 6 * 60 * 60 * 1000);

if (APP_URL && APP_URL.startsWith("http")) {
  setInterval(() => {
    fetch(`${APP_URL}/health`).catch(() => {});
  }, 10 * 60 * 1000);
}

bot.onText(/\/start/, async (msg) => {
  const userId = msg.from.id;
  const tgUsername = msg.from.username ? `@${msg.from.username}` : "";
  const existing = await db.get("SELECT * FROM users WHERE id = ?", [userId]);
  const paymentInfo = buildPaymentInfoText();

  if (!existing) {
    const fallbackName = [msg.from.first_name, msg.from.last_name].filter(Boolean).join(" ") || "አዲስ አባል";
    await db.run(
      `INSERT INTO users (id, name, username, phone, registration_step, status)
       VALUES (?, ?, ?, '', 'awaiting_phone', 'pending')`,
      [userId, fallbackName, tgUsername]
    );

    return bot.sendMessage(
      msg.chat.id,
      `ሰላም! የቴሌግራም መለያዎ (${tgUsername || "ያለ ዩዘርኔም"}) ተለይቷል።\n\n${paymentInfo}\n\nመጀመሪያ የቴሌግራም ስልክ ቁጥርዎን (Contact) ከታች ባለው ቁልፍ ያጋሩ፡-`,
      {
        reply_markup: {
          keyboard: [[{ text: "📱 ስልክ ቁጥር አጋራ (Share Contact)", request_contact: true }]],
          resize_keyboard: true,
          one_time_keyboard: true
        }
      }
    );
  }

  await db.run("UPDATE users SET username = ? WHERE id = ?", [tgUsername, userId]);
  const row = await db.get("SELECT * FROM users WHERE id = ?", [userId]);

  if (!row.phone || row.registration_step === "awaiting_phone") {
    await db.run("UPDATE users SET registration_step = 'awaiting_phone' WHERE id = ?", [userId]);
    return bot.sendMessage(
      msg.chat.id,
      `📱 እባክዎ የቴሌግራም ስልክ ቁጥርዎን በኮንታክት ቁልፍ ያጋሩ፡-\n\n${paymentInfo}`,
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

  const state = await syncUserState(row);
  const adminUser = await isAdmin(userId);
  const rows = [
    [{ text: "🏋️ የአባልነት ገጽ (Mini App)", web_app: { url: `${APP_URL}/index.html` } }]
  ];
  if (state.status === "active") {
    rows.push([{ text: "✅ ዛሬ ጂም ገብቻለሁ (Check-in)", callback_data: "member_checkin" }]);
  }
  if (adminUser) {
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
      `ሰላም ${state.name}!\n📞 ስልክ: ${state.phone}\n✅ ሁኔታ: ንቁ (Active) — ቀን ${state.currentDay}/${state.packageDays}\n🔥 ተከታታይ ቀናት (Streak): ${state.streakDays} ቀን\n📅 የጀመሩበት: ${state.startDate.slice(0, 10)}\n⏳ የሚያበቃበት: ${state.endDate.slice(0, 10)}\n📆 የቀሩ ቀናት: ${state.daysLeft} ቀን\n\n${paymentInfo}\n\n${motivationPreview}`,
      keyboard
    );
  } else {
    const statusText =
      state.status === "frozen"
        ? `❄️ ፓኬጅ ቆሟል (Frozen — ${state.daysLeft} ቀን ቀርቷል)`
        : state.status === "expired"
        ? "❌ ፓኬጅ አልቋል (Expired)"
        : "⏳ ክፍያ በመጠባበቅ ላይ";
    const rejNote = state.lastRejectionReason ? `\n⚠️ የመጨረሻ ውድቅ ምክንያት፡ ${state.lastRejectionReason}` : "";
    await bot.sendMessage(
      msg.chat.id,
      `ሰላም ${state.name}!\n📞 ስልክ: ${state.phone}\nሁኔታ: ${statusText}${rejNote}\n📅 ቀን፡ ${state.ethiopianDate}\n\n${paymentInfo}\n\nክፍያ ከከፈሉ በኋላ የክፍያ ማረጋገጫ ፎቶ ወይም መልዕክት ይላኩ።`,
      keyboard
    );
  }
});

bot.onText(/\/addadmin/, async (msg) => {
  if (!isSuperAdmin(msg.from.id)) {
    return bot.sendMessage(msg.chat.id, "ይህ ትዕዛዝ ለዋናው አድሚን ብቻ ነው።");
  }
  const count = await getSubAdminCount();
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
  const admins = await db.all("SELECT id, role FROM admins ORDER BY CASE WHEN role='super' THEN 0 ELSE 1 END, id ASC");
  const count = await getSubAdminCount();
  const lines = admins.map((a) => `• ID: ${a.id} (${a.role === "super" ? "ዋና አድሚን" : "ንዑስ አድሚን"})`);
  const buttons = admins
    .filter((a) => a.role === "sub")
    .map((a) => [{ text: `🗑️ አድሚን ${a.id} አንሳ`, callback_data: `rmadmin_${a.id}` }]);

  await bot.sendMessage(
    msg.chat.id,
    `👥 የአድሚኖች ዝርዝር (${count}/${MAX_SUB_ADMINS} ንዑስ አድሚኖች):\n\n${lines.join("\n")}`,
    { reply_markup: { inline_keyboard: buttons } }
  );
});

bot.on("contact", async (msg) => {
  const userId = msg.from.id;
  const contactPhone = msg.contact?.phone_number || "";
  const tgUsername = msg.from.username ? `@${msg.from.username}` : "";

  await db.run(
    `INSERT INTO users (id, name, username, phone, registration_step, status)
     VALUES (?, 'አዲስ አባል', ?, ?, 'awaiting_name', 'pending')
     ON CONFLICT(id) DO UPDATE SET
       username = excluded.username,
       phone = excluded.phone,
       registration_step = 'awaiting_name'`,
    [userId, tgUsername, contactPhone]
  );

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
    const countBefore = await getSubAdminCount();
    if (countBefore >= MAX_SUB_ADMINS) {
      return bot.sendMessage(msg.chat.id, `⚠️ ከፍተኛው የ${MAX_SUB_ADMINS} አድሚኖች ገደብ ሞልቷል።`);
    }
    await db.run("INSERT OR IGNORE INTO admins (id, role, created_at) VALUES (?, 'sub', ?)", [newId, new Date().toISOString()]);
    const countAfter = await getSubAdminCount();
    return bot.sendMessage(
      msg.chat.id,
      `✅ ተጠቃሚ ID ${newId} አድሚን ሆኖ ተመድቧል። (${countAfter}/${MAX_SUB_ADMINS})`
    );
  }

  const adminUser = await isAdmin(userId);
  if (adminUser && adminAwaitingReject.has(userId) && msg.text && !msg.text.startsWith("/")) {
    const targetId = adminAwaitingReject.get(userId);
    adminAwaitingReject.delete(userId);
    const rej = await rejectUserProof(targetId, msg.text.trim());
    return bot.sendMessage(
      msg.chat.id,
      rej
        ? `❌ የተጠቃሚ ${rej.name} (${targetId}) ክፍያ ውድቅ ተደርጓል። ምክንያት፡ ${rej.reason}`
        : "ተጠቃሚ አልተገኘም።"
    );
  }

  if (adminUser && adminAwaitingBroadcast.has(userId) && msg.text && !msg.text.startsWith("/")) {
    adminAwaitingBroadcast.delete(userId);
    const stats = await broadcastToAllUsers(msg.text.trim());
    return bot.sendMessage(
      msg.chat.id,
      `📢 ብሮድካስት ተልኳል! ለ${stats.sent}/${stats.total} አባላት ደርሷል (ያልተሳካ፡ ${stats.failed})።`
    );
  }

  if (msg.text && msg.text.startsWith("/")) return;

  const currentUser = await db.get("SELECT * FROM users WHERE id = ?", [userId]);
  if (currentUser && currentUser.registration_step === "awaiting_name" && msg.text) {
    const gymName = msg.text.trim();
    if (!gymName) {
      return bot.sendMessage(msg.chat.id, "የጂም መመዝገብ የፈለገበትን ስም እባክዎ ያስገቡ");
    }
    await db.run("UPDATE users SET name = ?, registration_step = 'done' WHERE id = ?", [gymName, userId]);

    return bot.sendMessage(
      msg.chat.id,
      `✅ ምዝገባ ተጠናቋል!\nስም: ${gymName}\nስልክ: ${currentUser.phone || "-"}\n\n${buildPaymentInfoText()}\n\nአሁን ክፍያ ከከፈሉ በኋላ የክፍያ ማረጋገጫ ፎቶ ወይም መልዕክት ይላኩ።`
    );
  }

  if (adminUser) return;

  const fullName = currentUser?.name || [msg.from.first_name, msg.from.last_name].filter(Boolean).join(" ") || "አባል";
  await db.run(
    `INSERT INTO users (id, name, username, status)
     VALUES (?, ?, ?, 'pending')
     ON CONFLICT(id) DO UPDATE SET name = excluded.name, username = excluded.username`,
    [userId, fullName, msg.from.username ? `@${msg.from.username}` : ""]
  );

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
  const pkgKey = currentUser?.package_key || "1m";
  const pkg = getPackage(pkgKey);

  await db.run(
    `INSERT INTO pending_proofs (user_id, name, package_key, proof_text, photo_path, sent_at)
     VALUES (?, ?, ?, ?, ?, ?)
     ON CONFLICT(user_id) DO UPDATE SET
       name = excluded.name,
       package_key = excluded.package_key,
       proof_text = excluded.proof_text,
       photo_path = COALESCE(excluded.photo_path, pending_proofs.photo_path),
       sent_at = excluded.sent_at`,
    [userId, fullName, pkg.key, proofText, savedPhotoUrl, new Date().toISOString()]
  );

  await bot.sendMessage(msg.chat.id, `✅ የክፍያ ማረጋገጫዎ (${pkg.label}) ለአድሚኑ ተልኳል። ሲረጋገጥ ፓኬጅዎ ይጀምራል።`);

  const admins = await db.all("SELECT id FROM admins");
  for (const adm of admins) {
    try {
      const caption = `💳 አዲስ የክፍያ ማረጋገጫ\nስም: ${fullName}\nስልክ: ${currentUser?.phone || "-"}\nID: ${userId}\nፓኬጅ: ${pkg.label} (${pkg.price} ብር)\nመልዕክት: ${proofText}`;
      const opts = {
        reply_markup: {
          inline_keyboard: [[
            { text: `✅ አጽድቅ (${pkg.days} ቀን)`, callback_data: `approve_${userId}_${pkg.key}` },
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

  if (query.data === "member_checkin") {
    const res = await performCheckin(actorId);
    if (!res.ok) {
      return bot.answerCallbackQuery(query.id, { text: res.error, show_alert: true });
    }
    const text = res.alreadyCheckedIn
      ? `ℹ️ ዛሬ አስቀድመው Check-in አድርገዋል። Streak: ${res.streakDays} ቀን`
      : `🔥 Check-in ተመዝግቧል! ተከታታይ ቀናት (Streak): ${res.streakDays} ቀን`;
    await bot.sendMessage(query.message.chat.id, text);
    return bot.answerCallbackQuery(query.id, { text: "Check-in ተመዝግቧል!" });
  }

  if (query.data === "super_prompt_add") {
    if (!isSuperAdmin(actorId)) {
      return bot.answerCallbackQuery(query.id, { text: "ለዋናው አድሚን ብቻ ነው", show_alert: true });
    }
    const count = await getSubAdminCount();
    if (count >= MAX_SUB_ADMINS) {
      return bot.answerCallbackQuery(query.id, { text: `የ${MAX_SUB_ADMINS} አድሚኖች ገደብ ሞልቷል`, show_alert: true });
    }
    adminAwaitingId.add(actorId);
    await bot.sendMessage(
      query.message.chat.id,
      `የሚመድቡትን ሰው የቴሌግራም User ID ያስገቡ (${count}/${MAX_SUB_ADMINS}):`
    );
    return bot.answerCallbackQuery(query.id);
  }

  if (query.data === "super_list_admins") {
    if (!isSuperAdmin(actorId)) {
      return bot.answerCallbackQuery(query.id, { text: "ለዋናው አድሚን ብቻ ነው", show_alert: true });
    }
    const admins = await db.all("SELECT id, role FROM admins ORDER BY CASE WHEN role='super' THEN 0 ELSE 1 END, id ASC");
    const count = await getSubAdminCount();
    const lines = admins.map((a) => `• ID: ${a.id} (${a.role === "super" ? "ዋና አድሚን" : "ንዑስ አድሚን"})`);
    const buttons = admins
      .filter((a) => a.role === "sub")
      .map((a) => [{ text: `🗑️ አድሚን ${a.id} አንሳ`, callback_data: `rmadmin_${a.id}` }]);

    await bot.sendMessage(
      query.message.chat.id,
      `👥 የአድሚኖች ዝርዝር (${count}/${MAX_SUB_ADMINS}):\n\n${lines.join("\n")}`,
      { reply_markup: { inline_keyboard: buttons } }
    );
    return bot.answerCallbackQuery(query.id);
  }

  if (query.data.startsWith("rmadmin_")) {
    if (!isSuperAdmin(actorId)) {
      return bot.answerCallbackQuery(query.id, { text: "ለዋናው አድሚን ብቻ ነው", show_alert: true });
    }
    const targetAdminId = Number(query.data.split("_")[1]);
    await db.run("DELETE FROM admins WHERE id = ? AND role = 'sub'", [targetAdminId]);
    const count = await getSubAdminCount();
    await bot.sendMessage(
      query.message.chat.id,
      `🗑️ አድሚን ${targetAdminId} ተነስቷል። (${count}/${MAX_SUB_ADMINS})`
    );
    return bot.answerCallbackQuery(query.id, { text: "ተነስቷል" });
  }

  const adminUser = await isAdmin(actorId);
  if (!adminUser) {
    return bot.answerCallbackQuery(query.id, { text: "ለአድሚኖች ብቻ ነው", show_alert: true });
  }

  const parts = query.data.split("_");
  const action = parts[0];
  const targetId = Number(parts[1]);
  const pkgKey = parts[2] || "1m";
  const targetUser = await db.get("SELECT * FROM users WHERE id = ?", [targetId]);

  if (!targetUser) {
    return bot.answerCallbackQuery(query.id, { text: "ተጠቃሚ አልተገኘም" });
  }

  if (action === "approve") {
    const updated = await activatePackage(targetId, pkgKey);
    await bot.sendMessage(
      query.message.chat.id,
      `✅ የተጠቃሚ ${updated.name} (${targetId}) የ${updated.packageDays} ቀን ፓኬጅ ተጀምሯል (እስከ ${updated.endDate.slice(0, 10)})።`
    );
    try {
      await bot.sendMessage(
        targetId,
        `🎉 ክፍያዎ ተረጋግጧል! የ${updated.packageDays} ቀን የጂም ፓኬጅዎ ተጀምሯል። የሚያበቃበት ቀን: ${updated.endDate.slice(0, 10)}`
      );
    } catch (_) {}
    await bot.answerCallbackQuery(query.id, { text: "ጸድቋል!" });
  } else if (action === "reject") {
    adminAwaitingReject.set(actorId, targetId);
    await bot.sendMessage(
      query.message.chat.id,
      `❌ የተጠቃሚ ${targetUser.name} (${targetId}) ክፍያ ለምን ውድቅ እንደተደረገ ምክንያቱን ይጻፉ (ወይም "-" ይላኩ):`
    );
    await bot.answerCallbackQuery(query.id, { text: "ምክንያት ይጻፉ" });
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
async function adminOnly(req, res, next) {
  if (!(await isAdmin(req.tgId))) return res.status(403).json({ error: "አድሚን አይደሉም" });
  next();
}
// AUTH-END

app.get("/api/member", auth, async (req, res) => {
  const userId = req.tgId;
  const row = await db.get("SELECT * FROM users WHERE id = ?", [userId]);
  if (!row) {
    return res.json({
      id: userId,
      name: "አዲስ አባል",
      phone: "",
      status: "pending",
      packageKey: "1m",
      packageDays: 30,
      daysLeft: 0,
      currentDay: 0,
      streakDays: 0,
      checkedInToday: false,
      startDate: null,
      endDate: null,
      paymentInfo: { telebirr: TELEBIRR_INFO, cbe: CBE_INFO },
      packages: PACKAGES,
      ethiopianDate: toEthiopianDate(new Date()).formatted,
      motivationMessage: null
    });
  }
  const state = await syncUserState(row);
  const motivationMessage = state.status === "active" ? buildDailyMotivationMessage(row, new Date()) : null;
  res.json({
    ...state,
    paymentInfo: { telebirr: TELEBIRR_INFO, cbe: CBE_INFO },
    packages: PACKAGES,
    motivationMessage
  });
});

app.post("/api/checkin", auth, async (req, res) => {
  const out = await performCheckin(req.tgId);
  if (!out.ok) return res.status(400).json({ error: out.error });
  res.json(out);
});

app.post("/api/proof", auth, async (req, res) => {
  const { name, packageKey, proofText, photoBase64 } = req.body;
  const idNum = req.tgId;
  const existing = await db.get("SELECT * FROM users WHERE id = ?", [idNum]);
  const memberName = name || existing?.name || `User ${idNum}`;
  const pkg = getPackage(packageKey || existing?.package_key || "1m");

  await db.run(
    `INSERT INTO users (id, name, username, package_key, package_days, amount_paid, status)
     VALUES (?, ?, '', ?, ?, ?, 'pending')
     ON CONFLICT(id) DO UPDATE SET
       name = COALESCE(NULLIF(excluded.name, ''), users.name),
       package_key = excluded.package_key,
       package_days = excluded.package_days,
       amount_paid = excluded.amount_paid`,
    [idNum, memberName, pkg.key, pkg.days, pkg.price]
  );

  let photoPath = null;
  if (photoBase64 && typeof photoBase64 === "string" && photoBase64.includes(",")) {
    const rawBase64 = photoBase64.split(",")[1];
    const buf = Buffer.from(rawBase64, "base64");
    const fileName = `proof_${idNum}_${Date.now()}.png`;
    fs.writeFileSync(path.join(UPLOADS_DIR, fileName), buf);
    photoPath = `/uploads/${fileName}`;
  }

  await db.run(
    `INSERT INTO pending_proofs (user_id, name, package_key, proof_text, photo_path, sent_at)
     VALUES (?, ?, ?, ?, ?, ?)
     ON CONFLICT(user_id) DO UPDATE SET
       name = excluded.name,
       package_key = excluded.package_key,
       proof_text = excluded.proof_text,
       photo_path = COALESCE(excluded.photo_path, pending_proofs.photo_path),
       sent_at = excluded.sent_at`,
    [idNum, memberName, pkg.key, proofText || "ክፍያ ተከፍሏል", photoPath, new Date().toISOString()]
  );

  res.json({ ok: true, photoPath });
});

app.get("/api/admin/overview", auth, adminOnly, async (req, res) => {
  const search = (req.query.search || "").trim().toLowerCase();
  const statusFilter = (req.query.status || "all").toLowerCase();

  const allUsersRows = await db.all("SELECT * FROM users ORDER BY id DESC");
  const syncedUsers = [];
  for (const r of allUsersRows) {
    syncedUsers.push(await syncUserState(r));
  }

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

  const nowPrefix = new Date().toISOString().slice(0, 7);
  const paymentsRows = await db.all("SELECT amount, paid_at FROM payments");
  const monthlyRevenue = paymentsRows
    .filter((p) => String(p.paid_at || "").startsWith(nowPrefix))
    .reduce((sum, p) => sum + (Number(p.amount) || 0), 0);
  const totalRevenue = paymentsRows.reduce((sum, p) => sum + (Number(p.amount) || 0), 0);

  const activeCount = syncedUsers.filter((u) => u.status === "active").length;
  const expiringSoonCount = syncedUsers.filter((u) => u.status === "active" && u.daysLeft <= REMINDER_DAYS).length;

  const admins = await db.all("SELECT id, role, created_at FROM admins ORDER BY CASE WHEN role='super' THEN 0 ELSE 1 END, id ASC");
  const pendingProofs = await db.all("SELECT * FROM pending_proofs ORDER BY sent_at DESC");
  const subAdminCount = await getSubAdminCount();

  res.json({
    superAdminId: SUPER_ADMIN_ID,
    admins,
    subAdminCount,
    maxSubAdmins: MAX_SUB_ADMINS,
    packages: PACKAGES,
    report: {
      monthlyRevenue,
      totalRevenue,
      activeCount,
      totalMembers: syncedUsers.length,
      expiringSoonCount
    },
    pendingProofs,
    users: filteredUsers
  });
});

app.post("/api/admin/start-user", auth, adminOnly, async (req, res) => {
  const { targetUserId, packageKey } = req.body;
  const pending = await db.get("SELECT package_key FROM pending_proofs WHERE user_id = ?", [Number(targetUserId)]);
  const chosenKey = packageKey || pending?.package_key || "1m";
  const updated = await activatePackage(targetUserId, chosenKey);
  if (!updated) return res.status(404).json({ error: "ተጠቃሚ አልተገኘም" });

  try {
    await bot.sendMessage(
      Number(targetUserId),
      `🎉 ክፍያዎ ተረጋግጧል! የ${updated.packageDays} ቀን የጂም ፓኬጅዎ ተጀምሯል። የሚያበቃበት ቀን: ${updated.endDate.slice(0, 10)}`
    );
  } catch (_) {}

  res.json({ ok: true, user: updated });
});

app.post("/api/admin/reject-user", auth, adminOnly, async (req, res) => {
  const { targetUserId, reason } = req.body;
  const out = await rejectUserProof(targetUserId, reason);
  if (!out) return res.status(404).json({ error: "ተጠቃሚ አልተገኘም" });
  res.json({ ok: true, ...out });
});

app.post("/api/admin/freeze-user", auth, adminOnly, async (req, res) => {
  const { targetUserId } = req.body;
  const updated = await freezeUserPackage(targetUserId);
  if (!updated) return res.status(400).json({ error: "ፓኬጁን ማቆም አልተቻለም (ንቁ መሆን አለበት)" });
  try {
    await bot.sendMessage(Number(targetUserId), `❄️ የጂም ፓኬጅዎ ለጊዜው ቆሟል (${updated.daysLeft} ቀን ተጠብቆልዎታል)።`);
  } catch (_) {}
  res.json({ ok: true, user: updated });
});

app.post("/api/admin/unfreeze-user", auth, adminOnly, async (req, res) => {
  const { targetUserId } = req.body;
  const updated = await unfreezeUserPackage(targetUserId);
  if (!updated) return res.status(400).json({ error: "ፓኬጁን ማስቀጠል አልተቻለም" });
  try {
    await bot.sendMessage(Number(targetUserId), `▶️ የጂም ፓኬጅዎ እንደገና ተጀምሯል! የሚያበቃበት ቀን: ${updated.endDate.slice(0, 10)}`);
  } catch (_) {}
  res.json({ ok: true, user: updated });
});

app.post("/api/admin/broadcast", auth, adminOnly, async (req, res) => {
  const message = String(req.body?.message || "").trim();
  if (!message) return res.status(400).json({ error: "የመልዕክት ጽሑፍ ያስገቡ" });
  const stats = await broadcastToAllUsers(message);
  res.json({ ok: true, ...stats });
});

app.get("/api/admin/export-csv", auth, adminOnly, async (req, res) => {
  const rows = await db.all("SELECT * FROM users ORDER BY id DESC");
  const synced = [];
  for (const r of rows) synced.push(await syncUserState(r));

  const headers = ["ID", "Name", "Username", "Phone", "Status", "PackageDays", "DaysLeft", "StreakDays", "LastCheckin", "StartDate", "EndDate"];
  const escapeCsv = (val) => `"${String(val ?? "").replace(/"/g, '""')}"`;
  const lines = [
    headers.map(escapeCsv).join(","),
    ...synced.map((u) =>
      [
        u.id,
        u.name,
        u.username,
        u.phone,
        u.status,
        u.packageDays,
        u.daysLeft,
        u.streakDays,
        u.lastCheckinDate || "",
        u.startDate ? u.startDate.slice(0, 10) : "",
        u.endDate ? u.endDate.slice(0, 10) : ""
      ]
        .map(escapeCsv)
        .join(",")
    )
  ];

  res.setHeader("Content-Type", "text/csv; charset=utf-8");
  res.setHeader("Content-Disposition", 'attachment; filename="gym_members.csv"');
  res.send("\uFEFF" + lines.join("\n"));
});

app.post("/api/admin/add-subadmin", auth, async (req, res) => {
  const { newAdminId } = req.body;
  if (!isSuperAdmin(req.tgId)) {
    return res.status(403).json({ error: "ዋናው አድሚን ብቻ አዲስ አድሚን መሰየም ይችላል" });
  }
  const countBefore = await getSubAdminCount();
  if (countBefore >= MAX_SUB_ADMINS) {
    return res.status(400).json({ error: `ከፍተኛው የ${MAX_SUB_ADMINS} ተጨማሪ አድሚኖች ገደብ ሞልቷል` });
  }
  const idNum = Number(newAdminId);
  if (!idNum) return res.status(400).json({ error: "ትክክለኛ ID ያስገቡ" });
  if (isSuperAdmin(idNum)) return res.status(400).json({ error: "ዋናው አድሚን ቀድሞውኑ አለ" });

  await db.run("INSERT OR IGNORE INTO admins (id, role, created_at) VALUES (?, 'sub', ?)", [idNum, new Date().toISOString()]);

  res.json({
    ok: true,
    subAdminCount: await getSubAdminCount(),
    admins: await db.all("SELECT id, role FROM admins")
  });
});

app.post("/api/admin/remove-subadmin", auth, async (req, res) => {
  const { targetAdminId } = req.body;
  if (!isSuperAdmin(req.tgId)) {
    return res.status(403).json({ error: "ዋናው አድሚን ብቻ ንዑስ አድሚን ማንሳት ይችላል" });
  }
  const idNum = Number(targetAdminId);
  if (isSuperAdmin(idNum)) {
    return res.status(400).json({ error: "ዋናውን አድሚን ማንሳት አይቻልም" });
  }

  await db.run("DELETE FROM admins WHERE id = ? AND role = 'sub'", [idNum]);
  res.json({
    ok: true,
    subAdminCount: await getSubAdminCount(),
    admins: await db.all("SELECT id, role FROM admins")
  });
});

initDatabase()
  .then(() => {
    app.listen(PORT, "0.0.0.0", () => {
      console.log(
        `Gym server running on http://localhost:${PORT} | DB: ${useTurso ? "Turso" : "SQLite"} | Super Admin: ${SUPER_ADMIN_ID}`
      );
    });
  })
  .catch((err) => {
    console.error("Failed to initialize database:", err);
    process.exit(1);
  });

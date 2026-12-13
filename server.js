import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3000;
const BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN || "";
const SUPER_ADMIN_ID = Number(process.env.SUPER_ADMIN_ID || 8679907355);
const MAX_GYM_ADMINS = 10;

app.use(cors());
app.use(express.json({ limit: "15mb" }));

const DEFAULT_PACKAGES = () => ({
  "1m": { key: "1m", label: "1 ወር (30 ቀን)", days: 30, price: 1500, enabled: true, bestValue: false },
  "3m": { key: "3m", label: "3 ወር (90 ቀን)", days: 90, price: 4000, enabled: true, bestValue: true },
  "6m": { key: "6m", label: "6 ወር (180 ቀን)", days: 180, price: 7500, enabled: true, bestValue: false },
  "9m": { key: "9m", label: "9 ወር (270 ቀን)", days: 270, price: 10500, enabled: true, bestValue: false }
});

const db = {
  admins: {
    2002: {
      id: 2002,
      gymName: "ደጋቢ ጂም",
      paymentInfo: "Telebirr: 0911223344 (ደጋቢ ጂም) | CBE: 100022334455",
      packages: DEFAULT_PACKAGES()
    },
    2003: {
      id: 2003,
      gymName: "አበበ ጂም",
      paymentInfo: "CBE: 100099887766 (አበበ ጂም) | Telebirr: 0922334455",
      packages: {
        "1m": { key: "1m", label: "1 ወር (30 ቀን)", days: 30, price: 1800, enabled: true, bestValue: false },
        "3m": { key: "3m", label: "3 ወር (90 ቀን)", days: 90, price: 4900, enabled: true, bestValue: true },
        "6m": { key: "6m", label: "6 ወር (180 ቀን)", days: 180, price: 9200, enabled: true, bestValue: false },
        "9m": { key: "9m", label: "9 ወር (270 ቀን)", days: 270, price: 13000, enabled: true, bestValue: false }
      }
    }
  },
  users: {},
  members: [],
  pendingProofs: [],
  broadcasts: []
};

function getEthiopianDateString(offsetDays = 0) {
  const now = new Date(Date.now() + offsetDays * 86400000);
  const y = now.getUTCFullYear();
  const m = now.getUTCMonth() + 1;
  const d = now.getUTCDate();
  const a = Math.floor((14 - m) / 12);
  const year = y + 4800 - a;
  const month = m + 12 * a - 3;
  const jdn =
    d +
    Math.floor((153 * month + 2) / 5) +
    365 * year +
    Math.floor(year / 4) -
    Math.floor(year / 100) +
    Math.floor(year / 400) -
    32045;

  const monthsAm = [
    "መስከረም", "ጥቅምት", "ኅዳር", "ታኅሣሥ",
    "ጥር", "የካቲት", "መጋቢት", "ሚያዝያ",
    "ግንቦት", "ሰኔ", "ሐምሌ", "ነሐሴ", "ጳጉሜን"
  ];
  const r = (jdn - 1724221) % 1461;
  const n = (r % 365) + 365 * Math.floor(r / 1460);
  const etYear = 4 * Math.floor((jdn - 1724221) / 1461) + Math.floor(n / 365) - Math.floor(n / 1460);
  const etDayOfYear = n % 365;
  const etMonthIdx = Math.min(12, Math.floor(etDayOfYear / 30));
  const etDay = (etDayOfYear % 30) + 1;
  return `${String(etDay).padStart(2, "0")} ${monthsAm[etMonthIdx]} ${etYear}`;
}

function canAdminManageMember(actorId, member) {
  if (!member) return false;
  if (Number(actorId) === SUPER_ADMIN_ID) return false;
  return Number(actorId) === Number(member.gymAdminId);
}

function assertActorCanManageMember(actorId, member) {
  if (!canAdminManageMember(actorId, member)) {
    const err = new Error("Forbidden: cross-gym member management is strictly prohibited.");
    err.statusCode = 403;
    throw err;
  }
}

async function sendTelegramMessage(chatId, text, replyMarkup = null) {
  if (!BOT_TOKEN || !chatId) return { ok: false, skipped: true };
  const body = { chat_id: chatId, text };
  if (replyMarkup) body.reply_markup = replyMarkup;
  const resp = await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/sendMessage`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body)
  });
  return resp.json();
}

function upsertTelegramUser(from) {
  const id = Number(from.id);
  const fullName =
    [from.first_name, from.last_name].filter(Boolean).join(" ").trim() ||
    from.username ||
    `User ${id}`;
  if (!db.users[id]) {
    db.users[id] = {
      id,
      telegramName: fullName,
      phone: null,
      step: "need_contact",
      selectedGymAdminId: null,
      selectedPackageKey: null,
      streak: 0
    };
  } else {
    db.users[id].telegramName = fullName;
  }
  return db.users[id];
}

app.get("/", (_req, res) => {
  res.sendFile(path.join(__dirname, "index.html"));
});

app.get("/admin", (_req, res) => {
  res.sendFile(path.join(__dirname, "admin.html"));
});

app.get("/admin.html", (_req, res) => {
  res.sendFile(path.join(__dirname, "admin.html"));
});

app.get("/health", (_req, res) => {
  res.json({ ok: true, etDate: getEthiopianDateString() });
});

app.get("/api/gyms", (_req, res) => {
  res.json({ gyms: Object.values(db.admins) });
});

app.post("/api/onboarding/contact", (req, res) => {
  const { telegramId, telegramName, phone } = req.body || {};
  const id = Number(telegramId);
  if (!id || !phone) {
    return res.status(400).json({ error: "telegramId and phone are required." });
  }
  const user = upsertTelegramUser({ id, first_name: telegramName || `User ${id}` });
  user.phone = String(phone).trim();
  user.step = "choose_gym";
  res.json({ ok: true, user, gyms: Object.values(db.admins) });
});

app.post("/api/onboarding/select-package", (req, res) => {
  const { telegramId, gymAdminId, packageKey } = req.body || {};
  const user = db.users[Number(telegramId)];
  const admin = db.admins[Number(gymAdminId)];
  if (!user || !admin || !admin.packages[packageKey] || !admin.packages[packageKey].enabled) {
    return res.status(400).json({ error: "Invalid user, gym, or package selection." });
  }
  user.selectedGymAdminId = Number(gymAdminId);
  user.selectedPackageKey = packageKey;
  user.step = "awaiting_receipt";
  res.json({ ok: true, user, pkg: admin.packages[packageKey], paymentInfo: admin.paymentInfo });
});

app.post("/api/receipts", (req, res) => {
  const { telegramId, gymAdminId, packageKey, refText, photo, submittedAmount } = req.body || {};
  const id = Number(telegramId);
  const gymId = Number(gymAdminId);
  const admin = db.admins[gymId];
  const user = db.users[id];
  if (!admin || !admin.packages[packageKey]) {
    return res.status(400).json({ error: "Invalid gym or package." });
  }
  if (!photo && !refText) {
    return res.status(400).json({ error: "Receipt photo or reference text is required." });
  }
  const pkg = admin.packages[packageKey];
  const proof = {
    id: Date.now(),
    userId: id,
    userName: user ? user.telegramName : `Member ${id}`,
    phone: user ? user.phone : "",
    gymAdminId: gymId,
    gymName: admin.gymName,
    packageKey,
    packageLabel: pkg.label,
    days: pkg.days,
    expectedPrice: pkg.price,
    submittedAmount: submittedAmount !== undefined ? Number(submittedAmount) : pkg.price,
    refText: String(refText || "Receipt Photo").trim(),
    photo: photo || null,
    etDate: getEthiopianDateString(),
    status: "pending"
  };
  db.pendingProofs.unshift(proof);
  if (user) user.step = "pending_approval";
  res.status(201).json({ ok: true, proof });
});

app.get("/api/member/:memberId/status", (req, res) => {
  const memberId = Number(req.params.memberId);
  const member = db.members.find((m) => Number(m.id) === memberId) || null;
  const user = db.users[memberId] || null;
  res.json({ ok: true, user, member, etDate: getEthiopianDateString() });
});

app.post("/api/member/:memberId/checkin", (req, res) => {
  const memberId = Number(req.params.memberId);
  const member = db.members.find((m) => Number(m.id) === memberId);
  if (!member || member.status !== "active") {
    return res.status(400).json({ error: "Active membership required for check-in." });
  }
  member.streak = (Number(member.streak) || 0) + 1;
  member.lastCheckinEtDate = getEthiopianDateString();
  if (typeof member.remainingDays === "number" && member.remainingDays > 0) {
    member.remainingDays = Math.max(0, member.remainingDays - 1);
    if (member.remainingDays === 0) member.status = "expired";
  }
  res.json({ ok: true, member });
});

app.get("/api/gym-admin/:adminId/dashboard", (req, res) => {
  const adminId = Number(req.params.adminId);
  const admin = db.admins[adminId];
  if (!admin) return res.status(404).json({ error: "Gym admin not found." });

  const gymMembers = db.members.filter((m) => Number(m.gymAdminId) === adminId);
  const gymProofs = db.pendingProofs.filter((p) => Number(p.gymAdminId) === adminId);
  const gymBroadcasts = db.broadcasts.filter((b) => Number(b.gymAdminId) === adminId);

  res.json({
    ok: true,
    admin,
    members: gymMembers,
    pendingProofs: gymProofs,
    broadcasts: gymBroadcasts,
    etDate: getEthiopianDateString()
  });
});

app.put("/api/gym-admin/:adminId/packages/:pkgKey", (req, res) => {
  const adminId = Number(req.params.adminId);
  const pkgKey = req.params.pkgKey;
  const admin = db.admins[adminId];
  if (!admin || !admin.packages[pkgKey]) {
    return res.status(404).json({ error: "Gym or package not found." });
  }
  const { price, label, enabled, bestValue } = req.body || {};
  const pkg = admin.packages[pkgKey];
  if (price !== undefined) pkg.price = Math.max(100, Number(price));
  if (label !== undefined) pkg.label = String(label).trim();
  if (enabled !== undefined) pkg.enabled = Boolean(enabled);
  if (bestValue) {
    Object.keys(admin.packages).forEach((k) => {
      admin.packages[k].bestValue = k === pkgKey;
    });
  }
  db.pendingProofs.forEach((p) => {
    if (Number(p.gymAdminId) === adminId && p.packageKey === pkgKey) {
      p.expectedPrice = pkg.price;
      p.packageLabel = pkg.label;
    }
  });
  res.json({ ok: true, package: pkg });
});

app.put("/api/gym-admin/:adminId/payment-info", (req, res) => {
  const adminId = Number(req.params.adminId);
  const admin = db.admins[adminId];
  if (!admin) return res.status(404).json({ error: "Gym admin not found." });
  admin.paymentInfo = String(req.body?.paymentInfo || "").trim();
  res.json({ ok: true, paymentInfo: admin.paymentInfo });
});

app.post("/api/gym-admin/:adminId/receipts/:proofId/decision", async (req, res) => {
  const actorId = Number(req.params.adminId);
  const proofId = Number(req.params.proofId);
  const { action, reason } = req.body || {};

  const proof = db.pendingProofs.find((p) => Number(p.id) === proofId);
  if (!proof) return res.status(404).json({ error: "Receipt not found." });
  if (actorId !== Number(proof.gymAdminId)) {
    return res.status(403).json({ error: "Forbidden: cannot manage receipts from another gym." });
  }

  const admin = db.admins[actorId];
  const pkg = admin.packages[proof.packageKey] || {
    days: proof.days,
    price: proof.expectedPrice,
    label: proof.packageLabel
  };
  db.pendingProofs = db.pendingProofs.filter((p) => Number(p.id) !== proofId);

  if (action === "approve") {
    const startEt = getEthiopianDateString(0);
    const endEt = getEthiopianDateString(pkg.days);
    let member = db.members.find((m) => Number(m.id) === Number(proof.userId) && Number(m.gymAdminId) === actorId);
    if (!member) {
      member = {
        id: proof.userId,
        name: proof.userName,
        phone: proof.phone,
        gymAdminId: actorId,
        packageKey: proof.packageKey,
        amountPaid: pkg.price,
        status: "active",
        remainingDays: pkg.days,
        frozenRemainingDays: null,
        frozenEtDate: null,
        startEtDate: startEt,
        endEtDate: endEt,
        streak: 1
      };
      db.members.unshift(member);
    } else {
      member.packageKey = proof.packageKey;
      member.amountPaid = pkg.price;
      member.status = "active";
      member.remainingDays = (member.remainingDays || 0) + pkg.days;
      member.startEtDate = startEt;
      member.endEtDate = endEt;
    }
    if (db.users[proof.userId]) db.users[proof.userId].step = "active_member";
    await sendTelegramMessage(proof.userId, `🎉 በ${admin.gymName} የ${pkg.label} አባልነትዎ ጸድቋል (${startEt} - ${endEt})።`);
    return res.json({ ok: true, status: "approved", member });
  }

  const rejectReason = String(reason || "የክፍያ ማረጋገጫ አልተረጋገጠም፤ እባክዎ እንደገና ይላኩ።").trim();
  if (db.users[proof.userId]) db.users[proof.userId].step = "awaiting_receipt";
  await sendTelegramMessage(proof.userId, `❌ በ${admin.gymName} ሪሲትዎ ውድቅ ተደርጓል።
ምክንያት: ${rejectReason}`);
  return res.json({ ok: true, status: "rejected", reason: rejectReason });
});

app.post("/api/gym-admin/:adminId/members/:memberId/freeze", (req, res) => {
  const actorId = Number(req.params.adminId);
  const memberId = Number(req.params.memberId);
  const member = db.members.find((m) => Number(m.id) === memberId);
  try {
    assertActorCanManageMember(actorId, member);
  } catch (err) {
    return res.status(err.statusCode || 403).json({ error: err.message });
  }

  const todayEt = getEthiopianDateString();
  if (member.status === "active") {
    member.frozenRemainingDays = Math.max(1, Number(member.remainingDays || 15));
    member.remainingDays = null;
    member.status = "frozen";
    member.frozenEtDate = todayEt;
  } else {
    member.remainingDays = Math.max(1, Number(member.frozenRemainingDays || 15));
    member.frozenRemainingDays = null;
    member.frozenEtDate = null;
    member.status = "active";
  }
  res.json({ ok: true, member });
});

app.post("/api/gym-admin/:adminId/broadcast", async (req, res) => {
  const actorId = Number(req.params.adminId);
  const admin = db.admins[actorId];
  const text = String(req.body?.text || "").trim();
  if (!admin || !text) {
    return res.status(400).json({ error: "Gym admin and broadcast text are required." });
  }
  const gymMembers = db.members.filter((m) => Number(m.gymAdminId) === actorId);
  const broadcast = {
    id: Date.now(),
    gymAdminId: actorId,
    gymName: admin.gymName,
    text,
    etDate: getEthiopianDateString(),
    recipientCount: gymMembers.length
  };
  db.broadcasts.unshift(broadcast);
  await Promise.allSettled(gymMembers.map((m) => sendTelegramMessage(m.id, `📢 ${admin.gymName}:
${text}`)));
  res.json({ ok: true, broadcast });
});

app.get("/api/super-admin/overview", (req, res) => {
  const requesterId = Number(req.headers["x-telegram-id"] || req.query?.requesterId);
  if (requesterId !== SUPER_ADMIN_ID) {
    return res.status(403).json({ error: "Super Admin authorization required." });
  }
  const summary = Object.values(db.admins).map((a) => {
    const mList = db.members.filter((m) => Number(m.gymAdminId) === Number(a.id));
    const pList = db.pendingProofs.filter((p) => Number(p.gymAdminId) === Number(a.id));
    const revenue = mList.reduce((acc, m) => acc + Number(m.amountPaid || 0), 0);
    return {
      id: a.id,
      gymName: a.gymName,
      membersCount: mList.length,
      pendingCount: pList.length,
      revenue
    };
  });
  res.json({ ok: true, superAdminId: SUPER_ADMIN_ID, summary });
});

app.post("/api/super-admin/gym-admins", (req, res) => {
  const requesterId = Number(req.headers["x-telegram-id"] || req.body?.requesterId);
  if (requesterId !== SUPER_ADMIN_ID) {
    return res.status(403).json({ error: "Super Admin authorization required." });
  }
  if (Object.keys(db.admins).length >= MAX_GYM_ADMINS) {
    return res.status(400).json({ error: `Max gym admins (${MAX_GYM_ADMINS}) reached.` });
  }
  const newAdminId = Number(req.body?.adminId);
  const gymName = String(req.body?.gymName || `Gym ${newAdminId}`).trim();
  if (!newAdminId || db.admins[newAdminId]) {
    return res.status(400).json({ error: "Valid unique adminId is required." });
  }
  db.admins[newAdminId] = {
    id: newAdminId,
    gymName,
    paymentInfo: String(req.body?.paymentInfo || "Telebirr: 0911000000").trim(),
    packages: DEFAULT_PACKAGES()
  };
  res.status(201).json({ ok: true, admin: db.admins[newAdminId] });
});

app.post("/webhook/telegram", async (req, res) => {
  const update = req.body || {};
  if (update.message) {
    const msg = update.message;
    const chatId = msg.chat?.id;
    const user = upsertTelegramUser(msg.from || { id: chatId });

    if (msg.text === "/start") {
      user.step = "need_contact";
      await sendTelegramMessage(
        chatId,
        `ሰላም ${user.telegramName}!
የጂም አባልነት ለመጀመር እባክዎ የስልክ ቁጥርዎን ያጋሩ።`,
        {
          keyboard: [[{ text: "📱 ስልክ ቁጥር አጋራ", request_contact: true }]],
          resize_keyboard: true,
          one_time_keyboard: true
        }
      );
    } else if (msg.contact && msg.contact.phone_number) {
      user.phone = msg.contact.phone_number;
      user.step = "choose_gym";
      const buttons = Object.values(db.admins).map((a) => [{ text: `${a.gymName} (${a.id})` }]);
      await sendTelegramMessage(
        chatId,
        `አመሰግናለሁ ${user.telegramName}! ስልክዎ (${user.phone}) ተይዟል። ጂም ይምረጡ:`,
        { keyboard: buttons, resize_keyboard: true }
      );
    } else if (msg.text) {
      const matchedGym = Object.values(db.admins).find(
        (a) => msg.text.includes(a.gymName) || msg.text.includes(String(a.id))
      );
      if (matchedGym && (user.step === "choose_gym" || user.step === "choose_package")) {
        user.selectedGymAdminId = matchedGym.id;
        user.step = "choose_package";
        const pkgList = Object.values(matchedGym.packages)
          .filter((p) => p.enabled)
          .map((p) => `• ${p.key}: ${p.label} — ${p.price} ብር`)
          .join("
");
        await sendTelegramMessage(
          chatId,
          `${matchedGym.gymName} ፓኬጆች:
${pkgList}

ፓኬጅ ለመምረጥ 1m፣ 3m፣ 6m ወይም 9m ይላኩ።
የክፍያ መረጃ: ${matchedGym.paymentInfo}`
        );
      } else if (["1m", "3m", "6m", "9m"].includes(msg.text.trim().toLowerCase()) && user.selectedGymAdminId) {
        const pkgKey = msg.text.trim().toLowerCase();
        const pkg = db.admins[user.selectedGymAdminId]?.packages[pkgKey];
        if (pkg && pkg.enabled) {
          user.selectedPackageKey = pkgKey;
          user.step = "awaiting_receipt";
          await sendTelegramMessage(
            chatId,
            `የመረጡት ፓኬጅ: ${pkg.label} (${pkg.price} ብር)
ክፍያ ከፈጸሙ በኋላ የሪሲት ፎቶ ወይም ማጣቀሻ ይላኩ።`
          );
        }
      }
    }
  }
  res.json({ ok: true });
});

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});

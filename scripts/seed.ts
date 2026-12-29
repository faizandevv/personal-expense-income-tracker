import fs from "fs";
import path from "path";
import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import { User } from "../models/User";
import { Account } from "../models/Account";
import { Category } from "../models/Category";
import { Transaction } from "../models/Transaction";

function loadEnvFile(filePath: string) {
  if (!fs.existsSync(filePath)) return;
  const content = fs.readFileSync(filePath, "utf-8");
  for (const line of content.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eqIdx = trimmed.indexOf("=");
    if (eqIdx === -1) continue;
    const key = trimmed.slice(0, eqIdx).trim();
    let value = trimmed.slice(eqIdx + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (!process.env[key]) {
      process.env[key] = value;
    }
  }
}

loadEnvFile(path.resolve(process.cwd(), ".env.local"));
loadEnvFile(path.resolve(process.cwd(), ".env"));

async function seed() {
  const mongoUri = process.env.MONGODB_URI;
  if (!mongoUri) {
    console.error("Error: MONGODB_URI is not set in .env.local or .env");
    process.exit(1);
  }

  const email = (process.env.SEED_EMAIL || "admin@finflow.local").toLowerCase();
  const password = process.env.SEED_PASSWORD || "ChangeMe123!";
  const name = process.env.SEED_NAME || "Faizan";

  console.log("Connecting to MongoDB...");
  await mongoose.connect(mongoUri);
  console.log("Connected to MongoDB.");

  let user = await User.findOne({ email });
  if (user) {
    console.log(`User ${email} already exists. Skipping seed.`);
    await mongoose.disconnect();
    return;
  }

  const passwordHash = await bcrypt.hash(password, 12);
  user = await User.create({
    name,
    email,
    passwordHash,
    currency: "PKR",
  });
  console.log(`Created user: ${user.email}`);

  // Default Accounts
  const accounts = await Account.insertMany([
    {
      userId: user._id,
      name: "Cash Wallet",
      type: "cash",
      openingBalance: 25000,
      currentBalance: 25000,
    },
    {
      userId: user._id,
      name: "Meezan Bank",
      type: "bank",
      openingBalance: 350000,
      currentBalance: 350000,
    },
    {
      userId: user._id,
      name: "Easypaisa / JazzCash",
      type: "wallet",
      openingBalance: 45000,
      currentBalance: 45000,
    },
    {
      userId: user._id,
      name: "Visa Business Card",
      type: "card",
      openingBalance: 120000,
      currentBalance: 120000,
    },
  ]);

  const cashAcc = accounts[0];
  const bankAcc = accounts[1];
  const walletAcc = accounts[2];
  const cardAcc = accounts[3];

  // Starter Categories
  const categories = await Category.insertMany([
    // Income
    {
      userId: user._id,
      name: "Salary",
      type: "income",
      color: "#10b981",
      icon: "Briefcase",
      monthlyBudget: null,
    },
    {
      userId: user._id,
      name: "Freelance",
      type: "income",
      color: "#3b82f6",
      icon: "Laptop",
      monthlyBudget: null,
    },
    {
      userId: user._id,
      name: "Agency Revenue",
      type: "income",
      color: "#8b5cf6",
      icon: "Building2",
      monthlyBudget: null,
    },
    // Expense
    {
      userId: user._id,
      name: "Food & Dining",
      type: "expense",
      color: "#f59e0b",
      icon: "Utensils",
      monthlyBudget: 45000,
    },
    {
      userId: user._id,
      name: "Fuel & Transport",
      type: "expense",
      color: "#ef4444",
      icon: "Fuel",
      monthlyBudget: 25000,
    },
    {
      userId: user._id,
      name: "Hosting & Domains",
      type: "expense",
      color: "#6366f1",
      icon: "Server",
      monthlyBudget: 30000,
    },
    {
      userId: user._id,
      name: "Bills & Utilities",
      type: "expense",
      color: "#06b6d4",
      icon: "Zap",
      monthlyBudget: 35000,
    },
    {
      userId: user._id,
      name: "Gym & Health",
      type: "expense",
      color: "#ec4899",
      icon: "Dumbbell",
      monthlyBudget: 12000,
    },
    {
      userId: user._id,
      name: "Software & SaaS",
      type: "expense",
      color: "#a855f7",
      icon: "Cpu",
      monthlyBudget: 20000,
    },
  ]);

  const catMap = new Map(categories.map((c) => [c.name, c._id]));

  const now = new Date();
  const y = now.getFullYear();
  const m = now.getMonth();

  const sampleTx = [
    {
      type: "income" as const,
      amount: 280000,
      categoryId: catMap.get("Agency Revenue"),
      accountId: bankAcc._id,
      scope: "business" as const,
      date: new Date(y, m, 2),
      note: "Monthly retainer - Web platform client",
      isRecurring: true,
    },
    {
      type: "income" as const,
      amount: 145000,
      categoryId: catMap.get("Freelance"),
      accountId: bankAcc._id,
      scope: "business" as const,
      date: new Date(y, m, 5),
      note: "Next.js dashboard milestone",
      isRecurring: false,
    },
    {
      type: "income" as const,
      amount: 120000,
      categoryId: catMap.get("Salary"),
      accountId: bankAcc._id,
      scope: "personal" as const,
      date: new Date(y, m, 1),
      note: "Monthly salary credit",
      isRecurring: true,
    },
    {
      type: "expense" as const,
      amount: 24500,
      categoryId: catMap.get("Hosting & Domains"),
      accountId: cardAcc._id,
      scope: "business" as const,
      date: new Date(y, m, 4),
      note: "Vercel Pro + MongoDB Atlas + Domain renewals",
      isRecurring: true,
    },
    {
      type: "expense" as const,
      amount: 18500,
      categoryId: catMap.get("Software & SaaS"),
      accountId: cardAcc._id,
      scope: "business" as const,
      date: new Date(y, m, 6),
      note: "Figma, GitHub Copilot, Linear",
      isRecurring: true,
    },
    {
      type: "expense" as const,
      amount: 14200,
      categoryId: catMap.get("Food & Dining"),
      accountId: walletAcc._id,
      scope: "personal" as const,
      date: new Date(y, m, 7),
      note: "Groceries & team lunch",
      isRecurring: false,
    },
    {
      type: "expense" as const,
      amount: 9500,
      categoryId: catMap.get("Fuel & Transport"),
      accountId: cashAcc._id,
      scope: "personal" as const,
      date: new Date(y, m, 8),
      note: "Fuel refill",
      isRecurring: false,
    },
    {
      type: "expense" as const,
      amount: 28000,
      categoryId: catMap.get("Bills & Utilities"),
      accountId: walletAcc._id,
      scope: "personal" as const,
      date: new Date(y, m, 9),
      note: "Electricity & fiber internet",
      isRecurring: true,
    },
    {
      type: "expense" as const,
      amount: 10000,
      categoryId: catMap.get("Gym & Health"),
      accountId: cashAcc._id,
      scope: "personal" as const,
      date: new Date(y, m, 10),
      note: "Monthly gym membership",
      isRecurring: true,
    },
    {
      type: "transfer" as const,
      amount: 30000,
      categoryId: null,
      accountId: bankAcc._id,
      toAccountId: walletAcc._id,
      scope: "personal" as const,
      date: new Date(y, m, 11),
      note: "Top up Easypaisa wallet",
      isRecurring: false,
    },
  ];

  // Add previous month data for trend chart
  const prevMonth = m === 0 ? 11 : m - 1;
  const prevYear = m === 0 ? y - 1 : y;
  sampleTx.push(
    {
      type: "income" as const,
      amount: 410000,
      categoryId: catMap.get("Agency Revenue"),
      accountId: bankAcc._id,
      scope: "business" as const,
      date: new Date(prevYear, prevMonth, 12),
      note: "Previous month agency billing",
      isRecurring: false,
    },
    {
      type: "expense" as const,
      amount: 112000,
      categoryId: catMap.get("Bills & Utilities"),
      accountId: bankAcc._id,
      scope: "personal" as const,
      date: new Date(prevYear, prevMonth, 15),
      note: "Previous month utilities & rent",
      isRecurring: false,
    }
  );

  for (const tx of sampleTx) {
    await Transaction.create({
      userId: user._id,
      ...tx,
    });

    if (tx.type === "income") {
      await Account.findByIdAndUpdate(tx.accountId, {
        $inc: { currentBalance: tx.amount },
      });
    } else if (tx.type === "expense") {
      await Account.findByIdAndUpdate(tx.accountId, {
        $inc: { currentBalance: -tx.amount },
      });
    } else if (tx.type === "transfer" && tx.toAccountId) {
      await Account.findByIdAndUpdate(tx.accountId, {
        $inc: { currentBalance: -tx.amount },
      });
      await Account.findByIdAndUpdate(tx.toAccountId, {
        $inc: { currentBalance: tx.amount },
      });
    }
  }

  console.log("Seed completed successfully!");
  console.log(`Login Email: ${email}`);
  console.log(`Login Password: ${password}`);
  await mongoose.disconnect();
}

seed().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});

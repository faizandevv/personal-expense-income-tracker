import { z } from "zod";

export const loginSchema = z.object({
  email: z.string().trim().email("Please enter a valid email address"),
  password: z.string().min(6, "Password must be at least 6 characters"),
});

export const accountSchema = z.object({
  name: z.string().trim().min(1, "Account name is required").max(60),
  type: z.enum(["cash", "bank", "wallet", "card"]),
  openingBalance: z.coerce.number().finite("Opening balance must be a number"),
});

export const accountUpdateSchema = z.object({
  name: z.string().trim().min(1, "Account name is required").max(60).optional(),
  type: z.enum(["cash", "bank", "wallet", "card"]).optional(),
  openingBalance: z.coerce.number().finite().optional(),
});

export const categorySchema = z.object({
  name: z.string().trim().min(1, "Category name is required").max(50),
  type: z.enum(["income", "expense"]),
  color: z
    .string()
    .trim()
    .regex(/^#[0-9A-Fa-f]{6}$/, "Color must be a valid hex code"),
  icon: z.string().trim().min(1, "Icon is required").max(40),
  monthlyBudget: z
    .union([z.coerce.number().nonnegative(), z.literal(""), z.null()])
    .optional()
    .transform((val) => {
      if (val === "" || val === null || val === undefined) return undefined;
      return val;
    }),
});

export const transactionSchema = z
  .object({
    type: z.enum(["income", "expense", "transfer"]),
    amount: z.coerce.number().positive("Amount must be greater than 0"),
    categoryId: z.string().trim().optional().nullable(),
    accountId: z.string().trim().min(1, "Account is required"),
    toAccountId: z.string().trim().optional().nullable(),
    scope: z.enum(["personal", "business"]).default("personal"),
    date: z.string().min(1, "Date is required"),
    note: z.string().trim().max(300).optional().default(""),
    isRecurring: z.boolean().optional().default(false),
  })
  .superRefine((data, ctx) => {
    if (data.type === "transfer") {
      if (!data.toAccountId) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Destination account is required for transfers",
          path: ["toAccountId"],
        });
      }
      if (data.toAccountId && data.toAccountId === data.accountId) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Source and destination accounts must be different",
          path: ["toAccountId"],
        });
      }
    } else if (!data.categoryId) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Category is required for income and expense",
        path: ["categoryId"],
      });
    }
  });

export const settingsSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(80),
  currency: z.string().trim().min(1, "Currency is required").max(10),
});

export const setupSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(80),
  email: z.string().trim().email("Please enter a valid email address"),
  password: z.string().min(6, "Password must be at least 6 characters"),
  currency: z.string().trim().min(1).max(10).default("PKR"),
});

export const adminCreateUserSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(80),
  email: z.string().trim().email("Please enter a valid email address"),
  password: z.string().min(6, "Password must be at least 6 characters"),
  currency: z.string().trim().min(1).max(10).default("PKR"),
  createStarterCategories: z.boolean().optional().default(true),
});

export const adminUpdateUserSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(80).optional(),
  email: z.string().trim().email("Please enter a valid email address").optional(),
  currency: z.string().trim().min(1).max(10).optional(),
  isActive: z.boolean().optional(),
  password: z
    .string()
    .min(6, "Password must be at least 6 characters")
    .optional()
    .or(z.literal("")),
});

import { z } from "zod";

export const emailSchema = z.string().trim().toLowerCase().email("Enter a valid email").max(120);
export const passwordSchema = z
  .string()
  .min(10, "At least 10 characters")
  .max(128)
  .regex(/[a-z]/, "Add a lowercase letter")
  .regex(/[A-Z]/, "Add an uppercase letter")
  .regex(/[0-9]/, "Add a number");

export const RegisterSchema = z.object({
  name: z.string().trim().min(2, "Too short").max(60),
  email: emailSchema,
  password: passwordSchema,
});
export const LoginSchema = z.object({ email: emailSchema, password: z.string().min(1).max(128) });

const text = (max: number) => z.string().trim().min(1, "Required").max(max);

export const CustomerSchema = z.object({
  name: text(80),
  email: emailSchema,
  phone: z.string().trim().min(5, "Required").max(30).regex(/^[+0-9 ()-]+$/, "Digits, spaces and + only"),
  addressLine: text(120),
  city: text(60),
  country: text(60),
  postalCode: text(16),
});

export const CheckoutSchema = z.object({
  idempotencyKey: z.string().uuid(),
  customer: CustomerSchema,
  delivery: z.enum(["STANDARD", "EXPRESS", "PICKUP"]),
  payment: z.object({
    method: z.enum(["DEMO_CARD", "DEMO_WALLET", "DEMO_CASH"]),
    // Only a cosmetic label is accepted. There is deliberately no field for card numbers/CVV.
    holder: z.string().trim().max(60).optional(),
  }),
});
export type CheckoutInput = z.infer<typeof CheckoutSchema>;

export const CartMutationSchema = z.object({
  productId: z.string().min(1).max(40),
  quantity: z.number().int().min(0).max(10),
  mode: z.enum(["add", "set"]).default("add"),
});

export const ProductQuerySchema = z.object({
  q: z.string().trim().max(80).optional(),
  category: z.string().max(40).optional(),
  brand: z.string().max(200).optional(),
  min: z.coerce.number().min(0).optional(),
  max: z.coerce.number().min(0).optional(),
  rating: z.coerce.number().min(0).max(5).optional(),
  discount: z.enum(["1"]).optional(),
  stock: z.enum(["1"]).optional(),
  sort: z.enum(["featured", "price-asc", "price-desc", "rating", "discount", "newest"]).default("featured"),
  page: z.coerce.number().int().min(1).max(500).default(1),
  per: z.coerce.number().int().min(4).max(48).default(24),
});
export type ProductQuery = z.infer<typeof ProductQuerySchema>;

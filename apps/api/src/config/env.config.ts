import { z } from "zod";
import dotenv from "dotenv";
import path from "path";

dotenv.config({ path: path.resolve(__dirname, "../../.env") });
dotenv.config();

const DEV_JWT_SECRET =
  "tickethub-super-secret-development-jwt-key-2026-min-32-chars";
const DEV_DATABASE_URL =
  "postgresql://tickethub:tickethub_secret@localhost:5432/tickethub_dev";
const DEV_VNPAY_HASH_SECRET = "TEST_HASH_SECRET";
const DEV_ED25519_PRIVATE_KEY =
  "MC4CAQAwBQYDK2VwBCIEIFXdummyed25519privatekeydevelopmentonly2026=";

export const EnvSchema = z
  .object({
    NODE_ENV: z
      .enum(["development", "production", "test"])
      .default("development"),
    PORT: z.coerce.number().default(4000),
    CORS_ORIGINS: z
      .string()
      .default("http://localhost:3000,http://127.0.0.1:3000"),
    DATABASE_URL: z.string().url().default(DEV_DATABASE_URL),
    REDIS_URL: z.string().url().default("redis://localhost:6379"),
    JWT_SECRET: z.string().min(32).default(DEV_JWT_SECRET),
    JWT_ACCESS_EXPIRES_IN: z.string().default("15m"),
    JWT_REFRESH_EXPIRES_IN: z.string().default("7d"),
    VNPAY_TMN_CODE: z.string().default("TEST_TMN_CODE"),
    VNPAY_HASH_SECRET: z.string().default(DEV_VNPAY_HASH_SECRET),
    VNPAY_URL: z
      .string()
      .url()
      .default("https://sandbox.vnpayment.vn/paymentv2/vpcpay.html"),
    VNPAY_API_URL: z
      .string()
      .url()
      .default("https://sandbox.vnpayment.vn/merchant_webapi/api/transaction"),
    VNPAY_RETURN_URL: z
      .string()
      .url()
      .default("http://localhost:3000/checkout/vnpay-return"),
    ED25519_PRIVATE_KEY: z.string().default(DEV_ED25519_PRIVATE_KEY),
    RESEND_API_KEY: z.string().optional(),
    EMAIL_FROM: z.string().default("onboarding@resend.dev"),
    S3_REGION: z.string().default("ap-southeast-1"),
    S3_BUCKET: z.string().default("tickethub-media"),
    S3_ACCESS_KEY_ID: z.string().optional(),
    S3_SECRET_ACCESS_KEY: z.string().optional(),
    S3_PUBLIC_BASE_URL: z.string().optional(),
  })
  .superRefine((config, ctx) => {
    if (config.NODE_ENV !== "production") return;

    if (config.JWT_SECRET === DEV_JWT_SECRET) {
      ctx.addIssue({
        code: "custom",
        path: ["JWT_SECRET"],
        message:
          "Production requires a unique JWT_SECRET. Development default is forbidden.",
      });
    }
    if (config.VNPAY_HASH_SECRET === DEV_VNPAY_HASH_SECRET) {
      ctx.addIssue({
        code: "custom",
        path: ["VNPAY_HASH_SECRET"],
        message:
          "Production requires a configured VNPAY_HASH_SECRET. Development default is forbidden.",
      });
    }
    if (config.ED25519_PRIVATE_KEY === DEV_ED25519_PRIVATE_KEY) {
      ctx.addIssue({
        code: "custom",
        path: ["ED25519_PRIVATE_KEY"],
        message:
          "Production requires a unique ED25519_PRIVATE_KEY. Development default is forbidden.",
      });
    }
    if (config.DATABASE_URL === DEV_DATABASE_URL) {
      ctx.addIssue({
        code: "custom",
        path: ["DATABASE_URL"],
        message:
          "Production requires a configured DATABASE_URL. Development default is forbidden.",
      });
    }
  });

export type EnvConfig = z.infer<typeof EnvSchema>;

export function loadEnvConfig(): EnvConfig {
  const result = EnvSchema.safeParse(process.env);
  if (!result.success) {
    const formatted = result.error.format();
    throw new Error(
      `Environment validation failed: ${JSON.stringify(formatted, null, 2)}`,
    );
  }
  return result.data;
}

export const env = loadEnvConfig();

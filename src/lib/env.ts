import { z } from "zod";

const envSchema = z.object({
  DATABASE_URL: z.string().min(1),
});

export const env = envSchema.parse({
  DATABASE_URL:
    process.env.DATABASE_URL ??
    "mysql://hackathon:hackathon@127.0.0.1:3307/cohabs_mock",
});

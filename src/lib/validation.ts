import { z } from "zod";
export const cityIdSchema = z.enum([
  "cty_bru",
  "cty_par",
  "cty_lon",
  "cty_nyc",
  "cty_mad",
  "cty_mil",
]);
export const geocodeSchema = z.object({
  address: z.string().trim().min(2).max(255),
  cityId: cityIdSchema,
});
export const noticeSchema = z
  .object({
    memberId: z.string().trim().min(1).max(16),
    leaseId: z.string().trim().min(1).max(16),
    moveoutDate: z.iso.date(),
    reason: z.enum([
      "too_expensive",
      "house_or_roommate_issues",
      "moving_city",
      "other",
    ]),
    targetCityId: cityIdSchema.optional(),
    workplaceAddress: z.string().trim().max(255).optional(),
    notes: z.string().trim().max(2000).optional(),
  })
  .superRefine((value, ctx) => {
    if (value.reason === "moving_city" && !value.targetCityId)
      ctx.addIssue({
        code: "custom",
        path: ["targetCityId"],
        message: "Choose a destination city.",
      });
    if (value.moveoutDate < new Date().toISOString().slice(0, 10))
      ctx.addIssue({
        code: "custom",
        path: ["moveoutDate"],
        message: "Choose today or a future date.",
      });
  });
export type NoticeInput = z.infer<typeof noticeSchema>;

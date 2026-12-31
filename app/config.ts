import { z } from "zod";
const line = z.string().trim().min(1);
const named = z.object({ name: line });
export const cardId = z.literal("anniversary");
export const schema = z
  .object({
    recipient: named,
    sender: named,
    hero: z.object({
      title: line,
      accent: line.optional(),
      subtitle: line,
      dedication: line.optional(),
      open: line.optional(),
      reopen: line.optional(),
    }),
    relationship: z.object({ title: line, message: line }).optional(),
    memories: z
      .object({
        title: line,
        subtitle: line.optional(),
        captions: z.record(z.string(), line).optional(),
      })
      .optional(),
    loveNotes: z
      .object({
        title: line,
        notes: z.array(z.object({ title: line, message: line })).min(1),
      })
      .optional(),
    countdown: z
      .object({
        title: line,
        message: line,
        wish: z
          .object({
            label: line,
            placeholder: line,
            button: line,
            success: line,
          })
          .optional(),
      })
      .optional(),
    letter: z
      .object({
        salutation: line,
        paragraphs: z.array(line).min(1),
        signature: line,
      })
      .optional(),
  })
  .refine(
    (c) =>
      c.relationship || c.loveNotes || c.countdown || c.letter || c.memories,
    "Add at least one section",
  );
export type Config = z.infer<typeof schema>;
export type Photo = { image: string; caption: string };
export type CardData = {
  id: string;
  config: Omit<Config, "letter">;
  photos: Photo[];
  preview: boolean;
};

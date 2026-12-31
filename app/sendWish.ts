"use server";
import { z } from "zod";
import { cardId, type Config } from "./config";
import { devWishes, local, readConfig, supabase, wishClient } from "./supabase";

const submission = z.strictObject({
  card: cardId,
  id: z.uuid(),
  text: z.string().trim().min(1).max(1000),
});
const result = z.enum(["invalid", "limited", "saved"]);

type WishResult =
  | { status: "saved" | "preview"; letter: Config["letter"] }
  | { status: "failed" | "limited" | "invalid" };

export async function sendWish(input: unknown): Promise<WishResult> {
  const parsed = submission.safeParse(input);
  if (!parsed.success) return { status: "invalid" };
  const { card, id, text } = parsed.data;
  try {
    const { countdown, letter } = await readConfig();
    if (!countdown?.wish) return { status: "invalid" };
    if (local && !devWishes) return { status: "preview", letter };
    const args = { p_slug: card, p_request: id, p_message: text };
    const { data, error } = local
      ? await wishClient().rpc("save_dev_wish", args)
      : await supabase().rpc("reserve_greeting_wish", {
          ...args,
          p_email: false,
        });
    if (error) {
      console.error("Wish storage failed", error.code);
      return { status: "failed" };
    }
    const status = result.parse(data);
    return status === "saved" ? { status, letter } : { status };
  } catch {
    console.error("Wish submission failed");
    return { status: "failed" };
  }
}

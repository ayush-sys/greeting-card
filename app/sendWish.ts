"use server";
import { letterWaitMs } from "./letterAccess";
import { z } from "zod";
import { cardId, type Config } from "./config";
import { preview, readConfig, wishClient } from "./supabase";

const submission = z.strictObject({
  card: cardId,
  id: z.uuid(),
  text: z.string().trim().min(1).max(1000),
});
const result = z.enum(["invalid", "limited", "saved"]);

type WishResult =
  | { status: "saved" | "preview"; letter: Config["letter"] }
  | { status: "locked"; waitMs: number }
  | { status: "failed" | "limited" | "invalid" };

export async function previewLetter(): Promise<WishResult> {
  if (process.env.NODE_ENV !== "development") return { status: "invalid" };
  return { status: "preview", letter: readConfig().letter };
}

export async function sendWish(input: unknown): Promise<WishResult> {
  const parsed = submission.safeParse(input);
  if (!parsed.success) return { status: "invalid" };
  const { card, id, text } = parsed.data;
  try {
    const { countdown, letter } = readConfig();
    if (!countdown?.wish) return { status: "invalid" };
    if (preview) return { status: "preview", letter };
    const args = { p_slug: card, p_request: id, p_message: text };
    const { data, error } = await wishClient().rpc("save_dev_wish", args);
    if (error) {
      console.error("Wish storage failed", error.code);
      return { status: "failed" };
    }
    const status = result.parse(data);
    if (status !== "saved") return { status };
    const waitMs = letterWaitMs();
    if (waitMs > 0) return { status: "locked", waitMs };
    return { status, letter };
  } catch {
    console.error("Wish submission failed");
    return { status: "failed" };
  }
}

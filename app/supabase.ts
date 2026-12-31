import "server-only";
import { createClient } from "@supabase/supabase-js";
import { readFile, readdir } from "node:fs/promises";
import { cardId, schema, type CardData } from "./config";

const url = process.env.SUPABASE_URL;
const key = process.env.SUPABASE_SECRET_KEY;
export const local = !url && !key;
export const devPhotos =
  process.env.NODE_ENV === "development" &&
  local &&
  process.env.DEV_CARD_PHOTOS === "true";
export const devWishes =
  process.env.NODE_ENV === "development" &&
  local &&
  process.env.DEV_WISH_STORAGE === "true";

export function wishClient() {
  if (!devWishes) throw Error("Development storage disabled");
  return client(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  );
}

export function supabase() {
  return client(url, key);
}

function client(url?: string, key?: string) {
  if (!url || !key) throw Error("Both Supabase variables are required");
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: {
      fetch: (input, init) => fetch(input, { ...init, cache: "no-store" }),
    },
  });
}
export async function readConfig() {
  const slug = cardId.value;
  if (local)
    return schema.parse(
      JSON.parse(await readFile("cards/" + slug + ".json", "utf8")),
    );
  const { data, error } = await supabase()
    .from("greeting_cards")
    .select("config")
    .eq("slug", slug)
    .eq("published", true)
    .single();
  if (error) throw error;
  return schema.parse(data.config);
}
async function photos() {
  const format = /\.(avif|webp|png|jpe?g|gif)$/i;
  const entries: { name: string; url: string }[] = [];
  if (devPhotos) {
    for (const name of await readdir(".dev-photos"))
      if (/^\d{2}\.png$/i.test(name))
        entries.push({ name, url: "/dev-photos/" + name });
  } else if (local) {
    for (const name of await readdir("public/photos"))
      if (format.test(name))
        entries.push({ name, url: "/photos/" + encodeURIComponent(name) });
  } else {
    const bucket = supabase().storage.from("greeting-media");
    const prefix = cardId.value + "/photos";
    // Sign each page as a batch. Signing one URL per photo adds a round trip per image.
    const size = 100;
    for (let offset = 0; ; offset += size) {
      const { data, error } = await bucket.list(prefix, {
        limit: size,
        offset,
        sortBy: { column: "name", order: "asc" },
      });
      if (error) throw error;
      const paths = data
        .filter((file) => file.id && format.test(file.name))
        .map((file) => prefix + "/" + file.name);
      if (paths.length) {
        const signed = await bucket.createSignedUrls(paths, 7200);
        if (signed.error) throw signed.error;
        for (const file of signed.data) {
          if (file.error || !file.signedUrl || !file.path) continue;
          entries.push({
            name: file.path.slice(prefix.length + 1),
            url: file.signedUrl,
          });
        }
      }
      if (data.length < size) break;
    }
  }
  return entries.sort((a, b) =>
    a.name.localeCompare(b.name, "en", { numeric: true }),
  );
}
function title(name: string) {
  return name.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " ");
}
export async function loadCard(): Promise<CardData> {
  // Keep the letter out of the initial page and client props.
  const { letter: _letter, ...config } = await readConfig();
  const images = config.memories ? await photos() : [];
  if (
    !images.length &&
    !config.relationship &&
    !config.loveNotes &&
    !config.countdown
  )
    throw Error("No visible sections");
  return {
    id: cardId.value,
    config,
    preview: local && !devWishes,
    photos: images.map(({ url, name }) => ({
      image: url,
      caption:
        config.memories?.captions?.[name] ??
        (devPhotos ? "Memory " + title(name) : title(name)),
    })),
  };
}

import "server-only";
import { createClient } from "@supabase/supabase-js";
import anniversary from "../cards/anniversary.json";
import { cardId, schema, type CardData, type Photo } from "./config";

const url =
  process.env.SUPABASE_URL?.trim() ||
  process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
const publishable =
  process.env.SUPABASE_PUBLISHABLE_KEY?.trim() ||
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim();
const secret = process.env.SUPABASE_SECRET_KEY?.trim();
const development = process.env.NODE_ENV === "development";
export const devPhotos = development && process.env.DEV_CARD_PHOTOS === "true";
export const preview = development && process.env.DEV_WISH_STORAGE !== "true";

function client(key: string | undefined) {
  if (!url || !key) throw new Error("Missing Supabase URL or API key");
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: {
      fetch: (input, init) =>
        fetch(input, {
          ...init,
          cache: "no-store",
          signal: AbortSignal.timeout(8000),
        }),
    },
  });
}

export function wishClient() {
  return client(publishable || secret);
}

export function readConfig() {
  return schema.parse(anniversary);
}

async function photos(captions: Record<string, string>): Promise<Photo[]> {
  // Only sign the eight files chosen for this card, never the entire private bucket.
  const names = Object.keys(captions)
    .filter((name) => /^\d{2}\.png$/i.test(name))
    .sort();
  if (devPhotos)
    return names.map((name) => ({
      image: "/dev-photos/" + name,
      caption: captions[name],
    }));
  if (development && !url) {
    return Object.keys(captions)
      .filter((name) => /^\d+\.jpg$/i.test(name))
      .map((name) => ({ image: "/photos/" + name, caption: captions[name] }));
  }
  if (!names.length) return [];
  try {
    const { data, error } = await client(secret || publishable)
      .storage.from("gc-card-image-bucket")
      .createSignedUrls(names, 7200);
    if (error) {
      console.error("Photo signing failed", error.status);
      return [];
    }
    const signed = new Map(
      data
        .filter((file) => !file.error && file.signedUrl)
        .map((file) => [file.path, file.signedUrl]),
    );
    if (signed.size !== names.length)
      console.warn(
        "Supabase photos unavailable. Check bucket paths and signing permissions.",
        { available: signed.size, expected: names.length },
      );
    return names.flatMap((name) => {
      const image = signed.get(name);
      return image ? [{ image, caption: captions[name] }] : [];
    });
  } catch (error) {
    console.error("Could not load private photos", {
      urlConfigured: Boolean(url),
      keyConfigured: Boolean(secret || publishable),
      type: error instanceof Error ? error.name : "Unknown",
    });
    return [];
  }
}

export async function loadCard(): Promise<CardData> {
  // Keep the letter out of the initial page and client props.
  const { letter: _letter, ...config } = readConfig();
  return {
    id: cardId.value,
    config,
    preview,
    photos: await photos(config.memories?.captions ?? {}),
  };
}

export async function musicUrl() {
  // The supplied link is temporary. Prefer a fresh signature when a server key is available.
  if (development && !secret && process.env.DEV_MUSIC_URL) {
    const link = new URL(process.env.DEV_MUSIC_URL);
    if (
      url &&
      link.origin === new URL(url).origin &&
      link.pathname ===
        "/storage/v1/object/sign/gc-card-image-bucket/Tum%20Se.mp3"
    )
      return link.href;
  }
  const { data, error } = await client(secret || publishable)
    .storage.from("gc-card-image-bucket")
    .createSignedUrl("Tum Se.mp3", 7200);
  if (error) throw error;
  return data.signedUrl;
}

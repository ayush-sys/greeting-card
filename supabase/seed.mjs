import { createClient } from "@supabase/supabase-js";
import { readFile } from "node:fs/promises";
const { SUPABASE_URL: url, SUPABASE_SECRET_KEY: key } = process.env;
if (!url || !key)
  throw Error("Set SUPABASE_URL and SUPABASE_SECRET_KEY in .env.local");
const db = createClient(url, key, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const bucket = "greeting-media";
const { data: buckets, error } = await db.storage.listBuckets();
if (error) throw error;
const existing = buckets.find((b) => b.name === bucket);
if (existing?.public)
  throw Error(
    "Set greeting-media to private in Supabase Storage before continuing.",
  );
if (!existing) {
  const { error } = await db.storage.createBucket(bucket, {
    public: false,
    allowedMimeTypes: [
      "image/jpeg",
      "image/png",
      "image/webp",
      "image/avif",
      "image/gif",
    ],
  });
  if (error) throw error;
}
{
  const slug = "anniversary";
  const config = JSON.parse(await readFile("cards/" + slug + ".json", "utf8"));
  const { error, data } = await db
    .from("greeting_cards")
    .upsert(
      { slug, config, published: true },
      { onConflict: "slug", ignoreDuplicates: true },
    )
    .select("slug");
  if (error) throw error;
  if (!data.length) {
    console.log("Left existing card unchanged:", slug);
  } else {
    for (const name of ["0.jpg", "1.jpg", "2.jpg"]) {
      const { error } = await db.storage
        .from(bucket)
        .upload(
          slug + "/photos/" + name,
          await readFile("public/photos/" + name),
          { contentType: "image/jpeg", upsert: false },
        );
      if (error && Number(error.statusCode) !== 409) throw error;
    }
    console.log("Created sample card:", slug);
  }
}

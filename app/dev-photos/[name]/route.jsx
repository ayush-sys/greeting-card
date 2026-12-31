import { readFile } from "node:fs/promises";
import { devPhotos } from "../../supabase";

export async function GET(_, { params }) {
  const { name } = await params;
  if (!devPhotos || !/^\d{2}\.png$/i.test(name))
    return new Response(null, { status: 404 });

  try {
    const image = await readFile(".dev-photos/" + name);
    return new Response(image, {
      headers: {
        "Content-Type": "image/png",
        "Cache-Control": "private, max-age=300",
      },
    });
  } catch (error) {
    if (error.code === "ENOENT") return new Response(null, { status: 404 });
    throw error;
  }
}

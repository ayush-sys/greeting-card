import { musicUrl } from "../supabase";

export async function GET() {
  const headers = { "Cache-Control": "private, no-store" };
  try {
    // Redirect so the browser can stream and seek directly from Storage.
    return new Response(null, {
      status: 307,
      headers: { ...headers, Location: await musicUrl() },
    });
  } catch {
    console.error(
      "Music unavailable. Check Supabase storage permissions and track path.",
    );
    return new Response(null, { status: 503, headers });
  }
}

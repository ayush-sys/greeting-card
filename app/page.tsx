import Card from "./Card";
import { loadCard } from "./supabase";
import { ZodError } from "zod";

export const dynamic = "force-dynamic";

function cardDiagnostic(error: unknown) {
  if (error instanceof ZodError) {
    return {
      source: "cards/anniversary.json",
      issues: error.issues.map(({ path, code }) => ({
        field: path.join("."),
        code,
      })),
    };
  }
  // Supabase can throw plain objects. Keep provider payloads and signed URLs out of logs.
  const detail = error && typeof error === "object" ? error : {};
  return {
    source: "loadCard",
    type: error instanceof Error ? error.name : typeof error,
    code:
      "code" in detail &&
      typeof detail.code === "string" &&
      /^[A-Z0-9_]{1,32}$/.test(detail.code)
        ? detail.code
        : undefined,
    status:
      "status" in detail && typeof detail.status === "number"
        ? detail.status
        : undefined,
  };
}

export default async function Page() {
  try {
    return <Card data={await loadCard()} />;
  } catch (error) {
    console.error("Greeting unavailable", cardDiagnostic(error));
    return (
      <main className="cover">
        <p>This card is unavailable. Check the link or try again later.</p>
      </main>
    );
  }
}

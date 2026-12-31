import Card from "./Card";
import { loadCard } from "./supabase";
export const dynamic = "force-dynamic";
export default async function Page() {
  try {
    return <Card data={await loadCard()} />;
  } catch (error) {
    console.error(
      "Greeting unavailable",
      error instanceof Error ? error.name : "Unknown error",
    );
    return (
      <main className="cover">
        <p>This card is unavailable. Check the link or try again later.</p>
      </main>
    );
  }
}

import "@fontsource-variable/cormorant-garamond";
import "@fontsource-variable/cormorant-garamond/wght-italic.css";
import "@fontsource-variable/nunito";
import "@fontsource-variable/dancing-script";
import "./globals.css";
import anniversary from "../cards/anniversary.json";

export const metadata = {
  title: anniversary.hero.title,
  description: "A little anniversary letter for you.",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}

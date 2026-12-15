import "./globals.css";
import { TooltipProvider } from "@/components/ui/tooltip";

export const metadata = {
  title: "IGCSM CRM",
  description: "Customer relationship management workspace",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `try { if (localStorage.getItem("igcsm-theme") === "dark") document.documentElement.classList.add("dark"); } catch {}`,
          }}
        />
      </head>
      <body><TooltipProvider>{children}</TooltipProvider></body>
    </html>
  );
}

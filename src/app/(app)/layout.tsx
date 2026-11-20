import { CommandPaletteProvider } from "@/components/shell/command-palette";
import { Nav } from "@/components/shell/nav";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <CommandPaletteProvider>
      <div className="flex min-h-dvh">
        <main className="min-w-0 flex-1">{children}</main>
        <Nav />
      </div>
    </CommandPaletteProvider>
  );
}

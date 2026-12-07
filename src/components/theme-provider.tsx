"use client";

import * as React from "react";
import { usePathname } from "next/navigation";
import { ThemeProvider as NextThemesProvider } from "next-themes";

// Public marketing pages are designed for light mode only.
const LIGHT_ONLY = new Set(["/", "/get-started"]);

export function ThemeProvider({
  children,
  ...props
}: React.ComponentProps<typeof NextThemesProvider>) {
  const pathname = usePathname();
  return (
    <NextThemesProvider {...props} forcedTheme={LIGHT_ONLY.has(pathname) ? "light" : props.forcedTheme}>
      {children}
    </NextThemesProvider>
  );
}

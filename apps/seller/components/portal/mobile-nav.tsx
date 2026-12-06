"use client";

import { useState } from "react";
import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { Menu, ShieldCheck } from "lucide-react";
import { Button } from "@warraunty/core/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetTitle,
  SheetTrigger,
} from "@warraunty/core/ui/sheet";
import { SidebarNav } from "./sidebar";

/**
 * Below md the sidebar rail is hidden, so the same nav rows live in a sheet
 * behind one menu button — the small-screen rule: everything in reading order,
 * links collapsed into a single control.
 */
export function MobileNav() {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();

  // A tap that navigates should also close the sheet.
  useEffect(() => setOpen(false), [pathname]);

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button variant="ghost" size="icon" className="md:hidden" aria-label="Open menu">
          <Menu className="size-[18px]" aria-hidden />
        </Button>
      </SheetTrigger>
      <SheetContent side="left" className="w-64 bg-sidebar p-0">
        <div className="flex h-16 items-center gap-2.5 border-b border-sidebar-border px-4">
          <ShieldCheck className="size-5 shrink-0 text-primary" aria-hidden />
          <SheetTitle className="text-[17px] font-medium text-sidebar-foreground">
            WarAunty
          </SheetTitle>
        </div>
        <SheetDescription className="sr-only">Portal navigation</SheetDescription>
        <SidebarNav onNavigate={() => setOpen(false)} />
      </SheetContent>
    </Sheet>
  );
}

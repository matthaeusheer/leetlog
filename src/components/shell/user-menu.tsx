"use client";

import { House, LogOut } from "lucide-react";
import Link from "next/link";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export function UserMenu({ email }: { email: string }) {
  const initial = email.slice(0, 1).toUpperCase();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        className="flex h-8 min-w-0 items-center gap-2 rounded-control px-2 text-13 text-gray-11 hover:bg-gray-4 hover:text-gray-12"
        aria-label="Account"
      >
        <span className="flex size-4 shrink-0 items-center justify-center rounded-full bg-gray-6 font-medium text-12 text-gray-12">
          {initial}
        </span>
        <span className="hidden truncate lg:inline">{email}</span>
      </DropdownMenuTrigger>
      <DropdownMenuContent side="top" align="start">
        <DropdownMenuLabel>{email}</DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link href="/home">
            <House strokeWidth={1.5} />
            Home page
          </Link>
        </DropdownMenuItem>
        <form action="/auth/signout" method="post">
          <DropdownMenuItem asChild>
            <button type="submit" className="w-full">
              <LogOut strokeWidth={1.5} />
              Sign out
            </button>
          </DropdownMenuItem>
        </form>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

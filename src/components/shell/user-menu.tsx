"use client";

import { House, LogOut } from "lucide-react";
import Link from "next/link";
import { useRef } from "react";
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
  // The form lives outside the menu: the menu unmounts its content on select,
  // which would cancel a submit triggered from inside it.
  const signOutForm = useRef<HTMLFormElement>(null);
  return (
    <>
      <form ref={signOutForm} action="/auth/signout" method="post" hidden />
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
          <DropdownMenuItem onSelect={() => signOutForm.current?.requestSubmit()}>
            <LogOut strokeWidth={1.5} />
            Sign out
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </>
  );
}

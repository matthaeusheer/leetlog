"use client";

import { CreditCard, House, LogOut } from "lucide-react";
import Link from "next/link";
import { useRef, useState } from "react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

/**
 * The account's profile picture, or its initial when there is none or it
 * fails to load. A plain <img> without a referrer: Google's avatar host can
 * refuse referred requests, and a 16px image gains nothing from next/image.
 */
function Avatar({ email, src }: { email: string; src?: string }) {
  const [failed, setFailed] = useState(false);
  if (src && !failed)
    return (
      // biome-ignore lint/performance/noImgElement: see the comment above
      <img
        src={src}
        alt=""
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className="size-4 shrink-0 rounded-full bg-gray-6 object-cover"
      />
    );
  return (
    <span className="flex size-4 shrink-0 items-center justify-center rounded-full bg-gray-6 font-medium text-12 text-gray-12">
      {email.slice(0, 1).toUpperCase()}
    </span>
  );
}

export function UserMenu({ email, avatarUrl }: { email: string; avatarUrl?: string }) {
  // The form lives outside the menu: the menu unmounts its content on select,
  // which would cancel a submit triggered from inside it.
  const signOutForm = useRef<HTMLFormElement>(null);
  return (
    <>
      <form ref={signOutForm} action="/auth/signout" method="post" hidden />
      <DropdownMenu>
        <DropdownMenuTrigger className="flex h-8 min-w-0 items-center gap-2 rounded-control px-2 text-13 text-gray-11 hover:bg-gray-4 hover:text-gray-12">
          <Avatar key={avatarUrl} email={email} src={avatarUrl} />
          <span className="truncate max-lg:sr-only">
            <span className="sr-only">Account: </span>
            {email}
          </span>
        </DropdownMenuTrigger>
        <DropdownMenuContent side="top" align="start">
          <DropdownMenuLabel>{email}</DropdownMenuLabel>
          <DropdownMenuSeparator />
          <DropdownMenuItem asChild>
            <Link href="/account">
              <CreditCard strokeWidth={1.5} />
              Account
            </Link>
          </DropdownMenuItem>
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

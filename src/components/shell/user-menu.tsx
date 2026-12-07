"use client";

import { CreditCard, House, LogOut, Settings } from "lucide-react";
import Link from "next/link";
import { useRef } from "react";
import { Avatar } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/cn";

const ITEM = "h-10 gap-3 px-3 text-15 [&_svg]:size-5";

export function UserMenu({
  userId,
  displayName,
  email,
  avatarUrl,
  labelled = false,
}: {
  userId: string;
  displayName: string;
  email: string;
  avatarUrl?: string;
  /**
   * The phone drawer's variant: full width, the name shown at every size, and a gear that opens
   * Settings in one tap.
   */
  labelled?: boolean;
}) {
  // The form lives outside the menu: the menu unmounts its content on select,
  // which would cancel a submit triggered from inside it.
  const logOutForm = useRef<HTMLFormElement>(null);
  const menu = (
    <DropdownMenu>
      <DropdownMenuTrigger
        className={cn(
          "flex h-10 min-w-0 items-center gap-3 rounded-control px-2 font-medium text-15 rail-wide:flex-1 rail-wide:justify-start text-fg-muted hover:bg-element-hover hover:text-fg",
          labelled && "flex-1 px-3",
        )}
      >
        <Avatar
          key={avatarUrl}
          seed={userId}
          name={displayName}
          src={avatarUrl}
          className="size-6 text-13"
        />
        <span className={labelled ? "truncate" : "truncate rail-narrow:sr-only"}>
          <span className="sr-only">Account: </span>
          {displayName}
        </span>
      </DropdownMenuTrigger>
      <DropdownMenuContent side="top" align="start" className="min-w-popover p-2">
        <DropdownMenuLabel className="flex flex-col px-3 py-2">
          <span className="font-medium text-15 text-fg">{displayName}</span>
          <span className="truncate text-13 text-fg-muted">{email}</span>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild className={ITEM}>
          <Link href="/settings">
            <Settings strokeWidth={1.5} />
            Settings
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild className={ITEM}>
          <Link href="/account">
            <CreditCard strokeWidth={1.5} />
            Account
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild className={ITEM}>
          <Link href="/home">
            <House strokeWidth={1.5} />
            Home page
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem className={ITEM} onSelect={() => logOutForm.current?.requestSubmit()}>
          <LogOut strokeWidth={1.5} />
          Log out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
  return (
    <>
      <form ref={logOutForm} action="/auth/signout" method="post" hidden />
      {labelled ? (
        <div className="flex items-center gap-1">
          {menu}
          <Link
            href="/settings"
            aria-label="Settings"
            className="flex size-tap shrink-0 items-center justify-center rounded-control text-fg-muted transition-colors duration-150 ease-out hover:bg-element-hover hover:text-fg"
          >
            <Settings className="size-5" strokeWidth={1.5} />
          </Link>
        </div>
      ) : (
        menu
      )}
    </>
  );
}

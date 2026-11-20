import type { Metadata } from "next";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Sign in" };

const ERRORS: Record<string, string> = {
  not_allowed: "This account is not on the allowlist.",
  exchange_failed: "Sign-in failed. Try again.",
  missing_code: "Sign-in was interrupted. Try again.",
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; next?: string }>;
}) {
  const { error, next } = await searchParams;
  return (
    <main className="flex min-h-dvh flex-col justify-center px-4">
      <div className="mx-auto flex w-full max-w-popover flex-col gap-6">
        <div className="flex flex-col gap-1">
          <h1 className="font-semibold text-20 tracking-tight">Sign in to LeetLog</h1>
          <p className="text-13 text-gray-11">Problems, templates and patterns in one place.</p>
        </div>
        {error ? (
          <p role="alert" className="rounded-control bg-red-bg px-3 py-2 text-13 text-red-fg">
            {ERRORS[error] ?? "Something went wrong."}
          </p>
        ) : null}
        <LoginForm next={next} devLogin={process.env.NEXT_PUBLIC_DEV_LOGIN === "true"} />
      </div>
    </main>
  );
}

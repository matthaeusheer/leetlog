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
        <h1 className="font-semibold text-20 tracking-tight">LeetLog</h1>
        {error ? (
          <p
            role="alert"
            className="rounded-control bg-danger-subtle px-3 py-2 text-13 text-danger"
          >
            {ERRORS[error] ?? "Something went wrong."}
          </p>
        ) : null}
        <LoginForm next={next} devLogin={process.env.NEXT_PUBLIC_DEV_LOGIN === "true"} />
      </div>
    </main>
  );
}

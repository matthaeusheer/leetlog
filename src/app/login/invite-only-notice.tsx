/** The "not invited yet" card (`not_allowed`): the same for the Google callback and Email code. */
export function InviteOnlyNotice() {
  return (
    <output className="flex flex-col gap-1 rounded-card border border-gray-6 bg-gray-2 p-4">
      <p className="font-medium text-14 text-gray-12">This site is invite-only</p>
      <p className="text-13 text-gray-11">
        Your account isn't on the invite list. Email{" "}
        <a
          href="mailto:support@leetlog.dev"
          className="text-accent-text underline underline-offset-2"
        >
          support@leetlog.dev
        </a>{" "}
        to request access.
      </p>
    </output>
  );
}

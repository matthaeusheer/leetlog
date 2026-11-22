-- neetcode150_numbers() (20261211) is an immutable, read-only list. Like every other
-- public function it is not callable by anon/public; signed-in users get execute
-- because dashboard_stats (security invoker) calls it.
revoke execute on function public.neetcode150_numbers() from public, anon;
grant execute on function public.neetcode150_numbers() to authenticated;

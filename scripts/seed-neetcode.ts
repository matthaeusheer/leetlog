/**
 * Opt-in: adds the NeetCode 150 catalog as problems (no attempts), so the
 * add-row typeahead knows every name and the dashboard shows coverage against
 * all 150. The tracker still lists only problems you've attempted.
 *
 *   pnpm seed:neetcode [--user you@example.com]
 */
import { NEETCODE_150, neetcodeUrl } from "../src/lib/knowledge/neetcode150";
import { adminClient, describeTarget, resolveUser } from "./lib";

const supabase = adminClient();
const user = await resolveUser(supabase);
console.log(`Seeding NeetCode 150 for ${user.email} (${describeTarget()})…`);

const [{ data: topics, error: topicsError }, { data: problems, error: problemsError }] =
  await Promise.all([
    supabase.from("topics").select("id, name").eq("user_id", user.id),
    supabase
      .from("problems")
      .select("id, name, leetcode_number, topic_id, difficulty, url")
      .eq("user_id", user.id),
  ]);
if (topicsError) throw topicsError;
if (problemsError) throw problemsError;
const topicIds = new Map(topics.map((topic) => [topic.name, topic.id]));
const byNumber = new Map(
  problems.filter((p) => p.leetcode_number).map((p) => [p.leetcode_number, p]),
);
const byName = new Map(problems.map((p) => [p.name.toLowerCase(), p]));

let created = 0;
let updated = 0;
for (const [index, entry] of NEETCODE_150.entries()) {
  const existing = byNumber.get(entry.number) ?? byName.get(entry.name.toLowerCase());
  const topicId = topicIds.get(entry.topic) ?? null;
  if (existing) {
    const { error } = await supabase
      .from("problems")
      .update({
        catalog_position: index + 1,
        leetcode_number: entry.number,
        topic_id: existing.topic_id ?? topicId,
        difficulty: existing.difficulty ?? entry.difficulty,
        url: existing.url ?? neetcodeUrl(entry),
      })
      .eq("id", existing.id);
    if (error) throw error;
    updated++;
  } else {
    const { error } = await supabase.from("problems").insert({
      user_id: user.id,
      name: entry.name,
      leetcode_number: entry.number,
      difficulty: entry.difficulty,
      topic_id: topicId,
      url: neetcodeUrl(entry),
      catalog_position: index + 1,
    });
    if (error) throw new Error(`${entry.name}: ${error.message}`);
    created++;
  }
}
console.log(`Done: ${created} added · ${updated} already present (catalog fields filled in).`);

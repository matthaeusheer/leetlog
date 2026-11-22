# LeetLog

A personal log for LeetCode practice: problems you attempt, and the templates and patterns that solve them.

## Practice

**Problem**:
A single LeetCode problem in the user's log, identified by its name or LeetCode number.
_Avoid_: Question, item, entry

**Attempt**:
One sitting at a Problem on a given date, with its time, outcome and reflection. A Problem has one or more Attempts.
_Avoid_: Try, submission, log entry

**Sample Problem**:
The one Problem ("First Sample Problem", Easy, with a single Attempt whose reflection says it is an example) every new user gets at sign-up, so the first dashboard is not empty. Created once by the sign-up trigger; never recreated after the user deletes it. Templates and patterns start empty. It counts toward the Free Problem limit until deleted.
_Avoid_: Starter problem, tutorial problem, onboarding problem

## Plans

**Plan**:
What a user pays for: Free, Pro or Lifetime.
_Avoid_: Tier, subscription (Lifetime is not a subscription)

**Free**:
The Plan without payment, limited to 20 Problems. Attempts, templates and patterns are not limited.

**Pro**:
The monthly paid Plan with no Problem limit.

**Lifetime**:
A one-time payment that gives Pro forever. Buying Lifetime ends any running Pro subscription at once, without refunding the remaining time.

**Problem limit**:
The most Problems a Plan allows. Only Free has one. It only stops new Problems from being created; it never hides or deletes existing ones.
_Avoid_: Item limit, quota

**Lapse**:
A Pro subscription ending, whether cancelled or after payment finally failed, which returns the user to Free. A lapsed user over the Problem limit keeps all their data and can still add Attempts, but cannot add Problems until at or under the limit or upgraded.
_Avoid_: Downgrade, expire

**Refund window**:
The 14 days after a first purchase (first Pro payment or Lifetime) in which a user can ask for their money back. There is no trial; Free serves that purpose.

## Demo

**Demo**:
A read-only visit to the real app, started with "Try the demo", showing the Demo user's log instead of the visitor's own. It needs no account and cannot change any data. Switched on and off with `DEMO_ENABLED`.
_Avoid_: Sandbox, preview, trial (there is no trial; Free serves that purpose)

**Demo user**:
The seeded account the server reads as during a Demo, marked `profiles.is_demo`, on the Lifetime Plan, reset nightly to a believable log with dates relative to today. Visitors never hold its session; only the server does.
_Avoid_: Guest, anonymous user, demo account

## Settings

**Settings**:
The page where a user changes how LeetLog looks and reads for them: Avatar, Username and Progress goal. Separate from the Account page, which holds billing, data export and deletion.
_Avoid_: Preferences, profile page

**Progress goal**:
The set of problems the dashboard's solved count is measured against: NeetCode 150, your logged Problems, or all LeetCode problems. The dashboard always names the goal it is using.
_Avoid_: Denominator, scope, target

**Username**:
A user's short unique handle, shown in the user menu. Defaults to the part of their email before the `@`, made lowercase and URL-safe, with a number appended if taken. Unique ignoring case; changeable.
_Avoid_: Display name, nickname

**Avatar**:
A user's picture, shown in the user menu. Their own upload, else the picture their sign-in provider gave, else a generated one (a gradient with their initial, derived from their Username).
_Avoid_: Profile picture, photo

## Knowledge pages

**Topic**:
One of the user's categories (the 19 NeetCode topics at sign-up, then their own), in a fixed order with a color. The single vocabulary of the app: the Topic badge on a Problem, template or pattern, the Topic filter and the sections on the Templates and Patterns pages all come from the same list. A pattern's free-text `section` is no longer shown.
_Avoid_: Category, tag, section (a section is the page layout for one Topic)

**Topic section**:
The block on the Templates and Patterns pages holding the items of one Topic: header with the Topic's color and the item count, collapsible. An item with several Topics appears in each of their sections, so every badge has a section; items without a Topic are in a last "No topic" section.

**Page search**:
The fuzzy search field of a list page (Tracker, Templates, Patterns, Graph), focused with Cmd/Ctrl+K. It filters what the page already has in the browser. There is no global search.
_Avoid_: Global search, command palette

**Filter bar**:
The row under a list page's title: Page search, then "Field is value" pills (the Topic filter everywhere, more on the Tracker), a Filter menu to add one, Clear and an "N of M" count. One design, used by all four list pages.

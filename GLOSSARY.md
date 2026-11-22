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

## Library

**Library**:
The curated, opt-in catalog of important Templates and Patterns that a user may Adopt into their own knowledge. First-party content, read-only to users, available on every Plan. Never added by default except the one Hash Map Template and Pattern every new user gets.
_Avoid_: Marketplace, store, gallery, import

**Library item**:
One reusable idea in the Library (a Template-shaped or Pattern-shaped entry) with a version and the LeetCode problems it relates to. Not a graph node.
_Avoid_: Library template, preset

**Adoption**:
Copying a Library item into the user's own Templates or Patterns. The copy is the user's, editable and deletable, and remembers its source and version. A newer library version is only shown, never applied.
_Avoid_: Import, install, subscribe, sync

**Unlock**:
The condition for Adopting an item: the user has logged an Attempt on a Problem related to it, or has written a recall answer from memory.
_Avoid_: Gate, paywall

**Why note**:
The short required reason a user gives when Adopting an item, stored on the copy.
_Avoid_: Comment, caption

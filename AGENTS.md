# Architecture rules

- Reserve mobile profile avatar space before actions and use wrapping or stacked profile controls so narrow screens never rely on desktop overlap or hover-only editing.

- Store post pin state on posts, guard changes with an author-only database trigger, and sort pins first only on profiles so the main feed remains chronological.

- Submit and review verification requests through atomic database RPCs; trusted follower counts gate eligibility, only the founder owner can decide, and request approvals award default badges without changing active choices.

- Bind every client video-upload policy to the authenticated user's first path segment; an unscoped permissive policy would override folder-scoped protection.

- Enforce natural image rendering in the shared avatar image component so legacy pixel-effect styles cannot degrade profile pictures across screens.

- Share image-size validation across post, news and collaboration uploads, and use blob previews instead of base64 to avoid copying large files into memory.

- Store collectible badge ownership in `user_badges` and active choices in `user_badge_selections`; the composite foreign key prevents selecting unowned badges.
- Keep legacy verification records compatible and synchronize their awards into collections; centralized `useVerified` resolves the badge across every existing display.
- Store badge visibility in `user_badge_selections.hidden` and apply it in centralized resolution so hiding never revokes ownership or restores a legacy badge.
- Award anniversary badges through an app-owned auth lifecycle trigger and restrict manual awards to the authenticated founder with an owner role; clients never confer ownership.
- Apply the single Minecraft theme, named bezo classic, before rendering; mount date-gated celebration decorations once at the app root with global semantic CSS tokens.
- Enforce exclusive collectible recipients in database constraints and revoke badges through a founder-only atomic RPC that also removes matching legacy verification, preventing fallback resurrection.
- Username sign-in ignores surrounding whitespace and capitalization, escapes search wildcards, and rejects ambiguous matches; missing usernames are expected lookup results, not function failures.
- Store post attachments in the public `post-files` bucket (5 GB limit, any file type) through single-request uploads (the same path as post videos) into the author's own folder; render only files under the author's folder and warn before installers or programs.
- Play the yearly recap animation from the app root once per visit, every year from December 29 to January 30 (getRecapSeasonYear); there is no recap button, and the full recap page stays reachable from the animation.

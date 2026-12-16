// Rule ids that have been renamed: old id -> { to: the new id, since: the release that renamed it }. A rename keeps
// working for anything written with the old id: a tellsweep-ok waiver, a .tellsweeprc.json level, a baseline
// fingerprint and --explain all read it as the new id, and the config schema lists it as deprecated. The old id stays
// here for at least three minor releases and is never given to another rule. docs/stability.md has the whole policy.
// Empty so far: no rule has been renamed.
export const RENAMED = {};

/* the id a rule has now, for one that may be an old name */
export const currentId = (id) => (Object.hasOwn(RENAMED, id) ? RENAMED[id].to : id);
/* the old ids of a rule, newest rename first */
export const formerIds = (id) => Object.keys(RENAMED).filter((k) => RENAMED[k].to === id).reverse();

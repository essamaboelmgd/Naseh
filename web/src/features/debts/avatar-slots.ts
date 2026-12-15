const AVATAR_COLORS = 5;

/** Colours go out in the order people were added, so each person keeps theirs. */
export function avatarSlots(people: readonly { id: string; createdAt: string }[]) {
  const ordered = [...people].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  return new Map(ordered.map((person, index) => [person.id, index % AVATAR_COLORS]));
}

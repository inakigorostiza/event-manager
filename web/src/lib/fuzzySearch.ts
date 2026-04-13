import Fuse from 'fuse.js';

export function createEventSearch(events: any[]) {
  return new Fuse(events, {
    keys: ['name', 'description'],
    threshold: 0.4,
    includeScore: true,
  });
}

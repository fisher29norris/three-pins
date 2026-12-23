// Links store a hole by its place in this list, so only ever add to the end.
import oldOak from './old-oak.js';
import lanternIsland from './lantern-island.js';
import redleafRiver from './redleaf-river.js';
import saltWind from './salt-wind.js';
import copperCanyon from './copper-canyon.js';
import snowline from './snowline.js';

export const HOLES = [oldOak, lanternIsland, redleafRiver, saltWind, copperCanyon, snowline];
/** A round is one of each: an opener, a par 3 and a par 5. */
export const roleOf = (def) => def.role || 'open';

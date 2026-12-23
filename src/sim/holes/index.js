// Links store a hole by its place in this list, so only ever add to the end.
import oldOak from './old-oak.js';
import lanternIsland from './lantern-island.js';
import redleafRiver from './redleaf-river.js';
import saltWind from './salt-wind.js';
import copperCanyon from './copper-canyon.js';
import snowline from './snowline.js';
import stormkeep from './stormkeep.js';
import northernLight from './northern-light.js';
import sunkenTemple from './sunken-temple.js';
import emberCrater from './ember-crater.js';
import millwater from './millwater.js';
import giantsHollow from './giants-hollow.js';
import cloudNine from './cloud-nine.js';
import vintnersBend from './vintners-bend.js';
import castawayCove from './castaway-cove.js';
import whiteQuarry from './white-quarry.js';
import organPipes from './organ-pipes.js';
import harborLights from './harbor-lights.js';

export const HOLES = [oldOak, lanternIsland, redleafRiver, saltWind, copperCanyon, snowline, stormkeep, northernLight, sunkenTemple, emberCrater, millwater, giantsHollow, cloudNine, vintnersBend, castawayCove, whiteQuarry, organPipes, harborLights];
/** A round is one of each: an opener, a par 3 and a par 5. */
export const roleOf = (def) => def.role || 'open';

// The one thing you remember about each hole. Scenery only: no ball can reach it, or it stands where a real obstacle does.
const BUILD = {};
export function landmark(course, h, uniforms, look) { const f = BUILD[course.def.id]; return f ? f(course, h, uniforms, look) : null; }

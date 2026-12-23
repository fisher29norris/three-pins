// The golf ball. Drawn as a disc that always faces the screen squarely and is shaded like a sphere, so it is a
// perfect circle wherever it is in the picture. A solid ball bulges towards the corners and shows its flat sides up close.
import * as THREE from 'three';

/** Smallest radius on screen, in points. Every ball is at least this big however far away it is. */
export const ballPoints = (H) => Math.min(7, Math.max(5.2, H * 0.007));
const EDGE = 1.15; // outline, in points

export function buildBall(R, { color = '#ffffff', edge = '#17352b', stripe = true } = {}) {
  const u = { uR: { value: R }, uEdge: { value: 0.2 }, uC: { value: new THREE.Color(color) }, uE: { value: new THREE.Color(edge) }, uS: { value: new THREE.Color('#f0583a') }, uBand: { value: stripe ? 1 : 0 } };
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: u, transparent: true, toneMapped: false,
    vertexShader: `uniform float uR; uniform float uEdge; varying vec2 vQ; varying mat3 vSpin; void main(){
      float s = length(modelMatrix[0].xyz), r = uR * s; vQ = position.xy * (1.12 + uEdge); vSpin = mat3(modelMatrix) / s;
      vec4 c = viewMatrix * vec4(modelMatrix[3].xyz, 1.); vec4 p = projectionMatrix * vec4(c.xy + vQ * r, c.z, 1.);
      // Sort by the front of the ball, so the turf it sits on never slices the edge off.
      vec4 f = projectionMatrix * vec4(c.xy, c.z + min(r * 1.3, -c.z * .5), 1.); p.z = f.z / f.w * p.w; gl_Position = p; }`,
    fragmentShader: `uniform float uEdge; uniform vec3 uC; uniform vec3 uE; uniform vec3 uS; uniform float uBand; varying vec2 vQ; varying mat3 vSpin; void main(){
      float r = length(vQ), aa = max(fwidth(vQ.x), fwidth(vQ.y)) * .75, a = 1. - smoothstep(1. + uEdge - aa, 1. + uEdge + aa, r); if (a < .01) discard;
      vec3 v = vec3(vQ, sqrt(max(0., 1. - min(r * r, 1.)))), n = v * mat3(viewMatrix), o = n * vSpin; // on screen, in the world, on the ball
      float band = (1. - smoothstep(.1 - aa * .7, .1 + aa * .7, abs(o.z))) * uBand;
      vec3 col = mix(uC, uS, band) * mix(.74, 1., smoothstep(-.95, .35, n.y));
      gl_FragColor = vec4(mix(col, uE, smoothstep(1. - aa, 1. + aa, r)), a);
      #include <colorspace_fragment>
    }` }));
  mesh.frustumCulled = false; mesh.renderOrder = 9; // over its own trail
  return { mesh, color: u.uC.value, stripe: u.uS.value,
    /** Radius on screen in points; keeps the outline the same width at any size. */
    size(points) { u.uEdge.value = EDGE / points; } };
}

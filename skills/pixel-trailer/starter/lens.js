// The film look. Each block reads one or two of the lens settings listed in engine.js.
export const SHADER = {
  vertex: `
attribute vec2 position;
varying vec2 v;
void main() { v = position * .5 + .5; v.y = 1. - v.y; gl_Position = vec4(position, 0, 1); }`,

  fragment: `
precision highp float;
varying vec2 v;
uniform sampler2D worldLayer, typeLayer, lightLayer;
uniform float time, zoom, shake, haze, grain, vignette, aberration, flash, glitch, bars, rays, halftone, dark;
uniform vec2 center, rayFrom;

float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
vec3 both(vec2 u) { vec4 words = texture2D(typeLayer, u); return texture2D(worldLayer, u).rgb * (1. - words.a) + words.rgb; }

void main() {
  float frame = floor(time * 24.);

  // Camera: shake, turn, zoom
  vec2 jolt = vec2(noise(vec2(time * 23., 1.)) - .5, noise(vec2(time * 21., 7.)) - .5) * shake * .03;
  float turn = (noise(vec2(time * 17., 3.)) - .5) * shake * .018;
  vec2 u = v - .5;
  u.x *= 1.7778;
  u = mat2(cos(turn), -sin(turn), sin(turn), cos(turn)) * u;
  u.x /= 1.7778;
  u = (u + .5 - center) / zoom + center + jolt / zoom;

  // Heat ripple, and rows that slip sideways
  u += vec2(noise(u * vec2(9., 26.) + vec2(0., time * 3.)) - .5, noise(u * vec2(12., 30.) + vec2(5., time * 2.6)) - .5) * haze * .006;
  float row = floor(v.y * 34.);
  if (hash(vec2(row, frame)) < glitch * .28) u.x += (hash(vec2(row + 9., frame)) - .5) * .14 * glitch;

  // Colours part towards the edges
  vec2 d = (v - .5) * aberration * .0042;
  vec3 k = vec3(both(u + d).r, both(u).g, both(u - d).b);

  // Bloom and rays, held back under the words so they stay readable
  float clear = 1. - .92 * texture2D(typeLayer, u).a;
  vec3 bloom = vec3(0.);
  for (int i = 0; i < 20; i++) {
    float f = float(i), a = f * 2.4, r = sqrt(f + .5) * .0085;
    vec3 q = texture2D(lightLayer, u + vec2(cos(a), sin(a) * 1.78) * r).rgb;
    bloom += q * q;
  }
  k += bloom / 20. * .36 * clear;
  if (rays > 0.) {
    vec2 q = u, stride = (rayFrom - u) / 26.;
    float fade = 1.;
    vec3 sum = vec3(0.);
    for (int i = 0; i < 26; i++) { q += stride; sum += max(texture2D(lightLayer, q).rgb - vec3(.62), 0.) * fade; fade *= .95; }
    k += sum / 26. * rays * 1.3 * clear;
  }

  if (halftone > 0.) {
    vec2 cell = mat2(.866, -.5, .5, .866) * (v * vec2(1920., 1080.)) / 11.;
    float dot_ = length(fract(cell) - .5) - .378 * (1. - dot(k, vec3(.3, .59, .11)));
    k *= mix(1., smoothstep(0., .12, dot_) * .35 + .65, halftone);
  }
  k *= 1. - vignette * .75 * smoothstep(.35, 1.05, length((v - .5) * vec2(1.25, 1.05)) * 1.35);

  // Film: grain, scratches, a little flicker
  vec2 p = floor(gl_FragCoord.xy);
  float fine = hash(p + mod(frame, 97.) * vec2(37., 17.)) - .5, coarse = noise(p * .42 + mod(frame, 89.) * vec2(53., 29.)) - .5;
  k += (fine * .6 + coarse) * grain * (1.15 - .6 * dot(k, vec3(.33)));
  float scratch = step(.9985, hash(vec2(floor(v.x * 700.), frame))) * step(.25, hash(vec2(frame, 3.)));
  k += scratch * grain * .9 * noise(vec2(v.y * 8., frame));
  k *= 1. + .035 * (hash(vec2(frame, 1.)) - .5);

  k = mix(k, vec3(1., .97, .9), flash) * (1. - dark);
  float bar = .128 * bars;
  if (v.y < bar || v.y > 1. - bar) k = vec3(0.);
  gl_FragColor = vec4(k, 1.);
}`,
}

/** 3D simplex noise (Ashima Arts / Ian McEwan, MIT). */
const simplexNoise = /* glsl */ `
vec3 mod289(vec3 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec4 mod289(vec4 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec4 permute(vec4 x) { return mod289(((x * 34.0) + 10.0) * x); }
vec4 taylorInvSqrt(vec4 r) { return 1.79284291400159 - 0.85373472095314 * r; }

float snoise(vec3 v) {
  const vec2 C = vec2(1.0 / 6.0, 1.0 / 3.0);
  const vec4 D = vec4(0.0, 0.5, 1.0, 2.0);
  vec3 i = floor(v + dot(v, C.yyy));
  vec3 x0 = v - i + dot(i, C.xxx);
  vec3 g = step(x0.yzx, x0.xyz);
  vec3 l = 1.0 - g;
  vec3 i1 = min(g.xyz, l.zxy);
  vec3 i2 = max(g.xyz, l.zxy);
  vec3 x1 = x0 - i1 + C.xxx;
  vec3 x2 = x0 - i2 + C.yyy;
  vec3 x3 = x0 - D.yyy;
  i = mod289(i);
  vec4 p = permute(permute(permute(
            i.z + vec4(0.0, i1.z, i2.z, 1.0))
          + i.y + vec4(0.0, i1.y, i2.y, 1.0))
          + i.x + vec4(0.0, i1.x, i2.x, 1.0));
  float n_ = 0.142857142857;
  vec3 ns = n_ * D.wyz - D.xzx;
  vec4 j = p - 49.0 * floor(p * ns.z * ns.z);
  vec4 x_ = floor(j * ns.z);
  vec4 y_ = floor(j - 7.0 * x_);
  vec4 x = x_ * ns.x + ns.yyyy;
  vec4 y = y_ * ns.x + ns.yyyy;
  vec4 h = 1.0 - abs(x) - abs(y);
  vec4 b0 = vec4(x.xy, y.xy);
  vec4 b1 = vec4(x.zw, y.zw);
  vec4 s0 = floor(b0) * 2.0 + 1.0;
  vec4 s1 = floor(b1) * 2.0 + 1.0;
  vec4 sh = -step(h, vec4(0.0));
  vec4 a0 = b0.xzyw + s0.xzyw * sh.xxyy;
  vec4 a1 = b1.xzyw + s1.xzyw * sh.zzww;
  vec3 p0 = vec3(a0.xy, h.x);
  vec3 p1 = vec3(a0.zw, h.y);
  vec3 p2 = vec3(a1.xy, h.z);
  vec3 p3 = vec3(a1.zw, h.w);
  vec4 norm = taylorInvSqrt(vec4(dot(p0, p0), dot(p1, p1), dot(p2, p2), dot(p3, p3)));
  p0 *= norm.x; p1 *= norm.y; p2 *= norm.z; p3 *= norm.w;
  vec4 m = max(0.5 - vec4(dot(x0, x0), dot(x1, x1), dot(x2, x2), dot(x3, x3)), 0.0);
  m = m * m;
  return 105.0 * dot(m * m, vec4(dot(p0, x0), dot(p1, x1), dot(p2, x2), dot(p3, x3)));
}
`;

export const orbVertexShader = /* glsl */ `
uniform float uTime;
uniform float uFrequency;
uniform float uAmplitude;
uniform float uVelocity;

varying vec3 vNormal;
varying vec3 vViewPosition;
varying float vDisplacement;

${simplexNoise}

void main() {
  float n = snoise(position * uFrequency + vec3(uTime * 0.8, uTime * 0.6, uTime));
  float amplitude = uAmplitude * (1.0 + uVelocity * 2.2);
  vec3 displaced = position + normal * n * amplitude;

  vec4 mvPosition = modelViewMatrix * vec4(displaced, 1.0);
  vViewPosition = mvPosition.xyz;
  vNormal = normalize(normalMatrix * normal);
  vDisplacement = n;
  gl_Position = projectionMatrix * mvPosition;
}
`;

export const orbFragmentShader = /* glsl */ `
uniform vec3 uViolet;
uniform vec3 uCyan;
uniform float uGlow;
uniform float uTime;

varying vec3 vNormal;
varying vec3 vViewPosition;
varying float vDisplacement;

void main() {
  // Blend the smooth normal with the displaced surface's face normal for liquid facets.
  vec3 faceNormal = normalize(cross(dFdx(vViewPosition), dFdy(vViewPosition)));
  vec3 N = normalize(mix(normalize(vNormal), faceNormal, 0.35));
  vec3 V = normalize(-vViewPosition);

  float fresnel = pow(1.0 - clamp(dot(N, V), 0.0, 1.0), 2.6);

  // Thin-film style hue drift across the rim.
  float film = 0.5 + 0.5 * sin(fresnel * 7.0 + vDisplacement * 3.5 + uTime * 0.5);
  vec3 rim = mix(uViolet, uCyan, film);

  // Dark metallic body reflecting a soft studio gradient.
  vec3 R = reflect(-V, N);
  float horizon = smoothstep(-0.2, 0.9, R.y * 0.5 + 0.5);
  vec3 body = mix(vec3(0.012, 0.012, 0.02), vec3(0.075, 0.07, 0.11), horizon);

  // Fake refraction tint bending with the surface normal.
  vec3 refraction = mix(uViolet, uCyan, 0.5 + 0.5 * N.x) * (0.05 + 0.04 * vDisplacement);

  vec3 L = normalize(vec3(0.5, 0.8, 0.6));
  float spec = pow(max(dot(reflect(-L, N), V), 0.0), 64.0);

  vec3 color = body + refraction + rim * fresnel * 1.25 * uGlow + spec * mix(vec3(1.0), uCyan, 0.35) * 0.55;
  gl_FragColor = vec4(color, 1.0);

  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

export const flowVertexShader = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`;

export const flowFragmentShader = /* glsl */ `
uniform float uTime;
uniform float uProgress;
uniform vec2 uResolution;
uniform vec2 uPointer;
uniform vec3 uViolet;
uniform vec3 uCyan;

varying vec2 vUv;

${simplexNoise}

void main() {
  float aspect = uResolution.x / max(uResolution.y, 1.0);
  vec2 p = (vUv - 0.5) * vec2(aspect, 1.0);
  float t = uTime * 0.12;

  // Domain-warped flow field; warp strength grows as the section is scrolled.
  vec2 q = vec2(snoise(vec3(p * 1.3, t)), snoise(vec3(p * 1.3 + 4.7, t)));
  float warp = 0.45 + uProgress * 0.9;
  float n = snoise(vec3(p * 1.8 + q * warp, t * 1.4));

  vec3 color = vec3(0.025, 0.025, 0.04);
  color = mix(color, uViolet * 0.85, smoothstep(-0.25, 0.85, n) * (0.35 + 0.45 * uProgress));
  color = mix(color, uCyan, smoothstep(0.55, 1.0, n) * (0.15 + 0.6 * uProgress));

  // Signal rings radiating from the centre, more of them as the handshake progresses.
  float r = length(p);
  float rings = 1.0 - smoothstep(0.0, 0.015, abs(fract(r * (3.0 + uProgress * 5.0) - uTime * 0.25) - 0.5) - 0.47);
  color += rings * mix(uViolet, uCyan, uProgress) * 0.12 * smoothstep(0.9, 0.1, r);

  // Pointer glow.
  vec2 pointer = (uPointer - 0.5) * vec2(aspect, 1.0);
  color += exp(-length(p - pointer) * 4.0) * mix(uViolet, uCyan, 0.5) * 0.35;

  // Vignette.
  color *= smoothstep(1.25, 0.25, length(p * vec2(0.9, 1.1)));
  gl_FragColor = vec4(color, 1.0);

  #include <colorspace_fragment>
}
`;

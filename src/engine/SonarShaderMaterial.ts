import * as THREE from 'three';

export interface SonarUniforms {
uSonarOrigin: { value: THREE.Vector3 };
uSonarRadius: { value: number };
uSonarMaxRadius: { value: number };
uSonarIntensity: { value: number };
uRingColor: { value: THREE.Color };
uBaseColor: { value: THREE.Color };
}

export function createSonarWorldMaterial(
baseHex: string = '#121922',
ringHex: string = '#00F0FF'
): THREE.ShaderMaterial {
return new THREE.ShaderMaterial({
uniforms: {
  uSonarOrigin: { value: new THREE.Vector3(0, 0, 0) },
  uSonarRadius: { value: 0.0 },
  uSonarMaxRadius: { value: 45.0 },
  uSonarIntensity: { value: 0.0 },
  uRingColor: { value: new THREE.Color(ringHex) },
  uBaseColor: { value: new THREE.Color(baseHex) },
},
vertexShader: /* glsl */ `
  varying vec3 vWorldPos;
  varying vec3 vNormal;

  void main() {
    vec4 worldPosition = modelMatrix * vec4(position, 1.0);
    vWorldPos = worldPosition.xyz;
    vNormal = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * worldPosition;
  }
`,
fragmentShader: /* glsl */ `
  uniform vec3 uSonarOrigin;
  uniform float uSonarRadius;
  uniform float uSonarMaxRadius;
  uniform float uSonarIntensity;
  uniform vec3 uRingColor;
  uniform vec3 uBaseColor;

  varying vec3 vWorldPos;
  varying vec3 vNormal;

  void main() {
    float hemi = clamp(vNormal.y * 0.5 + 0.5, 0.0, 1.0);
    vec3 litBase = max(uBaseColor * (0.85 + hemi * 0.9), vec3(0.06, 0.09, 0.13));

    float dist = distance(vWorldPos, uSonarOrigin);
    float ringThickness = 1.65;
    float diff = abs(dist - uSonarRadius);

    float leadingWave = smoothstep(ringThickness, 0.0, diff);
    float trailFade = clamp(1.0 - (uSonarRadius - dist) / 14.0, 0.0, 1.0) * step(dist, uSonarRadius);

    vec3 grid = abs(fract(vWorldPos * 0.5 - 0.5) - 0.5) / fwidth(vWorldPos * 0.5);
    float gridLine = 1.0 - min(min(grid.x, grid.y), grid.z);
    float gridMask = clamp(gridLine, 0.0, 1.0) * trailFade * 0.45;

    float rangeFade = 1.0 - smoothstep(uSonarMaxRadius * 0.7, uSonarMaxRadius, uSonarRadius);
    float pulseMask = (leadingWave + gridMask) * uSonarIntensity * rangeFade;

    vec3 finalColor = mix(litBase, uRingColor, clamp(pulseMask, 0.0, 0.92));
    gl_FragColor = vec4(finalColor, 1.0);
  }
`,
});
}

export function createThermalHighlightMaterial(
highlightHex: string = '#FF2A55'
): THREE.ShaderMaterial {
return new THREE.ShaderMaterial({
transparent: true,
depthTest: false,
blending: THREE.AdditiveBlending,
uniforms: {
  uSonarOrigin: { value: new THREE.Vector3(0, 0, 0) },
  uSonarRadius: { value: 0.0 },
  uSonarIntensity: { value: 0.0 },
  uThermalColor: { value: new THREE.Color(highlightHex) },
},
vertexShader: /* glsl */ `
  varying vec3 vWorldPos;
  varying vec3 vNormal;
  varying vec3 vViewDir;

  void main() {
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vWorldPos = worldPos.xyz;
    vNormal = normalize(mat3(modelMatrix) * normal);
    vViewDir = normalize(cameraPosition - worldPos.xyz);
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`,
fragmentShader: /* glsl */ `
  uniform vec3 uSonarOrigin;
  uniform float uSonarRadius;
  uniform float uSonarIntensity;
  uniform vec3 uThermalColor;

  varying vec3 vWorldPos;
  varying vec3 vNormal;
  varying vec3 vViewDir;

  void main() {
    float dist = distance(vWorldPos, uSonarOrigin);
    float swept = step(dist, uSonarRadius) * clamp(1.0 - (uSonarRadius - dist) / 18.0, 0.0, 1.0);
    float fresnel = pow(1.0 - abs(dot(vNormal, vViewDir)), 2.2);
    float alpha = (0.35 + fresnel * 0.65) * swept * uSonarIntensity;

    if (alpha <= 0.01) discard;
    gl_FragColor = vec4(uThermalColor, alpha);
  }
`,
});
}

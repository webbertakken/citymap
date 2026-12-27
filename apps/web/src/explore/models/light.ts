// How the models are lit. The canvas writes colours as they are, so a theme's hex and a file's texture are the shades
// to show: the hemisphere light lights a model's surfaces, and nothing of it is mirrored in them, which would pale skin,
// dark cloth and glass.
import type { MeshStandardMaterial } from "three";

/** Where three's standard shader starts to add what an environment map mirrors to what the lights have. */
const BEFORE_ENVIRONMENT = "#include <lights_fragment_maps>";

// One function for every material, so they all share one compiled program.
export function mirrorNoLight(shader: { fragmentShader: string }) {
  shader.fragmentShader = shader.fragmentShader.replace(
    BEFORE_ENVIRONMENT,
    `#if defined( RE_IndirectSpecular )
\tradiance = vec3( 0.0 );
\tclearcoatRadiance = vec3( 0.0 );
#endif
${BEFORE_ENVIRONMENT}`,
  );
}

/** Lights a material's surfaces as the models are authored: the hemisphere light colours them and is not mirrored. */
export function litAsAuthored(material: MeshStandardMaterial) {
  material.onBeforeCompile = mirrorNoLight;
}

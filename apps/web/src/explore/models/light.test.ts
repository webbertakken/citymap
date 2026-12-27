import { MeshStandardMaterial, ShaderChunk, ShaderLib } from "three";
import { describe, expect, it } from "vitest";
import { litAsAuthored, mirrorNoLight } from "./light";

describe("litAsAuthored", () => {
  it("has a material compile without the hemisphere light mirrored in it", () => {
    const material = new MeshStandardMaterial();
    litAsAuthored(material);
    expect(material).toHaveProperty("onBeforeCompile", mirrorNoLight);
  });
});

describe("mirrorNoLight", () => {
  it("drops what the lights have gathered to mirror, before an environment map adds what it mirrors", () => {
    const shader = { fragmentShader: ShaderLib.standard.fragmentShader };
    mirrorNoLight(shader);
    const begins = shader.fragmentShader.indexOf("#include <lights_fragment_begin>");
    const dropped = shader.fragmentShader.indexOf("radiance = vec3( 0.0 );\n\tclearcoatRadiance = vec3( 0.0 );");
    const maps = shader.fragmentShader.indexOf("#include <lights_fragment_maps>");
    expect(begins).toBeGreaterThan(-1);
    expect(dropped).toBeGreaterThan(begins);
    expect(maps).toBeGreaterThan(dropped);
  });

  it("stands on three's shader still gathering the mirrored light where it is dropped", () => {
    expect(ShaderChunk.lights_fragment_begin).toContain("vec3 radiance = getIndirectLightRadiance(");
    expect(ShaderChunk.lights_fragment_begin).toContain("vec3 clearcoatRadiance = vec3( 0.0 );");
    expect(ShaderChunk.lights_fragment_maps).toContain("radiance += iblRadiance;");
  });
});

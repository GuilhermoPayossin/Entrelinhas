import * as T from "three";

// These materials depend on effects applied outside the base colour maps.
// Keep their treatment in object/view space so it holds for both cameras.
function surface(mat, name, code) {
  mat.customProgramCacheKey = () => name;
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader =
      "varying vec3 surfacePos;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nsurfacePos=position;",
      );
    shader.fragmentShader =
      "varying vec3 surfacePos;\n" +
      shader.fragmentShader.replace(
        "#include <opaque_fragment>",
        `vec3 N = normalize(normal);
       float edge = pow(clamp(1.0 - abs(N.z),0.,1.),2.);
       vec3 R = reflect(vec3(0.,0.,-1.),N);
       float boxLight = (1.-smoothstep(.22,.31,abs(R.x+.72)))*(1.-smoothstep(.36,.53,abs(R.y-.44)))*step(-.1,R.z);
       float band = 1.0-smoothstep(.04,.16,abs(R.x-.83));
       ${code}
       #include <opaque_fragment>`,
      );
  };
}
export function finishSpecial(mat, name) {
  if (name === "hazev2_headsmoke") {
    // The opacity sheet scrolls through the plume in Source 2. At rest keep
    // a connected silhouette and use the mask only to break up its perimeter.
    mat.alphaTest = 0;
    mat.transparent = false;
    surface(
      mat,
      name,
      `
      if (diffuseColor.a < .18 && edge > .72) discard;
      outgoingLight=vec3(.0009,.00065,.0014)+vec3(.012,.006,.004)*edge*max(0.,N.x);
    `,
    );
  } else if (name === "hazev2_head") {
    surface(
      mat,
      name,
      `
      vec3 base=diffuseColor.rgb;
      float blaze=smoothstep(.45,.91,base.r);
      outgoingLight=base*vec3(.67,.56,.48)+vec3(.001,.00055,.0012)
        +vec3(.76,.46,.15)*blaze+vec3(.019,.012,.005)*edge*max(N.x,0.);
    `,
    );
  } else if (name === "dynamo_void") {
    surface(
      mat,
      name,
      `
      vec3 p=surfacePos*3.8;
      vec3 cell=floor(p);
      float n=fract(sin(dot(cell,vec3(17.23,81.6,33.1)))*12871.31);
      float fleck=step(.85,n)*(1.-smoothstep(.09,.37,length(fract(p)-.5)));
      float dust=pow(max(0.,1.-abs(N.y+.18)),3.0);
      outgoingLight=vec3(.002,.0015,.0023) + vec3(.115,.041,.005)*dust
        + vec3(1.5,.81,.22)*fleck*(.06+dust);
    `,
    );
  } else if (
    [
      "dynamo_glass",
      "dynamo_gun_glass",
      "viscous_glass",
      "chrono_v2_headglass",
    ].includes(name)
  ) {
    // The normals of the two inner domes point into the volume.
    mat.side =
      name === "chrono_v2_headglass" || name === "viscous_glass"
        ? T.BackSide
        : T.FrontSide;
    mat.transparent = true;
    mat.depthWrite = false;
    mat.opacity = 1;
    mat.normalScale.setScalar(0.095);
    const pink = name === "chrono_v2_headglass",
      green = name === "viscous_glass";
    const tint = green
      ? "vec3(.48,1.,.4)"
      : pink
        ? "vec3(.41,.66,.98)"
        : "vec3(.66,.78,.98)";
    surface(
      mat,
      name,
      `
      float hot = boxLight*.22+band*.08*max(0.,R.y+.75);
      float lip = smoothstep(.53,.92,edge);
      float spec = clamp(hot+edge*(.58+.35*abs(N.x))+.27*lip,0.,1.);
      outgoingLight=mix(${tint},vec3(1.,.84,.69),smoothstep(0.,.8,N.y)*.71);
      diffuseColor.a=clamp(spec+.006,0.,1.);
    `,
    );
  } else if (name === "chrono_v2_head_hourglass") {
    mat.transparent = false;
    mat.depthWrite = true;
    mat.opacity = 1;
    surface(
      mat,
      name,
      `
      outgoingLight=vec3(.93,.041,.161)+vec3(.17,.112,.13)*edge;
    `,
    );
  } else if (name === "viscous_head") {
    surface(
      mat,
      name,
      `
      outgoingLight=vec3(.002,.066,.008)+outgoingLight*vec3(.29,.28,.48)
        +vec3(.024,.43,.081)*pow(edge,.51)
        +vec3(.055,.24,.058)*max(.0,N.y);
    `,
    );
  } else if (name === "viscous_body") {
    mat.color.set(0x35853f);
    mat.roughness = 0.36;
  } else if (name === "nurse_cape_interior" || name === "nurse_cloak") {
    mat.emissiveIntensity = 0.058;
  } else if (name === "inferno_headglow" || name === "inferno_armglow") {
    mat.alphaTest = 0.01;
    mat.emissive.set(0xff6815);
    mat.emissiveIntensity = name === "inferno_headglow" ? 1.35 : 0.16;
    mat.opacity = name === "inferno_headglow" ? 0.83 : 0.37;
    mat.blending = T.AdditiveBlending;
  } else if (name === "mirage_gen_man_genieglow") {
    mat.color.set(0xffb851);
    mat.emissive.set(0xffbd71);
    mat.opacity = 0.53;
  }
}

// A dark interior behind the luminous hourglass, separate from the clear dome.
export function addLining(mesh, index, name) {
  if (name !== "chrono_v2_headglass") return;
  const g = mesh.geometry;
  const lining = new T.MeshBasicMaterial({
    color: 0x100b16,
    side: T.FrontSide,
  });
  const idx = g.groups.findIndex((group) => group.materialIndex === index);
  const { start, count } = g.groups[idx];
  g.addGroup(start, count, mesh.material.length);
  mesh.material.push(lining);
  return lining;
}

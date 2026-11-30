struct Params {
  data: vec4f,
  background: vec4f,
  accent: vec4f,
}

@group(0) @binding(0) var<uniform> params: Params;

fn hash(value: f32) -> f32 {
  return fract(sin(value * 127.1) * 43758.5453);
}

fn softLine(value: f32, linePosition: f32, width: f32) -> f32 {
  return 1.0 - smoothstep(width, width * 2.4, abs(value - linePosition));
}

@fragment fn fs_main(@location(0) uv: vec2f) -> @location(0) vec4f {
  let time = params.data.x;
  let pointer = params.data.yz;
  let p = vec2f(uv.x, 1.0 - uv.y);

  let minorGridX = softLine(fract(p.x * 22.0), 0.0, 0.006);
  let minorGridY = softLine(fract(p.y * 12.0), 0.0, 0.008);
  let grid = max(minorGridX, minorGridY) * 0.075;

  let wave = 0.29
    + sin(p.x * 8.0 + time * 0.14) * 0.035
    + sin(p.x * 19.0 - time * 0.1) * 0.018
    + p.x * 0.055;
  let waveCore = softLine(p.y, wave, 0.0025);
  let waveGlow = exp(-abs(p.y - wave) * 85.0);

  let candleCell = floor(p.x * 34.0);
  let candleX = fract(p.x * 34.0);
  let candleCenter = 0.24
    + sin(candleCell * 1.47) * 0.035
    + (hash(candleCell) - 0.5) * 0.11
    + p.x * 0.035;
  let candleHeight = 0.022 + hash(candleCell + 9.0) * 0.065;
  let candleBody = step(0.27, candleX) * step(candleX, 0.73)
    * step(abs(p.y - candleCenter), candleHeight * 0.45);
  let candleWick = step(0.47, candleX) * step(candleX, 0.53)
    * step(abs(p.y - candleCenter), candleHeight);
  let candleMask = max(candleBody, candleWick) * smoothstep(0.08, 0.27, p.y)
    * (1.0 - smoothstep(0.42, 0.56, p.y));

  let pointerGlow = exp(-distance(p, vec2f(pointer.x, 1.0 - pointer.y)) * 4.8) * 0.07;
  let centerGlow = exp(-distance(p, vec2f(0.56, 0.56)) * 3.2) * 0.12;
  let movingGlow = exp(-distance(p, vec2f(0.2 + fract(time * 0.015) * 0.7, wave)) * 8.0) * 0.18;

  let vignette = 1.0 - smoothstep(0.2, 0.94, distance(p, vec2f(0.5, 0.5)));
  let light = grid * 0.17 + waveCore * 0.22 + waveGlow * 0.068 + candleMask * 0.13
    + (pointerGlow + centerGlow + movingGlow) * 0.26;
  let color = mix(params.background.rgb, params.accent.rgb, light * (0.45 + 0.55 * vignette));

  return vec4f(color, 1.0);
}

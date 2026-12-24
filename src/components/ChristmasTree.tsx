import { useEffect, useRef } from 'preact/hooks'
import * as THREE from 'three'

/**
 * Animated 3D Christmas tree rendered with Three.js + custom GLSL shaders.
 * A procedural tree grows from the bottom up along a spiralling garland of
 * lights, then a gold star pops in, snow falls and the tree slowly rotates.
 * Mounted only on desktop in the left sidebar (see Sidebar.tsx).
 */
export default function ChristmasTree() {
  const stageRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    const container = stageRef.current
    if (!container) return

    const reduceMotion = globalThis.matchMedia('(prefers-reduced-motion: reduce)').matches

    // ---------- Scene setup ----------
    const scene = new THREE.Scene()
    const tree = new THREE.Group()
    const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 80)
    const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true })
    const canvas = renderer.domElement

    canvas.style.display = 'block'
    canvas.style.width = '100%'
    canvas.style.height = '100%'
    container.appendChild(canvas)
    scene.add(tree)

    // Seeded random numbers so the tree looks the same on every load.
    let seed = 1225
    function random() {
      seed = (seed * 16807) % 2147483647
      return seed / 2147483647
    }

    const { sin, cos, PI } = Math
    const TAU = 2 * PI
    const Vec3 = THREE.Vector3
    const Y_AXIS = new Vec3(0, 1, 0)

    // Point at a given angle, distance from the trunk and height.
    const polar = (angle: number, radius: number, y: number) =>
      new Vec3(radius * sin(angle), y, radius * cos(angle))
    const clamp01 = (x: number) => Math.max(0, Math.min(1, x))
    const easeOut = (x: number) => 1 - (1 - clamp01(x)) ** 3

    // Animation state.
    let time = 0
    let angle = 0
    let dragStartX: number | null = null

    function resize() {
      const width = container?.clientWidth || 1
      const height = container?.clientHeight || 1
      camera.aspect = width / height
      camera.position.set(0, 4.55, Math.max(14.1, 9.55 / camera.aspect))
      camera.lookAt(0, 3.19, 0)
      camera.updateProjectionMatrix()
      renderer.setPixelRatio(Math.min(globalThis.devicePixelRatio || 1, 2))
      renderer.setSize(width, height, false)
    }
    resize()

    const resizeObserver = new ResizeObserver(() => resize())
    resizeObserver.observe(container)

    scene.add(new THREE.HemisphereLight(0xfff5dc, 0x121212, 1.1))

    const directionalLights: [number, number, number, number, number][] = [
      // x, y, z, color, intensity
      [-5, 8, 4, 0xfff2cb, 2.2],
      [4, 5, -3, 0xffcc87, 3],
      [2, 2, 5, 0xffddd5, 0.45],
    ]
    for (const [x, y, z, color, intensity] of directionalLights) {
      const light = new THREE.DirectionalLight(color, intensity)
      light.position.set(x, y, z)
      scene.add(light)
    }

    // Objects that pop in with a scale animation once their delay has passed.
    const growingParts: { object: THREE.Object3D; delay: number; duration: number }[] = []
    function addGrowing(object: THREE.Object3D, position: THREE.Vector3, delay: number, duration = 0.55) {
      tree.add(object)
      object.position.copy(position)
      growingParts.push({ object, delay, duration })
      return object
    }

    function shinyMesh(geometry: THREE.BufferGeometry, color: number) {
      const material = new THREE.MeshPhongMaterial({ color, shininess: 65, specular: 0xffefd4 })
      return new THREE.Mesh(geometry, material)
    }

    // Uniforms shared by several shaders: the animation time and the leading spark position.
    const clock = { value: 0 }
    const spark = { value: new Vec3() }

    // ---------- Tree shape and garland path ----------

    // Tree radius at a given height (a cone with a slightly curved edge).
    const radiusAt = (y: number) => 2.37 * (1 - (y - 0.58) / 5.62) ** 0.85

    // The garland spirals up the tree. Every branch is timed to the spiral pass nearest to it.
    const SPIRAL_TURNS = 5.25
    const SPIRAL_START_ANGLE = -1.55
    const SPIRAL_PITCH = 5.45 / (SPIRAL_TURNS - 1)

    // Time at which the garland reaches a point t (0 to 1) along its path.
    const arrival = (t: number) => 0.3 + 8.7 * t - 1.85 * t * t

    // How far along the garland (0 to 1) the spiral passes closest to a branch at this angle and height.
    function spiralProgress(branchAngle: number, y: number) {
      const turnFraction = (((branchAngle - SPIRAL_START_ANGLE) / TAU) % 1 + 1) % 1
      const lap = Math.round((y - 0.6) / SPIRAL_PITCH + 0.5 - turnFraction)
      const clampedLap = Math.max(0, Math.min(Math.floor(SPIRAL_TURNS - turnFraction), lap))
      return (turnFraction + clampedLap) / SPIRAL_TURNS
    }

    // Position of the garland at t (0 to 1).
    function garlandPoint(t: number) {
      const a = SPIRAL_START_ANGLE + TAU * SPIRAL_TURNS * t
      const y = 0.65 + 5.42 * t + 0.097 * sin(3 * a) + 0.035 * cos(7 * a)
      return polar(a, radiusAt(y) + 0.123, y)
    }

    // ---------- Trunk ----------
    addGrowing(shinyMesh(new THREE.CylinderGeometry(0.12, 0.21, 1, 20), 0x572917), new Vec3(0, 0.5, 0), 0)

    // ---------- Ground ----------

    // Dark base with a soft shadow under the tree and a warm ring of reflected light.
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(25, 25),
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        uniforms: { clock },
        vertexShader: `
          varying vec2 xy;

          void main() {
            xy = position.xy;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: `
          varying vec2 xy;
          uniform float clock;

          void main() {
            float r = length(xy);
            float a = atan(xy.y, xy.x);

            // Shadow fades in over the first two seconds.
            float shade = smoothstep(0.0, 2.0, clock) * (1.0 - smoothstep(0.35, 2.75, r + 0.09 * sin(13.0 * a)));

            // Subtle dark grain so the base stays near-black without blue snow tint.
            float grain = fract(sin(dot(floor(xy * 120.0), vec2(42.31, 51.73))) * 856.2);
            vec3 base = vec3(0.015, 0.016, 0.02) * (0.85 + 0.15 * grain);
            base *= (1.0 - 0.65 * shade);

            // Warm light pooling around the tree's edge.
            float ring = exp(-4.0 * pow(abs(r - 2.36), 2.0));
            float ringVariation = 0.6 + 0.24 * sin(7.0 * a) + 0.13 * cos(15.0 * a);
            vec3 glow = vec3(0.58, 0.31, 0.085) * ring * ringVariation * smoothstep(0.6, 2.0, clock);

            float fade = 1.0 - smoothstep(1.9, 5.2, r);
            float alpha = clamp(fade * 0.92 + length(glow) * 1.4, 0.0, 1.0);
            gl_FragColor = vec4(base * fade + glow, alpha);
          }
        `,
      })
    )
    ground.rotation.x = -PI / 2
    ground.renderOrder = -3
    scene.add(ground)

    // ---------- Ornament and needle materials ----------

    // Shiny painted-glass look for the baubles, with fake reflections.
    function glassMaterial(hex: number) {
      return new THREE.ShaderMaterial({
        uniforms: { paint: { value: new THREE.Color(hex) } },
        vertexShader: `
          varying vec3 n, v;

          void main() {
            vec4 p = modelViewMatrix * vec4(position, 1.0);
            n = normalMatrix * normal;
            v = -p.xyz;
            gl_Position = projectionMatrix * p;
          }
        `,
        fragmentShader: `
          uniform vec3 paint;
          varying vec3 n, v;

          void main() {
            vec3 N = normalize(n);
            vec3 V = normalize(v);
            vec3 R = reflect(-V, N);

            float edge = pow(1.0 - max(0.0, dot(N, V)), 3.0);
            float key = max(0.0, dot(N, normalize(vec3(-0.6, 0.8, 0.5))));

            // Base paint, lit from the upper left and from the warm bounce below.
            vec3 col = paint * (0.09 + 1.23 * key + 0.54 * smoothstep(0.25, 0.95, -R.y));
            col += vec3(0.22, 0.19, 0.15) * edge + vec3(0.12, 0.095, 0.046) * smoothstep(0.4, 1.0, -R.y);

            // Window-shaped reflection.
            vec2 w = abs(R.xy - vec2(-0.52, 0.56));
            col += vec3(1.0, 0.95, 0.8) * (1.0 - smoothstep(0.13, 0.18, w.x)) * (1.0 - smoothstep(0.18, 0.27, w.y)) * smoothstep(0.02, 0.3, R.z);

            // Orange highlight and a reflected line of lights.
            col += vec3(1.0, 0.59, 0.16) * pow(max(0.0, dot(R, normalize(vec3(0.87, 0.34, 0.3)))), 32.0) * 2.0;
            col += vec3(1.0, 0.64, 0.26) * pow(max(0.0, cos(12.0 * R.x + R.z * 4.0)), 10.0) * exp(-180.0 * pow(abs(R.y + 0.13 - 0.13 * R.x), 2.0));

            gl_FragColor = vec4(col, 1.0);
            #include <colorspace_fragment>
          }
        `,
      })
    }

    const baublePaints = [0xec0615, 0xffad23, 0xc80314, 0xffe1a3, 0xb70210].map(glassMaterial)

    const baubleGeometry = new THREE.SphereGeometry(1, 24, 16)
    const capGeometry = new THREE.CylinderGeometry(0.28, 0.28, 0.32, 10)
    const hookGeometry = new THREE.TorusGeometry(0.21, 0.033, 6, 16)

    // Needles unfold from the trunk outward, then settle with a small wobble.
    const needleMaterial = new THREE.ShaderMaterial({
      uniforms: { clock, spark },
      vertexColors: true,
      vertexShader: `
        uniform vec3 spark;
        uniform float clock;
        attribute float birth;
        varying vec3 shade;

        void main() {
          float age = clock - birth;
          float unfold = smoothstep(0.0, 0.67, age);
          float bend = sin(unfold * 3.141593);
          vec3 p = position;

          // Grow outward from the branch, wobble briefly when done, then sway gently.
          float settle = max(0.0, age - 0.58);
          p.xz *= unfold;
          p.y += length(p.xz) * (0.047 * sin(11.0 * settle) * exp(-5.0 * settle) + 0.005 * sin(clock * 1.63 + position.x * 2.0));
          p.y = mix(0.30, p.y, unfold) + bend * 0.145 * length(position.xz);
          p.xz += vec2(-p.z, p.x) * 0.12 * bend;

          shade = color * (0.55 + 0.45 * unfold) + vec3(0.004, 0.047, 0.013) * bend;

          // Light from the side, plus a glow near the leading spark.
          vec3 world = (modelMatrix * vec4(p, 1.0)).xyz;
          float sparkDistance = length(world - spark);
          float rim = clamp(0.73 - 0.21 * world.x - 0.12 * world.z, 0.35, 1.28);
          shade *= rim;
          shade += vec3(0.63, 0.27, 0.033) * exp(-3.4 * sparkDistance * sparkDistance) * unfold;

          gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);

          // Hide needles that haven't started growing.
          if (age <= 0.0) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
        }
      `,
      fragmentShader: `
        varying vec3 shade;

        void main() {
          gl_FragColor = vec4(shade, 1.0);
          #include <colorspace_fragment>
        }
      `,
    })

    // ---------- Branches and baubles ----------

    // Glowing points drawn at the end. A negative size marks a short-lived spark that drifts up and fades.
    const glowPoints: { position: THREE.Vector3; size: number; color: number; delay: number }[] = []
    function addGlow(position: THREE.Vector3, size: number, color: number, delay: number) {
      glowPoints.push({ position, size, color, delay })
    }

    const NEEDLE_COLORS = [0x126039, 0x238751, 0x68ae74, 0x116841, 0x0c5337, 0x95be76]
    const hangingBaubles: { group: THREE.Group; delay: number; angle: number }[] = []
    const LAYER_COUNT = 23

    // Each layer is a ring of drooping branches covered in needles. Layers go from the bottom up.
    for (let layer = 0; layer < LAYER_COUNT; layer++) {
      const height = 0.63 + layer * 0.244
      const layerRadius = radiusAt(height)
      const branchCount = Math.floor(9 + layerRadius * 7)
      const positions: number[] = []
      const colors: number[] = []
      const births: number[] = []

      // One needle is a line segment, darker at its base than at its tip.
      function addNeedle(birth: number, from: THREE.Vector3, to: THREE.Vector3, color: THREE.Color, baseDarkness: number) {
        births.push(birth, birth)
        positions.push(from.x, from.y, from.z, to.x, to.y, to.z)
        colors.push(
          color.r * baseDarkness, color.g * baseDarkness, color.b * baseDarkness,
          color.r, color.g, color.b
        )
      }

      for (let i = 0; i < branchCount; i++) {
        const branchAngle = (i + random() * 0.42) * TAU / branchCount + layer * 2.4
        const reach = layerRadius * (0.84 + random() * 0.21 + 0.045 * cos(layer * 2.1))
        const heightOffset = random() * 0.22 - 0.09

        // The branch starts growing when the garland passes it.
        const onset = arrival(spiralProgress(branchAngle, height)) + 0.055 * sin(i * 42 + layer)

        // Point along the branch, from the trunk (u = 0) to the tip (u = 1).
        const branchPoint = (u: number) => polar(
          branchAngle,
          reach * u,
          0.42 * (1 - u) - 0.19 * sin(u * PI) + heightOffset * u + 0.086 * u ** 6
        )

        for (let segment = 0; segment < 24; segment++) {
          const birth = onset + 0.008 * segment
          const u = 0.08 + segment * 0.038
          const base = branchPoint(u)
          const sprayLength = (0.13 + 0.25 * (1 - u)) * (0.55 + layerRadius * 0.23)

          // A spray of needles on each side of the branch.
          for (const side of [-1, 1]) {
            const spray = polar(branchAngle + side * (0.45 + random() * 0.88), sprayLength, 0.04 + random() * 0.15)

            const paletteColor = NEEDLE_COLORS[Math.floor(random() * 6)]
            const brightness = (0.1 + 0.96 * u * u) * (0.32 + random() * 0.7)
            const color = new THREE.Color(paletteColor).multiplyScalar(brightness)

            addNeedle(birth, base, base.clone().add(spray), color, 0.18)

            for (let k = 0; k < 12; k++) {
              const along = (k + random()) / 12
              const needleStart = base.clone().addScaledVector(spray, along)
              const fanDirection = branchAngle + side * 0.71 + (k % 2 ? 1 : -1) * (0.45 + random() * 0.64)
              const needleTip = needleStart.clone().add(polar(fanDirection, 0.06 + 0.074 * random(), random() * 0.102 - 0.015))
              addNeedle(birth, needleStart, needleTip, color, 0.29)
            }
          }
        }
      }

      const geometry = new THREE.BufferGeometry()
      geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
      geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
      geometry.setAttribute('birth', new THREE.Float32BufferAttribute(births, 1))

      const needles = new THREE.LineSegments(geometry, needleMaterial)
      needles.position.y = height
      tree.add(needles)

      // Hang baubles on every other layer, except the top ones.
      if (layer % 2 === 0 && layer < 21) {
        const baubleCount = Math.ceil(layerRadius * 4)

        for (let i = 0; i < baubleCount; i++) {
          const baubleAngle = (i + random() * 0.38) * TAU / baubleCount + layer * 1.2
          const position = polar(baubleAngle, layerRadius + 0.035, height + 0.04 + random() * 0.1)
          const size = 0.085 + random() * 0.071
          const delay = arrival(spiralProgress(baubleAngle, height)) + 0.68 + random() * 0.12

          // The group pivots at the hook, so the whole bauble swings from the branch.
          const group = addGrowing(new THREE.Group(), position, delay) as THREE.Group
          group.position.y += 1.52 * size
          group.rotation.y = baubleAngle
          hangingBaubles.push({ group, delay, angle: baubleAngle })

          const ball = new THREE.Mesh(baubleGeometry, baublePaints[(i + layer) % 5])
          ball.scale.setScalar(size)
          ball.position.y = -1.52 * size
          group.add(ball)

          const cap = shinyMesh(capGeometry, 0xe8ad42)
          cap.scale.setScalar(size)
          cap.position.y = -0.52 * size
          group.add(cap)

          const hook = shinyMesh(hookGeometry, 0xcf922f)
          hook.scale.setScalar(size)
          hook.position.y = -0.19 * size
          group.add(hook)
        }
      }
    }

    // ---------- Lights along the garland ----------

    // Main string of lights, mostly warm yellow with a few red ones.
    for (let i = 0; i < 260; i++) {
      const t = i / 260
      const size = 0.36 + random() * 0.235
      const color = i % 7 === 0 ? 0xff3418 : 0xffb438
      addGlow(garlandPoint(t), size, color, arrival(t) + 0.45)
    }

    // Small lights scattered through the branches.
    for (let i = 0; i < 360; i++) {
      const y = 0.62 + random() * 5.4
      const a = random() * TAU
      const position = polar(a, radiusAt(y) * (0.83 + 0.23 * random()), y)
      const size = 0.09 + random() * 0.17
      addGlow(position, size, 0xffd66a, arrival(spiralProgress(a, y)) + 0.65)
    }

    // A spark trail that follows the garland as it lights up.
    for (let i = 0; i <= 1900; i++) {
      const t = i / 1900
      addGlow(garlandPoint(t), -0.245, 0xffbc56, arrival(t) + 0.44)
    }
    for (let i = 0; i < 600; i++) {
      const t = random()
      const scatter = polar(random() * TAU, 0.22 * random(), random() * 0.38 - 0.15)
      const size = -(0.045 + random() * 0.105)
      addGlow(garlandPoint(t).add(scatter), size, 0xffc66a, arrival(t) + 0.46 + random() * 0.09)
    }

    // The last spark travels from the final branch up to the star.
    for (let i = 0; i <= 95; i++) {
      const t = i / 95
      const position = garlandPoint(1).multiplyScalar(1 - t)
      position.y += 6.86 * t
      position.x += 0.09 * sin(PI * t)
      position.z += 0.42 * sin(PI * t)
      addGlow(position, -0.18, 0xffba48, 7.59 + 0.44 * t)
    }

    // ---------- Star ----------

    // A faceted gold star: ten triangles per side, each with its own shade of gold.
    const starVertices: number[] = []
    const starColors: number[] = []
    const STAR_GOLDS = [0xfff7ae, 0xf19c19, 0xffd24f, 0xffb423, 0xffee86]
    const STAR_THICKNESS = 0.17

    // Corner k of the star outline, alternating between outer and inner points.
    const starCorner = (k: number) => {
      const r = k % 2 ? 0.226 : 0.52
      return [sin(k * PI / 5) * r, cos(k * PI / 5) * r, 0]
    }

    for (let i = 0; i < 10; i++) {
      for (const side of [1, -1]) {
        starVertices.push(0, 0, STAR_THICKNESS * side, ...starCorner(i), ...starCorner(i + 1))
        const color = new THREE.Color(STAR_GOLDS[i % 5])
        for (let k = 0; k < 3; k++) starColors.push(color.r, color.g, color.b)
      }
    }

    const starGeometry = new THREE.BufferGeometry()
    starGeometry.setAttribute('position', new THREE.Float32BufferAttribute(starVertices, 3))
    starGeometry.setAttribute('color', new THREE.Float32BufferAttribute(starColors, 3))

    const star = addGrowing(
      new THREE.Mesh(starGeometry, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide })),
      new Vec3(0, 6.86, 0),
      7.92,
      0.91
    )
    addGlow(star.position, 2.6, 0xffae23, 7.97)

    // Warm sparkles on the base around the tree.
    for (let i = 0; i < 620; i++) {
      const distance = random() ** 0.6 * 2.75
      const position = polar(TAU * random(), distance, random() * 0.055)
      const size = 0.018 + random() * 0.038
      addGlow(position, size, i % 4 ? 0xffcd70 : 0xffe1a3, random() * 0.55)
    }

    // ---------- Glow points (lights, sparks, sparkles) ----------

    // One attribute per property. Each glow also gets a random phase so they twinkle out of sync.
    const glowAttributes: [string, (g: { position: THREE.Vector3; size: number; color: number; delay: number }) => number[]][] = [
      ['position', g => g.position.toArray()],
      ['tint', g => new THREE.Color(g.color).toArray()],
      ['info', g => [g.size, g.delay, random() * TAU]], // size, delay, twinkle phase
    ]

    const glowGeometry = new THREE.BufferGeometry()
    for (const [name, getValues] of glowAttributes) {
      glowGeometry.setAttribute(name, new THREE.Float32BufferAttribute(glowPoints.flatMap(getValues), 3))
    }

    const glowMaterial = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      premultipliedAlpha: true,
      blending: THREE.AdditiveBlending,
      uniforms: { clock, pixels: { value: 0 } },
      vertexShader: `
        attribute vec3 info, tint;
        varying vec3 c;
        uniform float clock, pixels;

        void main() {
          vec4 v = modelViewMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * v;

          // Lights fade in at their delay time.
          float fade = smoothstep(info.y, info.y + 0.35, clock);

          // Sparks have a negative size: they flash briefly while drifting upward.
          if (info.x < 0.0) {
            float age = clock - info.y;
            fade = smoothstep(-0.035, 0.01, age) * (1.0 - smoothstep(0.01, 0.46, age));
            v.y += max(age, 0.0) * 0.28;
            gl_Position = projectionMatrix * v;
            if (fade <= 0.0) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
          }

          // Twinkle, plus a flash right after turning on.
          float twinkle = 0.88 + 0.18 * sin(clock * 2.3 + info.z) + 0.58 * exp(-12.0 * abs(clock - info.y - 0.28));
          c = tint * fade * twinkle;

          gl_PointSize = max(1.0, pixels * abs(info.x) / -v.z);
        }
      `,
      fragmentShader: `
        varying vec3 c;

        void main() {
          float d = length(gl_PointCoord - 0.5) * 2.0;
          float falloff = pow(max(0.0, 1.0 - d), 3.0) * 0.55 + exp(-100.0 * d * d) * 1.9;
          vec3 whiteCore = vec3(0.95, 0.84, 0.54) * exp(-190.0 * d * d) * c.r;
          gl_FragColor = vec4(c * falloff + whiteCore, 0.0);
        }
      `,
    })
    tree.add(new THREE.Points(glowGeometry, glowMaterial))

    // ---------- Snowfall ----------

    const flakes = Array.from({ length: 1150 }, () => ({
      x: random() * 30 - 15,
      y: random() * 16,
      z: random() * 17 - 11,
      speed: random(),
    }))

    const flakePositions = new THREE.Float32BufferAttribute(new Float32Array(flakes.length * 3), 3)
    const snowGeometry = new THREE.BufferGeometry()
    snowGeometry.setAttribute('position', flakePositions)

    const snow = new THREE.Points(
      snowGeometry,
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        uniforms: { px: glowMaterial.uniforms.pixels },
        vertexShader: `
          uniform float px;
          varying float opacity;

          void main() {
            vec4 v = modelViewMatrix * vec4(position, 1.0);
            gl_Position = projectionMatrix * v;

            // Each flake gets a size and brightness from its z position.
            float s = fract(sin(position.z * 23.4) * 725.3);
            gl_PointSize = max(1.0, px * (0.022 + 0.067 * s * s) / -v.z);
            opacity = (0.36 + 0.51 * s) * smoothstep(0.0, 0.36, position.y);
          }
        `,
        fragmentShader: `
          varying float opacity;

          void main() {
            float d = length(gl_PointCoord - 0.5) * 2.0;
            gl_FragColor = vec4(0.87, 0.94, 1.0, opacity * (1.0 - smoothstep(0.08, 1.0, d)));
          }
        `,
      })
    )
    snow.frustumCulled = false
    //scene.add(snow)

    // ---------- Controls: drag to spin the tree ----------

    const onPointerDown = (e: PointerEvent) => {
      dragStartX = e.clientX
      canvas.setPointerCapture(e.pointerId)
    }
    const onPointerMove = (e: PointerEvent) => {
      if (dragStartX === null) return
      angle += (e.clientX - dragStartX) * 0.009
      dragStartX = e.clientX
    }
    const onLostPointerCapture = () => {
      dragStartX = null
    }
    canvas.addEventListener('pointerdown', onPointerDown)
    canvas.addEventListener('pointermove', onPointerMove)
    canvas.addEventListener('lostpointercapture', onLostPointerCapture)

    // ---------- Animation loop ----------

    /** Advances all animation state to `time` and renders one frame. */
    function drawFrame() {
      // Work out how far the garland has climbed by inverting the arrival curve.
      const garlandProgress = clamp01((8.7 - Math.sqrt(Math.max(0, 8.7 ** 2 - 7.4 * (time - 0.74)))) / 3.7)
      spark.value.copy(garlandPoint(garlandProgress)).applyAxisAngle(Y_AXIS, angle)
      spark.value.y += easeOut((time - 7.59) / 0.61) * 0.72 // the spark rises into the star

      // Baubles swing when they appear, then sway a little.
      for (const { group, delay, angle: baubleAngle } of hangingBaubles) {
        const age = Math.max(time - delay, 0)
        group.rotation.z = 0.34 * sin(age * 8.3) * Math.exp(-2.1 * age) + 0.015 * sin(time * 2 + baubleAngle)
      }

      // Camera starts closer and pulls back during the intro.
      camera.zoom = 1 + 0.105 * (1 - easeOut(time / 8.7))
      camera.updateProjectionMatrix()
      camera.lookAt(0, 3.19 - 0.69 * (1 - easeOut(time / 9)), 0)

      tree.rotation.y = angle
      star.rotation.y = -angle + 0.22 * sin(time * 1.6) // the star faces forward, with a little wobble

      // Pop parts in at their delay time. The star overshoots and settles.
      for (const { object, delay, duration } of growingParts) {
        const age = Math.max(0, time - delay)
        const scale = easeOut((time - delay) / duration)
        const bounce = object === star ? 1 + 0.11 * sin(8 * age) * Math.exp(-2 * age) : 1
        object.visible = scale > 0
        object.scale.setScalar(scale * bounce)
      }

      glowMaterial.uniforms.clock.value = time
      glowMaterial.uniforms.pixels.value = canvas.height * 1.54

      flakes.forEach(({ x, y, z, speed }, i) => {
        const sway = 0.32 * sin(time * 0.68 + i)
        const fallen = (y + time * (0.35 + 0.62 * speed)) % 16
        flakePositions.setXYZ(i, x + sway, 12 - fallen, z)
      })
      flakePositions.needsUpdate = true

      renderer.render(scene, camera)
    }

    let rafId = 0
    let lastFrameTime = performance.now()

    function frame(now: number) {
      const dt = Math.min(0.1, (now - lastFrameTime) / 1000)
      lastFrameTime = now

      time += dt
      // Slow auto-rotation, a bit faster once the intro is over.
      if (dragStartX === null) angle += dt * (0.08 + 0.047 * easeOut((time - 7) / 3))

      drawFrame()
      rafId = requestAnimationFrame(frame)
    }

    if (reduceMotion) {
      // Jump to the finished state and render a single static frame.
      time = 10
      drawFrame()
    } else {
      rafId = requestAnimationFrame(frame)
    }

    // ---------- Cleanup ----------
    return () => {
      cancelAnimationFrame(rafId)
      resizeObserver.disconnect()
      canvas.removeEventListener('pointerdown', onPointerDown)
      canvas.removeEventListener('pointermove', onPointerMove)
      canvas.removeEventListener('lostpointercapture', onLostPointerCapture)

      scene.traverse(object => {
        const node = object as THREE.Mesh
        node.geometry?.dispose()
        const material = node.material as THREE.Material | THREE.Material[] | undefined
        if (Array.isArray(material)) material.forEach(m => m.dispose())
        else material?.dispose()
      })
      renderer.dispose()
      renderer.forceContextLoss()
      canvas.remove()
    }
  }, [])

  return (
    <div className="c-christmas-tree" aria-hidden="true">
      <div className="c-christmas-tree-stage" ref={stageRef} />
    </div>
  )
}
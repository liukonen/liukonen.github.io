import { useEffect, useRef } from 'preact/hooks'
import * as THREE from 'three'

const MAX_PARTICLES = 6000

interface Particle {
  position: THREE.Vector3
  velocity: THREE.Vector3
  life: number
  maxLife: number
  color: THREE.Color
  size: number
  gravity: number
  drag: number
}

interface Rocket {
  position: THREE.Vector3
  velocity: THREE.Vector3
  targetY: number
  color: THREE.Color
}

/**
 * New Year celebration: a Three.js fireworks particle system (rockets that
 * burst into fading sparks with gravity) plus a champagne bottle whose cork
 * pops and sprays fizz. Used on Dec 31st / Jan 1st in place of the tree.
 */
export default function NewYearCelebration() {
  const mountRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    const container = mountRef.current
    if (!container) return

    // ---------- Scene setup ----------
    const scene = new THREE.Scene()
    const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 100)
    const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true })
    const canvas = renderer.domElement

    canvas.style.display = 'block'
    canvas.style.width = '100%'
    canvas.style.height = '100%'
    container.appendChild(canvas)

    function resize() {
      const width = container?.clientWidth || 1
      const height = container?.clientHeight || 1
      camera.aspect = width / height
      camera.updateProjectionMatrix()
      renderer.setPixelRatio(Math.min(globalThis.devicePixelRatio || 1, 2))
      renderer.setSize(width, height, false)
    }
    resize()
    const resizeObserver = new ResizeObserver(() => resize())
    resizeObserver.observe(container)

    camera.position.set(0, 5, 16)
    camera.lookAt(0, 4, 0)

    scene.add(new THREE.HemisphereLight(0xffffff, 0x101020, 1.4))
    const keyLight = new THREE.DirectionalLight(0xfff2cb, 2.2)
    keyLight.position.set(-4, 12, 6)
    scene.add(keyLight)
    const fillLight = new THREE.DirectionalLight(0x8ecbff, 0.7)
    fillLight.position.set(6, 6, -6)
    scene.add(fillLight)

    // ---------- Particle pool ----------
    const MAX = MAX_PARTICLES
    const positions = new Float32Array(MAX * 3)
    const pcolors = new Float32Array(MAX * 3)
    const sizes = new Float32Array(MAX)
    const alphas = new Float32Array(MAX)

    const particleGeometry = new THREE.BufferGeometry()
    particleGeometry.setAttribute('position', new THREE.BufferAttribute(positions, 3))
    particleGeometry.setAttribute('pcolor', new THREE.BufferAttribute(pcolors, 3))
    particleGeometry.setAttribute('size', new THREE.BufferAttribute(sizes, 1))
    particleGeometry.setAttribute('alpha', new THREE.BufferAttribute(alphas, 1))
    particleGeometry.setDrawRange(0, 0)

    const particleMaterial = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: `
        attribute vec3 pcolor;
        attribute float size;
        attribute float alpha;
        varying vec3 vColor;
        varying float vAlpha;
        void main() {
          vColor = pcolor;
          vAlpha = alpha;
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * mv;
          gl_PointSize = size * 320.0 / -mv.z;
        }
      `,
      fragmentShader: `
        varying vec3 vColor;
        varying float vAlpha;
        void main() {
          float d = length(gl_PointCoord - 0.5) * 2.0;
          float core = exp(-8.0 * d * d);
          float halo = max(0.0, 1.0 - d) * 0.6;
          float a = (core + halo) * vAlpha;
          gl_FragColor = vec4(vColor * (0.4 + 2.4 * core), a);
        }
      `,
    })

    const particlePoints = new THREE.Points(particleGeometry, particleMaterial)
    particlePoints.frustumCulled = false
    scene.add(particlePoints)

    const particles: Particle[] = []
    function addParticle(p: Particle) {
      if (particles.length < MAX) particles.push(p)
    }

    function syncParticleBuffer() {
      const count = particles.length
      for (let i = 0; i < count; i++) {
        const p = particles[i]
        const i3 = i * 3
        positions[i3] = p.position.x
        positions[i3 + 1] = p.position.y
        positions[i3 + 2] = p.position.z
        pcolors[i3] = p.color.r
        pcolors[i3 + 1] = p.color.g
        pcolors[i3 + 2] = p.color.b
        sizes[i] = p.size
        alphas[i] = Math.max(0, p.life / p.maxLife)
      }
      particleGeometry.setDrawRange(0, count)
      particleGeometry.attributes.position.needsUpdate = true
      particleGeometry.attributes.pcolor.needsUpdate = true
      particleGeometry.attributes.size.needsUpdate = true
      particleGeometry.attributes.alpha.needsUpdate = true
    }

    // ---------- Fireworks ----------
    const FIREWORK_COLORS = [0xff2d55, 0xffd60a, 0x30d158, 0x0a84ff, 0xbf5af2, 0xff9f0a, 0xffffff]
    const rockets: Rocket[] = []
    let nextFireworkTime = 0.3
    let fireworkTime = 0

    const rand = (min: number, max: number) => min + Math.random() * (max - min)

    function launchRocket() {
      const color = new THREE.Color(FIREWORK_COLORS[Math.floor(Math.random() * FIREWORK_COLORS.length)])
      const startX = rand(-5, 5)
      const startZ = rand(-3, 3)
      const targetY = rand(6.5, 10)
      rockets.push({
        position: new THREE.Vector3(startX, 0, startZ),
        velocity: new THREE.Vector3(rand(-0.6, 0.6), rand(7, 9.5), rand(-0.4, 0.4)),
        targetY,
        color,
      })
    }

    function explodeRocket(rocket: Rocket) {
      // central flash
      addParticle({
        position: rocket.position.clone(),
        velocity: new THREE.Vector3(0, 0, 0),
        life: 0.35,
        maxLife: 0.35,
        color: new THREE.Color(0xfff6d8),
        size: 2.4,
        gravity: 0,
        drag: 0,
      })

      const count = 160
      for (let i = 0; i < count; i++) {
        const u = Math.random()
        const v = Math.random()
        const theta = 2 * Math.PI * u
        const phi = Math.acos(2 * v - 1)
        const dir = new THREE.Vector3(
          Math.sin(phi) * Math.cos(theta),
          Math.cos(phi),
          Math.sin(phi) * Math.sin(theta)
        )
        const speed = rand(2.2, 6.5)
        const tint = rocket.color.clone().offsetHSL(rand(-0.05, 0.05), 0, rand(-0.05, 0.15))
        addParticle({
          position: rocket.position.clone(),
          velocity: dir.multiplyScalar(speed),
          life: rand(1.1, 2.0),
          maxLife: 2.0,
          color: tint,
          size: rand(0.45, 1.05),
          gravity: 3.6,
          drag: 1.25,
        })
      }
    }

    function updateFireworks(dt: number) {
      fireworkTime += dt
      if (fireworkTime >= nextFireworkTime) {
        launchRocket()
        nextFireworkTime = fireworkTime + rand(0.45, 1.15)
      }

      for (let i = rockets.length - 1; i >= 0; i--) {
        const rocket = rockets[i]
        rocket.velocity.y -= 3.2 * dt
        rocket.position.addScaledVector(rocket.velocity, dt)

        // trail spark behind the rising rocket
        if (Math.random() < 0.85) {
          addParticle({
            position: rocket.position.clone(),
            velocity: new THREE.Vector3(rand(-0.4, 0.4), rand(-0.5, 0.1), rand(-0.4, 0.4)),
            life: rand(0.25, 0.5),
            maxLife: 0.5,
            color: new THREE.Color(0xffc66a),
            size: rand(0.2, 0.4),
            gravity: 1.5,
            drag: 1.5,
          })
        }

        if (rocket.position.y >= rocket.targetY || rocket.velocity.y <= 0) {
          explodeRocket(rocket)
          rockets.splice(i, 1)
        }
      }
    }

    // ---------- Champagne bottle ----------
    const bottleGroup = new THREE.Group()
    const glassMaterial = new THREE.MeshPhongMaterial({
      color: 0x0f5132,
      shininess: 90,
      specular: 0xa8ffd0,
    })

    // Bottle silhouette via lathe profile
    const bottleProfile = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.5, 0.0),
      new THREE.Vector2(0.5, 1.55),
      new THREE.Vector2(0.43, 1.85),
      new THREE.Vector2(0.2, 2.2),
      new THREE.Vector2(0.17, 2.5),
      new THREE.Vector2(0.21, 2.62),
    ]
    const bottleGeometry = new THREE.LatheGeometry(bottleProfile, 32)
    const bottleMesh = new THREE.Mesh(bottleGeometry, glassMaterial)
    bottleGroup.add(bottleMesh)

    // Gold foil neck band
    const foilMaterial = new THREE.MeshPhongMaterial({ color: 0xd9b24a, shininess: 80, specular: 0xfff1b0 })
    const foil = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.5, 24), foilMaterial)
    foil.position.y = 2.42
    bottleGroup.add(foil)

    // Cork (hidden initially until it pops)
    const corkMaterial = new THREE.MeshPhongMaterial({ color: 0xcaa46a, shininess: 10 })
    const cork = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.32, 16), corkMaterial)
    const corkHome = new THREE.Vector3(0, 2.72, 0)
    cork.position.copy(corkHome)
    cork.visible = false
    bottleGroup.add(cork)

    const BOTTLE_Z = 4.5
    bottleGroup.position.set(-1, 0, BOTTLE_Z)
    bottleGroup.rotation.y = -0.3
    scene.add(bottleGroup)

    // Cork flight state
    const POP_INTERVAL = 4.5
    let nextPopTime = 0.8
    let corkFlying = false
    let corkVelocity = new THREE.Vector3()

    function mouthWorld() {
      return bottleGroup.localToWorld(new THREE.Vector3(0, 2.66, 0))
    }

    function triggerPop() {
      corkFlying = true
      cork.visible = true
      cork.position.copy(corkHome)
      cork.rotation.set(0, 0, 0)
      corkVelocity.set(rand(-0.8, 0.8), rand(7, 9.5), rand(-0.4, 0.4))

      // Fizz burst out of the bottle mouth
      const mouth = mouthWorld()
      for (let i = 0; i < 90; i++) {
        const spread = rand(-1, 1)
        addParticle({
          position: mouth.clone(),
          velocity: new THREE.Vector3(spread * 1.6 + rand(-0.4, 0.4), rand(2.5, 6.0), rand(-1.6, 1.6)),
          life: rand(0.7, 1.5),
          maxLife: 1.5,
          color: new THREE.Color(0xfff8e0),
          size: rand(0.25, 0.55),
          gravity: 4.5,
          drag: 0.9,
        })
      }
    }

    function updateChampagne(dt: number) {
      if (corkFlying) {
        corkVelocity.y -= 12 * dt
        cork.position.addScaledVector(corkVelocity, dt)
        cork.rotation.x += dt * 9
        cork.rotation.z += dt * 5
        if (cork.position.y < corkHome.y) {
          corkFlying = false
          cork.visible = false
        }
      }
    }

    // Check when to pop
    // (call from update loop via time)
    function checkPop(timeNow: number) {
      if (timeNow >= nextPopTime) {
        triggerPop()
        nextPopTime = timeNow + POP_INTERVAL
      }
    }

    // ---------- Particle update ----------
    function updateParticles(dt: number) {
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i]
        p.velocity.y -= p.gravity * dt
        p.velocity.multiplyScalar(Math.max(0, 1 - p.drag * dt))
        p.position.addScaledVector(p.velocity, dt)
        p.life -= dt
        if (p.life <= 0) particles.splice(i, 1)
      }
    }

    // ---------- Main loop ----------
    let time = 0
    let lastFrameTime = performance.now()

    function frame(now: number) {
      const dt = Math.min(0.05, (now - lastFrameTime) / 1000)
      lastFrameTime = now
      time += dt

      checkPop(time)
      updateFireworks(dt)
      updateChampagne(dt)
      updateParticles(dt)
      syncParticleBuffer()

      renderer.render(scene, camera)
      requestAnimationFrame(frame)
    }

    let rafId = requestAnimationFrame(frame)

    // ---------- Cleanup ----------
    return () => {
      cancelAnimationFrame(rafId)
      resizeObserver.disconnect()
      particleGeometry.dispose()
      particleMaterial.dispose()
      bottleGeometry.dispose()
      glassMaterial.dispose()
      foilMaterial.dispose()
      renderer.dispose()
      renderer.forceContextLoss()
      canvas.remove()
    }
  }, [])

  return (
    <div className="c-new-year-overlay">
      <div className="c-new-year-message">
        <h3>Happy New Year!</h3>
      </div>
      <div ref={mountRef} className="c-new-year-canvas" />
    </div>
  )
}

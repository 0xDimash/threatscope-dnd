import * as THREE from 'three'

const app = document.querySelector<HTMLDivElement>('#app')

if (!app) {
  throw new Error('#app container is missing')
}

const scene = new THREE.Scene()
scene.background = new THREE.Color(0x05070f)

const camera = new THREE.PerspectiveCamera(
  50,
  window.innerWidth / window.innerHeight,
  0.1,
  100,
)
camera.position.set(0, 1.5, 4)
camera.lookAt(0, 0, 0)

const renderer = new THREE.WebGLRenderer({ antialias: true })
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
renderer.setSize(window.innerWidth, window.innerHeight)
app.appendChild(renderer.domElement)

// The dungeon is empty for now; Task 12 adds the voxel scene.
scene.add(new THREE.AmbientLight(0x334466, 1))

function resize(): void {
  camera.aspect = window.innerWidth / window.innerHeight
  camera.updateProjectionMatrix()
  renderer.setSize(window.innerWidth, window.innerHeight)
}

window.addEventListener('resize', resize)

function frame(): void {
  renderer.render(scene, camera)
  requestAnimationFrame(frame)
}

frame()

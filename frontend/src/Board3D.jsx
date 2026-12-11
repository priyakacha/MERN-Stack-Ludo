import { Canvas } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import './Board3D.css'

const COLORS = { red: '#e4473f', green: '#69c84d', blue: '#419bd5', yellow: '#f2b92e' }

function Piece({ position, color }) {
  return <group position={position}>
    <mesh castShadow position={[0, .22, 0]}>
      <cylinderGeometry args={[.16, .22, .34, 24]} />
      <meshStandardMaterial color={COLORS[color]} roughness={.32} metalness={.08} />
    </mesh>
    <mesh castShadow position={[0, .48, 0]}>
      <sphereGeometry args={[.16, 24, 16]} />
      <meshStandardMaterial color={COLORS[color]} roughness={.25} />
    </mesh>
  </group>
}

function HomeArea({ position, color }) {
  const pieces = [[-.42, 0, -.38], [.42, 0, -.38], [-.42, 0, .38], [.42, 0, .38]]
  return <group position={position}>
    <mesh receiveShadow position={[0, .07, 0]}>
      <boxGeometry args={[2.3, .14, 2.3]} />
      <meshStandardMaterial color={COLORS[color]} roughness={.42} />
    </mesh>
    {pieces.map((piece, index) => <Piece key={index} position={piece} color={color} />)}
  </group>
}

function BoardScene() {
  const tiles = []
  for (let row = -6; row <= 6; row += 1) {
    for (let col = -6; col <= 6; col += 1) {
      const isPath = Math.abs(row) <= 1 || Math.abs(col) <= 1
      if (isPath) tiles.push([col * .42, .18, row * .42])
    }
  }
  return <Canvas className="board-canvas" shadows camera={{ position: [0, 9.5, 8.8], fov: 36 }}>
    <color attach="background" args={['#c99158']} />
    <ambientLight intensity={1.4} />
    <directionalLight castShadow position={[-4, 8, 5]} intensity={3} shadow-mapSize={[2048, 2048]} />
    <group rotation={[0, 0.05, 0]}>
      <mesh receiveShadow position={[0, -.28, 0]}>
        <boxGeometry args={[7.6, .55, 7.6]} />
        <meshStandardMaterial color="#8a4c28" roughness={.36} />
      </mesh>
      <mesh receiveShadow position={[0, .03, 0]}>
        <boxGeometry args={[7.05, .18, 7.05]} />
        <meshStandardMaterial color="#f2dfb9" roughness={.62} />
      </mesh>
      {tiles.map(([x, y, z], index) => <mesh key={index} receiveShadow position={[x, y, z]}>
        <boxGeometry args={[.39, .06, .39]} />
        <meshStandardMaterial color="#f7e9c9" roughness={.75} />
      </mesh>)}
      <HomeArea position={[-2.15, .15, -2.15]} color="red" />
      <HomeArea position={[2.15, .15, -2.15]} color="green" />
      <HomeArea position={[-2.15, .15, 2.15]} color="blue" />
      <HomeArea position={[2.15, .15, 2.15]} color="yellow" />
      <mesh receiveShadow position={[0, .2, 0]} rotation={[0, Math.PI / 4, 0]}>
        <boxGeometry args={[2.1, .12, 2.1]} />
        <meshStandardMaterial color="#f5e5c3" />
      </mesh>
      <mesh position={[0, .28, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[.85, 4]} />
        <meshStandardMaterial color="#e4473f" />
      </mesh>
      <mesh position={[0, .29, 0]} rotation={[-Math.PI / 2, 0, Math.PI / 2]}>
        <circleGeometry args={[.85, 4]} />
        <meshStandardMaterial color="#f2b92e" />
      </mesh>
      <mesh position={[0, .3, 0]} rotation={[-Math.PI / 2, 0, Math.PI]}>
        <circleGeometry args={[.85, 4]} />
        <meshStandardMaterial color="#419bd5" />
      </mesh>
      <mesh position={[0, .31, 0]} rotation={[-Math.PI / 2, 0, -Math.PI / 2]}>
        <circleGeometry args={[.85, 4]} />
        <meshStandardMaterial color="#69c84d" />
      </mesh>
    </group>
    <OrbitControls enablePan={false} minDistance={6} maxDistance={12} maxPolarAngle={Math.PI / 2.15} />
  </Canvas>
}

export default function Board3D() { return <BoardScene /> }

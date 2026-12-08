const scene = new THREE.Scene();
scene.background = new THREE.Color(0x87CEEB);

const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
const renderer = new THREE.WebGLRenderer();
renderer.setSize(window.innerWidth, window.innerHeight);
document.getElementById('game').appendChild(renderer.domElement);

const light = new THREE.DirectionalLight(0xffffff, 1);
light.position.set(5, 10, 5);
scene.add(light);
scene.add(new THREE.AmbientLight(0x404040));

const floor = new THREE.Mesh(new THREE.PlaneGeometry(50, 50), new THREE.MeshLambertMaterial({ color: 0x228B22 }));
floor.rotation.x = -Math.PI / 2;
scene.add(floor);

// ВАЖНО: указываем полный путь к файлу через window.location.href
const basePath = window.location.href.replace('index.html', '').replace(/\/$/, '');
const modelPath = basePath + '/scene.gltf';

const loader = new THREE.GLTFLoader();
loader.load(modelPath, function (gltf) {
    const monster = gltf.scene;
    monster.position.set(0, 0, -5);
    monster.scale.set(2, 2, 2);
    scene.add(monster);
    console.log("Модель загружена!");
}, undefined, function (error) {
    console.error('Ошибка загрузки:', error);
});

camera.position.set(0, 2, 5);
camera.lookAt(0, 0, -5);

function animate() {
    requestAnimationFrame(animate);
    renderer.render(scene, camera);
}
animate();

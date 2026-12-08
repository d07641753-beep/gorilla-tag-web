const scene = new THREE.Scene();
scene.background = new THREE.Color(0x87CEEB);

const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
const renderer = new THREE.WebGLRenderer();
renderer.setSize(window.innerWidth, window.innerHeight);
document.getElementById('game').appendChild(renderer.domElement);

// Освещение
const light = new THREE.DirectionalLight(0xffffff, 1);
light.position.set(5, 10, 5);
scene.add(light);
scene.add(new THREE.AmbientLight(0x404040));

// Пол
const floor = new THREE.Mesh(new THREE.PlaneGeometry(50, 50), new THREE.MeshLambertMaterial({ color: 0x228B22 }));
floor.rotation.x = -Math.PI / 2;
scene.add(floor);
scene.add(new THREE.GridHelper(50, 50, 0x000000, 0x000000));

// Игрок
const player = new THREE.Mesh(
    new THREE.BoxGeometry(1, 1.5, 1),
    new THREE.MeshLambertMaterial({ color: 0x8B4513 })
);
player.position.y = 0.75;
scene.add(player);

// Загрузка бабуина
const basePath = window.location.href.replace('index.html', '').replace(/\/$/, '');
const modelPath = basePath + '/scene.gltf';
let monster = null;

const loader = new THREE.GLTFLoader();
loader.load(modelPath, function (gltf) {
    monster = gltf.scene;
    monster.position.set(0, 0, -10);
    monster.scale.set(2, 2, 2);
    scene.add(monster);
}, undefined, function (error) {
    console.error('Ошибка загрузки:', error);
});

// Физика
let velocityY = 0;
let isGrounded = true;
const gravity = -0.015;

// Две руки
let leftHandPrevY = 0;
let rightHandPrevY = 0;

const videoElement = document.getElementById('video');
const hands = new Hands({locateFile: (file) => {
    return `https://cdn.jsdelivr.net/npm/@mediapipe/hands/${file}`;
}});

hands.setOptions({
    maxNumHands: 2, // Отслеживаем две руки
    modelComplexity: 0,
    minDetectionConfidence: 0.5,
    minTrackingConfidence: 0.5
});

hands.onResults((results) => {
    if (results.multiHandLandmarks && results.multiHandLandmarks.length > 0) {
        
        results.multiHandLandmarks.forEach((landmarks, index) => {
            const wrist = landmarks[0];
            let handY = wrist.y;

            // Левая рука
            if (index === 0) {
                let movement = handY - leftHandPrevY;
                if (movement > 0.05 && isGrounded) {
                    velocityY = 0.35;
                    isGrounded = false;
                }
                leftHandPrevY = handY;
            }
            // Правая рука
            else if (index === 1) {
                let movement = handY - rightHandPrevY;
                if (movement > 0.05 && isGrounded) {
                    velocityY = 0.35;
                    isGrounded = false;
                }
                rightHandPrevY = handY;
            }
        });
    }
});

// Запуск камеры
const cameraUtils = new Camera(videoElement, {
    onFrame: async () => { await hands.send({image: videoElement}); },
    width: 640,
    height: 480,
    facingMode: 'environment'
});
cameraUtils.start();

// Игровой цикл
function animate() {
    requestAnimationFrame(animate);
    
    velocityY += gravity;
    player.position.y += velocityY;

    if (player.position.y <= 0.75) {
        player.position.y = 0.75;
        velocityY = 0;
        isGrounded = true;
    }

    camera.position.set(player.position.x, player.position.y + 0.5, player.position.z + 5);
    camera.lookAt(player.position.x, player.position.y + 0.5, player.position.z - 10);

    if (monster) {
        let dist = player.position.distanceTo(monster.position);
        let speed = dist < 10 ? 0.08 : 0.02;
        let dir = new THREE.Vector3().subVectors(player.position, monster.position).normalize();
        monster.position.x += dir.x * speed;
        monster.position.z += dir.z * speed;
        monster.lookAt(player.position.x, monster.position.y, player.position.z);
    }

    renderer.render(scene, camera);
}
animate();

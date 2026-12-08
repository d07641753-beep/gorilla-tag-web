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
const player = new THREE.Group();
player.position.y = 0.75;
scene.add(player);

const playerBody = new THREE.Mesh(
    new THREE.BoxGeometry(1, 1.5, 1),
    new THREE.MeshLambertMaterial({ color: 0x8B4513 })
);
player.add(playerBody);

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

// Переменные для рук (прыжки)
let leftHandPrevY = 0;
let rightHandPrevY = 0;

const videoElement = document.getElementById('video');
const hands = new Hands({locateFile: (file) => {
    return `https://cdn.jsdelivr.net/npm/@mediapipe/hands/${file}`;
}});

hands.setOptions({
    maxNumHands: 2,
    modelComplexity: 0,
    minDetectionConfidence: 0.5,
    minTrackingConfidence: 0.5
});

hands.onResults((results) => {
    if (results.multiHandLandmarks && results.multiHandLandmarks.length > 0) {
        results.multiHandLandmarks.forEach((landmarks, index) => {
            const wrist = landmarks[0];
            let handY = wrist.y;

            // Прыжок от левой руки
            if (index === 0) {
                if (handY - leftHandPrevY > 0.05 && isGrounded) {
                    velocityY = 0.35;
                    isGrounded = false;
                }
                leftHandPrevY = handY;
            }
            // Прыжок от правой руки
            else if (index === 1) {
                if (handY - rightHandPrevY > 0.05 && isGrounded) {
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

// --- Управление поворотом через гироскоп телефона ---
let targetRotation = 0;
let currentRotation = 0;

window.addEventListener('deviceorientation', (event) => {
    // event.alpha — это поворот телефона вокруг вертикальной оси (компас)
    // Берем значение и преобразуем в радианы
    if (event.alpha !== null) {
        targetRotation = -event.alpha * (Math.PI / 180);
    }
}, true);

// Игровой цикл
function animate() {
    requestAnimationFrame(animate);
    
    // Плавный поворот камеры к целевому углу
    currentRotation += (targetRotation - currentRotation) * 0.1; 

    // Применяем поворот к игроку
    player.rotation.y = currentRotation;

    // Физика
    velocityY += gravity;
    player.position.y += velocityY;

    if (player.position.y <= 0.75) {
        player.position.y = 0.75;
        velocityY = 0;
        isGrounded = true;
    }

    // Камера сзади игрока
    const camOffset = new THREE.Vector3(0, 1.5, 5);
    const camPos = camOffset.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), currentRotation);
    camera.position.copy(player.position).add(camPos);
    camera.lookAt(player.position);

    // Погоня бабуина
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

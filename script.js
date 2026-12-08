const scene = new THREE.Scene();
scene.background = new THREE.Color(0x87CEEB);

const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
const renderer = new THREE.WebGLRenderer();
renderer.setSize(window.innerWidth, window.innerHeight);
document.getElementById('game').appendChild(renderer.domElement);

// --- УСИЛЕННОЕ ОСВЕЩЕНИЕ ---
const ambientLight = new THREE.AmbientLight(0xffffff, 1.5); // Яркий общий свет
scene.add(ambientLight);

const dirLight = new THREE.DirectionalLight(0xffffff, 2); // Направленный свет
dirLight.position.set(10, 20, 10);
scene.add(dirLight);

const backLight = new THREE.DirectionalLight(0xffffff, 1); // Подсветка сзади
backLight.position.set(-10, 10, -10);
scene.add(backLight);

// Пол и сетка
const floor = new THREE.Mesh(new THREE.PlaneGeometry(50, 50), new THREE.MeshLambertMaterial({ color: 0x228B22 }));
floor.rotation.x = -Math.PI / 2;
scene.add(floor);
scene.add(new THREE.GridHelper(50, 50, 0x000000, 0x000000));

// Игрок
const player = new THREE.Group();
player.position.y = 0.75;
scene.add(player);

// Старое тело (скрываем)
const bodyMat = new THREE.MeshLambertMaterial({ color: 0x8B4513 });
const playerBody = new THREE.Mesh(new THREE.BoxGeometry(1, 1.5, 1), bodyMat);
player.add(playerBody);

// Руки (скрываем их визуал, чтобы не было оранжевых кубиков, но оставляем для физики)
const armGeo = new THREE.BoxGeometry(0.3, 1, 0.3);
const leftArm = new THREE.Mesh(armGeo, bodyMat);
leftArm.position.set(-0.65, 0.75, 0);
leftArm.visible = false; // Скрываем куб-руку
player.add(leftArm);

const rightArm = new THREE.Mesh(armGeo, bodyMat);
rightArm.position.set(0.65, 0.75, 0);
rightArm.visible = false; // Скрываем куб-руку
player.add(rightArm);

// Пути к файлам
const basePath = window.location.href.replace('index.html', '').replace(/\/$/, '');
const loader = new THREE.GLTFLoader();

// 1. Бабуин
let monster = null;
const monsterPath = basePath + '/scene.gltf';
loader.load(monsterPath, function (gltf) {
    monster = gltf.scene;
    monster.position.set(0, 0, -10);
    monster.scale.set(2, 2, 2);
    
    // Принудительно применяем текстуры (если они не подгрузились)
    monster.traverse((child) => {
        if (child.isMesh) {
            child.material.needsUpdate = true;
        }
    });
    
    scene.add(monster);
}, undefined, function (error) {
    console.error('Ошибка загрузки бабуина:', error);
});

// 2. Обезьяна (Игрок)
const gorillaPath = basePath + '/gorilla.gltf';
loader.load(gorillaPath, function (gltf) {
    player.remove(playerBody); // Удаляем старый куб
    
    const gorillaModel = gltf.scene;
    gorillaModel.scale.set(1.5, 1.5, 1.5);
    gorillaModel.position.set(0, -0.75, 0); 
    
    // Принудительно применяем текстуры
    gorillaModel.traverse((child) => {
        if (child.isMesh) {
            child.material.needsUpdate = true;
        }
    });

    player.add(gorillaModel);
    console.log("Обезьяна загружена!");
}, undefined, function (error) {
    console.error('Ошибка загрузки обезьяны:', error);
});

// Физика
let velocityY = 0;
let isGrounded = true;
const gravity = -0.015;
let monsterSpeed = 0.08;

// Состояние рук
let leftHandPrevY = 0;
let rightHandPrevY = 0;
let leftArmAttached = true;
let rightArmAttached = true;
const tornLimbs = [];

// Камера телефона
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

            if (index === 0) { 
                if (handY - leftHandPrevY > 0.05 && isGrounded) {
                    velocityY = 0.35;
                    isGrounded = false;
                }
                leftHandPrevY = handY;
            } else if (index === 1) { 
                if (handY - rightHandPrevY > 0.05 && isGrounded) {
                    velocityY = 0.35;
                    isGrounded = false;
                }
                rightHandPrevY = handY;
            }
        });
    }
});

const cameraUtils = new Camera(videoElement, {
    onFrame: async () => { await hands.send({image: videoElement}); },
    width: 640,
    height: 480,
    facingMode: 'environment'
});
cameraUtils.start();

// Гироскоп
let targetRotation = 0;
let currentRotation = 0;

window.addEventListener('deviceorientation', (event) => {
    if (event.alpha !== null) {
        targetRotation = -event.alpha * (Math.PI / 180);
    }
}, true);

// Кнопка респавна
const respawnBtn = document.getElementById('respawn-btn');
respawnBtn.addEventListener('click', () => {
    location.reload();
});

// Звук
let audioCtx = null;
function playTearSound() {
    if (!audioCtx) {
        audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    }
    if (audioCtx.state === 'suspended') audioCtx.resume();

    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(150, audioCtx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(50, audioCtx.currentTime + 0.3);

    gain.gain.setValueAtTime(0.3, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.3);

    osc.connect(gain);
    gain.connect(audioCtx.destination);

    osc.start();
    osc.stop(audioCtx.currentTime + 0.3);
}

// Игровой цикл
function animate() {
    requestAnimationFrame(animate);
    
    currentRotation += (targetRotation - currentRotation) * 0.1; 
    player.rotation.y = currentRotation;

    velocityY += gravity;
    player.position.y += velocityY;

    if (player.position.y <= 0.75) {
        player.position.y = 0.75;
        velocityY = 0;
        isGrounded = true;
    }

    const camOffset = new THREE.Vector3(0, 1.5, 5);
    const camPos = camOffset.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), currentRotation);
    camera.position.copy(player.position).add(camPos);
    
    if (monster && player.position.distanceTo(monster.position) < 3.5) {
        camera.position.x += (Math.random() - 0.5) * 0.2;
        camera.position.y += (Math.random() - 0.5) * 0.2;
    }
    
    camera.lookAt(player.position);

    if (monster) {
        let dist = player.position.distanceTo(monster.position);
        let speed = dist < 10 ? monsterSpeed : 0.02;
        let dir = new THREE.Vector3().subVectors(player.position, monster.position).normalize();
        monster.position.x += dir.x * speed;
        monster.position.z += dir.z * speed;
        monster.lookAt(player.position.x, monster.position.y, player.position.z);
        
        if (dist < 3.5) {
            if (leftArmAttached) {
                leftArmAttached = false;
                // Оторванную руку делаем видимой, чтобы она упала
                leftArm.visible = true;
                scene.attach(leftArm); 
                tornLimbs.push({ mesh: leftArm, vel: new THREE.Vector3((Math.random()-0.5)*0.3, 0.3, (Math.random()-0.5)*0.3) });
                playTearSound();
            } 
            else if (rightArmAttached) {
                rightArmAttached = false;
                rightArm.visible = true;
                scene.attach(rightArm);
                tornLimbs.push({ mesh: rightArm, vel: new THREE.Vector3((Math.random()-0.5)*0.3, 0.3, (Math.random()-0.5)*0.3) });
                playTearSound();
                
                respawnBtn.classList.add('active');
            }
        }
    }

    for (let i = tornLimbs.length - 1; i >= 0; i--) {
        let limb = tornLimbs[i];
        limb.vel.y += gravity;
        limb.mesh.position.add(limb.vel);
        
        if (limb.mesh.position.y < 0) {
            limb.mesh.position.y = 0;
            limb.vel.y *= -0.5;
            limb.vel.x *= 0.8;
            limb.vel.z *= 0.8;
        }
    }

    renderer.render(scene, camera);
}
animate();

// Farmacia Simulador — vista libre 3D inspirada en management sim
const $ = s => document.querySelector(s);
const prod = id => PRODUCTOS.find(p => p.id === id);

let E, scene, camera, renderer, clock, player, customers = [], shelfMeshes = [], productMeshes = [];
let keys = {}, touchMove = {x:0,y:0}, animId;
let progress = JSON.parse(localStorage.getItem("farmatodoProgress") || '{"best":0,"served":0}');

function saveProgress() { localStorage.setItem("farmatodoProgress", JSON.stringify(progress)); }

function pantalla(id) {
  document.querySelectorAll(".pantalla").forEach(p => p.hidden = p.id !== id);
  if (id === "inicio") $("#recordInicio").textContent = "Mejor: " + (progress.best || "—");
}

function empezar(total, reloj) {
  clearInterval(E?.timer);
  if (animId) cancelAnimationFrame(animId);
  E = {
    fila: mezclar([...CASOS]).slice(0, total),
    i: -1, puntos: 0, aciertos: 0, errores: [], reloj, bolsa: [], cat: 0, preguntasHechas: new Set(),
    nearShelf: false, nearCounter: false
  };
  pantalla("juego");
  iniciarMundo();
  siguienteCliente();
}

function mezclar(a) {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function iniciarMundo() {
  const container = $("#mundo");
  container.innerHTML = "";
  scene = new THREE.Scene();
  scene.background = new THREE.Color(0xb0c4de);
  scene.fog = new THREE.Fog(0xb0c4de, 18, 35);

  camera = new THREE.PerspectiveCamera(65, container.clientWidth / container.clientHeight, 0.1, 100);
  camera.position.set(0, 1.65, 4);

  renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setSize(container.clientWidth, container.clientHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  container.appendChild(renderer.domElement);

  scene.add(new THREE.HemisphereLight(0xffffff, 0x666666, 1.4));
  const sun = new THREE.DirectionalLight(0xfff5e0, 1.2);
  sun.position.set(5, 12, 6);
  sun.castShadow = true;
  scene.add(sun);

  // Suelo
  const floor = new THREE.Mesh(new THREE.BoxGeometry(20, 0.2, 22), new THREE.MeshStandardMaterial({ color: 0xd4b896 }));
  floor.position.y = -0.1;
  floor.receiveShadow = true;
  scene.add(floor);

  // Paredes
  const wallMat = new THREE.MeshStandardMaterial({ color: 0xc5d5e0 });
  scene.add(new THREE.Mesh(new THREE.BoxGeometry(20, 4, 0.3), wallMat).translateY(2).translateZ(-11));
  scene.add(new THREE.Mesh(new THREE.BoxGeometry(0.3, 4, 22), wallMat).translateX(-10).translateY(2));
  scene.add(new THREE.Mesh(new THREE.BoxGeometry(0.3, 4, 22), wallMat).translateX(10).translateY(2));

  // Mostrador
  const counter = new THREE.Mesh(new THREE.BoxGeometry(6, 1.05, 1.4), new THREE.MeshStandardMaterial({ color: 0x2c3e50 }));
  counter.position.set(0, 0.52, 2.5);
  counter.castShadow = true;
  scene.add(counter);
  const top = new THREE.Mesh(new THREE.BoxGeometry(6.2, 0.08, 1.6), new THREE.MeshStandardMaterial({ color: 0xecf0f1 }));
  top.position.set(0, 1.08, 2.5);
  scene.add(top);

  // Estantes largos (estilo video)
  buildShelves();

  // Jugador (farmacéutico)
  player = buildPerson(true, 0);
  player.position.set(0, 0, 3.8);
  scene.add(player);

  clock = new THREE.Clock();
  setupControls();
  animate();
  window.addEventListener("resize", onResize);
}

function buildShelves() {
  const shelfMat = new THREE.MeshStandardMaterial({ color: 0xf5f5f5 });
  const positions = [
    {x: -5.5, z: -6}, {x: -2, z: -6}, {x: 2, z: -6}, {x: 5.5, z: -6},
    {x: -5.5, z: -2.5}, {x: 5.5, z: -2.5}
  ];
  positions.forEach((pos, idx) => {
    const group = new THREE.Group();
    group.position.set(pos.x, 0, pos.z);
    const base = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.15, 0.8), shelfMat);
    base.position.y = 0.1;
    group.add(base);
    for (let h = 0; h < 4; h++) {
      const shelf = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.06, 0.8), shelfMat);
      shelf.position.y = 0.5 + h * 0.55;
      group.add(shelf);
    }
    // Productos visibles
    for (let i = 0; i < 8; i++) {
      const color = [0xe74c3c, 0x3498db, 0x2ecc71, 0xf39c12, 0x9b59b6, 0x1abc9c][i % 6];
      const box = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.35, 0.22), new THREE.MeshStandardMaterial({ color }));
      box.position.set(-0.9 + (i % 4) * 0.6, 0.65 + Math.floor(i / 4) * 0.55, 0);
      group.add(box);
    }
    scene.add(group);
    shelfMeshes.push(group);
  });
}

function buildPerson(isPlayer, index) {
  const g = new THREE.Group();
  const skin = [0xc68642, 0x8d5524, 0xe0ac69][index % 3];
  const shirt = isPlayer ? 0xffffff : [0x3498db, 0xe74c3c, 0x2ecc71, 0x95a5a6][index % 4];
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.2, 0.5, 4, 8), new THREE.MeshStandardMaterial({ color: shirt }));
  body.position.y = 1.0;
  body.castShadow = true;
  g.add(body);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 10), new THREE.MeshStandardMaterial({ color: skin }));
  head.position.y = 1.55;
  g.add(head);
  g.userData = { walking: false, phase: Math.random() * 10 };
  return g;
}

function setupControls() {
  window.addEventListener("keydown", e => keys[e.key.toLowerCase()] = true);
  window.addEventListener("keyup", e => keys[e.key.toLowerCase()] = false);
  // Touch joystick simple
  const joy = $("#joy");
  let start = null;
  joy.addEventListener("touchstart", e => { start = e.touches[0]; e.preventDefault(); }, {passive:false});
  joy.addEventListener("touchmove", e => {
    if (!start) return;
    const t = e.touches[0];
    touchMove.x = Math.max(-1, Math.min(1, (t.clientX - start.clientX) / 40));
    touchMove.y = Math.max(-1, Math.min(1, (t.clientY - start.clientY) / 40));
    e.preventDefault();
  }, {passive:false});
  joy.addEventListener("touchend", () => { touchMove = {x:0,y:0}; start = null; });
  $("#btnInteract").onclick = interact;
}

function interact() {
  if (E.nearCounter) $("#panel").hidden = false;
  else if (E.nearShelf && E.bolsa.length) irABuscar();
}

function onResize() {
  const c = $("#mundo");
  if (!camera) return;
  camera.aspect = c.clientWidth / c.clientHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(c.clientWidth, c.clientHeight);
}

function animate() {
  animId = requestAnimationFrame(animate);
  const dt = clock.getDelta();
  movePlayer(dt);
  checkProximity();
  renderer.render(scene, camera);
}

function movePlayer(dt) {
  const speed = 3.2 * dt;
  let dx = 0, dz = 0;
  if (keys["w"] || keys["arrowup"] || touchMove.y < -0.3) dz -= speed;
  if (keys["s"] || keys["arrowdown"] || touchMove.y > 0.3) dz += speed;
  if (keys["a"] || keys["arrowleft"] || touchMove.x < -0.3) dx -= speed;
  if (keys["d"] || keys["arrowright"] || touchMove.x > 0.3) dx += speed;
  player.position.x = Math.max(-9, Math.min(9, player.position.x + dx));
  player.position.z = Math.max(-9, Math.min(8, player.position.z + dz));
  camera.position.lerp(new THREE.Vector3(player.position.x, 1.65, player.position.z + 1.2), 0.15);
  camera.lookAt(player.position.x, 1.2, player.position.z - 2);
  player.userData.walking = dx !== 0 || dz !== 0;
}

function checkProximity() {
  E.nearCounter = player.position.distanceTo(new THREE.Vector3(0, 0, 2.5)) < 1.8;
  E.nearShelf = shelfMeshes.some(s => player.position.distanceTo(s.position) < 1.6);
}

function siguienteCliente() {
  E.i++;
  E.bolsa = [];
  E.preguntasHechas = new Set();
  $("#panel").hidden = true;
  if (E.i >= E.fila.length) return fin();
  const caso = E.fila[E.i];
  $("#puntos").textContent = E.puntos;
  $("#cola").textContent = E.fila.length - E.i - 1;
  $("#nombreCliente").textContent = caso.nombre;
  $("#diceCliente").textContent = caso.dice;
  $("#avatar").textContent = caso.cara || "🙂";
  $("#speech").hidden = false;
  pintarProductos();
  actualizarBolsa();
}

function pintarProductos() {
  const tabs = $("#tabs"), products = $("#products");
  tabs.innerHTML = ""; products.innerHTML = "";
  CATEGORIAS.forEach((c, i) => {
    const b = document.createElement("button");
    b.textContent = c.split(" ")[0];
    b.onclick = () => { E.cat = i; pintarProductos(); };
    if (i === E.cat) b.classList.add("active");
    tabs.appendChild(b);
  });
  PRODUCTOS.filter(p => p.cat === E.cat).forEach(p => {
    const d = document.createElement("div");
    d.className = "product" + (E.bolsa.includes(p.id) ? " selected" : "");
    d.innerHTML = `<b>${p.nombre}</b><br><small>${p.pres}</small><br>Bs ${p.precio.toLocaleString("es-VE")}`;
    d.onclick = () => toggleProducto(p.id);
    products.appendChild(d);
  });
}

function toggleProducto(id) {
  const i = E.bolsa.indexOf(id);
  if (i >= 0) E.bolsa.splice(i, 1); else E.bolsa.push(id);
  pintarProductos();
  actualizarBolsa();
}

function actualizarBolsa() {
  const b = $("#basket");
  if (!E.bolsa.length) {
    b.textContent = "Selecciona productos";
    $("#btnBuscar").disabled = true;
    $("#btnEntregar").disabled = true;
  } else {
    const total = E.bolsa.reduce((s, id) => s + (prod(id).precio || 0), 0);
    b.textContent = "Total: Bs " + total.toLocaleString("es-VE");
    $("#btnBuscar").disabled = false;
    $("#btnEntregar").disabled = true;
  }
}

function irABuscar() {
  if (!E.bolsa.length) return;
  $("#btnBuscar").disabled = true;
  // Simula ir al estante (teleport + feedback)
  const orig = player.position.clone();
  player.position.set(-5.5, 0, -5.5);
  setTimeout(() => {
    player.position.copy(orig);
    mostrarCobro();
  }, 900);
}

function mostrarCobro() {
  const total = E.bolsa.reduce((s, id) => s + (prod(id).precio || 0), 0);
  const modal = $("#modal");
  modal.innerHTML = `<div class="modal-box"><h3>Cobrar</h3><p>Total: <b>Bs ${total.toLocaleString("es-VE")}</b></p><button class="btn primary" onclick="cobrar()">Cobrar y entregar</button></div>`;
  modal.hidden = false;
}

function cobrar() {
  $("#modal").hidden = true;
  resolver("entregar");
}

function preguntar() {
  const caso = E.fila[E.i];
  if (!caso.preguntas?.length) return alert("No hay más preguntas.");
  const pend = caso.preguntas.filter((_, i) => !E.preguntasHechas.has(i));
  if (!pend.length) return alert("Ya preguntaste todo.");
  const modal = $("#modal");
  modal.innerHTML = `<div class="modal-box"><h3>Preguntar</h3>` +
    pend.map(p => `<button class="btn" onclick="hacerPregunta(${caso.preguntas.indexOf(p)})">${p[0]}</button>`).join("") +
    `<button class="btn secondary" onclick="$('#modal').hidden=true">Cerrar</button></div>`;
  modal.hidden = false;
}

function hacerPregunta(idx) {
  const p = E.fila[E.i].preguntas[idx];
  E.preguntasHechas.add(idx);
  $("#modal").innerHTML = `<div class="modal-box"><p><b>Tú:</b> ${p[0]}</p><p><b>Cliente:</b> ${p[1]}</p><button class="btn primary" onclick="$('#modal').hidden=true">Ok</button></div>`;
}

function resolver(accion) {
  const caso = E.fila[E.i];
  const ok = Array.isArray(caso.accion) ? caso.accion : [caso.accion];
  let correcto = ok.includes(accion);
  let puntos = 0, msg = "";
  if (accion === "entregar") {
    const needed = caso.ok || [];
    const tiene = needed.every(g => g.some(id => E.bolsa.includes(id)));
    const extra = E.bolsa.length > needed.flat().length;
    correcto = correcto && tiene && !extra;
    if (correcto) puntos = 100; else msg = "Producto incorrecto.";
  } else if (correcto) puntos = 80;
  if (correcto) {
    E.puntos += puntos;
    E.aciertos++;
    msg = "¡Bien! " + (caso.explica || "");
  } else {
    E.errores.push({nombre: caso.nombre, explica: caso.explica});
    msg = "Incorrecto. " + (caso.explica || "");
  }
  $("#puntos").textContent = E.puntos;
  const modal = $("#modal");
  modal.innerHTML = `<div class="modal-box"><h3>${correcto?"Correcto":"Revisa"}</h3><p>${msg}</p><button class="btn primary" onclick="$('#modal').hidden=true;siguienteCliente()">Siguiente</button></div>`;
  modal.hidden = false;
}

function fin() {
  if (E.puntos > progress.best) progress.best = E.puntos;
  progress.served = (progress.served || 0) + E.aciertos;
  saveProgress();
  $("#marcador").textContent = `Puntos: ${E.puntos} · Aciertos: ${E.aciertos}/${E.fila.length}`;
  $("#recordFinal").textContent = "Mejor: " + progress.best;
  $("#repaso").innerHTML = E.errores.map(e => `<p><b>${e.nombre}:</b> ${e.explica}</p>`).join("") || "<p>¡Perfecto!</p>";
  pantalla("final");
}

function salir() {
  if (confirm("¿Salir? Se pierde el progreso de esta partida.")) pantalla("inicio");
}

pantalla("inicio");

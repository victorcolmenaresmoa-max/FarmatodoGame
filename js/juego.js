// Turno en la Farmacia — versión móvil 3D (vista de mostrador)
const $ = s => document.querySelector(s);
const prod = id => PRODUCTOS.find(p => p.id === id);

let E, scene, camera, renderer, clock, customerMesh, pharmacistMesh, animId;
let progress = JSON.parse(localStorage.getItem("farmatodoProgress") || '{"best":0,"served":0}');

function saveProgress() {
  localStorage.setItem("farmatodoProgress", JSON.stringify(progress));
}

function pantalla(id) {
  document.querySelectorAll(".pantalla").forEach(p => p.hidden = p.id !== id);
  if (id === "inicio") actualizarRecord();
}

function actualizarRecord() {
  $("#recordInicio").textContent = "Mejor puntuación: " + (progress.best || "—");
}

function empezar(total, reloj) {
  clearInterval(E?.timer);
  if (animId) cancelAnimationFrame(animId);
  E = {
    fila: mezclar([...CASOS]).slice(0, total),
    i: -1,
    puntos: 0,
    aciertos: 0,
    errores: [],
    reloj,
    bolsa: [],
    cat: 0,
    preguntasHechas: new Set()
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
  scene.background = new THREE.Color(0x87ceeb);
  scene.fog = new THREE.Fog(0x87ceeb, 12, 28);

  camera = new THREE.PerspectiveCamera(50, container.clientWidth / container.clientHeight, 0.1, 100);
  camera.position.set(0, 1.6, 3.2);
  camera.lookAt(0, 1.2, -1.5);

  renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
  renderer.setSize(container.clientWidth, container.clientHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  container.appendChild(renderer.domElement);

  const hemi = new THREE.HemisphereLight(0xffffff, 0x444444, 1.2);
  scene.add(hemi);
  const dir = new THREE.DirectionalLight(0xfff5e0, 1.4);
  dir.position.set(3, 8, 5);
  dir.castShadow = true;
  scene.add(dir);

  // Suelo y mostrador
  const floor = new THREE.Mesh(new THREE.BoxGeometry(12, 0.2, 16), new THREE.MeshStandardMaterial({ color: 0xd0d8e0 }));
  floor.position.y = -0.1;
  floor.receiveShadow = true;
  scene.add(floor);

  const counter = new THREE.Mesh(new THREE.BoxGeometry(6, 1.1, 1.2), new THREE.MeshStandardMaterial({ color: 0x2c3e50 }));
  counter.position.set(0, 0.55, 0.6);
  counter.castShadow = true;
  counter.receiveShadow = true;
  scene.add(counter);

  // Estantes de fondo (detrás del mostrador)
  const shelfPositions = [];
  for (let i = -2; i <= 2; i++) {
    const shelf = new THREE.Mesh(new THREE.BoxGeometry(1.8, 2.2, 0.4), new THREE.MeshStandardMaterial({ color: 0x34495e }));
    shelf.position.set(i * 2.2, 1.1, -4.5);
    scene.add(shelf);
    shelfPositions.push(shelf.position.clone());
    // Cajas de medicamentos
    for (let j = 0; j < 4; j++) {
      const box = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.25, 0.2), new THREE.MeshStandardMaterial({ color: [0xe74c3c, 0x3498db, 0x2ecc71, 0xf39c12][j % 4] }));
      box.position.set(i * 2.2 - 0.6 + j * 0.4, 1.4 + (j % 2) * 0.35, -4.3);
      scene.add(box);
    }
  }

  // Farmacéutico (visto de espaldas / lado)
  pharmacistMesh = buildPerson(true, 0);
  pharmacistMesh.position.set(0.4, 0, 2.0);
  pharmacistMesh.rotation.y = Math.PI;
  scene.add(pharmacistMesh);

  clock = new THREE.Clock();
  animate();
  window.addEventListener("resize", onResize);
}

function onResize() {
  const c = $("#mundo");
  if (!c || !camera) return;
  camera.aspect = c.clientWidth / c.clientHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(c.clientWidth, c.clientHeight);
}

function buildPerson(isPlayer, index) {
  const g = new THREE.Group();
  const skin = [0xc68642, 0x8d5524, 0xe0ac69, 0x5c3317][index % 4];
  const shirt = isPlayer ? 0xecf0f1 : [0x3498db, 0xe74c3c, 0x2ecc71, 0xf39c12][index % 4];

  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.22, 0.5, 4, 8), new THREE.MeshStandardMaterial({ color: shirt }));
  body.position.y = 1.05;
  body.castShadow = true;
  g.add(body);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.2, 16, 12), new THREE.MeshStandardMaterial({ color: skin }));
  head.position.y = 1.62;
  head.castShadow = true;
  g.add(head);

  const hair = new THREE.Mesh(new THREE.SphereGeometry(0.21, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.5), new THREE.MeshStandardMaterial({ color: 0x2c3e50 }));
  hair.position.y = 1.72;
  g.add(hair);

  const limbs = [];
  for (const side of [-1, 1]) {
    const arm = new THREE.Group();
    arm.position.set(side * 0.28, 1.28, 0);
    const a = new THREE.Mesh(new THREE.CapsuleGeometry(0.07, 0.38, 3, 6), new THREE.MeshStandardMaterial({ color: shirt }));
    a.position.y = -0.22;
    arm.add(a);
    g.add(arm);
    limbs.push(arm);

    const leg = new THREE.Group();
    leg.position.set(side * 0.12, 0.65, 0);
    const l = new THREE.Mesh(new THREE.CapsuleGeometry(0.08, 0.38, 3, 6), new THREE.MeshStandardMaterial({ color: 0x2c3e50 }));
    l.position.y = -0.22;
    leg.add(l);
    g.add(leg);
    limbs.push(leg);
  }
  g.userData = { limbs, isPlayer, phase: Math.random() * 10, walking: false, talking: false };
  return g;
}

function animate() {
  animId = requestAnimationFrame(animate);
  const t = clock.getElapsedTime();
  if (pharmacistMesh) animatePerson(pharmacistMesh, t, true);
  if (customerMesh) animatePerson(customerMesh, t, false);
  renderer.render(scene, camera);
}

function animatePerson(p, t, isPlayer) {
  const ud = p.userData;
  const swing = Math.sin(t * 6 + ud.phase) * (ud.walking ? 0.6 : 0.08);
  ud.limbs[0].rotation.x = swing;       // arm L
  ud.limbs[1].rotation.x = -swing * 0.7; // leg L
  ud.limbs[2].rotation.x = -swing;      // arm R
  ud.limbs[3].rotation.x = swing * 0.7;  // leg R
  if (ud.talking) {
    ud.limbs[0].rotation.x = -0.8 + Math.sin(t * 8) * 0.15;
  }
}

function siguienteCliente() {
  E.i++;
  E.bolsa = [];
  E.preguntasHechas = new Set();
  if (E.i >= E.fila.length) return fin();
  const caso = E.fila[E.i];
  $("#turno").textContent = E.i + 1;
  $("#cola").textContent = E.fila.length - E.i - 1;
  $("#nombreCliente").textContent = caso.nombre;
  $("#diceCliente").textContent = caso.dice;
  $("#avatar").textContent = caso.cara || "🙂";
  $("#speech").hidden = false;

  if (customerMesh) scene.remove(customerMesh);
  customerMesh = buildPerson(false, E.i);
  customerMesh.position.set(-3, 0, -1.2);
  customerMesh.userData.walking = true;
  scene.add(customerMesh);

  // Camina hasta el mostrador
  let steps = 0;
  const walk = setInterval(() => {
    steps++;
    customerMesh.position.x += 0.08;
    if (customerMesh.position.x >= 0) {
      customerMesh.position.x = 0;
      customerMesh.userData.walking = false;
      customerMesh.userData.talking = true;
      clearInterval(walk);
    }
  }, 40);

  pintarProductos();
  actualizarBolsa();
}

function pintarProductos() {
  const tabs = $("#tabs");
  const products = $("#products");
  tabs.innerHTML = "";
  products.innerHTML = "";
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
    d.innerHTML = `<b>${p.nombre}</b><br><small>${p.pres}</small><br><small>Bs ${p.precio.toLocaleString("es-VE")}</small>`;
    d.onclick = () => toggleProducto(p.id);
    products.appendChild(d);
  });
}

function toggleProducto(id) {
  const idx = E.bolsa.indexOf(id);
  if (idx >= 0) E.bolsa.splice(idx, 1);
  else E.bolsa.push(id);
  pintarProductos();
  actualizarBolsa();
}

function actualizarBolsa() {
  const b = $("#basket");
  if (!E.bolsa.length) {
    b.textContent = "Selecciona productos";
    $("#btnEntregar").disabled = true;
    $("#btnBuscar").disabled = true;
  } else {
    const total = E.bolsa.reduce((s, id) => s + (prod(id).precio || 0), 0);
    b.textContent = "Bolsa: " + E.bolsa.map(id => prod(id).nombre.split(" ")[0]).join(", ") + " · Total: Bs " + total.toLocaleString("es-VE");
    $("#btnEntregar").disabled = true;
    $("#btnBuscar").disabled = false;
  }
}

function irABuscar() {
  if (!E.bolsa.length) return;
  $("#btnBuscar").disabled = true;
  pharmacistMesh.userData.walking = true;
  // Mover hacia el estante
  const targetZ = -2.8;
  const move = setInterval(() => {
    pharmacistMesh.position.z -= 0.06;
    if (pharmacistMesh.position.z <= targetZ) {
      pharmacistMesh.position.z = targetZ;
      clearInterval(move);
      // Animación de agarrar
      setTimeout(() => {
        pharmacistMesh.userData.walking = false;
        // Volver al mostrador
        const back = setInterval(() => {
          pharmacistMesh.position.z += 0.06;
          if (pharmacistMesh.position.z >= 2.0) {
            pharmacistMesh.position.z = 2.0;
            clearInterval(back);
            mostrarCobro();
          }
        }, 40);
      }, 800);
    }
  }, 40);
}

function mostrarCobro() {
  const total = E.bolsa.reduce((s, id) => s + (prod(id).precio || 0), 0);
  const modal = $("#modal");
  modal.innerHTML = `<div class="modal-box"><h3>Cobrar</h3><p>Total a cobrar: <b>Bs ${total.toLocaleString("es-VE")}</b></p><button class="btn primary" onclick="cobrar(${total})">Cobrar y entregar</button><button class="btn" onclick="$('#modal').hidden=true">Cancelar</button></div>`;
  modal.hidden = false;
}

function cobrar(total) {
  $("#modal").hidden = true;
  resolver("entregar");
}

function preguntar() {
  const caso = E.fila[E.i];
  if (!caso.preguntas || !caso.preguntas.length) {
    alert("No hay más preguntas útiles.");
    return;
  }
  const pendientes = caso.preguntas.filter((_, i) => !E.preguntasHechas.has(i));
  if (!pendientes.length) {
    alert("Ya hiciste todas las preguntas.");
    return;
  }
  const modal = $("#modal");
  modal.innerHTML = `<div class="modal-box"><h3>Preguntar al paciente</h3>` +
    pendientes.map((p, idx) => `<button class="btn" onclick="hacerPregunta(${caso.preguntas.indexOf(p)})">${p[0]}</button>`).join("") +
    `<button class="btn secondary" onclick="$('#modal').hidden=true">Cerrar</button></div>`;
  modal.hidden = false;
}

function hacerPregunta(idx) {
  const p = E.fila[E.i].preguntas[idx];
  E.preguntasHechas.add(idx);
  $("#modal").innerHTML = `<div class="modal-box"><p><b>Tú:</b> ${p[0]}</p><p><b>Paciente:</b> ${p[1]}</p><button class="btn primary" onclick="$('#modal').hidden=true">Entendido</button></div>`;
}

function resolver(accion) {
  const caso = E.fila[E.i];
  const okAcciones = Array.isArray(caso.accion) ? caso.accion : [caso.accion];
  let correcto = okAcciones.includes(accion);
  let puntos = 0;
  let msg = "";

  if (accion === "entregar") {
    const needed = caso.ok || [];
    const tiene = needed.every(grupo => grupo.some(id => E.bolsa.includes(id)));
    const extra = E.bolsa.length > needed.flat().length;
    correcto = correcto && tiene && !extra;
    if (correcto) puntos = 100;
    else msg = "Producto incorrecto o incompleto.";
  } else {
    if (correcto) puntos = 80;
  }

  if (correcto) {
    E.puntos += puntos;
    E.aciertos++;
    msg = "¡Bien! " + (caso.explica || "");
  } else {
    E.errores.push({ nombre: caso.nombre, explica: caso.explica });
    msg = "Incorrecto. " + (caso.explica || "");
  }

  $("#puntos").textContent = E.puntos;
  if (customerMesh) customerMesh.userData.talking = false;

  const modal = $("#modal");
  modal.innerHTML = `<div class="modal-box"><h3>${correcto ? "Correcto" : "Revisa"}</h3><p>${msg}</p><button class="btn primary" onclick="$('#modal').hidden=true;siguienteCliente()">Siguiente</button></div>`;
  modal.hidden = false;
}

function fin() {
  if (E.puntos > progress.best) progress.best = E.puntos;
  progress.served = (progress.served || 0) + E.aciertos;
  saveProgress();
  $("#marcador").textContent = `Puntos: ${E.puntos} · Aciertos: ${E.aciertos}/${E.fila.length}`;
  $("#recordFinal").textContent = "Mejor puntuación: " + progress.best;
  let html = "";
  E.errores.forEach(e => html += `<p><b>${e.nombre}:</b> ${e.explica}</p>`);
  $("#repaso").innerHTML = html || "<p>¡Perfecto!</p>";
  pantalla("final");
}

function salir() {
  if (confirm("¿Salir del turno? El progreso de esta partida se perderá.")) {
    pantalla("inicio");
  }
}

// Init
actualizarRecord();
window.addEventListener("load", () => {
  // Forzar orientación o aviso ya está en CSS
});

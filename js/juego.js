const $ = s => document.querySelector(s);
const prod = id => PRODUCTOS.find(p => p.id === id);
const mezclar = a => { a = [...a]; for (let i = a.length-1; i > 0; i--) { const j = Math.floor(Math.random()*(i+1)); [a[i],a[j]] = [a[j],a[i]]; } return a; };
let E; // estado del turno

function pantalla(id){ document.querySelectorAll(".pantalla").forEach(p => p.hidden = p.id !== id); window.scrollTo(0,0); }

function empezar(total, reloj){
  clearInterval(E && E.timer);
  E = { fila: mezclar(CASOS).slice(0,total), i:-1, puntos:0, max:0, aciertos:0, errores:[], reloj, bolsa:[], cat:0 };
  pantalla("juego"); esperar();
}

function ticket(i){ return "F-" + String(i+1).padStart(2,"0"); }

function esperar(){
  clearInterval(E.timer);
  const quedan = E.fila.length - E.i - 1;
  $("#turno").textContent = E.i < 0 ? "--" : ticket(E.i);
  $("#cola").textContent = `En cola: ${quedan} · Puntos: ${E.puntos}`;
  $("#mostrador").hidden = true; $("#repisas").hidden = true; $("#llamar").hidden = false;
  $("#llamar button").textContent = `📢 Llamar turno ${ticket(E.i+1)}`;
}

function llamar(){
  E.i++; E.c = E.fila[E.i]; E.bolsa = []; E.hechas = new Set(); E.cerrado = false;
  $("#llamar").hidden = true; $("#mostrador").hidden = false; $("#repisas").hidden = false;
  $("#turno").textContent = ticket(E.i);
  $("#cola").textContent = `En cola: ${E.fila.length-E.i-1} · Puntos: ${E.puntos}`;
  const c = E.c;
  $("#cara").textContent = c.cara; $("#nombre").textContent = c.nombre; $("#dice").textContent = c.dice;
  $("#chat").innerHTML = "";
  $("#preguntas").innerHTML = "";
  c.preguntas.forEach(([q,r], k) => {
    const b = document.createElement("button"); b.className = "pregunta"; b.textContent = q;
    b.onclick = () => { E.hechas.add(k); b.disabled = true; $("#chat").insertAdjacentHTML("beforeend", `<p class="yo">${q}</p><p class="el">${r}</p>`); };
    $("#preguntas").append(b);
  });
  pintarReceta(c); pintarRepisa(); pintarBolsa();
  $("#paciencia").hidden = !E.reloj;
  if (E.reloj) {
    let t = 90; const barra = $("#paciencia i"); barra.style.width = "100%";
    E.timer = setInterval(() => { t--; barra.style.width = (t/90*100) + "%"; if (t <= 0) resolver(null); }, 1000);
  }
}

function pintarReceta(c){
  const r = $("#receta"); r.hidden = !c.receta; if (!c.receta) return;
  const f = new Date(); f.setDate(f.getDate() - c.hace);
  r.innerHTML = `<header><b>Dr(a). M. Ficticio</b><br><small>Médico cirujano · MPPS 00000 · Récipe de práctica</small></header>
    <p><small>Paciente:</small> ${c.receta.paciente}<br><small>Fecha:</small> ${f.toLocaleDateString("es-VE")}</p>
    <p class="mano"><b>Rp/</b><br>${c.receta.lineas.join("<br>")}</p>
    <footer><span>${c.receta.firma ? '<em class="firma">M. Ficticio</em>' : "______"}<br><small>Firma</small></span>
    <span>${c.receta.sello ? '<em class="sello">SELLO<br>MPPS 00000</em>' : "______<br><small>Sello</small>"}</span></footer>`;
}

function pintarRepisa(){
  $("#pestanas").innerHTML = "";
  CATEGORIAS.forEach((n,i) => {
    const b = document.createElement("button"); b.textContent = n; b.className = i === E.cat ? "activa" : "";
    b.onclick = () => { E.cat = i; $("#buscar").value = ""; pintarRepisa(); };
    $("#pestanas").append(b);
  });
  const norm = s => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"");
  const q = norm($("#buscar").value.trim());
  const lista = PRODUCTOS.filter(p => q ? norm(p.nombre).includes(q) : p.cat === E.cat);
  $("#estante").innerHTML = lista.length ? "" : "<p>No hay nada con ese nombre.</p>";
  lista.forEach(p => {
    const d = document.createElement("div"); d.className = "caja";
    d.innerHTML = `<b>${p.nombre}</b><small>${p.pres}</small>${p.rx ? '<span class="rx">Con récipe</span>' : '<span class="libre">Venta libre</span>'}
      <div><button class="ficha">Ficha</button><button class="tomar">Tomar</button></div>`;
    d.querySelector(".ficha").onclick = () => modal(`<h3>${p.nombre}</h3><p><b>Uso:</b> ${p.uso}</p><p><b>Ojo:</b> ${p.ojo}</p>`, [["Cerrar", cerrar]]);
    d.querySelector(".tomar").onclick = () => { if (!E.bolsa.includes(p.id)) E.bolsa.push(p.id); pintarBolsa(); };
    $("#estante").append(d);
  });
}

function pintarBolsa(){
  $("#bolsa").innerHTML = E.bolsa.length ? "" : "<em>Vacía</em>";
  E.bolsa.forEach(id => {
    const b = document.createElement("button"); b.className = "chip"; b.textContent = prod(id).nombre + " ✕";
    b.onclick = () => { E.bolsa = E.bolsa.filter(x => x !== id); pintarBolsa(); };
    $("#bolsa").append(b);
  });
  $("#entregar").disabled = !E.bolsa.length;
}

function modal(html, botones){
  $("#modal").hidden = false; $("#modal .hoja").innerHTML = html;
  botones.forEach(([t,fn]) => { const b = document.createElement("button"); b.textContent = t; b.onclick = fn; $("#modal .hoja").append(b); });
}
function cerrar(){ $("#modal").hidden = true; }

// ¿La acción y los productos son correctos?
function evaluar(c, accion){
  if (!accion || ![].concat(c.accion).includes(accion)) return false;
  if (accion !== "entregar") return true;
  return E.bolsa.length === c.ok.length && c.ok.every(g => g.some(id => E.bolsa.includes(id)));
}

function resolver(accion){
  if (E.cerrado) return; E.cerrado = true; clearInterval(E.timer); cerrar();
  const c = E.c, bien = evaluar(c, accion);
  const claves = c.preguntas.map((p,k) => p[2] ? k : -1).filter(k => k >= 0);
  const entrevisto = claves.every(k => E.hechas.has(k));
  E.max += 100 + 20 + (c.consejo ? 50 : 0);
  const seguir = extra => {
    let pts = (bien ? 100 : 0) + (bien && entrevisto ? 20 : 0) + extra;
    E.puntos += pts; if (bien) E.aciertos++; else E.errores.push(c);
    const titulo = !accion ? "⏰ Se cansó de esperar" : bien ? "✅ ¡Bien atendido!" : "❌ Ojo aquí";
    modal(`<h3>${titulo}</h3><p><b>Lo correcto:</b> ${correcto(c)}</p><p>${c.explica}</p>
      ${!entrevisto ? "<p>💡 Te faltó hacer alguna pregunta importante.</p>" : ""}<p><b>+${pts} puntos</b></p>`,
      [[E.i+1 < E.fila.length ? "Siguiente" : "Ver resumen", () => { cerrar(); E.i+1 < E.fila.length ? esperar() : resumen(); }]]);
  };
  if (bien && c.consejo) {
    modal(`<h3>El cliente pregunta:</h3><p>${c.consejo.q}</p>`, c.consejo.o.map((o,k) => [o, () => seguir(k === c.consejo.c ? 50 : 0)]));
  } else seguir(0);
}

function correcto(c){
  const nombres = { entregar: c.ok && "entregar " + c.ok.map(g => g.map(id => prod(id).nombre).join(" o ")).join(" + "), rechazar: "no vender", referir: "referir al médico" };
  return [].concat(c.accion).map(a => nombres[a]).join(", o ") + ".";
}

function resumen(){
  pantalla("final");
  $("#marcador").textContent = `${E.puntos} de ${E.max} puntos · ${E.aciertos}/${E.fila.length} bien atendidos`;
  $("#repaso").innerHTML = E.errores.length
    ? "<h3>Para repasar</h3>" + E.errores.map(c => `<article><b>${c.cara} ${c.nombre}:</b> «${c.dice}»<p>${correcto(c)} ${c.explica}</p></article>`).join("")
    : "<h3>¡Turno perfecto, doctor! 🎉</h3>";
}

import { almacen, modoCompartido } from "./datos.js";
import { validarCreacion, validarMensaje, proximo6DeEnero, fechaBonita, limpiar } from "./core.js";

const $ = id => document.getElementById(id);
let roscaActual = null;
let claveDuenaActual = "";

function anunciar(texto) { $("anuncios").textContent = texto; }
function enlaceDe(codigo) { return `${location.origin}${location.pathname}#/r/${codigo}`; }
function textoInvitacion(rosca) {
  return `¡Te invito a mi rosca de Reyes virtual! 🌨️🌊 Elige una rebanada y deja tu mensaje escondido. Se parte el ${fechaBonita(rosca.fechaApertura)} y a quien le tocó el muñequito le toca cumplir un deseo escondido de quien creó la rosca. ${enlaceDe(rosca.codigo)}`;
}
async function copiar(texto, que) {
  try { await navigator.clipboard.writeText(texto); anunciar(`${que} copiado.`); }
  catch { anunciar(`No se pudo copiar solo. Copia el texto del campo ${que}.`); }
}
function mostrarError(id, mensajes) {
  const el = $(id);
  if (!mensajes || (Array.isArray(mensajes) && !mensajes.length)) { el.hidden = true; el.textContent = ""; return; }
  el.textContent = Array.isArray(mensajes) ? mensajes.join(" ") : mensajes;
  el.hidden = false;
}

// Dibujo decorativo de la rosca (la información real va en la lista de texto).
function dibujarRosca(vista) {
  const ocupadas = new Set(vista.ocupadas.map(r => r.numero));
  let partes = "";
  for (let i = 1; i <= vista.totalRebanadas; i++) {
    const a1 = ((i - 1) / vista.totalRebanadas) * Math.PI * 2 - Math.PI / 2;
    const a2 = (i / vista.totalRebanadas) * Math.PI * 2 - Math.PI / 2;
    const x1 = 100 + 88 * Math.cos(a1), y1 = 100 + 88 * Math.sin(a1);
    const x2 = 100 + 88 * Math.cos(a2), y2 = 100 + 88 * Math.sin(a2);
    const grande = (a2 - a1) > Math.PI ? 1 : 0;
    partes += `<path d="M100 100 L${x1.toFixed(1)} ${y1.toFixed(1)} A88 88 0 ${grande} 1 ${x2.toFixed(1)} ${y2.toFixed(1)} Z"
      fill="${ocupadas.has(i) ? "#e8a33d" : "#f7d774"}" stroke="#8a5a1e" stroke-width="2"/>`;
    const am = (a1 + a2) / 2, xm = 100 + 62 * Math.cos(am), ym = 100 + 62 * Math.sin(am);
    const colores = ["#c0392b", "#1e8449", "#f4c542", "#7d3c98"];
    partes += `<circle cx="${xm.toFixed(1)}" cy="${ym.toFixed(1)}" r="6" fill="${colores[i % 4]}"/>`;
  }
  $("dibujo-rosca").innerHTML =
    `<svg viewBox="0 0 200 200" role="presentation">${partes}<circle cx="100" cy="100" r="34" fill="#fff7e6" stroke="#8a5a1e" stroke-width="2"/></svg>`;
}

function pintarRosca(vista) {
  roscaActual = vista;
  $("vista-crear").hidden = true;
  $("vista-rosca").hidden = false;
  $("titulo-rosca").textContent = vista.titulo;
  const ocupadas = vista.ocupadas.length;
  $("resumen-rosca").textContent = vista.abierta
    ? `Rosca de ${vista.duena}. Ya se partió el ${fechaBonita(vista.fechaApertura)}. Van ${ocupadas} de ${vista.totalRebanadas} rebanadas con mensaje.`
    : `Rosca de ${vista.duena}. Se parte el ${fechaBonita(vista.fechaApertura)}. Van ${ocupadas} de ${vista.totalRebanadas} rebanadas ocupadas, quedan ${vista.libres} libres. Los mensajes están escondidos hasta ese día.`;
  dibujarRosca(vista);

  const porNumero = new Map(vista.ocupadas.map(r => [r.numero, r]));
  $("lista-rebanadas").innerHTML = "";
  for (let i = 1; i <= vista.totalRebanadas; i++) {
    const r = porNumero.get(i);
    const li = document.createElement("li");
    if (r) li.className = "ocupada" + (r.muneco ? " muneco" : "");
    li.textContent = r
      ? `Rebanada ${i}: ocupada por ${r.nombre}.${vista.abierta && r.muneco ? " ¡Aquí salió el muñequito!" : ""}`
      : `Rebanada ${i}: libre.`;
    $("lista-rebanadas").appendChild(li);
  }

  $("zona-apartar").hidden = vista.abierta || vista.libres === 0;
  if (!vista.abierta && vista.libres === 0)
    $("resumen-rosca").textContent += " Ya no quedan rebanadas libres.";
  const select = $("rebanada-elegida");
  select.innerHTML = "";
  for (let i = 1; i <= vista.totalRebanadas; i++) {
    if (!porNumero.has(i)) {
      const op = document.createElement("option");
      op.value = i; op.textContent = `Rebanada ${i}, libre`;
      select.appendChild(op);
    }
  }

  $("zona-abierta").hidden = !vista.abierta;
  if (vista.abierta) {
    $("resultado-muneco").textContent = vista.ganadorMuneco
      ? `🎉 A ${vista.ganadorMuneco} le tocó el muñequito. Le toca cumplir el deseo de ${vista.duena}: «${vista.deseo}»`
      : `Nadie sacó el muñequito: esa rebanada quedó vacía, así que nadie cumple el deseo esta vez. El deseo de ${vista.duena} era: «${vista.deseo}»`;
    const ol = $("mensajes-abiertos");
    ol.innerHTML = "";
    for (const r of vista.ocupadas) {
      const li = document.createElement("li");
      li.textContent = `Rebanada ${r.numero}, de ${r.nombre}: «${r.mensaje}»${r.muneco ? " (con muñequito)" : ""}`;
      ol.appendChild(li);
    }
    if (!vista.ocupadas.length) ol.innerHTML = "<li>Nadie dejó mensaje en esta rosca.</li>";
  }
  $("enlace-compartir").value = enlaceDe(vista.codigo);
}

async function cargarRosca(codigo) {
  try {
    const vista = await almacen.obtener(codigo.toUpperCase());
    if (!vista) { anunciar("No encontramos esa rosca. Revisa el enlace."); location.hash = "#/"; return; }
    pintarRosca(vista);
    $("titulo-rosca").setAttribute("tabindex", "-1");
    $("titulo-rosca").focus();
  } catch (e) { anunciar(e.message); }
}

function ruta() {
  const m = location.hash.match(/^#\/r\/([A-Za-z0-9-]+)/);
  if (m) cargarRosca(m[1]);
  else { $("vista-rosca").hidden = true; $("vista-crear").hidden = false; }
}
addEventListener("hashchange", ruta);

$("fecha").value = proximo6DeEnero();
if (!modoCompartido) {
  const aviso = $("aviso-modo");
  aviso.textContent = "Modo de prueba: esta rosca se guarda solo en este navegador. Cuando se conecte el servidor, el enlace servirá para compartir con amigos en otros aparatos.";
  aviso.hidden = false;
}

$("form-crear").addEventListener("submit", async ev => {
  ev.preventDefault();
  const datos = { titulo: $("titulo").value, duena: $("duena").value, deseo: $("deseo").value, rebanadas: $("rebanadas").value, fecha: $("fecha").value };
  const errores = validarCreacion(datos);
  mostrarError("error-crear", errores);
  if (errores.length) return;
  try {
    const { codigo, claveDuena } = await almacen.crear(datos);
    $("enlace-rosca").value = enlaceDe(codigo);
    $("clave-duena").value = claveDuena;
    $("ir-a-mi-rosca").href = `#/r/${codigo}`;
    $("resultado-crear").hidden = false;
    $("resultado-crear").focus();
    anunciar("Tu rosca ya está lista. Copia tu enlace y guarda tu clave privada de dueña.");
    $("copiar-enlace").onclick = () => copiar(enlaceDe(codigo), "Enlace");
    $("copiar-clave").onclick = () => copiar(claveDuena, "Clave");
    $("copiar-invitacion").onclick = () =>
      copiar(textoInvitacion({ codigo, fechaApertura: datos.fecha }), "Texto para compartir");
  } catch (e) { mostrarError("error-crear", e.message); }
});

$("form-abrir").addEventListener("submit", ev => {
  ev.preventDefault();
  const codigo = limpiar($("codigo-abrir").value).toUpperCase();
  if (codigo) location.hash = `#/r/${codigo}`;
});

$("form-apartar").addEventListener("submit", async ev => {
  ev.preventDefault();
  const numero = Number($("rebanada-elegida").value);
  const nombre = $("nombre-amigo").value, mensaje = $("mensaje-amigo").value;
  const errores = validarMensaje({ nombre, mensaje });
  mostrarError("error-apartar", errores);
  if (errores.length) return;
  try {
    const vista = await almacen.apartar(roscaActual.codigo, numero, nombre, mensaje);
    pintarRosca(vista);
    const conf = $("confirmacion");
    conf.textContent = `¡Listo, ${limpiar(nombre)}! Tu mensaje quedó escondido en la rebanada ${numero}. Se lee el ${fechaBonita(vista.fechaApertura)}. Y si te tocó el muñequito, te toca cumplir el deseo escondido de ${vista.duena}.`;
    conf.hidden = false;
    anunciar(conf.textContent);
    $("form-apartar").reset();
  } catch (e) { mostrarError("error-apartar", e.message); }
});

$("copiar-compartir").addEventListener("click", () => copiar(enlaceDe(roscaActual.codigo), "Enlace"));
$("copiar-texto-compartir").addEventListener("click", () => copiar(textoInvitacion(roscaActual), "Texto para compartir"));

$("form-duena").addEventListener("submit", async ev => {
  ev.preventDefault();
  mostrarError("error-duena", null);
  try {
    claveDuenaActual = $("clave-panel").value;
    const vista = await almacen.vistaDuena(roscaActual.codigo, claveDuenaActual);
    pintarPanelDuena(vista);
  } catch (e) { mostrarError("error-duena", e.message); }
});

function pintarPanelDuena(vista) {
  $("panel-duena").hidden = false;
  $("resumen-duena").textContent = vista.abierta
    ? `Tu rosca ya se partió. ${vista.ocupadas.length} mensajes en total.`
    : `Van ${vista.ocupadas.length} de ${vista.totalRebanadas} rebanadas ocupadas. Los mensajes se leen el ${fechaBonita(vista.fechaApertura)}.`;
  const ul = $("lista-duena");
  ul.innerHTML = "";
  for (const r of vista.ocupadas) {
    const li = document.createElement("li");
    li.className = "ocupada";
    const texto = document.createElement("span");
    texto.textContent = `Rebanada ${r.numero}: ${r.nombre}. `;
    li.appendChild(texto);
    if (!vista.abierta) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.textContent = `Borrar mensaje de la rebanada ${r.numero} de ${r.nombre}`;
      btn.addEventListener("click", async () => {
        if (!confirm(`¿Borrar el mensaje de ${r.nombre} en la rebanada ${r.numero}? La rebanada quedará libre.`)) return;
        try {
          const nueva = await almacen.borrar(roscaActual.codigo, claveDuenaActual, r.numero);
          pintarRosca(nueva); pintarPanelDuena(nueva);
          anunciar(`Mensaje de la rebanada ${r.numero} borrado.`);
        } catch (e) { mostrarError("error-duena", e.message); }
      });
      li.appendChild(btn);
    }
    ul.appendChild(li);
  }
  if (!vista.ocupadas.length) ul.innerHTML = "<li>Todavía nadie deja mensaje. Comparte tu enlace.</li>";
}

ruta();

// Lógica pura de La rosca de Reyes virtual (probable sin navegador).
export const LIMITES = { titulo: 60, nombre: 40, mensaje: 500, deseo: 200, rebanadasMin: 4, rebanadasMax: 30 };

export function limpiar(texto) { return String(texto ?? "").replace(/\s+/g, " ").trim(); }
export function normalizarNombre(texto) { return limpiar(texto).toLocaleLowerCase("es-MX"); }

export function validarCreacion({ titulo, duena, deseo, rebanadas, fecha }) {
  const errores = [];
  if (!limpiar(titulo)) errores.push("Escribe el nombre de tu rosca.");
  if (limpiar(titulo).length > LIMITES.titulo) errores.push(`El nombre de la rosca puede tener máximo ${LIMITES.titulo} letras.`);
  if (!limpiar(duena)) errores.push("Escribe tu nombre.");
  if (limpiar(duena).length > LIMITES.nombre) errores.push(`Tu nombre puede tener máximo ${LIMITES.nombre} letras.`);
  if (!limpiar(deseo)) errores.push("Escribe tu deseo escondido. A quien le toque el muñequito le toca cumplirlo.");
  if (limpiar(deseo).length > LIMITES.deseo) errores.push(`Tu deseo puede tener máximo ${LIMITES.deseo} letras.`);
  const n = Number(rebanadas);
  if (!Number.isInteger(n) || n < LIMITES.rebanadasMin || n > LIMITES.rebanadasMax)
    errores.push(`Las rebanadas deben ser entre ${LIMITES.rebanadasMin} y ${LIMITES.rebanadasMax}.`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha || "") || Number.isNaN(Date.parse(fecha + "T12:00:00")))
    errores.push("Elige una fecha de apertura válida.");
  return errores;
}

export function validarMensaje({ nombre, mensaje }) {
  const errores = [];
  if (!limpiar(nombre)) errores.push("Escribe tu nombre.");
  if (limpiar(nombre).length > LIMITES.nombre) errores.push(`Tu nombre puede tener máximo ${LIMITES.nombre} letras.`);
  if (!limpiar(mensaje)) errores.push("Escribe tu mensaje escondido.");
  if (limpiar(mensaje).length > LIMITES.mensaje) errores.push(`El mensaje puede tener máximo ${LIMITES.mensaje} letras.`);
  return errores;
}

// Fecha de hoy en America/Mazatlan como AAAA-MM-DD
export function hoyMazatlan(ahora = new Date()) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Mazatlan", year: "numeric", month: "2-digit", day: "2-digit" }).format(ahora);
}
export function yaSeAbre(fechaApertura, hoy = hoyMazatlan()) { return hoy >= fechaApertura; }
export function fechaBonita(fecha) {
  const d = new Date(fecha + "T12:00:00");
  return new Intl.DateTimeFormat("es-MX", { day: "numeric", month: "long", year: "numeric" }).format(d);
}
export function proximo6DeEnero(hoy = hoyMazatlan()) {
  const anio = Number(hoy.slice(0, 4));
  const este = `${anio}-01-06`;
  return hoy <= este ? este : `${anio + 1}-01-06`;
}

const ALFABETO = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"; // sin letras confusas
export function generarCodigo(largo = 8, aleatorio = Math.random) {
  let s = "";
  for (let i = 0; i < largo; i++) s += ALFABETO[Math.floor(aleatorio() * ALFABETO.length)];
  return s;
}
export function generarClaveDuena(aleatorio = Math.random) {
  return `${generarCodigo(4, aleatorio)}-${generarCodigo(4, aleatorio)}`;
}
export function elegirMuneco(totalRebanadas, aleatorio = Math.random) {
  return 1 + Math.floor(aleatorio() * totalRebanadas);
}

// Vista pública: nunca incluye mensajes, muñequito ni deseo antes de la apertura.
export function vistaPublica(rosca, hoy = hoyMazatlan()) {
  const abierta = yaSeAbre(rosca.fechaApertura, hoy);
  const ocupadas = rosca.rebanadas.map(r => ({
    numero: r.numero,
    nombre: r.nombre,
    ...(abierta ? { mensaje: r.mensaje, muneco: r.numero === rosca.muneco } : {})
  }));
  const ganador = abierta ? rosca.rebanadas.find(r => r.numero === rosca.muneco) : null;
  return {
    codigo: rosca.codigo, titulo: rosca.titulo, duena: rosca.duena,
    totalRebanadas: rosca.totalRebanadas, fechaApertura: rosca.fechaApertura,
    abierta, ocupadas,
    libres: rosca.totalRebanadas - rosca.rebanadas.length,
    ganadorMuneco: ganador ? ganador.nombre : null,
    deseo: abierta ? (rosca.deseo || null) : null
  };
}

export function puedeApartar(rosca, numero, nombre, hoy = hoyMazatlan()) {
  if (yaSeAbre(rosca.fechaApertura, hoy)) return "Esta rosca ya se partió, ya no se pueden dejar mensajes.";
  if (!Number.isInteger(numero) || numero < 1 || numero > rosca.totalRebanadas) return "Elige una rebanada válida.";
  if (rosca.rebanadas.some(r => r.numero === numero)) return `La rebanada ${numero} ya está ocupada. Elige otra.`;
  if (rosca.rebanadas.some(r => normalizarNombre(r.nombre) === normalizarNombre(nombre)))
    return "Ya tienes una rebanada en esta rosca. Una por persona, para que alcance para todos.";
  return null;
}

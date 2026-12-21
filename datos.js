// Capa de datos aislada. Dos modos:
//  - Local: guarda en este navegador (para probar; no se comparte entre aparatos).
//  - Supabase: datos compartidos entre visitantes vía funciones RPC seguras
//    (ver supabase/schema.sql). Solo se usa la clave pública anon; los mensajes
//    el muñequito y el deseo no se pueden leer por API antes de la fecha.
import { generarCodigo, generarClaveDuena, elegirMuneco, vistaPublica, puedeApartar, limpiar, hoyMazatlan } from "./core.js";
import { CONFIG } from "./config.js";

async function huella(texto) {
  const datos = new TextEncoder().encode(texto);
  const hash = await crypto.subtle.digest("SHA-256", datos);
  return [...new Uint8Array(hash)].map(b => b.toString(16).padStart(2, "0")).join("");
}

class AlmacenLocal {
  constructor() { this.clave = "rosca-reyes-virtual-v1"; }
  leer() { try { return JSON.parse(localStorage.getItem(this.clave)) || {}; } catch { return {}; } }
  guardar(datos) { localStorage.setItem(this.clave, JSON.stringify(datos)); }
  async crear({ titulo, duena, deseo, rebanadas, fecha }) {
    const datos = this.leer();
    let codigo = generarCodigo();
    while (datos[codigo]) codigo = generarCodigo();
    const claveDuena = generarClaveDuena();
    datos[codigo] = {
      codigo, titulo: limpiar(titulo), duena: limpiar(duena), deseo: limpiar(deseo),
      totalRebanadas: Number(rebanadas), fechaApertura: fecha,
      muneco: elegirMuneco(Number(rebanadas)),
      claveHuella: await huella(claveDuena), rebanadas: []
    };
    this.guardar(datos);
    return { codigo, claveDuena };
  }
  async obtener(codigo) {
    const rosca = this.leer()[codigo];
    return rosca ? vistaPublica(rosca) : null;
  }
  async apartar(codigo, numero, nombre, mensaje) {
    const datos = this.leer(); const rosca = datos[codigo];
    if (!rosca) throw new Error("No encontramos esa rosca. Revisa el enlace.");
    const problema = puedeApartar(rosca, numero, nombre);
    if (problema) throw new Error(problema);
    rosca.rebanadas.push({ numero, nombre: limpiar(nombre), mensaje: limpiar(mensaje) });
    rosca.rebanadas.sort((a, b) => a.numero - b.numero);
    this.guardar(datos);
    return vistaPublica(rosca);
  }
  async vistaDuena(codigo, clave) {
    const rosca = this.leer()[codigo];
    if (!rosca) throw new Error("No encontramos esa rosca. Revisa el enlace.");
    if (await huella(clave.trim().toUpperCase()) !== rosca.claveHuella)
      throw new Error("Esa clave de dueña no es correcta. Revísala y vuelve a intentar.");
    return vistaPublica(rosca); // antes de la fecha: nombres y conteo, sin mensajes
  }
  async borrar(codigo, clave, numero) {
    const datos = this.leer(); const rosca = datos[codigo];
    if (!rosca) throw new Error("No encontramos esa rosca.");
    if (await huella(clave.trim().toUpperCase()) !== rosca.claveHuella)
      throw new Error("Esa clave de dueña no es correcta.");
    rosca.rebanadas = rosca.rebanadas.filter(r => r.numero !== numero);
    this.guardar(datos);
    return vistaPublica(rosca);
  }
}

class AlmacenSupabase {
  constructor(url, anon) { this.url = url.replace(/\/$/, ""); this.anon = anon; }
  async rpc(nombre, argumentos) {
    const respuesta = await fetch(`${this.url}/rest/v1/rpc/${nombre}`, {
      method: "POST",
      headers: { "Content-Type": "application/json", apikey: this.anon, Authorization: `Bearer ${this.anon}` },
      body: JSON.stringify(argumentos)
    });
    const datos = await respuesta.json().catch(() => null);
    if (!respuesta.ok) throw new Error(datos?.message || "Algo salió mal. Intenta otra vez.");
    return datos;
  }
  async crear({ titulo, duena, deseo, rebanadas, fecha }) {
    const claveDuena = generarClaveDuena();
    const r = await this.rpc("rosca_crear", {
      p_titulo: limpiar(titulo), p_duena: limpiar(duena), p_deseo: limpiar(deseo),
      p_total: Number(rebanadas), p_fecha: fecha, p_clave_huella: await huella(claveDuena)
    });
    return { codigo: r.codigo, claveDuena };
  }
  async obtener(codigo) { return this.rpc("rosca_publica", { p_codigo: codigo }); }
  async apartar(codigo, numero, nombre, mensaje) {
    return this.rpc("rosca_apartar", { p_codigo: codigo, p_numero: numero, p_nombre: limpiar(nombre), p_mensaje: limpiar(mensaje) });
  }
  async vistaDuena(codigo, clave) {
    return this.rpc("rosca_duena", { p_codigo: codigo, p_clave_huella: await huella(clave.trim().toUpperCase()) });
  }
  async borrar(codigo, clave, numero) {
    return this.rpc("rosca_borrar", { p_codigo: codigo, p_clave_huella: await huella(clave.trim().toUpperCase()), p_numero: numero });
  }
}

export const modoCompartido = Boolean(CONFIG.supabaseUrl && CONFIG.supabaseAnonKey);
export const almacen = modoCompartido
  ? new AlmacenSupabase(CONFIG.supabaseUrl, CONFIG.supabaseAnonKey)
  : new AlmacenLocal();
export { hoyMazatlan };

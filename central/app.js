/* TN Central · Tierra Nuestra — un solo enlace para todas las aplicaciones, conectadas a la base central alimentada por Sage 50 */
(function () {
'use strict'
const VERSION = '1.10.0'
const $ = (s, r = document) => r.querySelector(s)
const $$ = (s, r = document) => [...r.querySelectorAll(s)]
const h = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))
const eur = (n) => (Number(n) || 0).toLocaleString('es-ES', { style: 'currency', currency: 'EUR' })
const hoy = () => new Date().toLocaleDateString('sv-SE')
const norm = (t) => String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
const SUPA = { url: 'https://zxrrwwmxbvdlkalqzzau.supabase.co', key: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Inp4cnJ3d214YnZkbGthbHF6emF1Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTMyNzkxODQsImV4cCI6MjEwODg1NTE4NH0.IZltQVDiXx6QAYSwt5Lt6wGA8U0YRNlKvrICaTEUYh0', email: 'reparto@tierranuestra.es' }

const SVG = (k) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[k] || ICON.vino}</svg>`
const ICON = {
  situacion: '<path d="M12 3a9 9 0 1 0 9 9"/><path d="M12 12 18 6"/><circle cx="12" cy="12" r="1.5"/><path d="M15 3.5a9 9 0 0 1 5.5 5.5"/>',
  analisis: '<path d="M3 3v18h18"/><path d="M7 15l4-4 3 3 5-6"/>',
  tpv: '<rect x="4" y="2" width="16" height="20" rx="2"/><path d="M8 6h8M8 10h8M8 14h5M8 18h3"/>',
  facturas: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M8 13h8M8 17h5"/>',
  presupuestos: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M9 15l2 2 4-4"/>',
  guia: '<path d="M8 2h8l-1 7a3 3 0 0 1-6 0z"/><path d="M12 12v8M8 22h8"/>',
  vinos: '<circle cx="9" cy="20" r="1.5"/><circle cx="18" cy="20" r="1.5"/><path d="M2 3h3l2.7 12.3a2 2 0 0 0 2 1.7h7.6a2 2 0 0 0 2-1.6L21 7H6"/>',
  club: '<circle cx="12" cy="9" r="6"/><path d="M8.5 14 7 22l5-3 5 3-1.5-8"/>',
  reparto: '<path d="M1 4h13v12H1zM14 8h4l4 4v4h-8"/><circle cx="5.5" cy="18.5" r="2"/><circle cx="17.5" cy="18.5" r="2"/>',
  whatsapp: '<path d="M21 12a8.5 8.5 0 0 1-12.6 7.4L3 21l1.6-5.2A8.5 8.5 0 1 1 21 12z"/>',
  comerciales: '<rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 7V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2M2 13h20"/>',
  ubicaciones: '<path d="M12 22s7-6.3 7-12a7 7 0 0 0-14 0c0 5.7 7 12 7 12z"/><circle cx="12" cy="10" r="2.5"/>',
  cambios: '<path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14"/>',
  preparar: '<path d="M21 8 12 3 3 8v8l9 5 9-5z"/><path d="M3 8l9 5 9-5M12 13v8"/>',
  croquis: '<path d="M9 3 3 6v15l6-3 6 3 6-3V3l-6 3z"/><path d="M9 3v15M15 6v15"/>',
  horarios: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l3 2M10 2h4"/>',
  redes: '<path d="M3 11v2a1 1 0 0 0 1 1h3l6 5V5L7 10H4a1 1 0 0 0-1 1zM17 8a5 5 0 0 1 0 8"/>',
  carteles: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M7 8h10M7 12h6"/><circle cx="16" cy="15" r="3"/>',
  specialdays: '<path d="M12 2l2.6 6.4L21 9l-5 4.4L17.5 20 12 16.6 6.5 20 8 13.4 3 9l6.4-.6z"/>',
  ventas: '<path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z"/><path d="M3 6h18M16 10a4 4 0 0 1-8 0"/>',
  compras: '<path d="M1 3h4l2.7 12.3a2 2 0 0 0 2 1.7h7.6a2 2 0 0 0 2-1.6L21 7H6"/><path d="M12 9v4M10 11h4"/>',
  cartera: '<rect x="2" y="6" width="20" height="14" rx="2"/><path d="M2 10h20M16 15h2M6 6V4h12v2"/>',
  clientes: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
  precios: '<path d="M20.6 13.4 13.4 20.6a2 2 0 0 1-2.8 0L2 12V2h10l8.6 8.6a2 2 0 0 1 0 2.8z"/><circle cx="7" cy="7" r="1.5"/>',
  inicio: '<path d="M3 11 12 3l9 8M5 10v10h14V10"/>',
  sage: '<ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v14c0 1.7 3.6 3 8 3s8-1.3 8-3V5M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3"/>',
  equipo: '<circle cx="9" cy="8" r="3.5"/><path d="M2 21a7 7 0 0 1 14 0M16 4a3.5 3.5 0 0 1 0 7M18 14a6 6 0 0 1 4 7"/>',
  barras: '<path d="M3 5v14M6 5v14M10 5v14M13 5v14M17 5v14M21 5v14M8 5v14M19 5v14" stroke-width="1.4"/>',
  ia: '<path d="M12 3l1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8z"/><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z"/>',
  regalos: '<rect x="3" y="8" width="18" height="4" rx="1"/><path d="M12 8v13M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7M7.5 8a2.5 2.5 0 1 1 0-5C10 3 12 8 12 8s2-5 4.5-5a2.5 2.5 0 1 1 0 5"/>',
  vino: '<path d="M10 2h4v4l2 3v12a1 1 0 0 1-1 1H9a1 1 0 0 1-1-1V9l2-3z"/><path d="M8 13h8"/>',
}
const GRUPOS = [
  ['gestion', 'Gestión · datos de Sage'],
  ['venta', 'Tienda y venta'],
  ['pedidos', 'Pedidos, clientes y reparto'],
  ['almacen', 'Almacén'],
  ['equipo', 'Equipo'],
  ['marketing', 'Marketing'],
]
const MODULOS = [
  { id: 'situacion', c: 'Situación', p: null, no: ['oficina', 'comercial', 'dependienta', 'almacen', 'repartidor'], g: 'gestion', r: '#/situacion', n: 'Situación de la empresa', d: 'De un vistazo: ventas, margen, cobros, pagos, caja, pedidos y stock (solo gerente)' },
  { id: 'ventas', c: 'Ventas', p: 'ventas', g: 'gestion', v: 1, n: 'Pedidos de venta', d: 'Pendientes de servir, por cliente, vendedor y fecha' },
  { id: 'analisis', c: 'Análisis', p: 'ventas', g: 'gestion', r: '#/analisis', n: 'Análisis de ventas', d: 'Lo vendido desde 2024 por cliente, artículo, vendedor, ruta, D.O. y mes, con el año anterior' },
  { id: 'compras', c: 'Compras', p: 'compras', g: 'gestion', v: 1, n: 'Pedidos de compra', d: 'Lo que falta por llegar de los proveedores' },
  { id: 'cartera', c: 'Cartera', p: 'cartera', g: 'gestion', v: 1, n: 'Cartera', d: 'Cobros y pagos pendientes, vencidos y antiguos' },
  { id: 'clientes', c: 'Clientes', p: 'ventas', g: 'gestion', v: 1, n: 'Clientes', d: 'Fichas de Sage por vendedor, ruta y tarifa' },
  { id: 'precios', c: 'Precios', p: 'almacen', g: 'gestion', v: 1, n: 'Precios y stock', d: 'Tarifas, stock de tienda y nave, y lotes' },
  { id: 'tpv', p: 'tpv', g: 'venta', n: 'TPV tienda', d: 'Cobrar en tienda con lector, cámara y ticket', url: '../tpv/' },
  { id: 'regalos', c: 'Regalos', p: null, no: ['comercial', 'almacen'], g: 'venta', r: '#/regalos', n: 'Albaranes de regalo', d: 'Albaranes de envío sin tocar stock y base de datos de destinatarios' },
  { id: 'facturas', c: 'Facturas', p: null, no: ['comercial', 'almacen', 'repartidor'], g: 'venta', r: '#/facturas', n: 'Facturas adaptadas', d: 'Adaptar facturas de Sage con conceptos personalizados, 3 tipos de IVA y logotipo' },
  { id: 'presupuestos', c: 'Presupuestos', p: 'ventas', no: ['almacen', 'repartidor'], g: 'venta', r: '#/presupuestos', n: 'Presupuestos', d: 'Presupuestos de vinos para hostelería y eventos: PDF limpio con la marca y texto para WhatsApp' },
  { id: 'guia', p: null, no: ['repartidor', 'almacen'], g: 'venta', n: 'Guía de vinos', d: 'Fichas, precios PVP y asistente para el mostrador', url: '../guia/' },
  { id: 'vinos', p: null, no: ['repartidor', 'almacen'], g: 'venta', n: 'Web de vinos', d: 'Tienda online para clientes', url: '../vinos/' },
  { id: 'club', p: 'ventas', g: 'venta', n: 'Club de Vinos', d: 'Altas de socios y exportación a Sage', url: '../club/' },
  { id: 'reparto', p: 'reparto', g: 'pedidos', n: 'Reparto y oficina', d: 'Albaranes de Sage, rutas, entregas y cobros', url: '../reparto/' },
  { id: 'whatsapp', p: 'ventas', g: 'pedidos', n: 'Pedidos WhatsApp', d: 'Pedidos del chatbot (en Reparto › Oficina › WhatsApp)', url: '../reparto/' },
  { id: 'comerciales', p: 'ventas', g: 'pedidos', n: 'Comerciales', d: 'Visitas a clientes, catálogos sin precios, clientes y pedidos', url: '../reparto/' },
  { id: 'ubicaciones', p: 'almacen', g: 'almacen', n: 'Ubicaciones', d: 'Dónde está cada vino: nicheros, almacén y nave', url: '../ubicaciones/' },
  { id: 'cambios', p: 'almacen', g: 'almacen', r: '#/cambios', n: 'Cambios de ubicaciones', d: 'Repasar y borrar los cambios ya pasados a Sage' },
  { id: 'preparar', p: 'almacen', g: 'almacen', n: 'Preparar pedidos', d: 'Picking con lector y voz, bultos y carga (perfil Almacén)', url: '../reparto/' },
  { id: 'horarios', p: null, g: 'equipo', n: 'Horarios y fichajes', d: 'Turnos, fichar entrada/salida y solicitudes', url: '../horarios/' },
  { id: 'redes', p: 'marketing', g: 'marketing', n: 'Redes sociales', d: 'Publicaciones e historias de la semana', url: '../redes/2026-11-s1/' },
  { id: 'carteles', c: 'Carteles', p: null, g: 'marketing', r: '#/carteles', n: 'Carteles de ofertas y catas', d: 'Crear carteles de oferta o cata y descargarlos para la tienda (con QR) y para Instagram o WhatsApp' },
]
// las tres entradas de Reparto son la misma app: se comparte un solo marco
const marcoDe = (m) => (m.url === '../reparto/' ? 'reparto' : m.id)
const MOD = Object.fromEntries(MODULOS.map((m) => [m.id, m]))
const enlace = (m) => m.r || (m.v ? '#/v/' : '#/m/') + m.id
const ROLES = { gerente: 'Gerente', oficina: 'Oficina', comercial: 'Comercial', dependienta: 'Dependienta', almacen: 'Almacén', repartidor: 'Repartidor' }
const AREAS = [['ventas', 'Ventas y clientes'], ['compras', 'Compras'], ['cartera', 'Cartera de cobros y pagos'], ['tpv', 'TPV tienda'], ['almacen', 'Almacén y stock'], ['reparto', 'Reparto'], ['contabilidad', 'Contabilidad'], ['equipo', 'Equipo y horarios'], ['marketing', 'Web y redes'], ['ia', 'IA acompañante']]

function toast(t, ms = 2600) { const e = $('#toast'); e.textContent = t; e.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => e.classList.remove('on'), ms) }
const LS = { get: (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d } catch (e) { return d } }, set: (k, v) => localStorage.setItem(k, JSON.stringify(v)) }

// ---------- base central (misma sesión que la app de Reparto) ----------
const Nube = {
  get token() { return LS.get('tn-reparto-token', null) },
  set token(t) { if (t) LS.set('tn-reparto-token', t); else localStorage.removeItem('tn-reparto-token') },
  async auth(password) {
    const r = await fetch(SUPA.url + '/auth/v1/token?grant_type=password', { method: 'POST', headers: { apikey: SUPA.key, 'Content-Type': 'application/json' }, body: JSON.stringify({ email: SUPA.email, password }) })
    if (!r.ok) throw new Error('Contraseña incorrecta')
    const t = await r.json(); t.exp = Date.now() + t.expires_in * 1000; this.token = t
  },
  get perfil() { return LS.get('tn-central-perfil', null) },
  set perfil(p) { if (p) LS.set('tn-central-perfil', p); else localStorage.removeItem('tn-central-perfil') },
  async authUsuario(email, password) {
    const r = await fetch(SUPA.url + '/auth/v1/token?grant_type=password', { method: 'POST', headers: { apikey: SUPA.key, 'Content-Type': 'application/json' }, body: JSON.stringify({ email: email.trim().toLowerCase(), password }) })
    if (!r.ok) throw new Error('Correo o contraseña incorrectos')
    reiniciarIA(); Regalos?.reiniciar()
    const t = await r.json(); t.exp = Date.now() + t.expires_in * 1000; this.token = t
    await this.cargarPerfil()
  },
  async cargarPerfil() {
    const uid = this.token?.user?.id
    if (!uid) { this.perfil = null; return null }
    const [p] = await this.api('tn_perfiles?select=nombre,rol,agente,activo&user_id=eq.' + uid)
    const perms = p ? await this.api('tn_permisos?select=modulo,ver,editar&rol=eq.' + p.rol) : []
    this.perfil = p && p.activo ? { ...p, email: this.token.user.email, perms } : { sinPuesto: true, email: this.token.user.email, perms: [] }
    this.preferencias = null
    if (p?.activo) {
      try { this.preferencias = (await this.api('tn_preferencias?select=inicio_sencillo,notas_ia,frecuentes&user_id=eq.' + uid))?.[0] || null } catch (e) { /* Compatibilidad hasta instalar la migración 009. */ }
    }
    return this.perfil
  },
  salir() { this.token = null; this.perfil = null; this.preferencias = null; reiniciarIA(); Regalos?.reiniciar(); MAE = null; localStorage.removeItem('tn-central-estado'); Object.values(marcos).forEach((f) => f.remove()); Object.keys(marcos).forEach((k) => delete marcos[k]) },
  async renovar() {
    const t = this.token
    if (!t) return false
    if (Date.now() < t.exp - 60000) return true
    const r = await fetch(SUPA.url + '/auth/v1/token?grant_type=refresh_token', { method: 'POST', headers: { apikey: SUPA.key, 'Content-Type': 'application/json' }, body: JSON.stringify({ refresh_token: t.refresh_token }) }).catch(() => null)
    if (!r) throw new Error('sin conexión')
    if (!r.ok) {
      this.salir(); EST = null; pintarUsuario(); pintarNube()
      location.hash = '#/'; ruta()
      return false
    }
    const n = await r.json(); n.exp = Date.now() + n.expires_in * 1000; this.token = n; return true
  },
  async api(path, metodo = 'GET', datos) {
    if (!(await this.renovar())) throw new Error('sin sesión')
    const r = await fetch(SUPA.url + '/rest/v1/' + path, { method: metodo, headers: { apikey: SUPA.key, Authorization: 'Bearer ' + this.token.access_token, 'Content-Type': 'application/json', Prefer: 'return=minimal' + (path.includes('on_conflict=') ? ',resolution=merge-duplicates' : '') }, body: datos === undefined ? undefined : JSON.stringify(datos) })
    if (!r.ok) throw new Error(await r.text())
    const t = await r.text(); return t ? JSON.parse(t) : null
  },
  async apiRep(path, metodo = 'POST', datos) {
    if (!(await this.renovar())) throw new Error('sin sesión')
    const r = await fetch(SUPA.url + '/rest/v1/' + path, { method: metodo, headers: { apikey: SUPA.key, Authorization: 'Bearer ' + this.token.access_token, 'Content-Type': 'application/json', Prefer: 'return=representation' }, body: datos === undefined ? undefined : JSON.stringify(datos) })
    if (!r.ok) throw new Error(await r.text())
    const t = await r.text(); return t ? JSON.parse(t) : []
  },
  async lista(path, desde = 0, n = 100) {
    if (!(await this.renovar())) throw new Error('sin sesión')
    const r = await fetch(SUPA.url + '/rest/v1/' + path, { headers: { apikey: SUPA.key, Authorization: 'Bearer ' + this.token.access_token, Prefer: 'count=exact', 'Range-Unit': 'items', Range: `${desde}-${desde + n - 1}` } })
    if (!r.ok && r.status !== 416) throw new Error(await r.text())
    return { filas: r.status === 416 ? [] : await r.json(), total: +(r.headers.get('content-range') || '').split('/')[1] || 0 }
  },
  async todas(path) {
    const out = []
    for (let i = 0; i < 20000; i += 1000) { const { filas } = await this.lista(path, i, 1000); out.push(...filas); if (filas.length < 1000) break }
    return out
  },
  async fn(nombre, datos) {
    if (!(await this.renovar())) throw new Error('sin sesión')
    const r = await fetch(SUPA.url + '/functions/v1/' + nombre, { method: 'POST', headers: { apikey: SUPA.key, Authorization: 'Bearer ' + this.token.access_token, 'Content-Type': 'application/json' }, body: JSON.stringify(datos) })
    const d = await r.json().catch(() => ({}))
    if (!r.ok) throw new Error(d.error || 'Error ' + r.status)
    return d
  },
  async cambiarClave(password) {
    if (!(await this.renovar())) throw new Error('sin sesión')
    const r = await fetch(SUPA.url + '/auth/v1/user', { method: 'PUT', headers: { apikey: SUPA.key, Authorization: 'Bearer ' + this.token.access_token, 'Content-Type': 'application/json' }, body: JSON.stringify({ password }) })
    if (!r.ok) throw new Error((await r.json().catch(() => ({}))).msg || 'No se pudo cambiar')
  },
}
// permisos: sin perfil personal (contraseña del equipo) se mantiene el acceso de siempre
const P = {
  get personal() { return !!Nube.perfil && !Nube.perfil.sinPuesto },
  get gerente() { return Nube.perfil?.rol === 'gerente' },
  get comercial() { return this.personal && Nube.perfil.rol === 'comercial' },
  ve(area) { const p = Nube.perfil; if (!p) return !Nube.token || Nube.token.user?.email === SUPA.email; if (p.sinPuesto) return false; return p.rol === 'gerente' || p.perms.some((x) => x.modulo === area && x.ver) },
  app(m) { const p = Nube.perfil; if (!p) return !Nube.token || Nube.token.user?.email === SUPA.email; if (p.sinPuesto) return false; if (m.no?.includes(p.rol)) return false; return !m.p || this.ve(m.p) },
}
const PlantillasCompra = window.TNPlantillasCompra({ Nube, P, $, h, toast,
  preparar: (vista, tit) => { cerrarModulo(); V.sage = false; V.vista = vista; dock(); if (tit) { $('#titulo').textContent = tit; document.title = tit + ' · TN Central' } },
})
const Personal = window.TNPersonal({ Nube, P, $, h, SVG, toast, pintarEstado, abrirIA, preguntar, valorarIA,
  apps: () => ['comerciales', 'horarios', 'tpv', 'guia', 'facturas', 'presupuestos'].filter((id) => MOD[id] && P.app(MOD[id])).map((id) => ({ id, n: MOD[id].n, d: MOD[id].d, href: enlace(MOD[id]) })),
  preparar: (vista) => { cerrarModulo(); V.sage = false; V.vista = vista; dock() },
  abrirPlantilla: (p) => PlantillasCompra.abrirModalExportar(p),
})
const Facturas = window.TNFacturas({ Nube, P, $, h, toast,
  preparar: (vista) => { cerrarModulo(); V.sage = false; V.vista = vista; dock() },
})
const Presupuestos = window.TNPresupuestos({ Nube, P, $, h, toast,
  preparar: (vista) => { cerrarModulo(); V.sage = false; V.vista = vista; dock() },
})
const Carteles = window.TNCarteles({ Nube, P, $, h, toast,
  preparar: (vista) => { cerrarModulo(); V.sage = false; V.vista = vista; dock() },
})
const Regalos = window.TNRegalos({ Nube, P, $, $$, h, norm, hoy, toast,
  preparar: (vista) => { cerrarModulo(); V.sage = false; V.vista = vista; dock() },
})

let EST = LS.get('tn-central-estado', null) // último estado leído (se ve aunque no haya cobertura)
let estadoError = ''
async function leerEstado() {
  if (!Nube.token) { EST = null; pintarNube(); return }
  try {
    const [sage, alb, wa] = await Promise.all([
      Nube.api('reparto_estado?select=valor&id=eq.sage'),
      Nube.api('reparto_albaranes?select=data&fecha=eq.' + hoy()),
      Nube.api('wa_pedidos?select=estado&order=creado.desc&limit=500').catch(() => []),
    ])
    const l = alb.map((f) => f.data || {})
    const c = (e) => l.filter((a) => a.estado === e).length
    EST = {
      leido: new Date().toISOString(),
      sage: sage[0]?.valor || null,
      hoy: { total: l.length, pendiente: c('pendiente'), ruta: c('ruta'), entregado: c('entregado') + c('parcial'), incidencia: c('incidencia'), importe: l.reduce((s, a) => s + (Number(a.total) || 0), 0) },
      wa: { abiertos: wa.filter((p) => p.estado === 'borrador' || p.estado === 'confirmado').length, confirmados: wa.filter((p) => p.estado === 'confirmado').length },
    }
    estadoError = ''
    LS.set('tn-central-estado', EST)
  } catch (e) {
    estadoError = /sin sesión/.test(e.message) ? 'sesion' : 'red'
  }
  pintarNube()
  if (!V.mod) pintarEstado()
}
function semaforo() {
  const at = EST?.sage?.at ? new Date(EST.sage.at) : null
  if (!Nube.token) return { c: '', t: 'Sin conectar', d: 'Entre con la contraseña del equipo para ver los datos de Sage.' }
  if (!at) return { c: 'ko', t: 'Sage aún no ha enviado datos', d: 'El conector de Sage 50 no está instalado o no ha funcionado todavía.' }
  const min = Math.round((Date.now() - at) / 60000)
  const hace = min < 1 ? 'hace un momento' : min < 60 ? `hace ${min} min` : min < 1440 ? `hace ${Math.round(min / 60)} h` : `hace ${Math.round(min / 1440)} días`
  const d = `Última lectura de Sage ${hace} (${at.toLocaleString('es-ES', { dateStyle: 'short', timeStyle: 'short' })})${EST.sage.base ? ' · empresa ' + EST.sage.base : ''}${EST.sage.equipo ? ' · desde ' + EST.sage.equipo : ''}`
  if (EST.sage.error) return { c: 'ko', t: 'Sage 50: la copia de datos falla', d: d + '. Stock, precios y clientes pueden estar sin actualizar. Error: ' + String(EST.sage.error).slice(0, 160) }
  if (min <= 15) return { c: 'ok', t: 'Sage 50 conectado', d }
  if (min <= 24 * 60) return { c: 'warn', t: 'Sage 50 con retraso', d: d + '. ¿Está encendido el ordenador del conector?' }
  return { c: 'ko', t: 'Sage 50 sin sincronizar', d: d + '. Revise el ordenador donde está instalado el conector.' }
}
function pintarNube() {
  const s = semaforo(), n = $('#nube')
  n.className = 'nube ' + s.c
  n.textContent = (s.c === 'ok' ? '● ' : '○ ') + (s.c === 'ok' ? 'Sage al día' : s.c === 'warn' ? 'Sage con retraso' : s.c === 'ko' ? 'Sage sin datos' : 'Sin conectar')
}

// ---------- buscador de artículos (datos de Sage publicados en la Guía) ----------
let ARTS = null
const RELLENO = new Set('donde esta estan ubicacion ubicado ubicada se encuentra precio precios cuanto cuesta vale stock quedan hay tiene tenemos que el la los las un una del dime dame busca buscar'.split(' '))
const ES_PREGUNTA = /\b(donde|ubicacion|ubicad[oa]|precio|cuanto|cuesta|vale|stock|quedan|hay|debe|deben|pagar|pedidos?|albaran|cobr\w*|tarifa|que|quien|como|cuando)\b/
// ubicaciones actuales de la app Ubicaciones (c → {u, v}), para enseñarlas en el buscador
let UBI = null
async function cargarUbicaciones() {
  if (UBI || !P.personal || !P.ve('almacen')) return UBI
  if (cargarUbicaciones.p) return cargarUbicaciones.p
  return (cargarUbicaciones.p = (async () => {
    const m = new Map()
    for (let o = 0; ; o += 1000) {
      const l = await Nube.api(`articulos?select=c,u,v&or=(u.neq.,v.neq.)&order=c&limit=1000&offset=${o}`)
      l.forEach((x) => m.set(x.c, x)); if (l.length < 1000) break
    }
    return (UBI = m)
  })().catch(() => { cargarUbicaciones.p = null; return null }))
}
function cargarArticulos() {
  if (ARTS) return Promise.resolve(ARTS)
  if (cargarArticulos.p) return cargarArticulos.p
  return (cargarArticulos.p = new Promise((ok, ko) => {
    const s = document.createElement('script'); s.src = '../guia/data.js?v=' + VERSION
    s.onload = () => { ARTS = (window.GUIA || []).map((a) => Object.assign(a, { _t: norm([a.n, a.c, a.o, a.d, a.y, a.v, a.an].join(' ')) })); ok(ARTS) }
    s.onerror = () => { cargarArticulos.p = null; ko(new Error('No se pudo cargar el catálogo')) }
    document.head.appendChild(s)
  }))
}
function buscar(q) {
  q = String(q || '').trim()
  if (!q || !ARTS) return []
  const dig = q.replace(/\D/g, '')
  if (/^\d{5,}$/.test(q)) {
    const exacto = ARTS.filter((a) => a.c === q || String(10000000 + +a.c) === q || (a.b || []).includes(q) || (a.b || []).some((b) => b.length === 14 && b.slice(1) === q))
    if (exacto.length) return exacto
  }
  const t = norm(q).replace(/[¿?¡!,.]/g, ' ').split(/\s+/).filter((x) => x && !RELLENO.has(x))
  if (!t.length) return []
  const q0 = t.join(' ')
  return ARTS.filter((a) => t.every((x) => a._t.includes(x))).sort((x, y) => (norm(y.n).startsWith(q0) - norm(x.n).startsWith(q0)) || (x.n.length - y.n.length)).slice(0, 40)
}
function dictar(cb) {
  const Rec = window.SpeechRecognition || window.webkitSpeechRecognition
  if (!Rec) return toast('Este navegador no entiende la voz. Use Chrome en Android o en el ordenador.', 4000)
  const r = new Rec(); r.lang = 'es-ES'; r.interimResults = false; r.maxAlternatives = 1
  r.onresult = (e) => { let t = e.results[0][0].transcript.trim(); if (/^[\d\s.,-]+$/.test(t)) t = t.replace(/[\s.,]/g, ''); cb(t) }
  r.onerror = () => toast('No le he entendido. Pruebe otra vez.')
  toast('🎤 Hable ahora…', 4000); try { r.start() } catch (e) {}
}
async function lectorCodigo(cb) {
  let Det = window.BarcodeDetector
  if (!Det) { try { Det = (await import('https://cdn.jsdelivr.net/npm/barcode-detector@2.3.1/dist/es/pure.min.js')).BarcodeDetector } catch (e) { return toast('No se ha podido cargar el lector de códigos.') } }
  const capa = document.createElement('div'); capa.className = 'lector'
  capa.innerHTML = '<div class="lector-c"><b>Apunte al código de barras</b><video playsinline muted></video><button class="btn sec">Cancelar</button></div>'
  document.body.appendChild(capa)
  let st = null, vivo = true
  const parar = () => { vivo = false; st?.getTracks().forEach((t) => t.stop()); capa.remove() }
  capa.querySelector('button').onclick = parar
  try {
    st = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } })
    const v = capa.querySelector('video'); v.srcObject = st; await v.play()
    const det = new Det({ formats: ['ean_13', 'ean_8', 'code_128', 'itf', 'upc_a', 'upc_e', 'code_39', 'qr_code'] })
    while (vivo) { const x = await det.detect(v).catch(() => []); if (x[0]) { parar(); return cb(x[0].rawValue) } await new Promise((ok) => setTimeout(ok, 250)) }
  } catch (e) { parar(); toast('No se ha podido abrir la cámara.') }
}
const conIA = () => P.personal && P.ve('ia')
function tarjeta(a) {
  const foto = '<div class="ph">' + SVG('vino') + (a.im ? ' <img loading="lazy" src="../vinos/img/' + (10000000 + +a.c) + '.jpg" alt="" onerror="this.remove()">' : '') + '</div>'
  return `<div class="art">${foto}<div class="g"><div class="n">${h(a.n)}</div><div class="mut">Cód. ${h(a.c)}${a.d ? ' · ' + h(a.d) : ''}${a.o ? ' · ' + h(a.o) : ''}</div>
    ${UBI ? (() => { const u = UBI.get(String(a.c)); return u && (u.u || u.v) ? `<div class="ubi">📍 ${u.u ? 'Tienda: <b>' + h(u.u) + '</b>' : ''}${u.u && u.v ? ' · ' : ''}${u.v ? 'Nave: <b>' + h(u.v) + '</b>' : ''}</div>` : '<div class="mut">📍 Sin ubicación apuntada</div>' })() : ''}
    <div class="acc"><a class="btn sm" href="#/m/guia/vino/${encodeURIComponent(a.c)}">Ficha</a><a class="btn sm sec" href="#/m/ubicaciones">Ubicación</a><a class="btn sm sec" href="#/m/tpv">Vender</a></div></div>
    <div class="p">${a.p ? eur(a.p / 100) : ''}</div></div>`
}

// ---------- vistas ----------
const V = { mod: null }
const marcos = {}
function dock() {
  if (P.comercial) {
    $('#dock').innerHTML = [['#/', 'inicio', 'Inicio', !V.mod && !V.vista], ...(P.app(MOD.horarios) ? [['#/m/horarios', 'horarios', 'Horarios', V.mod?.id === 'horarios']] : []), ...(P.app(MOD.comerciales) ? [['#/m/comerciales', 'comerciales', 'Comerciales', V.vista === 'comerciales']] : []), ['#/cuenta', 'clientes', 'Mi cuenta', V.vista === 'cuenta']].map(([href, e, t, on]) => `<a href="${href}" class="${on ? 'on' : ''}">${SVG(e)}${h(t)}</a>`).join('') + dockIA()
    return
  }
  const rec = LS.get('tn-central-recientes', []).filter((id) => MOD[id]).slice(0, 4)
  const rec2 = rec.filter((id) => P.app(MOD[id]))
  const it = [['#/', 'inicio', 'Inicio', !V.mod && !V.sage && !V.vista], ['#/sage', 'sage', 'Sage 50', V.sage]]
    .concat(P.gerente ? [['#/equipo', 'equipo', 'Equipo', V.vista === 'equipo']] : [])
    .concat(rec2.map((id) => [enlace(MOD[id]), id, MOD[id].c || MOD[id].n.split(' ')[0], V.mod?.id === id || V.vista === id]))
  $('#dock').innerHTML = it.map(([href, e, t, on]) => `<a href="${href}" class="${on ? 'on' : ''}">${SVG(e)}${h(t)}</a>`).join('') + dockIA()
}
function dockIA() { return conIA() ? `<a href="#" class="d-ia">${SVG('ia')}IA</a>` : '' }
document.addEventListener('click', (e) => { if (e.target.closest?.('.d-ia')) { e.preventDefault(); abrirIA() } })
function abrirModulo(id, sub) {
  const m = MOD[id]; if (!m) return (location.hash = '#/')
  if (m.v) return (location.hash = enlace(m))
  if (!P.app(m)) { toast('Su puesto no tiene acceso a ' + m.n); return (location.hash = '#/') }
  if (id === 'comerciales' && sub !== 'pedidos') return vistaComerciales()
  V.mod = m; V.sage = false; V.vista = null
  const rec = LS.get('tn-central-recientes', []).filter((x) => x !== id); rec.unshift(id); LS.set('tn-central-recientes', rec.slice(0, 6))
  const k = marcoDe(m), src = m.url + (sub ? '#/' + sub : '')
  let f = marcos[k]
  if (!f) {
    f = marcos[k] = document.createElement('iframe')
    f.title = m.n; f.allow = 'camera; microphone; geolocation; clipboard-read; clipboard-write; fullscreen'
    f.src = src; $('#marco').appendChild(f)
  } else if (sub) f.src = src
  Object.entries(marcos).forEach(([kk, el]) => (el.hidden = kk !== k))
  $('#marco').hidden = false; $('#main').hidden = true
  $('#titulo').textContent = m.n
  const nv = $('#b-nueva'); nv.hidden = false; nv.href = src
  document.title = m.n + ' · TN Central'
  dock()
}
function cerrarModulo() {
  V.mod = null; $('#marco').hidden = true; $('#main').hidden = false; $('#titulo').textContent = ''; $('#b-nueva').hidden = true; document.title = 'TN Central · Tierra Nuestra'
}

async function pintarAvisos() {
  if (!P.personal || !['gerente', 'oficina'].includes(Nube.perfil.rol)) return
  let a; try { a = await Nube.api('rpc/tn_avisos', 'POST', {}) } catch (e) { return }
  const caja = $('#avisos'); if (!caja || !a) return
  const hor = MOD.horarios && P.app(MOD.horarios) ? enlace(MOD.horarios) : null
  const l = [
    a.solicitudes > 0 && [hor, `${a.solicitudes} ${a.solicitudes === 1 ? 'solicitud' : 'solicitudes'} de Horarios por aprobar (vacaciones, permisos o correcciones de fichaje)`],
    a.sin_salida > 0 && [hor, `${a.sin_salida} ${a.sin_salida === 1 ? 'jornada' : 'jornadas'} de la última semana sin fichar la salida`],
    a.ia_mal > 0 && ['#/personal', `${a.ia_mal} ${a.ia_mal === 1 ? 'respuesta' : 'respuestas'} de la IA marcadas con 👎 esta semana: revíselas y enséñelas a todos si procede`],
  ].filter(Boolean)
  caja.innerHTML = l.length ? `<div class="card avisos"><b>Pendiente de revisar</b><ul>${l.map(([href, t]) => `<li>${href ? `<a href="${href}">${h(t)}</a>` : h(t)}</li>`).join('')}</ul></div>` : ''
}
function vistaInicio() {
  cerrarModulo(); V.sage = false; V.vista = null; dock()
  if (location.hash !== '#/completo' && Personal.ofrecer(vistaInicio)) return
  if (Personal.sencillo() && location.hash !== '#/completo') return Personal.inicio()
  const hora = new Date().getHours(), saludo = hora < 14 ? 'Buenos días' : hora < 21 ? 'Buenas tardes' : 'Buenas noches'
  if (P.comercial) {
    $('#main').innerHTML = `<div class="com-inicio"><p class="com-kicker">Tierra Nuestra · Mi día</p><h1>${saludo}, ${h(Nube.perfil.nombre.split(' ')[0])}</h1><p class="mut">¿Qué necesita hacer?</p>
      <div class="com-accesos">${['horarios', 'comerciales'].filter((id) => P.app(MOD[id])).map((id) => `<a class="mod com-acceso" data-mod="${id}" href="${enlace(MOD[id])}"><div class="e">${SVG(id)}</div><b>${id === 'horarios' ? 'Horarios' : 'Comerciales'}</b><span>${id === 'horarios' ? 'Ver mis turnos y fichar' : 'Enviar catálogo · Clientes · Pedidos'}</span><strong>Entrar →</strong></a>`).join('')}${conIA() ? `<a class="mod com-acceso d-ia" href="#"><div class="e">${SVG('ia')}</div><b>Listados y presupuestos</b><span>Pídalos a la IA en la tarifa y el orden que quiera, y mándelos por WhatsApp o correo</span><strong>Pedir →</strong></a>` : ''}</div>
      <div class="com-aviso">Para enviar a clientes, use los botones <b>«Sin precios»</b> de Comerciales.</div></div>`
    return
  }
  $('#main').innerHTML = `
    <h1>${saludo}${P.personal ? ', ' + h(Nube.perfil.nombre.split(' ')[0]) : ''}</h1>
    <div class="mut">${P.personal ? 'Puesto: <b>' + h(ROLES[Nube.perfil.rol] || Nube.perfil.rol) + '</b> · <a href="#/cuenta">Mi cuenta</a>' : 'Todas las aplicaciones de Tierra Nuestra en un solo sitio, con los datos de Sage 50.'}</div>
    ${Nube.perfil?.sinPuesto ? '<div class="card" style="margin-top:12px"><b>Su usuario aún no tiene puesto asignado.</b><div class="mut">Pida al gerente que se lo asigne en «Equipo». <a href="#/cuenta">Mi cuenta</a></div></div>' : ''}
    <div class="busca"><input id="q" type="search" placeholder="Buscar vino o artículo: nombre, código de Sage o código de barras" autocomplete="off" enterkeyhint="search"><span class="busca-b"><button type="button" id="q-mic" title="Buscar hablando" aria-label="Buscar hablando">🎤</button><button type="button" id="q-cam" title="Leer código de barras con la cámara" aria-label="Leer código de barras">${SVG('barras')}</button></span></div>
    ${conIA() ? `<button class="ia-ini" id="q-ia">${SVG('ia')}<span><b>Pregunte a la IA</b><small>Pedidos, cobros, stock, reparto… por escrito o hablando</small></span></button>` : ''}
    <div id="avisos"></div>
    <div id="res" class="res"></div>
    <div id="estado"></div>
    ${GRUPOS.map(([g, t]) => [t, MODULOS.filter((m) => m.g === g && P.app(m))]).filter(([, l]) => l.length).map(([t, l]) => `<h2>${t}</h2><div class="grid">${l.map((m) => `<a class="mod" href="${enlace(m)}" data-mod="${m.id}"><div class="e">${SVG(m.id)}</div><b>${h(m.n)}</b><span>${h(m.d)}</span></a>`).join('')}</div>`).join('')}
    <p class="mut" style="margin-top:26px">TN Central ${VERSION} · Los datos de Sage solo se leen: nada se modifica en Sage 50.</p>`
  pintarAvisos()
  const q = $('#q'), res = $('#res')
  const pinta = () => {
    const v = q.value.trim()
    if (!v) { res.innerHTML = ''; return }
    if (!ARTS) { res.innerHTML = '<div class="mut">Cargando catálogo…</div>'; cargarArticulos().then(pinta, () => (res.innerHTML = '<div class="mut">No se pudo cargar el catálogo. Compruebe la conexión.</div>')); return }
    if (!UBI && P.personal && P.ve('almacen') && !cargarUbicaciones.p) cargarUbicaciones().then((x) => x && q.value.trim() && pinta())
    const l = buscar(v)
    res.innerHTML = l.length ? l.map(tarjeta).join('') + (l.length === 40 ? '<div class="mut">Mostrando los 40 primeros: escriba algo más para afinar.</div>' : '') : '<div class="mut">Ningún artículo coincide.</div>'
  }
  q.oninput = pinta
  const poner = (t) => { q.value = t; sessionStorage.setItem('tn-central-q', t); pinta() }
  // hablando: si es una pregunta («¿dónde está…?», «¿qué debe…?») contesta la IA, y debajo salen los vinos con su ubicación
  $('#q-mic').onclick = () => dictar((t) => {
    poner(t)
    if (conIA() && ES_PREGUNTA.test(norm(t))) { if ($('#ia').hidden) abrirIA(); preguntar(t) }
  })
  $('#q-cam').onclick = () => lectorCodigo(poner)
  if ($('#q-ia')) $('#q-ia').onclick = abrirIA
  q.onfocus = () => cargarArticulos().catch(() => {})
  q.value = sessionStorage.getItem('tn-central-q') || ''; if (q.value) pinta()
  q.addEventListener('input', () => sessionStorage.setItem('tn-central-q', q.value))
  pintarEstado()
}
function pintarEstado() {
  const el = $('#estado'); if (!el) return
  const s = semaforo()
  const cab = `<div class="card sage" style="margin-top:14px"><span class="luz ${s.c}"></span><div style="flex:1;min-width:200px"><b>${h(s.t)}</b><div class="mut">${h(s.d)}</div>${estadoError === 'red' ? '<div class="mut">Sin cobertura: se muestran los últimos datos leídos.</div>' : ''}</div><a class="btn sm sec" href="#/sage">Ver conexión</a></div>`
  if (Personal.sencillo() && location.hash !== '#/completo') { el.innerHTML = cab; return }
  if (!Nube.token || !EST) {
    el.innerHTML = cab.replace('<a class="btn sm sec" href="#/sage">Ver conexión</a>', '') + `<form id="f-in" class="form"><input id="em" type="email" placeholder="Su correo (si tiene usuario propio)" autocomplete="username"><input id="pw" type="password" placeholder="Contraseña (o la del equipo de Reparto)" autocomplete="current-password"><button class="btn">Entrar</button></form>`
    $('#f-in').onsubmit = entrar
    return
  }
  const d = EST.hoy
  el.innerHTML = cab + `<h2>Hoy</h2><div class="estado">
    <a class="stat" href="#/m/reparto"><b>${d.total}</b><span>Albaranes de hoy · ${eur(d.importe)}</span></a>
    <a class="stat" href="#/m/reparto"><b>${d.pendiente + d.ruta}</b><span>Por entregar (${d.ruta} en ruta)</span></a>
    <a class="stat" href="#/m/reparto"><b>${d.entregado}</b><span>Entregados</span></a>
    <a class="stat" href="#/m/reparto"><b style="${d.incidencia ? 'color:var(--ko)' : ''}">${d.incidencia}</b><span>Incidencias</span></a>
    <a class="stat" href="#/m/whatsapp"><b>${EST.wa.abiertos}</b><span>Pedidos WhatsApp por revisar (${EST.wa.confirmados} confirmados)</span></a>
  </div>`
}

const CATALOGOS = [
  { id: 'bodegas', nombre: 'Por bodegas', detalle: 'Para presentar las casas y sus vinos a restaurantes.', archivo: 'hosteleria-bodegas-sin-precios.pdf', paginas: 65 },
  { id: 'tipos', nombre: 'Por tipos y denominaciones', detalle: 'Para buscar vinos por tipo y denominación de origen.', archivo: 'hosteleria-tipos-do-sin-precios.pdf', paginas: 33 },
]
function vistaComerciales() {
  cerrarModulo(); V.sage = false; V.vista = 'comerciales'; dock()
  $('#titulo').textContent = 'Comerciales'
  document.title = 'Comerciales · TN Central'
  if (!P.personal) {
    $('#main').innerHTML = '<h1>Comerciales</h1><div class="card">Entre con su correo y contraseña en <a href="#/sage">Mi cuenta</a> para ver sus catálogos y clientes.</div>'
    return
  }
  $('#main').innerHTML = `${puedeVisitar() ? '<section id="visitas" class="vis" aria-labelledby="vis-t"><h1 id="vis-t">Mis visitas</h1><div class="mut">Cargando…</div></section>' : ''}<p class="com-kicker">Material para sus clientes</p><h1>Enviar catálogo</h1><p class="mut">Elija el catálogo. Los dos son <b>sin precios</b>.</p>
    <div class="com-catalogos">${CATALOGOS.map((c) => {
      const url = new URL('catalogos/' + c.archivo, location.href).href
      const mensaje = `Le comparto el catálogo de hostelería de Tierra Nuestra, ${c.nombre.toLowerCase()}, sin precios.\n${url}`
      return `<section class="card com-catalogo" aria-labelledby="cat-${c.id}"><div class="com-portada">${SVG(c.id === 'bodegas' ? 'vino' : 'guia')}<span>HOSTELERÍA</span><b>${h(c.nombre)}</b></div><div class="com-contenido"><span class="com-sin-precios">Sin precios</span><h2 id="cat-${c.id}">${h(c.nombre)}</h2><p>${h(c.detalle)}</p><p class="mut">${c.paginas} páginas · Borrador existente, pendiente de revisión editorial</p><div class="com-acciones"><a class="btn" href="https://wa.me/?text=${encodeURIComponent(mensaje)}" target="_blank" rel="noopener noreferrer">Enviar por WhatsApp</a><button class="btn sec" data-compartir="${c.id}">Compartir enlace</button><a class="btn sec" href="${h(url)}" target="_blank" rel="noopener">Ver PDF</a><a class="btn sec" href="${h(url)}" download="${c.archivo}">Descargar PDF</a></div></div></section>`
    }).join('')}</div>
    <div class="com-aviso"><b>Los precios, aparte.</b> Estos botones solo envían el PDF sin precios, nunca sus tarifas ni datos de clientes. Las versiones con precios por cliente aún no están habilitadas aquí. Un PDF enviado se puede reenviar; no se puede retirar después.</div>
    <h2>Mi trabajo · Uso interno</h2><div class="grid">${['clientes', 'analisis', 'ventas', 'precios'].filter((id) => P.app(MOD[id])).map((id) => `<a class="mod" href="${enlace(MOD[id])}"><div class="e">${SVG(id)}</div><b>${h(MOD[id].n)}</b><span>${h(MOD[id].d)}</span></a>`).join('')}</div>
    <details class="com-anterior"><summary>Herramienta anterior de clientes y pedidos</summary><p>Puede seguir preparando pedidos como hasta ahora. Esta herramienta muestra tarifas y sus PDF pueden llevar precios. Para enviar un catálogo sin precios, use los botones de arriba.</p><a class="btn sec" href="#/m/comerciales/pedidos">Abrir clientes y pedidos</a></details><p class="mut">Las consultas internas pueden mostrar importes. No las comparta como catálogo.</p>`
  if (puedeVisitar()) pintarVisitas()
  $$('[data-compartir]').forEach((b) => (b.onclick = async () => {
    const c = CATALOGOS.find((x) => x.id === b.dataset.compartir)
    const url = new URL('catalogos/' + c.archivo, location.href).href
    try {
      if (navigator.share) await navigator.share({ title: 'Tierra Nuestra · ' + c.nombre + ' · Sin precios', text: 'Catálogo de hostelería sin precios', url })
      else if (navigator.clipboard?.writeText) { await navigator.clipboard.writeText(url); toast('Enlace sin precios copiado. Ya puede pegarlo en su mensaje.') }
      else toast('Use «Enviar por WhatsApp» o «Descargar PDF».', 5000)
    } catch (e) { if (e.name !== 'AbortError') toast('No se pudo compartir. Use «Enviar por WhatsApp» o «Descargar PDF».', 5000) }
  }))
}
const puedeVisitar = () => P.personal && ['gerente', 'oficina', 'comercial'].includes(Nube.perfil?.rol)
const masDias = (n) => new Date(Date.now() + n * 864e5).toLocaleDateString('sv-SE')
const lugarVisita = (v) => (v.lat != null && v.lng != null ? v.lat + ',' + v.lng : [v.cliente_nombre, v.poblacion].filter(Boolean).join(', '))
const mapaVisita = (v) => 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(lugarVisita(v))
function rutaVisitas(l) {
  const sitios = l.map(lugarVisita).filter(Boolean).slice(0, 10)
  if (!sitios.length) return ''
  const dest = sitios.pop()
  return 'https://www.google.com/maps/dir/?api=1&travelmode=driving&destination=' + encodeURIComponent(dest) + (sitios.length ? '&waypoints=' + encodeURIComponent(sitios.join('|')) : '')
}
async function pintarVisitas() {
  const sec = $('#visitas'); if (!sec) return
  let todas, nombres = {}
  try {
    todas = await Nube.api('tn_visitas?select=id,user_id,cliente,cliente_nombre,poblacion,fecha,nota,proxima,lat,lng&order=fecha.desc&limit=1000')
    if (oficina()) (await Nube.api('tn_perfiles?select=user_id,nombre').catch(() => [])).forEach((x) => (nombres[x.user_id] = x.nombre))
  } catch (e) { sec.innerHTML = '<h1 id="vis-t">Mis visitas</h1><div class="card mut">Las visitas aún no están disponibles. Avise a la oficina.</div>'; return }
  if (!sec.isConnected) return
  const yo = Nube.token?.user?.id, equipo = oficina() && todas.some((v) => v.user_id !== yo)
  const ultima = {}
  todas.forEach((v) => { const k = v.user_id + '|' + v.cliente; if (!ultima[k]) ultima[k] = v })
  const pend = Object.values(ultima).filter((v) => v.proxima).sort((a, b) => a.proxima.localeCompare(b.proxima))
  const toca = pend.filter((v) => v.proxima <= hoy() && v.user_id === yo)
  const quien = (v) => (equipo && nombres[v.user_id] ? ' · ' + h(nombres[v.user_id]) : '')
  const cuando = (d) => (d < hoy() ? `<span class="tag warn">Atrasada · ${fec(d)}</span>` : d === hoy() ? '<span class="tag hoy">Hoy</span>' : `<span class="tag">${fec(d)}</span>`)
  const ruta = rutaVisitas(toca)
  sec.innerHTML = `<h1 id="vis-t">${equipo ? 'Visitas del equipo' : 'Mis visitas'}</h1>
    <div class="vis-acciones"><button class="btn" type="button" id="vis-nueva">${SVG('comerciales')}Apuntar visita hecha</button>${ruta ? `<a class="btn sec" href="${h(ruta)}" target="_blank" rel="noopener">Ruta de hoy en Google Maps (${toca.length})</a>` : ''}</div>
    <div id="vis-form"></div>
    <h3>Pendientes de visitar</h3>
    ${pend.length ? `<ul class="vis-lista">${pend.map((v) => `<li class="card"><div class="vis-cab">${cuando(v.proxima)}<b>${h(v.cliente_nombre || v.cliente)}</b><span class="mut">${h(v.poblacion)}${quien(v)}</span></div>${v.nota ? `<div class="mut">Última visita ${fec(v.fecha)}: ${h(v.nota)}</div>` : `<div class="mut">Última visita ${fec(v.fecha)}</div>`}<div class="vis-botones">${v.user_id === yo ? `<button class="btn sm" type="button" data-vis-hecha="${h(v.id)}">Visita hecha</button>` : ''}<a class="btn sm sec" href="${h(mapaVisita(v))}" target="_blank" rel="noopener">Ver en el mapa</a></div></li>`).join('')}</ul>` : '<div class="card mut">No hay visitas pendientes. Al apuntar una visita, elija cuándo volver y aparecerá aquí.</div>'}
    ${todas.length ? `<details class="vis-hechas"><summary>Últimas visitas hechas (${Math.min(todas.length, 20)})</summary><ul>${todas.slice(0, 20).map((v) => `<li>${fec(v.fecha)} · <b>${h(v.cliente_nombre || v.cliente)}</b>${quien(v)}${v.nota ? ' — ' + h(v.nota) : ''}</li>`).join('')}</ul></details>` : ''}`
  $('#vis-nueva').onclick = () => formVisita()
  $$('[data-vis-hecha]', sec).forEach((b) => (b.onclick = () => { const v = todas.find((x) => x.id === b.dataset.visHecha); formVisita({ cod: v.cliente, nombre: v.cliente_nombre, poblacion: v.poblacion }) }))
}
function formVisita(cli) {
  const caja = $('#vis-form'); if (!caja) return
  let elegido = cli || null
  caja.innerHTML = `<form class="card vis-f" id="vis-f"><h3>Visita hecha</h3>
    <label>Cliente<input id="vis-q" type="search" autocomplete="off" placeholder="Escriba el nombre, código o población" value="${h(elegido ? elegido.nombre : '')}"></label><div id="vis-res"></div>
    <label>Qué se habló (opcional)<textarea id="vis-nota" rows="3" maxlength="2000" placeholder="Pedido, vinos que le interesan, muestras…"></textarea></label>
    <label>Volver a visitar<input id="vis-prox" type="date" min="${hoy()}"></label>
    <div class="vis-botones">${[[7, 'En 1 semana'], [14, 'En 2 semanas'], [30, 'En 1 mes']].map(([n, t]) => `<button class="btn sm sec" type="button" data-dias="${n}">${t}</button>`).join('')}<button class="btn sm sec" type="button" data-dias="">Sin fecha</button></div>
    <label class="vis-gps"><input id="vis-gps" type="checkbox" checked> Guardar dónde estoy ahora (para el mapa)</label>
    <div class="vis-botones"><button class="btn" type="submit">Guardar visita</button><button class="btn sec" type="button" id="vis-cancelar">Cancelar</button></div></form>`
  const q = $('#vis-q'), res = $('#vis-res')
  let esp, turno = 0
  q.oninput = () => {
    elegido = null; clearTimeout(esp)
    const t = ++turno
    esp = setTimeout(async () => {
      if (!limpio(q.value)) return (res.innerHTML = '')
      try {
        const l = await Nube.api('sage_clientes?select=cod,nombre,poblacion&cod=neq.' + qOr(['nombre', 'cod', 'poblacion'], q.value) + '&order=nombre.asc&limit=8')
        if (t !== turno) return
        res.innerHTML = l.length ? l.map((c, i) => `<button class="vis-cli" type="button" data-i="${i}"><b>${h(c.nombre)}</b> <span class="mut">${h(c.cod)} · ${h(c.poblacion)}</span></button>`).join('') : '<div class="mut">Ningún cliente coincide.</div>'
        $$('.vis-cli', res).forEach((b) => (b.onclick = () => { elegido = l[b.dataset.i]; q.value = elegido.nombre; res.innerHTML = '' }))
      } catch (e) { res.innerHTML = '<div class="mut ko">No se pudo buscar.</div>' }
    }, 300)
  }
  $$('[data-dias]', caja).forEach((b) => (b.onclick = () => ($('#vis-prox').value = b.dataset.dias ? masDias(+b.dataset.dias) : '')))
  $('#vis-cancelar').onclick = () => (caja.innerHTML = '')
  $('#vis-f').onsubmit = async (e) => {
    e.preventDefault()
    if (!elegido) { toast('Elija el cliente de la lista'); return q.focus() }
    const b = e.target.querySelector('[type=submit]'); b.disabled = true; b.textContent = 'Guardando…'
    const datos = { cliente: elegido.cod, cliente_nombre: elegido.nombre || '', poblacion: elegido.poblacion || '', nota: $('#vis-nota').value.trim(), proxima: $('#vis-prox').value || null }
    if ($('#vis-gps').checked && navigator.geolocation) {
      const pos = await new Promise((ok) => navigator.geolocation.getCurrentPosition(ok, () => ok(null), { enableHighAccuracy: true, timeout: 8000, maximumAge: 60000 }))
      if (pos) { datos.lat = +pos.coords.latitude.toFixed(6); datos.lng = +pos.coords.longitude.toFixed(6) }
    }
    try {
      await Nube.api('tn_visitas', 'POST', datos)
      toast('Visita guardada' + (datos.proxima ? '. Volver el ' + fec(datos.proxima) : ''), 3500)
      pintarVisitas()
    } catch (err) { b.disabled = false; b.textContent = 'Guardar visita'; toast('No se pudo guardar la visita. Inténtelo de nuevo.', 5000) }
  }
  q.focus(); caja.scrollIntoView({ block: 'nearest' })
}
async function entrar(e) {
  e.preventDefault()
  const pw = $('#pw').value, em = ($('#em')?.value || '').trim(); if (!pw) return toast('Escriba la contraseña')
  const b = e.target.querySelector('button'); b.disabled = true; b.textContent = 'Entrando…'
  try {
    if (em) { await Nube.authUsuario(em, pw); toast(Nube.perfil.sinPuesto ? 'Ha entrado, pero aún no tiene puesto asignado.' : 'Hola, ' + Nube.perfil.nombre.split(' ')[0], 3000) }
    else { await Nube.auth(pw); Nube.perfil = null; toast('Conectado. Reparto, WhatsApp y Comerciales ya quedan abiertos en este dispositivo.', 4000) }
    pintarUsuario(); await leerEstado(); if (location.hash === '#/' || !location.hash) vistaInicio()
  } catch (err) { toast(/incorrect/.test(err.message) ? err.message : 'Sin conexión. Inténtelo de nuevo.'); b.disabled = false; b.textContent = 'Entrar' }
}
function vistaSage() {
  cerrarModulo(); V.sage = true; dock()
  const s = semaforo()
  $('#main').innerHTML = `
    <h1>Conexión con Sage 50</h1>
    <div class="card sage"><span class="luz ${s.c}"></span><div style="flex:1;min-width:200px"><b>${h(s.t)}</b><div class="mut">${h(s.d)}</div></div>${Nube.token ? '<button class="btn sm sec" id="b-act">Actualizar</button><button class="btn sm sec" id="b-out">Desconectar</button>' : ''}</div>
    ${Nube.token ? '' : '<form id="f-in" class="form"><input id="em" type="email" placeholder="Su correo (si tiene usuario propio)" autocomplete="username"><input id="pw" type="password" placeholder="Contraseña (o la del equipo de Reparto)" autocomplete="current-password"><button class="btn">Entrar</button></form>'}
    <h2>Cómo está todo conectado</h2>
    <div class="esquema">
      <div class="c"><b>Sage 50 (oficina)</b>Base de datos maestra: artículos, clientes, albaranes, facturas</div><div class="f">→</div>
      <div class="c"><b>Conector</b>Programa en el ordenador de la oficina. Lee Sage cada 10 minutos, solo lectura</div><div class="f">→</div>
      <div class="c"><b>Base central</b>Una sola base de datos en la nube que usan todas las aplicaciones</div>
    </div>
    <div class="card"><b>Qué llega hoy desde Sage</b><ul>
      <li><b>Cada 10 minutos:</b> artículos, PVP (tarifa 01) y tarifas, stock de tienda y nave, clientes, pedidos de venta pendientes, pedidos de compra por recibir, cobros y pagos pendientes, lotes y maestros (vendedores, familias, rutas).</li>
      <li><b>Dónde se ve:</b> Gestión (pedidos, cartera, clientes, precios y stock), la IA, Reparto, Preparar pedidos y Comerciales. Cada puesto ve solo lo suyo.</li>
    </ul>
    <b>Qué vuelve a Sage</b><ul><li>Nada se escribe solo en Sage 50: los pedidos de WhatsApp, comerciales y socios del Club se pasan a Sage desde la oficina (o con las plantillas de importación), como hasta ahora.</li></ul></div>
    <h2>Conector instalado</h2>
    <div class="card">El conector está en el servidor de Sage (<b>C:\\TN\\Conector</b>) y lo lanza Windows cada 10 minutos con la tarea «Tierra Nuestra - Conector Sage». Entra en Sage con un usuario que <b>solo puede leer</b>. Si el semáforo se pone en rojo, compruebe que el servidor está encendido.</div>`
  if ($('#f-in')) $('#f-in').onsubmit = async (e) => { await entrar(e); vistaSage() }
  if ($('#b-act')) $('#b-act').onclick = async () => { await leerEstado(); vistaSage(); toast('Actualizado') }
  if ($('#b-out')) $('#b-out').onclick = () => { if (!confirm('¿Desconectar este dispositivo? También se cerrará la sesión de Reparto.')) return; Nube.salir(); EST = null; pintarNube(); pintarUsuario(); vistaSage() }
}

// ---------- usuario, equipo y permisos ----------
function pintarUsuario() {
  $('#nube').hidden = P.comercial
  const b = $('#b-ia'); if (b) b.hidden = !(P.personal && P.ve('ia'))
  if (!b || b.hidden) $('#ia').hidden = true
}
function vistaCuenta() {
  cerrarModulo(); V.sage = false; V.vista = 'cuenta'; dock()
  const p = Nube.perfil
  if (!p) { location.hash = '#/'; return }
  $('#main').innerHTML = `<h1>Mi cuenta</h1>
    <div class="card"><b>${h(p.nombre || p.email)}</b><div class="mut">${h(p.email)} · ${p.sinPuesto ? 'sin puesto asignado' : 'Puesto: ' + h(ROLES[p.rol] || p.rol)}</div></div>
    ${P.personal ? '<p><a href="#/personal">Mi inicio y lo que recuerda mi asistente</a></p>' : ''}
    ${P.personal && P.ve('compras') ? '<p><a href="#/miscompras">Mis borradores de compras</a></p>' : ''}
    <h2>Cambiar mi contraseña</h2>
    <form id="f-clave" class="form"><input id="c1" type="password" placeholder="Nueva contraseña (8+, mayúscula, minúscula y número)" autocomplete="new-password"><input id="c2" type="password" placeholder="Repita la contraseña" autocomplete="new-password"><button class="btn">Guardar</button></form>
    <p><button class="btn sec" id="b-salir">Salir de mi usuario en este dispositivo</button></p>`
  $('#f-clave').onsubmit = async (e) => {
    e.preventDefault(); const a = $('#c1').value, b2 = $('#c2').value
    if (a.length < 8 || !/[a-z]/.test(a) || !/[A-Z]/.test(a) || !/[0-9]/.test(a)) return toast('Mínimo 8 caracteres, con mayúscula, minúscula y número'); if (a !== b2) return toast('Las dos contraseñas no coinciden')
    try { await Nube.cambiarClave(a); toast('Contraseña cambiada'); e.target.reset() } catch (err) { toast(err.message) }
  }
  $('#b-salir').onclick = () => { Nube.salir(); EST = null; pintarNube(); pintarUsuario(); location.hash = '#/' }
}
// ---------- historial de cambios de Ubicaciones: borrar lo ya pasado a Sage ----------
// Solo se borra el historial (tabla cambios). La ubicación actual (tabla articulos) y Sage no se tocan.
// «cambiosBorrados» en meta avisa a los móviles con la app Ubicaciones para que no vuelvan a subir lo borrado.
async function vistaCambios() {
  cerrarModulo(); V.sage = false; V.vista = 'cambios'; dock()
  const main = $('#main')
  if (!P.ve('almacen')) { main.innerHTML = '<h1>Cambios de ubicaciones</h1><div class="card">Su puesto no tiene acceso a Ubicaciones.</div>'; return }
  const puede = P.gerente || !!Nube.perfil?.perms?.some((x) => x.modulo === 'almacen' && x.editar)
  main.innerHTML = '<h1>Cambios de ubicaciones</h1><div class="mut">Cargando…</div>'
  let l = []
  try { l = await Nube.api('cambios?select=id,t,usuario,c,n,campo,antes,despues&order=t.desc&limit=2000') } catch (e) { main.innerHTML = '<h1>Cambios de ubicaciones</h1><div class="card">No se pudo cargar: ' + h(e.message) + '</div>'; return }
  const fecha = (t) => new Date(t).toLocaleString('es-ES', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })
  main.innerHTML = `<h1>Cambios de ubicaciones</h1>
    <div class="card"><div class="mut">Cuando ya haya pasado los cambios a Sage, bórrelos de aquí, uno a uno o todos. <b>Borrar solo quita el aviso del historial:</b> la ubicación del vino no cambia y en Sage no se toca nada.</div>
    <div class="row" style="margin-top:10px"><button class="btn sec" id="cb-act">↻ Actualizar</button>${puede && l.length ? `<button class="btn" id="cb-todo" style="background:#b3261e">Borrar todos (${l.length})</button>` : ''}</div>
    ${puede ? '' : '<div class="mut" style="margin-top:8px">Solo el gerente o quien edita almacén puede borrarlos.</div>'}</div>
    ${l.length ? l.map((x, i) => `<div class="card cb"><div class="mut">${fecha(x.t)} · ${h(x.usuario || '')}</div><b>${h(x.n || x.c)}</b> <span class="mut">(${h(x.c)})</span>
      <div>${h(x.campo || '')}: <s>${h(x.antes || 'vacío')}</s> → <b>${h(x.despues || 'vacío')}</b></div>
      ${puede ? `<button class="btn sm sec" data-cb="${i}" style="margin-top:6px">🗑 Borrar</button>` : ''}</div>`).join('') : '<div class="card">No hay cambios pendientes. Todo limpio.</div>'}`
  $('#cb-act').onclick = vistaCambios
  const avisar = async (f) => {
    const m = await Nube.api('meta?select=v&k=eq.cambiosBorrados')
    let b = {}; try { b = JSON.parse(m[0]?.v || '{}') || {} } catch (e) {}
    f(b); b.ids = (b.ids || []).slice(-500)
    await Nube.api('meta?on_conflict=k', 'POST', [{ k: 'cambiosBorrados', v: JSON.stringify(b) }])
  }
  const comprobar = async (filtro, n) => {
    const r = await Nube.api('cambios?select=id&' + filtro)
    toast(r.length ? 'No se ha podido borrar: su puesto no tiene permiso.' : n === 1 ? 'Cambio borrado del historial.' : `${n} cambios borrados del historial.`, 3500)
    vistaCambios()
  }
  $$('[data-cb]', main).forEach((bt) => (bt.onclick = async () => {
    const x = l[+bt.dataset.cb]
    if (!confirm(`¿Está seguro de borrar este cambio del historial?\n\n${x.n || x.c}\n${x.campo}: ${x.antes || 'vacío'} → ${x.despues || 'vacío'}\n\nLa ubicación actual no cambia.`)) return
    bt.disabled = true
    try {
      await avisar((b) => (b.ids = [...(b.ids || []), x.id]))
      await Nube.api('cambios?id=eq.' + encodeURIComponent(x.id), 'DELETE')
      await comprobar('id=eq.' + encodeURIComponent(x.id), 1)
    } catch (e) { bt.disabled = false; toast('No se pudo borrar: ' + e.message, 4000) }
  }))
  if ($('#cb-todo')) $('#cb-todo').onclick = async () => {
    if (!confirm(`¿Está seguro de borrar TODOS los ${l.length} cambios del historial?\n\nHágalo solo si ya los ha pasado a Sage. Las ubicaciones actuales no cambian.`)) return
    if (!confirm('Última comprobación: se borrarán ' + l.length + ' cambios y no se pueden recuperar. ¿Seguro?')) return
    const hasta = l[0].t, ids = l.map((x) => x.id)
    try {
      await avisar((b) => { if (!b.hasta || new Date(hasta) > new Date(b.hasta)) b.hasta = hasta })
      for (let i = 0; i < ids.length; i += 100) await Nube.api('cambios?id=in.(' + ids.slice(i, i + 100).map((x) => '"' + x + '"').join(',') + ')', 'DELETE')
      await comprobar('t=lte.' + encodeURIComponent(hasta) + '&limit=1', ids.length)
    } catch (e) { toast('No se pudo borrar: ' + e.message, 4000) }
  }
}

async function vistaEquipo() {
  cerrarModulo(); V.sage = false; V.vista = 'equipo'; dock()
  if (!P.gerente) { $('#main').innerHTML = '<h1>Equipo</h1><div class="card">Solo el gerente puede gestionar usuarios y permisos.</div>'; return }
  $('#main').innerHTML = '<h1>Equipo y permisos</h1><div class="mut">Cargando…</div>'
  let us = [], perms = []
  try { [{ usuarios: us }, perms] = await Promise.all([Nube.fn('tn-usuarios', { accion: 'listar' }), Nube.api('tn_permisos?select=rol,modulo,ver,editar')]) }
  catch (e) { $('#main').innerHTML = '<h1>Equipo y permisos</h1><div class="card">No se pudo cargar: ' + h(e.message) + '</div>'; return }
  const opRol = (sel) => Object.entries(ROLES).map(([k, v]) => `<option value="${k}" ${k === sel ? 'selected' : ''}>${v}</option>`).join('')
  const tiene = (rol, mod, campo) => perms.some((x) => x.rol === rol && x.modulo === mod && x[campo])
  const rolesEmp = Object.keys(ROLES).filter((r) => r !== 'gerente')
  $('#main').innerHTML = `<h1>Equipo y permisos</h1>
    <div class="mut">Cada persona entra con su correo y su contraseña. Ve solo lo que permite su puesto; la protección está en la base de datos, no solo en la pantalla.</div>
    <h2>Personas</h2>
    <div class="tabla"><table><thead><tr><th>Nombre</th><th>Correo</th><th>Puesto</th><th>Agente Sage</th><th>Último acceso</th><th></th></tr></thead><tbody>
    ${us.map((u) => `<tr data-id="${h(u.user_id)}" class="${u.activo ? '' : 'baja'}"><td>${h(u.nombre)}</td><td>${h(u.email || '')}</td>
      <td><select class="u-rol">${opRol(u.rol)}</select></td><td><input class="u-ag" value="${h(u.agente || '')}" placeholder="—" size="5"></td>
      <td class="mut">${u.ultimo ? new Date(u.ultimo).toLocaleString('es-ES', { dateStyle: 'short', timeStyle: 'short' }) : 'nunca'}</td>
      <td class="acc"><button class="btn sm sec u-clave">Nueva contraseña</button><button class="btn sm sec u-act">${u.activo ? 'Dar de baja' : 'Reactivar'}</button></td></tr>`).join('') || '<tr><td colspan="6" class="mut">Todavía no hay nadie.</td></tr>'}
    </tbody></table></div>
    <h2>Añadir persona</h2>
    <form id="f-alta" class="form"><input id="a-nom" placeholder="Nombre y apellido"><input id="a-em" type="email" placeholder="Correo"><select id="a-rol">${opRol('dependienta')}</select><input id="a-ag" placeholder="Agente en Sage (solo comerciales)"><button class="btn">Crear usuario</button></form>
    <div id="alta-ok"></div>
    <h2>Qué ve cada puesto</h2>
    <div class="mut">El gerente lo ve y lo cambia todo. Marque «Ver» o «Cambiar» para el resto de puestos.</div>
    <div class="tabla"><table class="perm"><thead><tr><th>Área</th>${rolesEmp.map((r) => `<th>${ROLES[r]}</th>`).join('')}</tr></thead><tbody>
    ${AREAS.map(([m, t]) => `<tr><td>${t}</td>${rolesEmp.map((r) => `<td><label><input type="checkbox" data-r="${r}" data-m="${m}" data-c="ver" ${tiene(r, m, 'ver') ? 'checked' : ''}> Ver</label><label><input type="checkbox" data-r="${r}" data-m="${m}" data-c="editar" ${tiene(r, m, 'editar') ? 'checked' : ''}> Cambiar</label></td>`).join('')}</tr>`).join('')}
    </tbody></table></div>`
  const cambiar = async (id, datos) => { try { await Nube.fn('tn-usuarios', { accion: 'cambiar', user_id: id, ...datos }); toast('Guardado') } catch (e) { toast(e.message); vistaEquipo() } }
  $$('tr[data-id]').forEach((tr) => {
    const id = tr.dataset.id
    $('.u-rol', tr).onchange = (e) => cambiar(id, { rol: e.target.value })
    $('.u-ag', tr).onchange = (e) => cambiar(id, { agente: e.target.value.trim() })
    $('.u-act', tr).onclick = async () => { const baja = !tr.classList.contains('baja'); if (baja && !confirm('¿Dar de baja a esta persona? No podrá entrar.')) return; await cambiar(id, { activo: !baja }); vistaEquipo() }
    $('.u-clave', tr).onclick = async () => {
      if (!confirm('¿Crear una contraseña nueva para esta persona? La anterior dejará de valer.')) return
      try { const r = await Nube.fn('tn-usuarios', { accion: 'clave', user_id: id }); mostrarClave(tr.children[1].textContent, r.clave) } catch (e) { toast(e.message) }
    }
  })
  $('#f-alta').onsubmit = async (e) => {
    e.preventDefault(); const b = e.target.querySelector('button'); b.disabled = true
    try { const r = await Nube.fn('tn-usuarios', { accion: 'crear', nombre: $('#a-nom').value, email: $('#a-em').value, rol: $('#a-rol').value, agente: $('#a-ag').value.trim() }); await vistaEquipo(); mostrarClave(r.email, r.clave) }
    catch (err) { toast(err.message); b.disabled = false }
  }
  $$('.perm input').forEach((c) => (c.onchange = async () => {
    const { r, m } = c.dataset, fila = (cc) => $(`.perm input[data-r="${r}"][data-m="${m}"][data-c="${cc}"]`)
    if (c.dataset.c === 'editar' && c.checked) fila('ver').checked = true
    if (c.dataset.c === 'ver' && !c.checked) fila('editar').checked = false
    const ver = fila('ver').checked, editar = fila('editar').checked
    try {
      if (!ver) await Nube.api(`tn_permisos?rol=eq.${r}&modulo=eq.${m}`, 'DELETE')
      else await Nube.api('tn_permisos?on_conflict=rol,modulo', 'POST', { rol: r, modulo: m, ver, editar })
      toast('Permiso guardado')
    } catch (e) { toast('No se pudo guardar: ' + e.message) }
  }))
}
function mostrarClave(email, clave) {
  $('#alta-ok').innerHTML = `<div class="card ok"><b>Usuario listo</b><div>Entra en este enlace con su correo <b>${h(email)}</b> y esta contraseña provisional:</div>
    <div class="clave">${h(clave)}</div><div class="mut">Désela en persona o por WhatsApp; no se volverá a mostrar. Al entrar, que la cambie en «Mi cuenta».</div></div>`
  $('#alta-ok').scrollIntoView({ behavior: 'smooth' })
}

// ---------- IA acompañante ----------
const IA = { hist: [], sesion: 0, ocupada: false, corrigiendo: null }
function valorarIA(pregunta, respuesta, util, comentario) { return Nube.api('tn_ia_valoraciones', 'POST', { pregunta: String(pregunta).slice(0, 2000), respuesta: String(respuesta || '').slice(0, 8000), util, comentario: comentario ? String(comentario).slice(0, 1000) : null }) }
function reiniciarIA() {
  IA.hist = []; IA.sesion++; IA.ocupada = false; IA.corrigiendo = null
  const el = $('#ia'); el.hidden = true; el.innerHTML = ''; delete el.dataset.ok
}
function abrirIA() {
  const el = $('#ia'); el.hidden = !el.hidden; if (el.hidden) return
  if (!el.dataset.ok) {
    el.dataset.ok = 1
    el.innerHTML = `<div class="ia-cab"><b>${SVG('ia')} Asistente</b><button class="ico" id="ia-x" aria-label="Cerrar">✕</button></div>
      <div id="ia-log" class="ia-log"><div class="msg a">Pregúnteme por pedidos pendientes, cartera de cobros, compras por llegar, stock o reparto. Solo le enseño lo que su puesto puede ver y no cambio nada.</div>
      <div class="ia-sug">${(P.comercial ? ['Listado de tintos de Rioja en tarifa 5, de menor a mayor precio, para el cliente', 'Presupuesto en tarifa 5 de 12 Ramón Bilbao crianza y 6 Barbadillo Solear', '¿Qué ha comprado este año el Brujo de Mazagón?'] : ['¿Quién me debe dinero?', '¿Qué pedidos de venta faltan por servir?', '¿Qué pedidos de compra faltan por llegar?', '¿Qué falta por reponer?', '¿Cómo va el reparto hoy?']).map((t) => `<button class="btn sm sec">${t}</button>`).join('')}</div></div>
      <form id="ia-f" class="ia-f"><input id="ia-q" placeholder="Escriba o pulse 🎤 para hablar…" autocomplete="off"><button type="button" class="btn sec" id="ia-mic" title="Preguntar hablando" aria-label="Preguntar hablando">🎤</button><button class="btn">Enviar</button></form>`
    $('#ia-x').onclick = () => (el.hidden = true)
    $$('.ia-sug button', el).forEach((b) => (b.onclick = () => preguntar(b.textContent)))
    $('#ia-f').onsubmit = (e) => { e.preventDefault(); preguntar($('#ia-q').value) }
    $('#ia-mic').onclick = () => dictar((t) => preguntar(t))
  }
  $('#ia-q').focus()
}
const paraEnviar = (t, negrita = '$1') => String(t).replace(/\n*Puede mandarlo con los botones[^\n]*/i, '').replace(/\*\*(.+?)\*\*/g, negrita).trim()
const asuntoIA = (t) => (paraEnviar(t).split('\n').find((l) => l.trim()) || 'Tierra Nuestra Huelva').replace(/[*_]/g, '').slice(0, 90)
async function preguntar(q) {
  q = String(q || '').trim(); if (!q) return
  if (IA.ocupada) return toast('Espera a que termine la consulta actual')
  if (!(P.personal && P.ve('ia'))) return toast('Entra con un usuario con acceso al asistente')
  const sesion = IA.sesion
  IA.ocupada = true
  const log = $('#ia-log'), inp = $('#ia-q'); inp.value = ''; inp.placeholder = 'Escriba o pulse 🎤 para hablar…'
  const corr = IA.corrigiendo; IA.corrigiendo = null
  if (corr) valorarIA(corr.q, corr.respuesta, false, q).catch((e) => toast('No se pudo guardar la corrección: ' + e.message))
  log.insertAdjacentHTML('beforeend', `<div class="msg u">${h(q)}</div><div class="msg a esp">Consultando…</div>`); log.scrollTop = log.scrollHeight
  const esp = log.lastElementChild
  try {
    const enviada = corr ? `No es lo que esperaba. Lo que quería: ${q}` : q
    const r = await Nube.fn('tn-copiloto', { pregunta: enviada, historial: IA.hist })
    if (sesion !== IA.sesion) return
    IA.hist.push({ role: 'user', content: enviada }, { role: 'assistant', content: r.respuesta }); IA.hist = IA.hist.slice(-12)
    esp.classList.remove('esp'); esp.innerHTML = h(r.respuesta).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/\n/g, '<br>')
      + '<div class="ia-val"><button type="button" class="btn sm sec" data-v="1" title="Buena respuesta" aria-label="Buena respuesta">👍</button><button type="button" class="btn sm sec" data-v="0" title="No es lo que esperaba" aria-label="No es lo que esperaba">👎</button><a class="btn sm sec" target="_blank" rel="noopener" title="Mandar esta respuesta por WhatsApp" href="https://wa.me/?text=' + encodeURIComponent(paraEnviar(r.respuesta, '*$1*')) + '">WhatsApp</a><a class="btn sm sec" title="Mandar esta respuesta por correo" href="mailto:?subject=' + encodeURIComponent(asuntoIA(r.respuesta)) + '&body=' + encodeURIComponent(paraEnviar(r.respuesta)) + '">Correo</a><button type="button" class="btn sm sec" data-copiar title="Copiar el texto">Copiar</button></div>'
    const val = esp.querySelector('.ia-val'), original = corr ? corr.q : q
    val.onclick = async (e) => {
      const b = e.target.closest('button'); if (!b) return
      if ('copiar' in b.dataset) { try { await navigator.clipboard.writeText(paraEnviar(r.respuesta)); toast('Copiado: péguelo en WhatsApp o en el correo') } catch { toast('No se pudo copiar') } return }
      if (b.dataset.v === '1') { val.textContent = 'Gracias, lo tendré en cuenta.'; valorarIA(original, r.respuesta, true).catch(() => {}) }
      else { IA.corrigiendo = { q: original, respuesta: r.respuesta }; val.textContent = 'Dígame o escriba qué esperaba y lo corrijo; lo apunto para la próxima vez.'; inp.placeholder = '¿Qué esperaba? Escríbalo o pulse 🎤'; inp.focus() }
    }
  } catch (e) { if (sesion !== IA.sesion) return; esp.classList.remove('esp'); esp.textContent = 'No he podido responder: ' + e.message }
  finally { if (sesion === IA.sesion) IA.ocupada = false }
  log.scrollTop = log.scrollHeight
}

// ---------- gestión: listados de Sage con filtros (la seguridad la pone la base de datos) ----------
let MAE = null
async function cargarMaestros() {
  if (MAE) return MAE
  const l = await Nube.api('sage_maestros?select=tipo,cod,nombre')
  MAE = {}; l.forEach((x) => ((MAE[x.tipo] = MAE[x.tipo] || {})[x.cod] = x.nombre || x.cod))
  return MAE
}
const nomM = (t, c) => (c ? MAE?.[t]?.[c] || c : '')
const opcM = (t, filtro = () => true) => Object.entries(MAE?.[t] || {}).filter(([c, n]) => filtro(c, n) && !/no usar/i.test(n)).sort((a, b) => a[0].localeCompare(b[0])).map(([c, n]) => [c, c + ' · ' + n])
const fec = (d) => (d ? d.slice(0, 10).split('-').reverse().join('/') : '')
const limpio = (t) => String(t || '').replace(/[,()*%"\\:.]/g, ' ').trim().split(/\s+/).filter(Boolean).join('*')
const qArt = (t) => {
  const l = limpio(t); if (!l) return ''
  const n = l.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().split('*').map((w) => ({ crianza: 'cr*za', reserva: 'r*va' })[w] || w).join('*')
  return `&or=(nombre_n.ilike.*${encodeURIComponent(n)}*,cod.ilike.*${encodeURIComponent(l)}*,ean.ilike.*${encodeURIComponent(l)}*)`
}
const qOr = (cols, t) => (limpio(t) ? `&or=(${cols.map((c) => `${c}.ilike.*${encodeURIComponent(limpio(t))}*`).join(',')})` : '')
const eq = (c, v) => (v ? `&${c}=eq.${encodeURIComponent(v)}` : '')
const dias = (d) => Math.floor((Date.now() - new Date(d)) / 864e5)
const oficina = () => ['gerente', 'oficina'].includes(Nube.perfil?.rol)
const ORDEN = [['recientes', 'Más recientes primero'], ['antiguos', 'Más antiguos primero'], ['importe', 'Mayor importe primero']]
const lineasHTML = (r) => `<table><tr><th>Artículo</th><th>Descripción</th><th>Uds.</th><th>Servidas</th><th>Precio</th><th>Importe</th></tr>${(r.lineas || []).map((l) => `<tr><td>${h(l.art || '')}</td><td>${h(l.nombre)}</td><td>${+l.uds || ''}</td><td>${+l.servidas || ''}</td><td>${l.precio ? eur(l.precio) : ''}</td><td>${l.importe ? eur(l.importe) : ''}</td></tr>`).join('')}</table>${r.ref ? '<div class="mut">Ref.: ' + h(r.ref) + '</div>' : ''}`
const stat = (n, t) => `<div class="stat"><b>${n}</b><span>${t}</span></div>`

const DATOS = {
  ventas: {
    filtros: () => [['q', 'q', 'Cliente, código o nº de pedido'], oficina() && ['agente', 'sel', 'Todos los vendedores', opcM('vendedor')], ['estado', 'sel', 'Todos los pendientes', [['pendiente', 'Sin servir nada'], ['parcial', 'Servido en parte']]], ['desde', 'fecha', 'Desde'], ['hasta', 'fecha', 'Hasta'], ['orden', 'sel', null, ORDEN]],
    def: { orden: 'antiguos' },
    path: (f) => 'sage_documentos?tipo=eq.pedido_venta' + qOr(['tercero_nombre', 'tercero', 'numero', 'ref'], f.q) + eq('agente', f.agente) + eq('estado', f.estado) + (f.desde ? '&fecha=gte.' + f.desde : '') + (f.hasta ? '&fecha=lte.' + f.hasta : ''),
    sel: 'id,numero,fecha,entrega,tercero,tercero_nombre,agente,total,estado,lineas,ref',
    ord: (f) => (f.orden === 'importe' ? 'total.desc' : f.orden === 'recientes' ? 'fecha.desc,numero.desc' : 'fecha.asc,numero.asc'),
    resumen: (l) => stat(l.length, 'pedidos pendientes') + stat(eur(l.reduce((s, r) => s + +r.total, 0)), 'importe total') + stat(l.filter((r) => r.estado === 'parcial').length, 'servidos en parte') + stat(l.filter((r) => dias(r.fecha) > 30).length, 'con más de 30 días'),
    cab: ['Pedido', 'Fecha', 'Entrega', 'Cliente', 'Vendedor', 'Importe', 'Estado'],
    fila: (r) => [h(r.numero), fec(r.fecha), fec(r.entrega), `<b>${h(r.tercero_nombre)}</b><div class="mut">${h(r.tercero)}</div>`, h(nomM('vendedor', r.agente)), `<b>${eur(r.total)}</b>`, r.estado === 'parcial' ? '<span class="tag warn">En parte</span>' : '<span class="tag">Pendiente</span>'],
    detalle: lineasHTML,
  },
  compras: {
    filtros: () => [['q', 'q', 'Proveedor, código o nº de pedido'], ['desde', 'fecha', 'Desde'], ['hasta', 'fecha', 'Hasta'], ['orden', 'sel', null, ORDEN]],
    def: { orden: 'antiguos' },
    path: (f) => 'sage_documentos?tipo=eq.pedido_compra' + qOr(['tercero_nombre', 'tercero', 'numero', 'ref'], f.q) + (f.desde ? '&fecha=gte.' + f.desde : '') + (f.hasta ? '&fecha=lte.' + f.hasta : ''),
    sel: 'id,numero,fecha,entrega,tercero,tercero_nombre,total,estado,lineas,ref',
    ord: (f) => (f.orden === 'importe' ? 'total.desc' : f.orden === 'recientes' ? 'fecha.desc,numero.desc' : 'fecha.asc,numero.asc'),
    resumen: (l) => stat(l.length, 'pedidos por recibir') + stat(eur(l.reduce((s, r) => s + +r.total, 0)), 'importe total') + stat(l.filter((r) => dias(r.fecha) > 15).length, 'con más de 15 días'),
    cab: ['Pedido', 'Fecha', 'Entrega', 'Proveedor', 'Importe', 'Líneas'],
    fila: (r) => [h(r.numero), fec(r.fecha), fec(r.entrega), `<b>${h(r.tercero_nombre)}</b><div class="mut">${h(r.tercero)}</div>`, `<b>${eur(r.total)}</b>`, (r.lineas || []).length],
    detalle: (r) => lineasHTML(r) + '<div class="row" style="margin-top:10px"><button type="button" class="btn sm" data-pl-sage>Rellenar plantilla Excel de bodega</button></div>',
  },
  cartera: {
    filtros: () => [oficina() && ['tipo', 'sel', null, [['cobro', 'Cobros (nos deben)'], ['pago', 'Pagos (debemos)']]], ['q', 'q', 'Cliente/proveedor, código o documento'], oficina() && ['agente', 'sel', 'Todos los vendedores', opcM('vendedor')], ['sit', 'sel', 'Todo lo pendiente', [['vencido', 'Solo vencido'], ['vence', 'Por vencer'], ['antiguo', 'Más de 2 años']]], ['desde', 'fecha', 'Vence desde'], ['hasta', 'fecha', 'Vence hasta'], ['orden', 'sel', null, [['antiguos', 'Vencimiento más antiguo'], ['recientes', 'Vencimiento más reciente'], ['importe', 'Mayor importe']]]],
    def: { tipo: 'cobro', orden: 'antiguos' },
    path: (f) => {
      const hoyS = hoy(), ant = new Date(Date.now() - 730 * 864e5).toLocaleDateString('sv-SE')
      return 'sage_cartera?pendiente=neq.0&tipo=eq.' + (oficina() ? f.tipo || 'cobro' : 'cobro') + qOr(['tercero_nombre', 'tercero', 'documento'], f.q) + (f.tipo !== 'pago' ? eq('agente', f.agente) : '') +
        (f.sit === 'vencido' ? '&vencimiento=lt.' + hoyS : f.sit === 'vence' ? '&vencimiento=gte.' + hoyS : f.sit === 'antiguo' ? '&vencimiento=lt.' + ant : '') + (f.desde ? '&vencimiento=gte.' + f.desde : '') + (f.hasta ? '&vencimiento=lte.' + f.hasta : '')
    },
    sel: 'id,tipo,tercero,tercero_nombre,agente,documento,vencimiento,importe,pendiente',
    ord: (f) => (f.orden === 'importe' ? 'pendiente.desc' : f.orden === 'recientes' ? 'vencimiento.desc' : 'vencimiento.asc'),
    resumen: (l) => { const s = (x) => eur(x.reduce((a, r) => a + +r.pendiente, 0)), v = l.filter((r) => r.vencimiento < hoy()); return stat(s(l), l.length + ' recibos pendientes') + stat(s(v), v.length + ' vencidos') + stat(s(l.filter((r) => r.vencimiento >= hoy())), 'por vencer') + stat(s(l.filter((r) => dias(r.vencimiento) > 730)), 'con más de 2 años') },
    cab: ['Vencimiento', 'Cliente / proveedor', 'Documento', 'Vendedor', 'Importe', 'Pendiente'],
    fila: (r) => [`${fec(r.vencimiento)}${r.vencimiento < hoy() ? `<div class="mut ko">vencido hace ${dias(r.vencimiento)} días</div>` : ''}`, `<b>${h(r.tercero_nombre)}</b><div class="mut">${h(r.tercero)}</div>`, h(r.documento), h(nomM('vendedor', r.agente)), eur(r.importe), `<b>${eur(r.pendiente)}</b>`],
  },
  clientes: {
    filtros: () => [['q', 'q', 'Nombre, código, NIF, población o teléfono'], oficina() && ['agente', 'sel', 'Todos los vendedores', opcM('vendedor')], ['ruta', 'sel', 'Todas las rutas', opcM('ruta')], ['tarifa', 'sel', 'Todas las tarifas', opcM('tarifa')]],
    def: {},
    path: (f) => 'sage_clientes?cod=neq.' + qOr(['nombre', 'cod', 'nif', 'poblacion', 'telefono'], f.q) + eq('agente', f.agente) + eq('ruta', f.ruta) + eq('tarifa', f.tarifa),
    sel: 'cod,nombre,nif,poblacion,telefono,tarifa,agente,ruta', resSel: 'cod',
    ord: () => 'nombre.asc',
    resumen: (l) => stat(l.length, 'clientes'),
    cab: ['Código', 'Cliente', 'Población', 'Teléfono', 'Tarifa', 'Vendedor', 'Ruta'],
    fila: (r) => [h(r.cod), `<b>${h(r.nombre)}</b><div class="mut">${h(r.nif)}</div>`, h(r.poblacion), r.telefono ? `<a href="tel:${h(r.telefono.replace(/\s/g, ''))}">${h(r.telefono)}</a>` : '', h(r.tarifa), h(nomM('vendedor', r.agente)), h(nomM('ruta', r.ruta))],
    detalle: async (r) => {
      const [ped, car] = await Promise.all([Nube.api('sage_documentos?select=numero,fecha,total,estado&tipo=eq.pedido_venta&tercero=eq.' + encodeURIComponent(r.cod) + '&order=fecha'), P.ve('cartera') ? Nube.api('sage_cartera?select=documento,vencimiento,pendiente&tipo=eq.cobro&pendiente=neq.0&tercero=eq.' + encodeURIComponent(r.cod) + '&order=vencimiento') : null])
      return `<b>Pedidos pendientes:</b> ${ped.length ? ped.map((p) => `nº ${h(p.numero)} del ${fec(p.fecha)} (${eur(p.total)})`).join(' · ') : 'ninguno'}` +
        (car ? `<br><b>Le debe:</b> ${car.length ? eur(car.reduce((s, x) => s + +x.pendiente, 0)) + ' en ' + car.length + ' recibos' + (car.some((x) => x.vencimiento < hoy()) ? `, vencido ${eur(car.filter((x) => x.vencimiento < hoy()).reduce((s, x) => s + +x.pendiente, 0))}` : '') : 'nada'}` : '')
    },
  },
  precios: {
    filtros: () => [['q', 'q', 'Vino o artículo: nombre, código o código de barras'], ['familia', 'sel', 'Todas las familias', opcM('familia')], ['stock', 'sel', 'Con y sin stock', [['si', 'Solo con stock']]]],
    def: {},
    path: (f) => 'sage_articulos?baja=is.false' + qArt(f.q) + eq('familia', f.familia),
    sel: 'cod,nombre,familia,pvp,ean,ubicacion', resSel: 'cod',
    ord: () => 'nombre.asc',
    resumen: (l) => stat(l.length, 'artículos'),
    extra: async (filas, f) => {
      if (!filas.length) return filas
      const inn = 'cod=in.(' + filas.map((r) => `"${encodeURIComponent(r.cod)}"`).join(',') + ')'
      const [tar, sto] = await Promise.all([Nube.api('sage_tarifas?select=cod,tarifa,precio&precio=gt.0&' + inn), Nube.api('sage_stock?select=cod,almacen,stock&' + inn)])
      filas.forEach((r) => { r.tar = {}; r.sto = {} })
      const ix = Object.fromEntries(filas.map((r) => [r.cod, r]))
      tar.forEach((t) => (ix[t.cod].tar[t.tarifa] = t)); sto.forEach((s) => (ix[s.cod].sto[s.almacen] = +s.stock))
      DATOS.precios.tarifas = [...new Set(tar.map((t) => t.tarifa))].sort()
      return f.stock === 'si' ? filas.filter((r) => Object.values(r.sto).some((s) => s > 0)) : filas
    },
    cabF: () => ['Código', 'Artículo', ...DATOS.precios.tarifas.map((t) => `<span title="${h(nomM('tarifa', t))}">Tarifa ${+t}${/S(IN)?\/IVA/i.test(nomM('tarifa', t)) ? '<div class="mut">sin IVA</div>' : ''}</span>`), 'Tienda', 'Nave'],
    fila: (r) => [h(r.cod), `<b>${h(r.nombre)}</b><div class="mut">${h(nomM('familia', r.familia))}${r.ubicacion ? ' · ' + h(r.ubicacion) : ''}</div>`, ...DATOS.precios.tarifas.map((t) => { const x = r.tar[t]; return x && +x.precio ? eur(x.precio) : '' }), stockTd(r.sto['00']), stockTd(r.sto['01'])],
    detalle: async (r) => {
      const l = await Nube.api('sage_lotes?select=almacen,lote,ubica,caducidad,unidades&unidades=gt.0&cod=eq.' + encodeURIComponent(r.cod) + '&order=lote')
      return `${r.ean ? 'Código de barras: ' + h(r.ean) + '<br>' : ''}<b>Lotes:</b> ${l.length ? l.map((x) => `${h(x.lote)} (${+x.unidades} uds., ${h(nomM('almacen', x.almacen))}${x.ubica ? ', ' + h(x.ubica) : ''}${x.caducidad ? ', cad. ' + fec(x.caducidad) : ''})`).join(' · ') : 'sin lotes con unidades'}`
    },
  },
}
const stockTd = (s) => (s == null ? '' : `<span class="${s < 0 ? 'ko' : s === 0 ? 'mut' : ''}">${s.toLocaleString('es-ES')}</span>`)

const FILTROS = LS.get('tn-central-filtros', {})
async function vistaDatos(id) {
  const m = MOD[id], D = DATOS[id]
  cerrarModulo(); V.sage = false; V.vista = id; dock()
  if (!m || !D) return (location.hash = '#/')
  if (!P.app(m)) { toast('Su puesto no tiene acceso a ' + m.n); return (location.hash = '#/') }
  $('#titulo').textContent = m.n; document.title = m.n + ' · TN Central'
  if (!P.personal) { $('#main').innerHTML = `<h1>${h(m.n)}</h1><div class="card">Para ver estos datos entre con <b>su usuario y contraseña</b> en <a href="#/sage">Sage 50</a>. Cada puesto ve solo lo que le corresponde.</div>`; return }
  const rec = LS.get('tn-central-recientes', []).filter((x) => x !== id); rec.unshift(id); LS.set('tn-central-recientes', rec.slice(0, 6)); dock()
  $('#main').innerHTML = `<h1>${h(m.n)}</h1><div class="mut">Cargando…</div>`
  try { await cargarMaestros() } catch (e) { MAE = {} }
  const f = (FILTROS[id] = { ...D.def, ...(FILTROS[id] || {}) })
  const campos = D.filtros().filter(Boolean)
  const campo = ([k, t, ph, op]) => t === 'q' ? `<input type="search" name="${k}" placeholder="${h(ph)}" value="${h(f[k] || '')}" class="fq" autocomplete="off" enterkeyhint="search">`
    : t === 'fecha' ? `<label class="ff">${h(ph)} <input type="date" name="${k}" value="${h(f[k] || '')}"></label>`
    : `<select name="${k}">${ph ? `<option value="">${h(ph)}</option>` : ''}${op.map(([v, n]) => `<option value="${h(v)}"${f[k] === v ? ' selected' : ''}>${h(n)}</option>`).join('')}</select>`
  $('#main').innerHTML = `<h1>${h(m.n)}</h1><div class="mut">${h(m.d)}. Datos leídos de Sage${EST?.sage?.at ? ' a las ' + new Date(EST.sage.at).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' }) : ''}; se actualizan solos cada 10 minutos.</div>
    ${id === 'compras' ? '<div class="row" style="margin:10px 0 4px"><a class="btn sm" href="#/plantillas-compra">Plantillas Excel de bodegas</a><a class="btn sm sec" href="#/miscompras">Mis compras (borradores)</a></div>' : ''}
    <form id="filtros" class="form filtros" onsubmit="return false">${campos.map(campo).join('')}<button class="btn sm sec" type="button" id="f-limpiar">Limpiar filtros</button></form>
    <div id="resumen" class="estado" style="margin-top:12px"></div><div id="tabla" class="tabla"></div><div id="mas" style="margin-top:10px"></div>`
  const form = $('#filtros')
  let n = 0, filas = [], total = 0, turno = 0
  const vigente = (t) => t === turno && form.isConnected
  const pinta = () => {
    const cab = D.cabF ? D.cabF() : D.cab
    $('#tabla').innerHTML = filas.length ? `<table><tr>${cab.map((c) => `<th>${c}</th>`).join('')}</tr>${filas.map((r, i) => `<tr class="${D.detalle ? 'clic' : ''}" data-i="${i}">${D.fila(r).map((c) => `<td>${c}</td>`).join('')}</tr>`).join('')}</table>` : '<div class="card mut" style="border:0">Nada coincide con estos filtros.</div>'
    $('#mas').innerHTML = n < total ? `<button class="btn sec" id="b-mas">Ver más${D.extra ? '' : ` (${filas.length} de ${total})`}</button>` : total > 100 ? `<span class="mut">${total} resultados</span>` : ''
    if ($('#b-mas')) $('#b-mas').onclick = () => cargar(true)
    $$('#tabla tr.clic').forEach((tr) => (tr.onclick = async () => {
      const sig = tr.nextElementSibling
      if (sig?.classList.contains('det')) return sig.remove()
      const d = document.createElement('tr'); d.className = 'det'; d.innerHTML = `<td colspan="${cab.length}">Cargando…</td>`; tr.after(d)
      try {
        const reg = filas[tr.dataset.i]
        d.firstChild.innerHTML = await D.detalle(reg)
        const bPl = d.querySelector('[data-pl-sage]')
        if (bPl) bPl.onclick = () => PlantillasCompra.abrirModalExportar({ origen: 'Pedido de compra de Sage nº ' + reg.numero, proveedor: reg.tercero_nombre, numero: reg.numero, fecha: reg.fecha, notas: reg.ref || '', lineas: reg.lineas || [] })
      } catch (e) { d.firstChild.textContent = 'No se pudo cargar: ' + e.message }
    }))
  }
  const cargar = async (mas) => {
    const t = ++turno, base = D.path(f)
    if (!mas) { n = 0; filas = []; $('#resumen').innerHTML = ''; $('#tabla').innerHTML = '<div class="mut" style="padding:12px">Buscando…</div>' }
    try {
      const pag = Nube.lista(base + '&select=' + D.sel + '&order=' + D.ord(f), n, 100)
      const res = mas ? null : Nube.todas(base + '&select=' + (D.resSel || D.sel.replace(',lineas', '')))
      let { filas: l, total: tt } = await pag
      if (D.extra) l = await D.extra(l, f)
      if (!vigente(t)) return
      filas = filas.concat(l); total = tt; n += 100
      pinta()
      if (res) { const r = await res; if (vigente(t)) $('#resumen').innerHTML = D.resumen(r) }
    } catch (e) { if (vigente(t)) $('#tabla').innerHTML = `<div class="card">No se pudieron leer los datos: ${h(/sin sesión/.test(e.message) ? 'su sesión ha caducado; vuelva a entrar.' : e.message)}</div>` }
  }
  let esp
  const cambio = () => { const a = JSON.stringify(f); $$('input,select', form).forEach((el) => (f[el.name] = el.value)); if (JSON.stringify(f) === a) return; LS.set('tn-central-filtros', FILTROS); clearTimeout(esp); esp = setTimeout(() => cargar(), 300) }
  form.oninput = cambio; form.onchange = cambio
  $('#f-limpiar').onclick = () => { FILTROS[id] = { ...D.def }; LS.set('tn-central-filtros', FILTROS); vistaDatos(id) }
  cargar()
}

// Análisis de ventas: como el listado «Ventas por cliente/artículo» de Sage, sobre el histórico copiado (tn_ventas)
const AGRUPA = [['cliente', 'Por cliente'], ['articulo', 'Por artículo'], ['mes', 'Por mes'], ['anio', 'Por año'], ['vendedor', 'Por vendedor'], ['ruta', 'Por ruta'], ['familia', 'Por familia'], ['marca', 'Por marca / bodega'], ['denominacion', 'Por D.O.'], ['almacen', 'Por almacén'], ['serie', 'Por serie'], ['documento', 'Por albarán'], ['linea', 'Línea a línea']]
const DRILL = { cliente: ['cliente', 'articulo'], articulo: ['articulo', 'cliente'], vendedor: ['vendedor', 'cliente'], ruta: ['ruta', 'cliente'], familia: ['familia', 'articulo'], marca: ['marca', 'articulo'], denominacion: ['denominacion', 'articulo'], almacen: ['almacen', 'articulo'] }
async function vistaAnalisis() {
  const m = MOD.analisis
  cerrarModulo(); V.sage = false; V.vista = 'analisis'; dock()
  $('#titulo').textContent = m.n; document.title = m.n + ' · TN Central'
  if (!P.personal) { $('#main').innerHTML = `<h1>${h(m.n)}</h1><div class="card">Entre con <b>su usuario y contraseña</b> en <a href="#/sage">Sage 50</a> para ver las ventas.</div>`; return }
  if (!P.app(m)) { toast('Su puesto no tiene acceso a ' + m.n); return (location.hash = '#/') }
  $('#main').innerHTML = `<h1>${h(m.n)}</h1><div class="mut">Cargando…</div>`
  try { await cargarMaestros() } catch (e) { MAE = {} }
  const hoyS = new Date().toISOString().slice(0, 10)
  const f = (FILTROS.analisis = { desde: hoyS.slice(0, 4) + '-01-01', hasta: hoyS, agrupar: 'cliente', comparar: 'si', ...(FILTROS.analisis || {}) })
  const sel = (k, ph, op) => `<select name="${k}">${ph ? `<option value="">${h(ph)}</option>` : ''}${op.map(([v, n]) => `<option value="${h(v)}"${(f[k] || '') === v ? ' selected' : ''}>${h(n)}</option>`).join('')}</select>`
  const txt = (k, ph) => `<input type="search" name="${k}" placeholder="${h(ph)}" value="${h(f[k] || '')}" class="fq" autocomplete="off">`
  $('#main').innerHTML = `<h1>${h(m.n)}</h1><div class="mut">Líneas de albarán y tickets de Sage desde 2024. Importes sin IVA. Se actualiza solo cada 10 minutos.${P.gerente ? '' : ' El coste y el beneficio solo los ve el gerente.'}</div>
    <form id="filtros" class="form filtros" onsubmit="return false">
      <label class="ff">Desde <input type="date" name="desde" value="${h(f.desde)}" min="2024-01-01"></label><label class="ff">Hasta <input type="date" name="hasta" value="${h(f.hasta)}"></label>
      ${sel('agrupar', null, AGRUPA)}${txt('cliente', 'Cliente: nombre o código')}${txt('articulo', 'Artículo: nombre, código, uva, zona…')}
      ${sel('vendedor', 'Todos los vendedores', opcM('vendedor'))}${sel('ruta', 'Todas las rutas', opcM('ruta'))}${sel('familia', 'Todas las familias', opcM('familia'))}
      ${txt('marca', 'Marca / bodega')}${txt('denominacion', 'D.O. (Rioja, Ribera…)')}${sel('almacen', 'Todos los almacenes', opcM('almacen'))}
      ${sel('serie', 'Albaranes y tickets', [['01', 'Solo albaranes (serie 01)'], ['SF', 'Solo tickets de tienda (SF)']])}${sel('facturado', 'Facturado o no', [['si', 'Solo facturado']])}
      ${sel('comparar', 'Sin comparar', [['si', 'Comparar con el año anterior']])}
      <button class="btn sm sec" type="button" id="f-limpiar">Limpiar filtros</button><button class="btn sm sec" type="button" id="f-excel">Descargar Excel</button></form>
    <div id="resumen" class="estado" style="margin-top:12px"></div><div id="tabla" class="tabla"></div><div id="mas" class="mut" style="margin-top:10px"></div>`
  const form = $('#filtros')
  let turno = 0, ult = null
  const num = (n) => (Number(n) || 0).toLocaleString('es-ES', { maximumFractionDigits: 2 })
  const varia = (a, b) => (!+b ? '' : `<span class="${a >= b ? '' : 'ko'}">${a >= b ? '+' : ''}${(((a - b) / Math.abs(b)) * 100).toLocaleString('es-ES', { maximumFractionDigits: 1 })} %</span>`)
  const nomClave = (r) => {
    const g = f.agrupar, mae = { vendedor: 'vendedor', ruta: 'ruta', familia: 'familia', marca: 'marca', almacen: 'almacen' }[g]
    if (g === 'mes') { const [y, mm] = String(r.clave).split('-'); return new Date(+y, +mm - 1, 1).toLocaleDateString('es-ES', { month: 'long', year: 'numeric' }) }
    if (g === 'serie') return r.clave === 'SF' ? 'SF · Tickets de tienda' : r.clave === '01' ? '01 · Albaranes' : r.clave
    const n = r.nombre || (mae ? nomM(mae, r.clave) : '')
    return (r.clave && r.clave !== n ? h(r.clave) + ' · ' : '') + `<b>${h(n || (r.clave ? '' : 'Sin dato'))}</b>`
  }
  const columnas = (d) => {
    if (f.agrupar === 'linea') return [['Fecha', (r) => fec(r.fecha)], ['Albarán', (r) => h(r.serie + '/' + r.numero)], ['Cliente', (r) => h(r.cliente_nombre || r.cliente || '')], ['Artículo', (r) => (r.cod ? h(r.cod) + ' · ' : '') + h(r.descripcion || '')], ['Uds.', (r) => num(r.unidades)], ['Precio', (r) => eur(r.precio)], ['Dto.', (r) => (+r.dto ? num(r.dto) + ' %' : '')], ['Importe', (r) => eur(r.importe)], ...(d.ver_coste ? [['Coste', (r) => eur(r.coste)], ['Beneficio', (r) => eur((r.importe || 0) - (r.coste || 0))]] : []), ['Factura', (r) => h(r.factura || '')]]
    return [[AGRUPA.find((x) => x[0] === f.agrupar)[1].replace('Por ', '').replace(/^./, (c) => c.toUpperCase()), nomClave], ['Uds.', (r) => num(r.unidades)], ['Importe', (r) => eur(r.importe)],
      ...(d.comparado_con ? [['Año anterior', (r) => eur(r.importe_ant)], ['Variación', (r) => varia(r.importe || 0, r.importe_ant || 0)]] : []),
      ...(d.ver_coste ? [['Coste', (r) => eur(r.coste)], ['Beneficio', (r) => eur(r.beneficio)], ['Margen', (r) => (r.margen_pct != null ? num(r.margen_pct) + ' %' : '')], ...(d.comparado_con ? [['Margen año ant.', (r) => (r.margen_pct_ant != null ? num(r.margen_pct_ant) + ' %' : '')]] : [])] : []),
      ...(['cliente', 'articulo', 'documento'].includes(f.agrupar) ? [] : [['Clientes', (r) => num(r.clientes)]]), ['Última venta', (r) => fec(r.ultima)]]
  }
  const pide = (limite) => Nube.api('rpc/tn_ventas', 'POST', {
    p_desde: f.desde || null, p_hasta: f.hasta || null, p_agrupar: f.agrupar, p_cliente: f.cliente || null, p_articulo: f.articulo || null, p_vendedor: f.vendedor || null, p_ruta: f.ruta || null,
    p_familia: f.familia || null, p_marca: f.marca || null, p_denominacion: f.denominacion || null, p_almacen: f.almacen || null, p_series: f.serie ? [f.serie] : null,
    p_solo_facturado: f.facturado === 'si', p_comparar: f.comparar === 'si', p_orden: ['mes', 'anio'].includes(f.agrupar) ? 'clave' : 'importe', p_limite: limite })
  const cargar = async () => {
    const t = ++turno
    $('#resumen').innerHTML = ''; $('#tabla').innerHTML = '<div class="mut" style="padding:12px">Calculando…</div>'; $('#mas').textContent = ''
    try {
      const d = await pide(200)
      if (t !== turno || !form.isConnected) return
      ult = d; const T = d.total || {}
      $('#resumen').innerHTML = stat(eur(T.importe), 'Vendido sin IVA' + (d.comparado_con ? ' · año anterior ' + eur(T.importe_ant) + ' ' + varia(T.importe || 0, T.importe_ant || 0) : '')) + stat(num(T.unidades), 'Unidades') + stat(num(T.documentos), 'Albaranes y tickets') + stat(num(T.clientes), 'Clientes')
        + (d.ver_coste ? stat(eur(T.beneficio), 'Beneficio · margen ' + (T.margen_pct != null ? num(T.margen_pct) + ' %' : '–') + (d.comparado_con && T.margen_pct_ant != null ? ' · año anterior ' + num(T.margen_pct_ant) + ' %' : '')) : '')
      const cols = columnas(d), dr = DRILL[f.agrupar]
      $('#tabla').innerHTML = d.filas.length ? `<table><tr>${cols.map((c) => `<th>${c[0]}</th>`).join('')}</tr>${d.filas.map((r, i) => `<tr class="${dr || f.agrupar === 'mes' ? 'clic' : ''}" data-i="${i}">${cols.map((c) => `<td>${c[1](r)}</td>`).join('')}</tr>`).join('')}</table>` : '<div class="card mut" style="border:0">No hay ventas con estos filtros.</div>'
      $('#mas').textContent = d.grupos > d.filas.length ? `Se muestran los ${d.filas.length} primeros de ${d.grupos}. Afine los filtros o descargue el Excel.` : ''
      $$('#tabla tr.clic').forEach((tr) => (tr.onclick = () => {
        const r = d.filas[tr.dataset.i]
        if (f.agrupar === 'mes') { const [y, mm] = r.clave.split('-'); f.desde = r.clave + '-01'; f.hasta = new Date(Date.UTC(+y, +mm, 0)).toISOString().slice(0, 10); f.agrupar = 'cliente' }
        else { f[dr[0]] = r.clave; f.agrupar = dr[1] }
        LS.set('tn-central-filtros', FILTROS); vistaAnalisis()
      }))
    } catch (e) { if (t === turno && form.isConnected) $('#tabla').innerHTML = `<div class="card">No se pudieron calcular las ventas: ${h(/sin sesión/.test(e.message) ? 'su sesión ha caducado; vuelva a entrar.' : e.message)}</div>` }
  }
  let esp
  const cambio = () => { const a = JSON.stringify(f); $$('input,select', form).forEach((el) => (f[el.name] = el.value)); if (JSON.stringify(f) === a) return; LS.set('tn-central-filtros', FILTROS); clearTimeout(esp); esp = setTimeout(cargar, 400) }
  form.oninput = cambio; form.onchange = cambio
  $('#f-limpiar').onclick = () => { delete FILTROS.analisis; LS.set('tn-central-filtros', FILTROS); vistaAnalisis() }
  $('#f-excel').onclick = async () => {
    try {
      toast('Preparando el Excel…')
      const d = await pide(500), cols = columnas(d)
      const limpio = (x) => String(x).replace(/<[^>]*>/g, '').replace(/&nbsp;|\u00a0/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").trim()
      const csv = [cols.map((c) => c[0]), ...d.filas.map((r) => cols.map((c) => limpio(c[1](r))))].map((l) => l.map((x) => '"' + String(x).replace(/"/g, '""') + '"').join(';')).join('\r\n')
      const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' })); a.download = `ventas-${f.agrupar}-${f.desde}-${f.hasta}.csv`; a.click()
    } catch (e) { toast('No se pudo descargar: ' + e.message) }
  }
  cargar()
}

// Situación de la empresa: panel del gerente con semáforos (tn_situacion, supabase/023)
function cargarGraficos() {
  if (window.Chart) return Promise.resolve()
  return (cargarGraficos.p ||= new Promise((ok, ko) => { const s = document.createElement('script'); s.src = './assets/chart.umd.min.js'; s.onload = ok; s.onerror = () => { cargarGraficos.p = null; ko(new Error('No se pudieron cargar los gráficos')) }; document.head.appendChild(s) }))
}
const GRAF = {}
async function vistaSituacion() {
  const m = MOD.situacion
  cerrarModulo(); V.sage = false; V.vista = 'situacion'; dock()
  $('#titulo').textContent = m.n; document.title = m.n + ' · TN Central'
  if (!P.personal) { $('#main').innerHTML = `<h1>${h(m.n)}</h1><div class="card">Entre con <b>su usuario y contraseña</b> en <a href="#/sage">Sage 50</a> para ver la situación de la empresa.</div>`; return }
  if (!P.gerente) { toast('Solo el gerente ve la situación de la empresa'); return (location.hash = '#/') }
  $('#main').innerHTML = `<h1>${h(m.n)}</h1><div class="mut">Cargando…</div>`
  let D
  try { [D] = await Promise.all([Nube.api('rpc/tn_situacion', 'POST', {}), cargarGraficos()]) } catch (e) {
    if (V.vista === 'situacion') $('#main').innerHTML = `<h1>${h(m.n)}</h1><div class="card">No se pudieron leer los datos: ${h(/sin sesión/.test(e.message) ? 'su sesión ha caducado; vuelva a entrar.' : e.message)}</div>`
    return
  }
  if (V.vista !== 'situacion') return
  const eu = (n) => { n = Number(n) || 0; const a = Math.abs(n); return a >= 1e6 ? (n / 1e6).toLocaleString('es-ES', { maximumFractionDigits: 2 }) + ' M€' : a >= 1e4 ? Math.round(n / 1e3).toLocaleString('es-ES') + ' mil €' : Math.round(n).toLocaleString('es-ES') + ' €' }
  const eu0 = (n) => (Number(n) || 0).toLocaleString('es-ES', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 })
  const pc = (a, b) => (+b ? ((a - b) / Math.abs(b)) * 100 : null)
  const fp = (p) => (p == null ? '–' : (p > 0 ? '+' : '') + p.toLocaleString('es-ES', { maximumFractionDigits: 1 }) + ' %')
  const vr = (p) => `<b class="${p == null ? '' : p >= 0 ? 'sit-ok' : 'ko'}">${fp(p)}</b>`
  const luz = (p, am = -5) => (p == null ? 'info' : p >= 0 ? 'ok' : p >= am ? 'warn' : 'ko')
  const k = (c, t, v, d) => `<div class="sit-k ${c}"><span>${t}</span><b>${v}</b><small>${d}</small></div>`
  const MES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic']
  const fc = (s) => (s ? new Date(s + 'T00:00:00').toLocaleDateString('es-ES', { day: '2-digit', month: 'short', year: '2-digit' }) : '')
  const Pe = D.per || {}, K = D.cartera || {}, Pd = D.pedidos || {}, S = D.stock || {}
  const dia = new Date(D.hoy + 'T00:00:00'), an = dia.getFullYear()
  const pa = pc(Pe.anio, Pe.anio_ant), pm = pc(Pe.mes, Pe.mes_ant)
  const mA = Pe.anio ? ((Pe.anio - Pe.anio_coste) / Pe.anio) * 100 : 0, mP = Pe.anio_ant ? ((Pe.anio_ant - Pe.anio_ant_coste) / Pe.anio_ant) * 100 : 0
  const venc = (K.cobros_venc || 0) - (K.cobros_venc_grupo || 0)
  const caja = (K.cobros_30 || 0) - (K.pagos_30 || 0) - (K.pagos_venc || 0)
  const sy = D.sync?.ultimo ? Math.round((Date.now() - new Date(D.sync.ultimo)) / 60000) : null
  const n1 = (x) => x.toLocaleString('es-ES', { maximumFractionDigits: 1 })
  const tabla = (cab, filas) => `<div class="tabla"><table><tr>${cab.map((c) => `<th${c[1] ? ' class="n"' : ''}>${c[0]}</th>`).join('')}</tr>${filas.map((f) => `<tr>${f.map((v, i) => `<td${cab[i][1] ? ' class="n"' : ''}>${v}</td>`).join('')}</tr>`).join('') || `<tr><td colspan="${cab.length}" class="mut">Nada pendiente</td></tr>`}</table></div>`
  const neg = (v) => `<span class="${v < 0 ? 'ko' : ''}">${eu0(v)}</span>`
  const caja2 = (id, t, sub, alto = 260) => `<div class="card"><h3>${t}</h3><div class="mut">${sub}</div><div class="sit-g" style="height:${alto}px"><canvas id="${id}"></canvas></div></div>`
  $('#main').innerHTML = `<h1>${h(m.n)}</h1><div class="mut">Datos de Sage 50 (copia cada 10 minutos) · importes sin IVA · verde bien, naranja vigilar, rojo actuar. <a href="#" id="sit-act">Actualizar</a></div>
    <div class="sit-ks">${[
      k(luz(pa), 'Ventas del año ' + an, eu(Pe.anio), `${vr(pa)} frente a ${an - 1} a la misma fecha (${eu(Pe.anio_ant)})`),
      k(luz(pm, -10), `Ventas de ${MES[dia.getMonth()]} hasta hoy`, eu(Pe.mes), `${vr(pm)} frente al mismo periodo de ${an - 1} (${eu(Pe.mes_ant)})`),
      k(mA >= mP - 0.5 ? 'ok' : mA >= mP - 2 ? 'warn' : 'ko', 'Margen bruto del año', n1(mA) + ' %', `${eu(Pe.anio - Pe.anio_coste)} · el año pasado ${n1(mP)} %`),
      k(venc > 50000 ? 'ko' : venc > 20000 ? 'warn' : 'ok', 'Clientes: cobros vencidos', eu(venc), `sin contar Tierra Nuestra Sevilla (Avanza), que debe <b>${eu(K.cobros_venc_grupo)}</b>`),
      k(caja >= 0 ? 'ok' : 'ko', 'Caja próximos 30 días', eu(caja), `entran ${eu(K.cobros_30)} · salen ${eu(K.pagos_30)} + ${eu(K.pagos_venc)} de pagos ya vencidos`),
      k('info', 'Proveedores: pendiente de pagar', eu(K.pagos), `${eu(K.pagos_venc)} ya vencido`),
      k(Pd.pv_atras > 10 ? 'warn' : 'ok', 'Pedidos de clientes por servir', String(Pd.pv_n || 0), `${eu(Pd.pv_imp)} · <b>${Pd.pv_atras || 0} con fecha pasada</b> · ${Pd.pc_n || 0} pedidos a proveedor (${eu(Pd.pc_imp)})`),
      k('info', 'Stock valorado a coste', eu(S.valor), `${Math.round(S.uds || 0).toLocaleString('es-ES')} unidades · ${(S.refs || 0).toLocaleString('es-ES')} referencias`),
      k('info', 'Ventas de hoy', eu(Pe.hoy), `mismo día de ${an - 1}: ${eu(Pe.hoy_ant)} · la tienda es el ${Pe.anio ? Math.round((Pe.anio_tienda / Pe.anio) * 100) : 0} % del año`),
      k(sy == null || sy > 30 || D.sync?.error ? 'ko' : 'ok', 'Conexión con Sage', sy == null ? '–' : sy < 1 ? 'ahora' : `hace ${sy} min`, D.sync?.error ? h(D.sync.error) : 'la copia de Sage llega bien'),
    ].join('')}</div>
    <h2>Ventas</h2><div class="sit-2">${caja2('g-ventas', 'Ventas por mes', `${an} frente a ${an - 1}`)}${caja2('g-margen', 'Margen bruto por mes', '% sobre ventas')}</div>
    <h2>Cobros y pagos</h2><div class="sit-2">${caja2('g-caja', 'Próximas 8 semanas', 'Cobros a clientes y pagos a proveedores que vencen cada semana')}
      <div class="card"><h3>Clientes con deuda vencida</h3><div class="mut">Lo que ya debía estar cobrado</div>${tabla([['Cliente'], ['Vencido desde', 1], ['Importe', 1]], (D.deudores || []).map((r) => [h(r.nombre), fc(r.desde), eu0(r.imp)]))}</div>
      <div class="card"><h3>Pagos a proveedores en 30 días</h3><div class="mut">Los 10 primeros por fecha</div>${tabla([['Proveedor'], ['Vence', 1], ['Importe', 1]], (D.proxpagos || []).map((r) => [h(r.nombre), fc(r.vencimiento), eu0(r.imp)]))}</div></div>
    <h2>Quién y qué vende este año</h2><div class="sit-2">
      <div class="card"><h3>Mejores clientes</h3><div class="mut">Albaranes (serie 01) · margen bruto en €</div>${tabla([['Cliente'], ['Ventas', 1], ['Margen', 1]], (D.topcli || []).map((r) => [h(r.nombre), eu0(r.imp), neg(r.mb)]))}</div>
      <div class="card"><h3>Familias de vino</h3><div class="mut">Ventas y margen %</div>${tabla([['Familia'], ['Ventas', 1], ['Margen', 1]], (D.topfam || []).map((r) => [h(r.nombre), eu0(r.imp), r.margen == null ? '–' : n1(+r.margen) + ' %']))}</div>
      <div class="card"><h3>Vendedores</h3><div class="mut">Año y mes en curso</div>${tabla([['Vendedor'], ['Año', 1], ['Mes', 1]], (D.topven || []).filter((r) => r.imp > 1000).map((r) => [h(r.nombre), eu0(r.imp), eu0(r.mes)]))}</div>
      ${caja2('g-rep', 'Albaranes en reparto', 'Últimos 14 días', 220)}</div>`
  $('#sit-act').onclick = (e) => { e.preventDefault(); vistaSituacion() }
  const Ch = window.Chart; Ch.defaults.font.family = 'Fira, system-ui, sans-serif'; Ch.defaults.color = '#6f6268'
  const vino = '#830040', lila = '#B771A0', gris = '#d4c9ce', ok = '#1f8a4c', ko = '#c0262d'
  const dinero = { ticks: { callback: (v) => eu(v) } }
  const tip = { tooltip: { callbacks: { label: (c) => `${c.dataset.label}: ${eu0(c.raw)}` } } }
  const g = (id, cfg) => { GRAF[id]?.destroy(); const el = document.getElementById(id); if (el) GRAF[id] = new Ch(el, { ...cfg, options: { maintainAspectRatio: false, animation: false, ...cfg.options } }) }
  const mm = Object.fromEntries((D.meses || []).map((r) => [r.m, r]))
  const serie = (y, f) => MES.map((_, i) => { const r = mm[`${y}-${String(i + 1).padStart(2, '0')}`]; return r ? f(r) : null })
  const mg = (r) => (+r.total ? Math.round(((r.total - r.coste) / r.total) * 1000) / 10 : null)
  g('g-ventas', { type: 'bar', data: { labels: MES, datasets: [{ label: String(an - 1), data: serie(an - 1, (r) => +r.total), backgroundColor: gris }, { label: String(an), data: serie(an, (r) => +r.total), backgroundColor: vino }] }, options: { scales: { y: dinero }, plugins: tip } })
  g('g-margen', { type: 'line', data: { labels: MES, datasets: [{ label: String(an - 1), data: serie(an - 1, mg), borderColor: gris, backgroundColor: gris, tension: 0.3 }, { label: String(an), data: serie(an, mg), borderColor: vino, backgroundColor: vino, tension: 0.3 }] }, options: { scales: { y: { ticks: { callback: (v) => v + ' %' } } } } })
  const se = D.semanas || []
  g('g-caja', { type: 'bar', data: { labels: se.map((s) => 'sem. ' + fc(s.sem)), datasets: [{ label: 'Cobros', data: se.map((s) => +s.cobros || 0), backgroundColor: ok }, { label: 'Pagos', data: se.map((s) => +s.pagos || 0), backgroundColor: ko }] }, options: { scales: { y: dinero }, plugins: tip } })
  const rp = D.reparto || []
  g('g-rep', { type: 'bar', data: { labels: rp.map((r) => fc(r.fecha)), datasets: [{ label: 'Albaranes', data: rp.map((r) => r.n), backgroundColor: lila }] }, options: { plugins: { legend: { display: false } } } })
}

function ruta() {
  const hs = decodeURIComponent(location.hash || '#/')
  const m = hs.match(/^#\/m\/([a-z]+)\/?(.*)$/)
  if (m) return abrirModulo(m[1], m[2])
  const v = hs.match(/^#\/v\/([a-z]+)/)
  if (v) return vistaDatos(v[1])
  if (hs.startsWith('#/sage')) return vistaSage()
  if (hs.startsWith('#/equipo')) return vistaEquipo()
  if (hs.startsWith('#/cuenta')) return vistaCuenta()
  if (hs === '#/personal') return Personal.preferencias()
  if (hs === '#/cambios') return vistaCambios()
  if (hs === '#/analisis') return vistaAnalisis()
  if (hs === '#/situacion') return vistaSituacion()
  if (hs === '#/regalos') return Regalos.abrir()
  if (hs === '#/facturas') return Facturas.vista()
  if (hs === '#/presupuestos') return Presupuestos.vista()
  if (hs === '#/carteles') return Carteles.vista()
  if (hs === '#/plantillas-compra') return PlantillasCompra.vista()
  if (hs === '#/miscompras') return Personal.compras()
  vistaInicio()
}
window.addEventListener('hashchange', ruta)
$('#nube').onclick = () => (location.hash = '#/sage')
$('#b-ia').onclick = abrirIA
if (!Nube.token && Nube.perfil) Nube.salir()
ruta()
pintarNube()
pintarUsuario()
if (Nube.token?.user && Nube.perfil) Nube.cargarPerfil().then(() => { pintarUsuario(); if (!V.mod) ruta() }).catch(() => {})
leerEstado()
setInterval(() => { if (document.visibilityState === 'visible') leerEstado() }, 60000)
})()

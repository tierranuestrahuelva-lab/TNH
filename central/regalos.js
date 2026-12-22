/* Albaranes de regalo y base de datos de destinatarios · TN Central */
'use strict'
window.TNRegalos = function ({ Nube, P, $, $$, h, norm, hoy, toast, preparar }) {
  const ROLES_VER = ['gerente', 'oficina', 'dependienta', 'repartidor']
  const ROLES_GESTION = ['gerente', 'oficina', 'dependienta']
  const ST = {
    tab: 'albaranes',
    albaranes: [],
    destinatarios: [],
    cargado: false,
    qAlb: '',
    estadoAlb: 'todos',
    anoAlb: 'todos',
    qDest: '',
    tipoDest: 'todos',
    editAlb: null,      // objeto albarán en edición o null si es nuevo
    editDest: null,     // objeto destinatario en modal/form
    histDestId: null,   // id del destinatario con historial abierto
    detAlbId: null,     // id del albarán desplegado
    form: null,         // borrador del formulario de albarán
    lote: null,         // borrador de envío múltiple (lote)
    selAlb: new Set(),  // ids seleccionados para imprimir en bloque
    ultimoLote: null,   // ids recién generados en el último lote
    guardandoLote: false,
    firmarAlbId: null,  // id del albarán abierto en modal de firma móvil
    guardandoFirma: false,
  }

  const puede = () => {
    const rol = Nube.perfil?.rol
    if (rol) return ROLES_VER.includes(rol)
    return false
  }
  const puedeGestionar = () => ROLES_GESTION.includes(Nube.perfil?.rol)
  const esRepartidor = () => Nube.perfil?.rol === 'repartidor'
  const puedeBorrarDest = () => ['gerente', 'oficina'].includes(Nube.perfil?.rol)
  const puedeAnularFirmado = () => ['gerente', 'oficina'].includes(Nube.perfil?.rol)
  const esFirmaValida = (s) => typeof s === 'string' && s.startsWith('data:image/png;base64,') && s.length >= 100
  const limpiarPostgrest = (s) => norm(s).replace(/[,()*%]/g, ' ').replace(/\s+/g, ' ').trim()
  const HUELVA_DESTACADOS = ['21001', '21002', '21003', '21004', '21005', '21006', '21007', '21100', '21110', '21400', '21410', '21440', '21600', '21700', '21800']
  let CP_MAP = null
  let CP_KEYS = null
  let CP_PROM = null

  async function cargarCPs() {
    if (CP_MAP) return CP_MAP
    if (!CP_PROM) {
      CP_PROM = fetch('./assets/cp-es.json')
        .then((r) => (r.ok ? r.json() : {}))
        .then((data) => {
          CP_MAP = data && typeof data === 'object' ? data : {}
          CP_KEYS = Object.keys(CP_MAP).sort((a, b) => (b.startsWith('21') - a.startsWith('21')) || a.localeCompare(b))
          return CP_MAP
        })
        .catch(() => {
          CP_MAP = {}
          CP_KEYS = []
          return CP_MAP
        })
    }
    return CP_PROM
  }

  function pobsDeCP(cp) {
    if (!CP_MAP) return []
    const v = CP_MAP[String(cp || '').replace(/\D/g, '')]
    if (!v) return []
    return Array.isArray(v) ? v : [v]
  }

  function buscarCPs(prefijo) {
    if (!CP_MAP || !CP_KEYS) return []
    const d = String(prefijo || '').replace(/\D/g, '').slice(0, 5)
    if (!d) {
      return HUELVA_DESTACADOS
        .filter((cp) => CP_MAP[cp])
        .map((cp) => ({ cp, pobs: pobsDeCP(cp) }))
    }
    const out = []
    for (let i = 0; i < CP_KEYS.length && out.length < 15; i += 1) {
      const cp = CP_KEYS[i]
      if (cp.startsWith(d)) out.push({ cp, pobs: pobsDeCP(cp) })
    }
    return out
  }

  function enlazarSelectorCP(cpInput, pobInput, onChange) {
    if (!cpInput || !pobInput) return
    const wrap = cpInput.parentElement
    if (!wrap) return
    wrap.classList.add('reg-cp-wrap')
    let pop = wrap.querySelector('.reg-cp-pop')
    if (!pop) {
      pop = document.createElement('div')
      pop.className = 'reg-cp-pop'
      pop.hidden = true
      wrap.appendChild(pop)
    }
    let tBlur = null
    const cerrar = () => { pop.hidden = true; pop.innerHTML = '' }
    const elegir = (cp, pob) => {
      cpInput.value = cp
      pobInput.value = pob
      if (onChange) onChange(cp, pob)
      cerrar()
    }
    const pintarLista = (items) => {
      if (!items.length) { cerrar(); return }
      pop.innerHTML = items.map(({ cp, pobs }) => pobs.map((pob) => `
        <button type="button" class="reg-cp-opt" data-cp="${h(cp)}" data-pob="${h(pob)}">
          <b>${h(cp)}</b> <span>${h(pob)}</span>
        </button>`).join('')).join('')
      pop.hidden = false
      $$('.reg-cp-opt', pop).forEach((btn) => {
        btn.onmousedown = (e) => {
          e.preventDefault()
          clearTimeout(tBlur)
          elegir(btn.dataset.cp, btn.dataset.pob)
        }
      })
    }
    const actualizar = async (autoRellenar) => {
      await cargarCPs()
      if (!cpInput.isConnected) return
      const dig = cpInput.value.replace(/\D/g, '').slice(0, 5)
      if (autoRellenar && dig.length === 5) {
        const pobs = pobsDeCP(dig)
        if (pobs.length === 1) {
          pobInput.value = pobs[0]
          if (onChange) onChange(dig, pobs[0])
          cerrar()
          return
        }
        if (pobs.length > 1) {
          if (document.activeElement === cpInput) pintarLista([{ cp: dig, pobs }])
          return
        }
      }
      if (document.activeElement !== cpInput) { cerrar(); return }
      pintarLista(buscarCPs(dig))
    }
    cpInput.setAttribute('autocomplete', 'off')
    cpInput.setAttribute('inputmode', 'numeric')
    cpInput.setAttribute('maxlength', '5')
    cpInput.addEventListener('focus', () => { clearTimeout(tBlur); actualizar(false) })
    cpInput.addEventListener('input', () => { actualizar(true) })
    cpInput.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') cerrar()
      if (e.key === 'Enter' && !pop.hidden) {
        const first = pop.querySelector('.reg-cp-opt')
        if (first) { e.preventDefault(); elegir(first.dataset.cp, first.dataset.pob) }
      }
    })
    cpInput.addEventListener('blur', () => { tBlur = setTimeout(cerrar, 160) })
  }
  const fmtFecha = (iso) => {
    if (!iso) return ''
    const m = String(iso).slice(0, 10).match(/^(\d{4})-(\d{2})-(\d{2})$/)
    return m ? `${m[3]}/${m[2]}/${m[1]}` : iso
  }
  const fmtFechaHora = (iso) => {
    if (!iso) return ''
    const d = new Date(iso)
    if (Number.isNaN(d.getTime())) return String(iso)
    return d.toLocaleString('es-ES', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })
  }
  const nuevoBorrador = (preset = {}) => ({
    id: null,
    numero: '',
    fecha: hoy(),
    remitente_cod: '',
    remitente_nombre: '',
    remitente_telefono: '',
    destinatario_id: null,
    destinatario_tipo: 'particular',
    destinatario_nombre: '',
    destinatario_contacto: '',
    destinatario_telefono: '',
    destinatario_direccion: '',
    destinatario_cp: '',
    destinatario_poblacion: '',
    destinatario_notas: '',
    actualizar_ficha_dest: false,
    lineas: [],
    dedicatoria: '',
    observaciones: '',
    ref_venta: '',
    estado: 'pendiente',
    ...preset,
  })

  async function cargarDatos() {
    const primeraCarga = !ST.cargado
    const promAlbs = Nube.todas('tn_albaranes_regalo?select=*&order=fecha.desc,seq.desc')
    const promDests = puedeGestionar()
      ? Nube.todas('tn_destinatarios?select=*&activo=eq.true&order=nombre.asc')
      : Promise.resolve([])
    const [albs, dests] = await Promise.all([promAlbs, promDests])
    ST.albaranes = albs || []
    ST.destinatarios = dests || []
    if (primeraCarga && esRepartidor()) ST.estadoAlb = 'pendiente'
    ST.cargado = true
  }

  async function buscarClientesSage(q) {
    const t = limpiarPostgrest(q)
    if (t.length < 2) return []
    return (await Nube.api('rpc/tn_buscar_clientes_regalo', 'POST', { p_q: t })) || []
  }

  async function buscarArticulosSage(q) {
    const t = limpiarPostgrest(q)
    if (t.length < 2) return []
    const pat = t.replace(/\bcrianza\b/g, 'cr*za').replace(/\breserva\b/g, 'r*va').replace(/\s+/g, '*')
    const p = encodeURIComponent(`*${pat}*`)
    const p2 = encodeURIComponent(`*${t}*`)
    const path = `sage_articulos?select=cod,nombre,bodega,denominacion,ean&baja=eq.false&or=(nombre_n.ilike.${p},cod.ilike.${p2},ean.ilike.${p2},bodega.ilike.${p2})&order=nombre.asc&limit=25`
    return (await Nube.api(path)) || []
  }

  async function buscarDocsSage(clienteCod, q, tipo = 'todos') {
    return (await Nube.api('rpc/tn_buscar_docs_regalo', 'POST', {
      p_cliente: (clienteCod || '').trim(),
      p_q: (q || '').trim(),
      p_tipo: tipo || 'todos',
      p_limite: 25,
    })) || []
  }

  async function cargarLineasDocSage(tipo, clave) {
    return await Nube.api('rpc/tn_doc_regalo_lineas', 'POST', { p_tipo: tipo, p_clave: clave })
  }

  function aplicarDocSage(destino, doc) {
    if (!doc || !Array.isArray(doc.lineas) || !doc.lineas.length) {
      toast('Ese documento no tiene artículos con unidades positivas')
      return false
    }
    const pref = doc.tipo === 'factura' ? 'FAC ' : 'ALB '
    destino.ref_venta = pref + (doc.numero || '')
    const cli = doc.cliente || {}
    if (cli.nombre && ((cli.cod && cli.cod !== '43000000') || !destino.remitente_nombre)) {
      const mismoCli = Boolean(
        (cli.cod && destino.remitente_cod === cli.cod)
        || (!destino.remitente_cod && destino.remitente_nombre && norm(destino.remitente_nombre) === norm(cli.nombre))
      )
      destino.remitente_cod = cli.cod && cli.cod !== '43000000' ? cli.cod : (destino.remitente_cod || '')
      destino.remitente_nombre = cli.nombre
      if (cli.telefono) destino.remitente_telefono = cli.telefono
      else if (!mismoCli) destino.remitente_telefono = ''
    }
    destino.lineas = doc.lineas.map((x) => {
      const u = Math.max(1, Math.round(Number(x.unidades) || 1))
      return { cod: x.cod || '', nombre: x.nombre || '', cantidad: u, doc_unidades: u, nota: '' }
    })
    return true
  }

  function historialRemitente(cod, nombre) {
    const c = (cod || '').trim()
    const n = norm(nombre || '').trim()
    if (!c && n.length < 2) return null
    const albs = ST.albaranes.filter((a) => a.estado !== 'anulado' && (
      (c && a.remitente_cod === c) || (n && norm(a.remitente_nombre) === n)
    ))
    if (!albs.length) return null
    const porDest = new Map()
    for (const a of albs) {
      const key = a.destinatario_id || ('n:' + norm(a.destinatario_nombre))
      if (!key || key === 'n:') continue
      const prev = porDest.get(key)
      if (prev) {
        prev.veces += 1
      } else {
        const ficha = a.destinatario_id ? ST.destinatarios.find((d) => d.id === a.destinatario_id) : null
        if (a.destinatario_id && !ficha) continue
        porDest.set(key, {
          destinatario_id: ficha?.id || a.destinatario_id || null,
          tipo: ficha?.tipo || a.destinatario_tipo || 'particular',
          nombre: ficha?.nombre || a.destinatario_nombre || '',
          contacto: ficha?.contacto || a.destinatario_contacto || '',
          telefono: ficha?.telefono || a.destinatario_telefono || '',
          direccion: ficha?.direccion || a.destinatario_direccion || '',
          cp: ficha?.cp || a.destinatario_cp || '',
          poblacion: ficha?.poblacion || a.destinatario_poblacion || '',
          notas: ficha?.notas || '',
          observaciones: a.observaciones || ficha?.notas || '',
          veces: 1,
          ultimaFecha: a.fecha,
          ultimoAlb: a,
        })
      }
    }
    return {
      total: albs.length,
      ultimo: albs[0],
      ultimaDedicatoria: (albs.find((a) => (a.dedicatoria || '').trim()) || {}).dedicatoria || '',
      ultimaObs: (albs.find((a) => (a.observaciones || '').trim()) || {}).observaciones || '',
      destinatarios: [...porDest.values()],
    }
  }

  function historialDestinatario(destId, nombre, remCod, remNombre) {
    const n = norm(nombre || '').trim()
    if (!destId && n.length < 2) return null
    const ficha = destId ? ST.destinatarios.find((d) => d.id === destId) : null
    const albs = ST.albaranes.filter((a) => a.estado !== 'anulado' && (
      destId ? a.destinatario_id === destId : (n && norm(a.destinatario_nombre) === n)
    ))
    const rc = (remCod || '').trim()
    const rn = norm(remNombre || '').trim()
    const mismoRem = (rc || rn) ? albs.find((a) => (rc && a.remitente_cod === rc) || (rn && norm(a.remitente_nombre) === rn)) : null
    const ultimo = mismoRem || albs[0] || null
    if (!ultimo && !(ficha?.notas || '').trim()) return null
    return {
      ficha,
      ultimo,
      mismoRem,
      total: albs.length,
      obsSugerida: (ultimo?.observaciones || '').trim() || (ficha?.notas || '').trim(),
      dedicSugerida: (mismoRem?.dedicatoria || ultimo?.dedicatoria || '').trim(),
    }
  }

  function seleccionarDestinatarioEnForm(f, d) {
    const destId = d.id || d.destinatario_id || null
    f.destinatario_id = destId
    f.destinatario_tipo = d.tipo || 'particular'
    f.destinatario_nombre = d.nombre || ''
    f.destinatario_contacto = d.contacto || ''
    f.destinatario_telefono = d.telefono || ''
    f.destinatario_direccion = d.direccion || ''
    f.destinatario_cp = d.cp || ''
    f.destinatario_poblacion = d.poblacion || ''
    f.actualizar_ficha_dest = false
    const hist = historialDestinatario(destId, f.destinatario_nombre, f.remitente_cod, f.remitente_nombre)
    let auto = []
    const obsVaciaOAuto = !(f.observaciones || '').trim() || (f._autoObs && f.observaciones === f._autoObs)
    const dedicVaciaOAuto = !(f.dedicatoria || '').trim() || (f._autoDedic && f.dedicatoria === f._autoDedic)
    if (obsVaciaOAuto) {
      f.observaciones = hist?.obsSugerida || ''
      f._autoObs = f.observaciones
      if (f.observaciones) auto.push('observaciones')
    }
    if (dedicVaciaOAuto) {
      f.dedicatoria = hist?.mismoRem?.dedicatoria || ''
      f._autoDedic = f.dedicatoria
      if (f.dedicatoria) auto.push('dedicatoria')
    }
    if (auto.length) toast(`Autorrellenado (${auto.join(' y ')}) desde su historial`)
  }

  function renderListaDocsSage(docs) {
    if (!docs.length) return '<div class="mut" style="padding:6px">No se encontraron albaranes ni facturas de Sage 50 con ese filtro.</div>'
    return docs.map((d) => `
      <button type="button" class="vis-cli reg-doc-opt" data-tipo="${h(d.tipo)}" data-clave="${h(d.clave)}">
        <span class="tag ${d.tipo === 'factura' ? 'hoy' : ''}">${d.tipo === 'factura' ? 'Factura' : 'Albarán'}</span>
        <b>${h(d.numero)}</b>
        <span class="mut">· ${h(fmtFecha(d.fecha))} · ${h(d.cliente_nombre)} · ${h(d.lineas)} lín. (${h(d.unidades)} uds.)${d.factura_asociada ? ` · Fac. ${h(d.factura_asociada)}` : ''}</span>
      </button>`).join('')
  }

  const nuevoLote = () => ({
    fecha: hoy(),
    remitente_cod: '',
    remitente_nombre: '',
    remitente_telefono: '',
    ref_venta: '',
    lineas: [],
    dedicatoria: '',
    observaciones: '',
    destinatarios: [],
    textoPegado: '',
  })

  function renderHojaImpresion(alb) {
    const lineas = Array.isArray(alb.lineas) ? alb.lineas : []
    const totalUds = lineas.reduce((s, l) => s + (Number(l.cantidad) || 0), 0)
    const dirLinea2 = [alb.destinatario_cp, alb.destinatario_poblacion].filter(Boolean).join(' ')
    return `
      <div class="reg-hoja">
        <div class="reg-h-top">
          <div class="reg-h-marca">
            <img src="assets/logo.svg" alt="Tierra Nuestra" />
            <div class="reg-h-contacto">
              C/ Fernando El Católico, 34 · 21003 Huelva<br />
              Tel. 959 541 579 · WhatsApp 699 414 559 · tnh@tierranuestrahuelva.es
            </div>
          </div>
          <div class="reg-h-doc">
            <div class="reg-h-kicker">Albarán de envío · Regalo</div>
            <div class="reg-h-num">${h(alb.numero || 'BORRADOR')}</div>
            <div class="reg-h-meta">Fecha: <b>${h(fmtFecha(alb.fecha))}</b>${alb.ref_venta ? `<br />Ref. venta: <b>${h(alb.ref_venta)}</b>` : ''}</div>
            ${alb.estado === 'anulado' ? '<div class="reg-h-anulado">ANULADO</div>' : ''}
          </div>
        </div>

        <div class="reg-h-cajas">
          <div class="reg-h-caja reg-h-dest">
            <div class="reg-h-lbl">Entregar a (Destinatario)</div>
            <div class="reg-h-nom">${h(alb.destinatario_nombre)}</div>
            ${alb.destinatario_contacto ? `<div>Atención: <b>${h(alb.destinatario_contacto)}</b></div>` : ''}
            ${alb.destinatario_direccion ? `<div>${h(alb.destinatario_direccion)}</div>` : ''}
            ${dirLinea2 ? `<div>${h(dirLinea2)}</div>` : ''}
            ${alb.destinatario_telefono ? `<div class="reg-h-tel">Tel. ${h(alb.destinatario_telefono)}</div>` : ''}
          </div>
          <div class="reg-h-caja">
            <div class="reg-h-lbl">De parte de (Remitente)</div>
            <div class="reg-h-nom">${h(alb.remitente_nombre)}</div>
            ${alb.remitente_telefono ? `<div>Tel. ${h(alb.remitente_telefono)}</div>` : ''}
            <div class="reg-h-sinprecio">Envío de regalo · Sin valoración económica</div>
          </div>
        </div>

        ${alb.dedicatoria ? `
          <div class="reg-h-dedic">
            <div class="reg-h-lbl">Dedicatoria</div>
            <p>${h(alb.dedicatoria).replace(/\n/g, '<br />')}</p>
          </div>` : ''}

        <table class="reg-h-tabla">
          <thead>
            <tr>
              <th class="c-cant">Uds.</th>
              <th>Artículo</th>
              <th class="c-obs">Detalle</th>
            </tr>
          </thead>
          <tbody>
            ${lineas.length ? lineas.map((l) => `
              <tr>
                <td class="c-cant"><b>${h(l.cantidad)}</b></td>
                <td><b>${h(l.nombre)}</b>${l.cod ? `<span class="reg-h-cod"> · Cód. ${h(l.cod)}</span>` : ''}</td>
                <td class="c-obs">${h(l.nota || '')}</td>
              </tr>`).join('') : '<tr><td colspan="3" class="mut">Sin artículos detallados</td></tr>'}
          </tbody>
          <tfoot>
            <tr>
              <td class="c-cant"><b>${totalUds}</b></td>
              <td colspan="2"><b>Total unidades</b> (${lineas.length} ${lineas.length === 1 ? 'referencia' : 'referencias'})</td>
            </tr>
          </tfoot>
        </table>

        ${alb.observaciones ? `
          <div class="reg-h-obs">
            <div class="reg-h-lbl">Observaciones de entrega</div>
            <p>${h(alb.observaciones).replace(/\n/g, '<br />')}</p>
          </div>` : ''}

        <div class="reg-h-firma">
          ${esFirmaValida(alb.firma_data) ? `
            <div class="reg-h-firma-campo">
              <span>Recibido por: <b>${h(alb.receptor_nombre)}</b> · DNI: <b>${h(alb.receptor_dni)}</b></span>
              <span style="margin-top:4px;display:block">Entregado el: <b>${h(fmtFechaHora(alb.entregado_en))}</b>${alb.entregado_por_nombre ? ` · Repartidor: <b>${h(alb.entregado_por_nombre)}</b>` : ''}</span>
            </div>
            <div class="reg-h-firma-box reg-h-firmado"><img src="${h(alb.firma_data)}" alt="Firma del receptor" /></div>` : `
            <div class="reg-h-firma-campo">
              <span>Recibido por (nombre y DNI):</span>
              <div class="reg-h-linea"></div>
            </div>
            <div class="reg-h-firma-campo">
              <span>Fecha y hora de entrega:</span>
              <div class="reg-h-linea"></div>
            </div>
            <div class="reg-h-firma-box">Firma del receptor</div>`}
        </div>

        <div class="reg-h-pie">
          Tierra Nuestra Huelva · Albarán de entrega de regalo (sin precios) · ${h(alb.numero || '')}
        </div>
      </div>`
  }

  function imprimirAlbaranes(lista) {
    const albs = (lista || []).filter(Boolean)
    if (!albs.length) return
    let area = $('#reg-print-area')
    if (!area) {
      area = document.createElement('div')
      area.id = 'reg-print-area'
      document.body.appendChild(area)
    }
    area.innerHTML = albs.map(renderHojaImpresion).join('')

    const prevTitle = document.title
    const nombreDoc = albs.length === 1
      ? `${albs[0].numero || 'Albaran-regalo'} - ${albs[0].destinatario_nombre || ''}`.trim()
      : `Lote regalos ${albs[0].numero || ''} a ${albs[albs.length - 1].numero || ''} (${albs.length})`
    document.title = nombreDoc
    document.body.classList.add('reg-imprimiendo')
    let restaurado = false
    const restaurar = () => {
      if (restaurado) return
      restaurado = true
      document.title = prevTitle
      document.body.classList.remove('reg-imprimiendo')
      area.innerHTML = ''
      window.removeEventListener('afterprint', restaurar)
    }
    window.addEventListener('afterprint', restaurar)
    setTimeout(() => {
      window.print()
      setTimeout(restaurar, 1500)
    }, 60)
  }

  function imprimirAlbaran(alb) {
    imprimirAlbaranes(alb ? [alb] : [])
  }

  function filtrarAlbaranes() {
    const q = norm(ST.qAlb).trim()
    const toks = q ? q.split(/\s+/) : []
    return ST.albaranes.filter((a) => {
      if (ST.estadoAlb !== 'todos' && a.estado !== ST.estadoAlb) return false
      if (ST.anoAlb !== 'todos' && String(a.ano) !== ST.anoAlb) return false
      if (!toks.length) return true
      const lineasTxt = (Array.isArray(a.lineas) ? a.lineas : []).map((l) => `${l.cod || ''} ${l.nombre || ''} ${l.nota || ''}`).join(' ')
      const bolsa = norm([
        a.numero, a.fecha, a.ref_venta,
        a.remitente_cod, a.remitente_nombre, a.remitente_telefono,
        a.destinatario_nombre, a.destinatario_contacto, a.destinatario_telefono,
        a.destinatario_direccion, a.destinatario_cp, a.destinatario_poblacion,
        a.dedicatoria, a.observaciones, lineasTxt,
      ].join(' '))
      return toks.every((tk) => bolsa.includes(tk))
    })
  }

  function filtrarDestinatarios() {
    const q = norm(ST.qDest).trim()
    const toks = q ? q.split(/\s+/) : []
    return ST.destinatarios.filter((d) => {
      if (ST.tipoDest !== 'todos' && d.tipo !== ST.tipoDest) return false
      if (!toks.length) return true
      const bolsa = norm([d.nombre, d.contacto, d.telefono, d.direccion, d.cp, d.poblacion, d.notas].join(' '))
      return toks.every((tk) => bolsa.includes(tk))
    })
  }

  function contarRegalosPorDest() {
    const mapa = {}
    for (const a of ST.albaranes) {
      if (a.estado === 'anulado' || !a.destinatario_id) continue
      const cur = mapa[a.destinatario_id] || { n: 0, ultima: '' }
      cur.n += 1
      if (!cur.ultima || a.fecha > cur.ultima) cur.ultima = a.fecha
      mapa[a.destinatario_id] = cur
    }
    return mapa
  }

  function exportarExcel(lista) {
    if (!lista.length) { toast('No hay albaranes para exportar'); return }
    const esc = (v) => {
      let s = String(v ?? '').replace(/\r?\n/g, ' ').trim()
      if (/^[=+\-@\t\r]/.test(s)) s = "'" + s
      return '"' + s.replace(/"/g, '""') + '"'
    }
    const cab = [
      'Número', 'Fecha', 'Estado', 'Firmado', 'Remitente', 'Cód. Sage',
      'Destinatario', 'Tipo', 'Contacto', 'Teléfono', 'Dirección', 'C.P.', 'Población',
      'Artículos', 'Ref. venta', 'Recibido por', 'DNI receptor', 'Repartidor', 'Fecha entrega', 'Observaciones',
    ]
    const filas = lista.map((a) => {
      const ls = Array.isArray(a.lineas) ? a.lineas : []
      const arts = ls.map((l) => `${l.cantidad}x ${l.nombre}${l.nota ? ' (' + l.nota + ')' : ''}`).join(' | ')
      const firmado = esFirmaValida(a.firma_data) ? 'Sí' : 'No'
      return [
        a.numero, fmtFecha(a.fecha), a.estado, firmado, a.remitente_nombre, a.remitente_cod || '',
        a.destinatario_nombre, a.destinatario_tipo, a.destinatario_contacto, a.destinatario_telefono,
        a.destinatario_direccion, a.destinatario_cp, a.destinatario_poblacion,
        arts, a.ref_venta, a.receptor_nombre, a.receptor_dni, a.entregado_por_nombre,
        fmtFechaHora(a.entregado_en), a.observaciones,
      ].map(esc).join(';')
    })
    const csv = '\uFEFF' + [cab.map(esc).join(';'), ...filas].join('\r\n')
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `albaranes-regalo-${hoy()}.csv`
    document.body.appendChild(link)
    link.click()
    link.remove()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
    toast(`Exportados ${lista.length} albaranes a Excel`)
  }

  function renderTabs() {
    if (!puedeGestionar()) {
      return `
        <div class="reg-tabs" role="tablist">
          <button type="button" class="reg-tab on" data-tab="albaranes">Albaranes (${ST.albaranes.length})</button>
        </div>`
    }
    const nLote = ST.lote?.destinatarios?.length || 0
    return `
      <div class="reg-tabs" role="tablist">
        <button type="button" class="reg-tab ${ST.tab === 'albaranes' ? 'on' : ''}" data-tab="albaranes">Albaranes (${ST.albaranes.length})</button>
        <button type="button" class="reg-tab ${ST.tab === 'nuevo' ? 'on' : ''}" data-tab="nuevo">${ST.form?.id ? 'Editar ' + h(ST.form.numero) : '+ Nuevo albarán'}</button>
        <button type="button" class="reg-tab ${ST.tab === 'lote' ? 'on' : ''}" data-tab="lote">Envío múltiple (lote)${nLote ? ` (${nLote})` : ''}</button>
        <button type="button" class="reg-tab ${ST.tab === 'destinatarios' ? 'on' : ''}" data-tab="destinatarios">Destinatarios (${ST.destinatarios.length})</button>
      </div>`
  }

  function renderAlbaranes() {
    const gestion = puedeGestionar()
    const lista = filtrarAlbaranes()
    const anoActual = String(new Date().getFullYear())
    const anos = [...new Set(ST.albaranes.map((a) => String(a.ano)).concat(anoActual))].sort((a, b) => b.localeCompare(a))
    const nEsteAno = ST.albaranes.filter((a) => String(a.ano) === anoActual && a.estado !== 'anulado').length
    const nPend = ST.albaranes.filter((a) => a.estado === 'pendiente').length
    const nEnt = ST.albaranes.filter((a) => a.estado === 'entregado').length

    const tagEstado = (a) => a.estado === 'entregado'
      ? (esFirmaValida(a.firma_data)
        ? '<span class="tag hoy">✓ Firmado</span>'
        : '<span class="tag hoy">✓ Entregado</span>')
      : a.estado === 'anulado'
        ? '<span class="tag reg-tag-ko">Anulado</span>'
        : '<span class="tag warn">Pendiente</span>'

    const nSel = gestion ? lista.filter((a) => ST.selAlb.has(a.id)).length : 0
    const todosSel = gestion && lista.length > 0 && nSel === lista.length
    const loteReciente = gestion && ST.ultimoLote?.length
      ? ST.ultimoLote.map((id) => ST.albaranes.find((a) => a.id === id)).filter(Boolean)
      : []

    return `
      <div class="estado reg-stats">
        <div class="stat"><b>${nEsteAno}</b><span>Albaranes en ${anoActual}</span></div>
        <div class="stat"><b>${nPend}</b><span>Pendientes de entregar</span></div>
        <div class="stat"><b>${nEnt}</b><span>Entregados</span></div>
        ${gestion ? `<div class="stat"><b>${ST.destinatarios.length}</b><span>Destinatarios guardados</span></div>` : ''}
      </div>

      ${loteReciente.length ? `
        <div class="card reg-lote-banner">
          <div><b>Lote generado:</b> ${loteReciente.length} albaranes (${h(loteReciente[0].numero)} a ${h(loteReciente[loteReciente.length - 1].numero)})</div>
          <div class="acc" style="margin-top:0">
            <button type="button" class="btn sm" id="reg-print-ultimo-lote">Imprimir los ${loteReciente.length} albaranes de golpe</button>
            <button type="button" class="btn sm sec" id="reg-cerrar-banner">Cerrar</button>
          </div>
        </div>` : ''}

      <div class="card reg-filtros">
        <div class="form filtros">
          <input id="reg-q-alb" class="fq" type="search" value="${h(ST.qAlb)}" placeholder="Buscar por remitente, destinatario, vino, teléfono, población o nº..." />
          <select id="reg-est-alb" aria-label="Estado">
            <option value="todos" ${ST.estadoAlb === 'todos' ? 'selected' : ''}>Todos los estados</option>
            <option value="pendiente" ${ST.estadoAlb === 'pendiente' ? 'selected' : ''}>Pendientes</option>
            <option value="entregado" ${ST.estadoAlb === 'entregado' ? 'selected' : ''}>Entregados</option>
            <option value="anulado" ${ST.estadoAlb === 'anulado' ? 'selected' : ''}>Anulados</option>
          </select>
          <select id="reg-ano-alb" aria-label="Año">
            <option value="todos" ${ST.anoAlb === 'todos' ? 'selected' : ''}>Todos los años</option>
            ${anos.map((y) => `<option value="${y}" ${ST.anoAlb === y ? 'selected' : ''}>${y}</option>`).join('')}
          </select>
          ${gestion ? `
            <button type="button" class="btn" id="reg-btn-nuevo">+ Nuevo albarán</button>
            <button type="button" class="btn sec" id="reg-btn-lote">Envío múltiple (lote)</button>
            <button type="button" class="btn sec" id="reg-btn-csv">Exportar Excel</button>
            ${nSel ? `<button type="button" class="btn" id="reg-btn-print-sel">Imprimir seleccionados (${nSel})</button>` : ''}` : ''}
        </div>
      </div>

      ${lista.length === 0 ? `
        <div class="card" style="margin-top:10px">
          <p class="mut" style="margin:0">${ST.albaranes.length ? 'No hay albaranes que coincidan con esa búsqueda.' : (gestion ? 'Todavía no hay albaranes de regalo. Pulsa «+ Nuevo albarán» o «Envío múltiple (lote)» para empezar.' : 'No hay albaranes de regalo pendientes.')}</p>
        </div>` : `
        <div class="tabla">
          <table>
            <thead>
              <tr>
                ${gestion ? `<th style="width:34px"><input type="checkbox" id="reg-sel-all" class="reg-chk" aria-label="Seleccionar todos" ${todosSel ? 'checked' : ''} /></th>` : ''}
                <th>Número</th>
                <th>Fecha</th>
                <th>Remitente (quién regala)</th>
                <th>Destinatario (quién recibe)</th>
                <th>Artículos</th>
                <th>Estado</th>
                <th>Acciones</th>
              </tr>
            </thead>
            <tbody>
              ${lista.map((a) => {
                const ls = Array.isArray(a.lineas) ? a.lineas : []
                const resumen = ls.length
                  ? `${ls[0].cantidad}× ${ls[0].nombre}${ls.length > 1 ? ` (+${ls.length - 1})` : ''}`
                  : 'Sin artículos'
                const abierto = ST.detAlbId === a.id
                const firmado = esFirmaValida(a.firma_data)
                return `
                  <tr class="clic ${a.estado === 'anulado' ? 'baja' : ''}" data-alb-ver="${h(a.id)}">
                    ${gestion ? `<td><input type="checkbox" class="reg-chk reg-sel-one" data-id="${h(a.id)}" aria-label="Seleccionar ${h(a.numero)}" ${ST.selAlb.has(a.id) ? 'checked' : ''} /></td>` : ''}
                    <td style="white-space:nowrap"><b>${h(a.numero)}</b>${a.ref_venta ? `<div class="mut">Ref. ${h(a.ref_venta)}</div>` : ''}</td>
                    <td style="white-space:nowrap">${h(fmtFecha(a.fecha))}</td>
                    <td><b>${h(a.remitente_nombre)}</b>${a.remitente_cod ? `<div class="mut">Sage ${h(a.remitente_cod)}</div>` : ''}</td>
                    <td><b>${h(a.destinatario_nombre)}</b><div class="mut">${h([a.destinatario_poblacion, a.destinatario_telefono].filter(Boolean).join(' · '))}</div></td>
                    <td>${h(resumen)}</td>
                    <td>${tagEstado(a)}${firmado && a.entregado_por_nombre ? `<div class="mut">${h(a.entregado_por_nombre)}</div>` : ''}</td>
                    <td class="acc">
                      ${a.estado === 'pendiente' ? `<button type="button" class="btn sm" data-alb-firmar="${h(a.id)}">Entregar y firmar</button>` : ''}
                      ${gestion ? `<button type="button" class="btn sm ${a.estado === 'pendiente' ? 'sec' : ''}" data-alb-print="${h(a.id)}">Imprimir</button>` : ''}
                      ${gestion && a.estado === 'entregado' && !firmado ? `<button type="button" class="btn sm sec" data-alb-pend="${h(a.id)}">Pendiente</button>` : ''}
                    </td>
                  </tr>
                  ${abierto ? `
                    <tr class="det">
                      <td colspan="${gestion ? 8 : 7}">
                        <div class="reg-det-grid">
                          <div>
                            <b>Destinatario:</b> ${h(a.destinatario_nombre)} (${a.destinatario_tipo === 'empresa' ? 'Empresa' : 'Particular'})<br />
                            ${a.destinatario_contacto ? `<b>Contacto:</b> ${h(a.destinatario_contacto)}<br />` : ''}
                            ${a.destinatario_direccion ? `<b>Dirección:</b> ${h(a.destinatario_direccion)} ${h([a.destinatario_cp, a.destinatario_poblacion].filter(Boolean).join(' '))}<br />` : ''}
                            ${a.destinatario_telefono ? `<b>Teléfono:</b> <a href="tel:${h(a.destinatario_telefono)}">${h(a.destinatario_telefono)}</a>` : ''}
                          </div>
                          <div>
                            <b>Remitente:</b> ${h(a.remitente_nombre)}${a.remitente_cod ? ` (Sage ${h(a.remitente_cod)})` : ''}<br />
                            ${a.remitente_telefono ? `<b>Teléfono remitente:</b> ${h(a.remitente_telefono)}<br />` : ''}
                            ${a.dedicatoria ? `<b>Dedicatoria:</b> «${h(a.dedicatoria)}»<br />` : ''}
                            ${a.observaciones ? `<b>Observaciones:</b> ${h(a.observaciones)}<br />` : ''}
                            ${a.anulado_motivo ? `<b class="ko">Motivo anulación:</b> ${h(a.anulado_motivo)}<br />` : ''}
                            ${a.creado_nombre ? `<span class="mut">Creado por ${h(a.creado_nombre)}</span>` : ''}
                          </div>
                        </div>
                        ${firmado ? `
                          <div class="reg-firma-box">
                            <div>
                              <div><b>✓ Entregado y firmado</b> <span class="tag">Bloqueado</span></div>
                              <div><b>Recibido por:</b> ${h(a.receptor_nombre)} · <b>DNI:</b> ${h(a.receptor_dni)}</div>
                              <div class="mut">${a.entregado_por_nombre ? `Repartidor: <b>${h(a.entregado_por_nombre)}</b> · ` : ''}${h(fmtFechaHora(a.entregado_en))}</div>
                            </div>
                            <img class="reg-firma-img" src="${h(a.firma_data)}" alt="Firma de ${h(a.receptor_nombre)}" />
                          </div>` : ''}
                        ${ls.length ? `
                          <table style="margin-top:8px">
                            <thead><tr><th style="width:70px">Uds.</th><th>Artículo</th><th>Detalle</th></tr></thead>
                            <tbody>${ls.map((l) => `<tr><td><b>${h(l.cantidad)}</b></td><td>${h(l.nombre)}${l.cod ? ` <span class="mut">(${h(l.cod)})</span>` : ''}</td><td>${h(l.nota || '')}</td></tr>`).join('')}</tbody>
                          </table>` : ''}
                        <div class="acc" style="margin-top:10px">
                          ${a.estado === 'pendiente' ? `<button type="button" class="btn sm" data-alb-firmar="${h(a.id)}">Entregar y firmar</button>` : ''}
                          ${gestion ? `<button type="button" class="btn sm ${a.estado === 'pendiente' ? 'sec' : ''}" data-alb-print="${h(a.id)}">Imprimir / PDF</button>` : ''}
                          ${gestion && a.estado === 'pendiente' ? `<button type="button" class="btn sm sec" data-alb-ent="${h(a.id)}">Entregado sin firma</button>` : ''}
                          ${gestion && a.estado !== 'anulado' && !firmado ? `<button type="button" class="btn sm sec" data-alb-edit="${h(a.id)}">Editar</button>` : ''}
                          ${gestion ? `<button type="button" class="btn sm sec" data-alb-rep="${h(a.id)}">Repetir regalo</button>` : ''}
                          ${gestion && a.estado !== 'anulado' && (!firmado || puedeAnularFirmado()) ? `<button type="button" class="btn sm sec ko" data-alb-anu="${h(a.id)}">Anular</button>` : ''}
                        </div>
                      </td>
                    </tr>` : ''}`
              }).join('')}
            </tbody>
          </table>
        </div>`}`
  }

  function renderFormAlbaran() {
    const f = ST.form || (ST.form = nuevoBorrador())
    const hRem = historialRemitente(f.remitente_cod, f.remitente_nombre)
    const hDest = historialDestinatario(f.destinatario_id, f.destinatario_nombre, f.remitente_cod, f.remitente_nombre)
    return `
      <form id="reg-form-alb" class="reg-form">
        <div class="card reg-doc-card">
          <div class="reg-paso-cab">
            <h3>Cargar artículos desde albarán o factura de Sage 50</h3>
            <span class="tag">Rellena remitente y artículos al instante</span>
          </div>
          <div class="reg-inline">
            <input id="rf-doc-q" type="search" autocomplete="off" placeholder="Escribe nº de albarán, factura o cliente de Sage 50..." />
            <button type="button" class="btn sm sec" id="rf-doc-ver">${f.remitente_cod ? 'Ver últimos de este cliente' : 'Ver recientes'}</button>
          </div>
          <div id="rf-doc-res" class="reg-sug"></div>
        </div>

        <div class="card">
          <div class="reg-paso-cab">
            <h3>1. Quién envía el regalo (Remitente)</h3>
            ${f.numero ? `<span class="tag">${h(f.numero)}</span>` : '<span class="tag">Numeración automática REG2600001</span>'}
          </div>
          <div class="reg-campo">
            <label for="rf-cli-q">Buscar cliente en Sage 50 (opcional)</label>
            <input id="rf-cli-q" type="search" autocomplete="off" placeholder="Escribe nombre, código, teléfono o población..." />
            <div id="rf-cli-res" class="reg-sug"></div>
          </div>
          <div class="reg-grid-3">
            <label>Nombre de quien envía *
              <input id="rf-rem-nom" type="text" required value="${h(f.remitente_nombre)}" placeholder="Ej. Restaurante El Faro o Juan Pérez" />
            </label>
            <label>Teléfono remitente
              <input id="rf-rem-tel" type="text" value="${h(f.remitente_telefono)}" placeholder="Opcional" />
            </label>
            <label>Fecha del albarán *
              <input id="rf-fecha" type="date" required value="${h(f.fecha)}" />
            </label>
          </div>
          <div class="reg-grid-2" style="margin-top:8px">
            <div class="mut" id="rf-rem-badge">${f.remitente_cod ? `Cliente vinculado de Sage 50: <b>${h(f.remitente_cod)}</b> <button type="button" class="btn sm sec" id="rf-rem-clear">Quitar vínculo</button>` : 'Particular o empresa sin ficha en Sage (o búscalo arriba).'}</div>
            <label>Ref. albarán / factura Sage (opcional)
              <input id="rf-ref" type="text" value="${h(f.ref_venta)}" placeholder="Ej. FAC 2609308 o ALB 01-26011723" />
            </label>
          </div>
          ${hRem ? `
            <div class="reg-hist-box">
              <div class="reg-hist-top">
                <span><b>Historial de este remitente:</b> ${hRem.total} regalo${hRem.total === 1 ? '' : 's'} anteriores</span>
                ${(hRem.ultimaDedicatoria || hRem.ultimaObs) ? '<button type="button" class="btn sm sec" id="rf-rem-usar-texto">Usar su última dedicatoria / obs.</button>' : ''}
              </div>
              ${hRem.destinatarios.length ? `
                <div class="reg-chips">
                  <span class="mut">Destinatarios habituales:</span>
                  ${hRem.destinatarios.slice(0, 10).map((d, i) => `<button type="button" class="reg-chip" data-rem-dest-i="${i}">${h(d.nombre)}${d.poblacion ? ` · ${h(d.poblacion)}` : ''}${d.veces > 1 ? ` (${d.veces})` : ''}</button>`).join('')}
                </div>` : ''}
            </div>` : ''}
        </div>

        <div class="card">
          <div class="reg-paso-cab">
            <h3>2. A quién va el regalo (Destinatario)</h3>
            ${f.destinatario_id ? `<span class="tag hoy">Destinatario guardado</span>` : '<span class="tag">Se guardará en Destinatarios</span>'}
          </div>
          <div class="reg-campo">
            <label for="rf-dest-q">Buscar en vuestra base de datos de destinatarios</label>
            <div class="reg-inline">
              <input id="rf-dest-q" type="search" autocomplete="off" placeholder="Nombre, empresa, teléfono o dirección..." />
              ${f.destinatario_id ? '<button type="button" class="btn sm sec" id="rf-dest-nuevo">Nuevo destinatario</button>' : ''}
            </div>
            <div id="rf-dest-res" class="reg-sug"></div>
          </div>
          <div class="reg-grid-3">
            <label>Tipo
              <select id="rf-dest-tipo">
                <option value="particular" ${f.destinatario_tipo === 'particular' ? 'selected' : ''}>Particular</option>
                <option value="empresa" ${f.destinatario_tipo === 'empresa' ? 'selected' : ''}>Empresa</option>
              </select>
            </label>
            <label>Nombre / Empresa destinataria *
              <input id="rf-dest-nom" type="text" required value="${h(f.destinatario_nombre)}" placeholder="Persona o empresa que recibe el regalo" />
            </label>
            <label>Persona de contacto (si es empresa)
              <input id="rf-dest-con" type="text" value="${h(f.destinatario_contacto)}" placeholder="Ej. A la atención de María" />
            </label>
          </div>
          <div class="reg-grid-3" style="margin-top:8px">
            <label>Teléfono de entrega
              <input id="rf-dest-tel" type="text" value="${h(f.destinatario_telefono)}" placeholder="Ej. 600 123 456" />
            </label>
            <label>Dirección de entrega
              <input id="rf-dest-dir" type="text" value="${h(f.destinatario_direccion)}" placeholder="Calle, número, piso..." />
            </label>
            <div class="reg-grid-2">
              <label>C.P.
                <input id="rf-dest-cp" type="text" value="${h(f.destinatario_cp)}" placeholder="21001" />
              </label>
              <label>Población
                <input id="rf-dest-pob" type="text" value="${h(f.destinatario_poblacion)}" placeholder="Huelva" />
              </label>
            </div>
          </div>
          ${f.destinatario_id ? `
            <label class="reg-check"><input type="checkbox" id="rf-dest-upd" ${f.actualizar_ficha_dest ? 'checked' : ''} /> Actualizar también estos datos en la ficha guardada del destinatario</label>` : ''}
          ${hDest?.ultimo ? `
            <div class="reg-hist-box">
              <div class="reg-hist-top">
                <span><b>Último regalo a este destinatario (${h(fmtFecha(hDest.ultimo.fecha))}):</b> ${h((Array.isArray(hDest.ultimo.lineas) ? hDest.ultimo.lineas : []).map((l) => `${l.cantidad}× ${l.nombre}`).join(', ') || 'Sin artículos')}</span>
                <div class="acc" style="margin-top:0">
                  ${(Array.isArray(hDest.ultimo.lineas) && hDest.ultimo.lineas.length) ? '<button type="button" class="btn sm sec" id="rf-dest-repetir-art">Cargar esos artículos</button>' : ''}
                  ${(hDest.obsSugerida || hDest.dedicSugerida) ? '<button type="button" class="btn sm sec" id="rf-dest-usar-texto">Usar última dedicatoria / obs.</button>' : ''}
                </div>
              </div>
            </div>` : ''}
        </div>

        <div class="card">
          <div class="reg-paso-cab">
            <h3>3. Artículos del regalo</h3>
            <div class="acc" style="margin-top:0">
              <span class="mut">No rebaja stock en Sage 50 · Sin precios</span>
              ${f.lineas.some((l) => Number(l.cantidad) > 1) ? '<button type="button" class="btn sm sec" id="rf-lineas-a-uno">Poner 1 ud. a todo</button>' : ''}
            </div>
          </div>
          <div class="reg-campo">
            <label for="rf-art-q">Buscar vino o estuche en Sage 50</label>
            <div class="reg-inline">
              <input id="rf-art-q" type="search" autocomplete="off" placeholder="Escribe nombre del vino, estuche, código o EAN..." />
              <button type="button" class="btn sm sec" id="rf-art-libre">+ Línea libre</button>
            </div>
            <div id="rf-art-res" class="reg-sug"></div>
          </div>
          <div id="rf-lineas">
            ${renderLineasForm(f.lineas)}
          </div>
        </div>

        <div class="card">
          <h3>4. Dedicatoria y observaciones</h3>
          <div class="reg-grid-2">
            <label>Dedicatoria / mensaje (sale destacada en el albarán)
              <textarea id="rf-dedic" rows="3" maxlength="1000" placeholder="Ej. ¡Feliz Navidad! Un detalle de parte de...">${h(f.dedicatoria)}</textarea>
            </label>
            <label>Observaciones de entrega (horario, portero, etc.)
              <textarea id="rf-obs" rows="3" maxlength="1000" placeholder="Ej. Entregar por la mañana antes de las 14:00">${h(f.observaciones)}</textarea>
            </label>
          </div>
          <div class="acc" style="margin-top:14px">
            <button type="submit" class="btn" data-accion="imprimir">${f.id ? 'Guardar cambios e imprimir' : 'Guardar e imprimir'}</button>
            <button type="submit" class="btn sec" data-accion="guardar">${f.id ? 'Guardar cambios' : 'Guardar sin imprimir'}</button>
            <button type="button" class="btn sec" id="rf-cancelar">Cancelar</button>
          </div>
        </div>
      </form>`
  }

  function renderLineasForm(lineas) {
    if (!lineas.length) return '<p class="mut" style="margin:8px 0 0">Aún no has añadido artículos. Cárgales un albarán o factura de Sage 50 arriba, búscalos en el catálogo o pulsa «+ Línea libre».</p>'
    return `
      <div class="tabla">
        <table>
          <thead>
            <tr>
              <th style="width:115px">Uds.</th>
              <th>Artículo</th>
              <th>Detalle opcional</th>
              <th style="width:44px"></th>
            </tr>
          </thead>
          <tbody>
            ${lineas.map((l, i) => `
              <tr>
                <td>
                  <input type="number" min="1" step="1" class="rf-l-cant" data-i="${i}" value="${h(l.cantidad)}" style="width:76px" />
                  ${l.doc_unidades ? `<div class="mut">doc: ${h(l.doc_unidades)} uds.</div>` : ''}
                </td>
                <td>
                  <input type="text" class="rf-l-nom" data-i="${i}" value="${h(l.nombre)}" style="width:100%" />
                  ${l.cod ? `<div class="mut">Cód. Sage: ${h(l.cod)}</div>` : '<div class="mut">Línea libre</div>'}
                </td>
                <td><input type="text" class="rf-l-nota" data-i="${i}" value="${h(l.nota || '')}" placeholder="Ej. Envuelto para regalo" style="width:100%" /></td>
                <td><button type="button" class="btn sm sec ko rf-l-del" data-i="${i}" aria-label="Quitar">×</button></td>
              </tr>`).join('')}
          </tbody>
        </table>
      </div>`
  }

  function renderDestinatarios() {
    const lista = filtrarDestinatarios()
    const stats = contarRegalosPorDest()
    return `
      <div class="card reg-filtros">
        <div class="form filtros">
          <input id="reg-q-dest" class="fq" type="search" value="${h(ST.qDest)}" placeholder="Buscar destinatario por nombre, contacto, teléfono, dirección o población..." />
          <select id="reg-tipo-dest" aria-label="Tipo">
            <option value="todos" ${ST.tipoDest === 'todos' ? 'selected' : ''}>Empresas y particulares</option>
            <option value="particular" ${ST.tipoDest === 'particular' ? 'selected' : ''}>Solo particulares</option>
            <option value="empresa" ${ST.tipoDest === 'empresa' ? 'selected' : ''}>Solo empresas</option>
          </select>
          <button type="button" class="btn" id="reg-btn-nuevo-dest">+ Nuevo destinatario</button>
        </div>
      </div>

      ${ST.editDest ? renderFormDestinatario(ST.editDest) : ''}

      ${lista.length === 0 ? `
        <div class="card" style="margin-top:10px">
          <p class="mut" style="margin:0">${ST.destinatarios.length ? 'No hay destinatarios que coincidan con esa búsqueda.' : 'Todavía no hay destinatarios guardados. Se crean automáticamente al hacer un albarán o pulsando «+ Nuevo destinatario».'}</p>
        </div>` : `
        <div class="tabla">
          <table>
            <thead>
              <tr>
                <th>Nombre / Empresa</th>
                <th>Teléfono</th>
                <th>Dirección</th>
                <th>Regalos recibidos</th>
                <th>Acciones</th>
              </tr>
            </thead>
            <tbody>
              ${lista.map((d) => {
                const st = stats[d.id] || { n: 0, ultima: '' }
                const histAbierto = ST.histDestId === d.id
                const albsDest = histAbierto ? ST.albaranes.filter((a) => a.destinatario_id === d.id) : []
                return `
                  <tr>
                    <td>
                      <b>${h(d.nombre)}</b> <span class="tag">${d.tipo === 'empresa' ? 'Empresa' : 'Particular'}</span>
                      ${d.contacto ? `<div class="mut">Atención: ${h(d.contacto)}</div>` : ''}
                      ${d.notas ? `<div class="mut">${h(d.notas)}</div>` : ''}
                    </td>
                    <td style="white-space:nowrap">${d.telefono ? `<a href="tel:${h(d.telefono)}">${h(d.telefono)}</a>` : '<span class="mut">—</span>'}</td>
                    <td>${h([d.direccion, [d.cp, d.poblacion].filter(Boolean).join(' ')].filter(Boolean).join(', ') || '—')}</td>
                    <td><b>${st.n}</b>${st.ultima ? `<div class="mut">Último: ${h(fmtFecha(st.ultima))}</div>` : ''}</td>
                    <td class="acc">
                      <button type="button" class="btn sm" data-dest-alb="${h(d.id)}">+ Albarán</button>
                      <button type="button" class="btn sm sec" data-dest-hist="${h(d.id)}">${histAbierto ? 'Ocultar' : 'Historial'}</button>
                      <button type="button" class="btn sm sec" data-dest-edit="${h(d.id)}">Editar</button>
                      ${puedeBorrarDest() ? `<button type="button" class="btn sm sec ko" data-dest-del="${h(d.id)}">Borrar</button>` : ''}
                    </td>
                  </tr>
                  ${histAbierto ? `
                    <tr class="det">
                      <td colspan="5">
                        ${albsDest.length === 0 ? '<span class="mut">Este destinatario todavía no tiene albaranes de regalo registrados.</span>' : `
                          <b>Regalos recibidos por ${h(d.nombre)}:</b>
                          <table style="margin-top:6px">
                            <thead><tr><th>Número</th><th>Fecha</th><th>Enviado por</th><th>Artículos</th><th></th></tr></thead>
                            <tbody>
                              ${albsDest.map((a) => {
                                const ls = Array.isArray(a.lineas) ? a.lineas : []
                                return `<tr class="${a.estado === 'anulado' ? 'baja' : ''}">
                                  <td><b>${h(a.numero)}</b></td>
                                  <td>${h(fmtFecha(a.fecha))}</td>
                                  <td>${h(a.remitente_nombre)}</td>
                                  <td>${h(ls.map((l) => `${l.cantidad}× ${l.nombre}`).join(', ') || '—')}</td>
                                  <td><button type="button" class="btn sm" data-alb-print="${h(a.id)}">Imprimir</button></td>
                                </tr>`
                              }).join('')}
                            </tbody>
                          </table>`}
                      </td>
                    </tr>` : ''}`
              }).join('')}
            </tbody>
          </table>
        </div>`}`
  }

  function renderFormDestinatario(d) {
    return `
      <form id="reg-form-dest" class="card" style="margin-top:10px;border-color:var(--vino)">
        <h3 style="margin:0 0 10px">${d.id ? 'Editar destinatario' : 'Nuevo destinatario'}</h3>
        <div class="reg-grid-3">
          <label>Tipo
            <select id="rd-tipo">
              <option value="particular" ${d.tipo === 'particular' ? 'selected' : ''}>Particular</option>
              <option value="empresa" ${d.tipo === 'empresa' ? 'selected' : ''}>Empresa</option>
            </select>
          </label>
          <label>Nombre / Empresa *
            <input id="rd-nom" type="text" required value="${h(d.nombre || '')}" />
          </label>
          <label>Persona de contacto
            <input id="rd-con" type="text" value="${h(d.contacto || '')}" placeholder="Opcional" />
          </label>
        </div>
        <div class="reg-grid-3" style="margin-top:8px">
          <label>Teléfono
            <input id="rd-tel" type="text" value="${h(d.telefono || '')}" />
          </label>
          <label>Dirección
            <input id="rd-dir" type="text" value="${h(d.direccion || '')}" />
          </label>
          <div class="reg-grid-2">
            <label>C.P.<input id="rd-cp" type="text" value="${h(d.cp || '')}" /></label>
            <label>Población<input id="rd-pob" type="text" value="${h(d.poblacion || '')}" /></label>
          </div>
        </div>
        <label style="display:block;margin-top:8px">Notas habituales de entrega / preferencias
          <textarea id="rd-notas" rows="2">${h(d.notas || '')}</textarea>
        </label>
        <div class="acc" style="margin-top:10px">
          <button type="submit" class="btn">Guardar destinatario</button>
          <button type="button" class="btn sec" id="rd-cancelar">Cancelar</button>
        </div>
      </form>`
  }

  function parsearFilasPegadas(texto) {
    const src = String(texto || '')
    const esSep = (ch) => ch === '\t' || ch === ';' || ch === '|'
    const splitConSep = (linea, sep) => {
      const fila = []
      let celda = ''
      let enComillas = false
      for (let i = 0; i < linea.length; i++) {
        const ch = linea[i]
        if (enComillas) {
          if (ch === '"') {
            if (linea[i + 1] === '"') { celda += '"'; i++ }
            else enComillas = false
          } else if (ch === '\r') {
            if (linea[i + 1] === '\n') i++
            celda += ' '
          } else if (ch === '\n') {
            celda += ' '
          } else {
            celda += ch
          }
        } else if (ch === '"' && !celda.trim()) {
          enComillas = true
        } else if (sep && ch === sep) {
          fila.push(celda.replace(/\s+/g, ' ').trim())
          celda = ''
        } else {
          celda += ch
        }
      }
      fila.push(celda.replace(/\s+/g, ' ').trim())
      while (fila.length > 1 && !fila[fila.length - 1]) fila.pop()
      return fila
    }
    const detectarSepLinea = (linea) => {
      let enComillas = false
      let inicioCelda = true
      let hasTab = false, hasSemi = false, hasPipe = false
      for (let i = 0; i < linea.length; i++) {
        const ch = linea[i]
        if (enComillas) {
          if (ch === '"') {
            if (linea[i + 1] === '"') { i++; continue }
            enComillas = false
          }
        } else if (ch === '"' && inicioCelda) {
          enComillas = true
          inicioCelda = false
        } else if (esSep(ch)) {
          if (ch === '\t') hasTab = true
          else if (ch === ';') hasSemi = true
          else if (ch === '|') hasPipe = true
          inicioCelda = true
        } else if (ch !== ' ') {
          inicioCelda = false
        }
      }
      return hasTab ? '\t' : hasSemi ? ';' : hasPipe ? '|' : null
    }

    const registros = []
    let reg = ''
    let enComillas = false
    let inicioCelda = true
    for (let i = 0; i < src.length; i++) {
      const ch = src[i]
      if (enComillas) {
        reg += ch
        if (ch === '"') {
          if (src[i + 1] === '"') { reg += '"'; i++ }
          else enComillas = false
        }
      } else if (ch === '"' && inicioCelda) {
        enComillas = true
        inicioCelda = false
        reg += ch
      } else if (ch === '\r' || ch === '\n') {
        if (ch === '\r' && src[i + 1] === '\n') i++
        if (reg.trim()) registros.push(reg)
        reg = ''
        inicioCelda = true
      } else {
        if (esSep(ch)) inicioCelda = true
        else if (ch !== ' ') inicioCelda = false
        reg += ch
      }
    }
    if (reg.trim()) registros.push(reg)

    return registros
      .map((linea) => splitConSep(linea, detectarSepLinea(linea)))
      .filter((fila) => fila.some(Boolean))
  }

  function parsearLineasDestinatarios(texto) {
    const out = []
    const filas = parsearFilasPegadas(texto)
    filas.forEach((partes, idx) => {
      const primera = norm(partes[0] || '')
      if (idx === 0 && ['nombre', 'destinatario', 'cliente', 'empresa', 'razon social'].includes(primera)) return
      if (!partes[0]) return
      let nombre = partes[0]
      let telefono = ''
      let direccion = ''
      let cp = ''
      let poblacion = ''
      let contacto = ''
      if (partes.length === 2) {
        if (/^[+\d\s()./-]+$/.test(partes[1]) && partes[1].replace(/\D/g, '').length >= 6) telefono = partes[1]
        else direccion = partes[1]
      } else if (partes.length >= 3) {
        telefono = partes[1] || ''
        direccion = partes[2] || ''
        cp = partes[3] || ''
        poblacion = partes[4] || ''
        contacto = partes[5] || ''
      }
      out.push({
        destinatario_id: null,
        tipo: 'particular',
        nombre,
        contacto,
        telefono,
        direccion,
        cp,
        poblacion,
        observaciones: '',
      })
    })
    return out
  }

  function renderFormLote() {
    if (!ST.lote) ST.lote = nuevoLote()
    const l = ST.lote
    const nDest = l.destinatarios.length
    const hRem = historialRemitente(l.remitente_cod, l.remitente_nombre)
    return `
      <form id="reg-form-lote" class="reg-form">
        <div class="card reg-doc-card">
          <div class="reg-paso-cab">
            <h3>Cargar artículos desde albarán o factura de Sage 50</h3>
            <span class="tag">Rellena remitente y artículos al instante</span>
          </div>
          <div class="reg-inline">
            <input id="rl-doc-q" type="search" autocomplete="off" placeholder="Escribe nº de albarán, factura o cliente de Sage 50..." />
            <button type="button" class="btn sm sec" id="rl-doc-ver">${l.remitente_cod ? 'Ver últimos de este cliente' : 'Ver recientes'}</button>
          </div>
          <div id="rl-doc-res" class="reg-sug"></div>
        </div>

        <div class="card">
          <h2>Envío múltiple (lote)</h2>
          <p class="mut" style="margin:0 0 10px">Un solo remitente y la misma composición de caja/artículos para varios destinatarios (hasta 200). Crea un albarán correlativo por dirección y guarda los destinatarios nuevos automáticamente.</p>
          <div class="reg-grid-2">
            <div>
              <label>Buscar cliente en Sage 50 (remitente)
                <input id="rl-rem-q" type="search" autocomplete="off" placeholder="Escribe nombre o código de cliente..." />
              </label>
              <div id="rl-rem-sug" class="sug reg-sug"></div>
            </div>
            <div>
              <label>Fecha de los albaranes
                <input id="rl-fecha" type="date" value="${h(l.fecha)}" required />
              </label>
            </div>
          </div>
          <div class="reg-grid-3" style="margin-top:8px">
            <label>Nombre del remitente *
              <input id="rl-rem-nom" type="text" value="${h(l.remitente_nombre)}" required placeholder="Empresa o particular que compra el regalo" />
            </label>
            <label>Teléfono remitente
              <input id="rl-rem-tel" type="text" value="${h(l.remitente_telefono)}" placeholder="Opcional" />
            </label>
            <label>Ref. albarán / factura Sage (común)
              <input id="rl-ref" type="text" value="${h(l.ref_venta)}" placeholder="Ej. FAC 2609308 (opcional)" />
            </label>
          </div>
          ${l.remitente_cod ? `<div class="mut" style="margin-top:6px">Cliente Sage vinculado: <b>${h(l.remitente_cod)}</b> <button type="button" class="btn sm sec" id="rl-rem-limpiar" style="margin-left:6px">Desvincular</button></div>` : ''}
          ${hRem ? `
            <div class="reg-hist-box">
              <div class="reg-hist-top">
                <span><b>Historial de este remitente:</b> ${hRem.total} regalo${hRem.total === 1 ? '' : 's'} anteriores · ${hRem.destinatarios.length} destinatario${hRem.destinatarios.length === 1 ? '' : 's'}</span>
                <div class="acc" style="margin-top:0">
                  ${hRem.destinatarios.length ? `<button type="button" class="btn sm" id="rl-rem-cargar-dest">Cargar sus ${hRem.destinatarios.length} destinatarios habituales</button>` : ''}
                  ${(hRem.ultimaDedicatoria || hRem.ultimaObs) ? '<button type="button" class="btn sm sec" id="rl-rem-usar-texto">Usar última dedicatoria / obs.</button>' : ''}
                  ${(!l.lineas.length && Array.isArray(hRem.ultimo?.lineas) && hRem.ultimo.lineas.length) ? '<button type="button" class="btn sm sec" id="rl-rem-repetir-art">Repetir últimos artículos</button>' : ''}
                </div>
              </div>
            </div>` : ''}
        </div>

        <div class="card" style="margin-top:10px">
          <div class="reg-paso-cab">
            <h2 style="margin:0">2. Contenido de cada caja / regalo (sin tocar stock en Sage 50)</h2>
            ${l.lineas.some((x) => Number(x.cantidad) > 1) ? '<button type="button" class="btn sm sec" id="rl-lineas-a-uno">Poner 1 ud. a todo</button>' : ''}
          </div>
          <div class="reg-grid-2">
            <div>
              <label>Añadir vino, estuche o artículo de Sage 50
                <input id="rl-art-q" type="search" autocomplete="off" placeholder="Buscar por nombre, bodega, código o EAN..." />
              </label>
              <div id="rl-art-sug" class="sug reg-sug"></div>
            </div>
            <div>
              <label>O añadir artículo / estuche manual
                <div class="reg-inline">
                  <input id="rl-art-libre" type="text" placeholder="Ej. Caja italiana 3 botellas" />
                  <button type="button" class="btn sec" id="rl-art-libre-add">+ Añadir</button>
                </div>
              </label>
            </div>
          </div>

          ${l.lineas.length ? `
            <div class="tabla" style="margin-top:10px">
              <table>
                <thead><tr><th style="width:105px">Uds.</th><th>Artículo (en cada caja)</th><th>Detalle opcional</th><th style="width:60px"></th></tr></thead>
                <tbody>
                  ${l.lineas.map((it, idx) => `
                    <tr>
                      <td>
                        <input type="number" min="1" step="1" class="rl-lin-cant" data-idx="${idx}" value="${h(it.cantidad)}" />
                        ${it.doc_unidades ? `<div class="mut">doc: ${h(it.doc_unidades)} uds.</div>` : ''}
                      </td>
                      <td><b>${h(it.nombre)}</b>${it.cod ? `<div class="mut">Cód. ${h(it.cod)}</div>` : ''}</td>
                      <td><input type="text" class="rl-lin-nota" data-idx="${idx}" value="${h(it.nota || '')}" placeholder="Ej. Estuche madera, envuelto..." /></td>
                      <td><button type="button" class="btn sm pel rl-lin-del" data-idx="${idx}" title="Quitar">✕</button></td>
                    </tr>`).join('')}
                </tbody>
              </table>
            </div>` : '<p class="mut" style="margin:10px 0 0">Carga un albarán/factura de Sage 50 arriba o añade los artículos que lleva cada caja (por ejemplo 1 caja italiana + los 3 vinos).</p>'}

          <div class="reg-grid-2" style="margin-top:12px">
            <label>Dedicatoria común (sale en todos los albaranes)
              <textarea id="rl-dedic" rows="2" maxlength="1000" placeholder="Ej. Felices Fiestas de parte de todo el equipo...">${h(l.dedicatoria)}</textarea>
            </label>
            <label>Observaciones de entrega comunes (opcional)
              <textarea id="rl-obs" rows="2" maxlength="1000" placeholder="Ej. Entregar antes del viernes...">${h(l.observaciones)}</textarea>
            </label>
          </div>
        </div>

        <div class="card" style="margin-top:10px">
          <h2>3. Destinatarios del lote (${nDest})</h2>
          <div class="reg-grid-2">
            <div>
              <label>Añadir destinatario ya guardado
                <input id="rl-dest-q" type="search" autocomplete="off" placeholder="Buscar en tu base de destinatarios..." />
              </label>
              <div id="rl-dest-sug" class="sug reg-sug"></div>
            </div>
            <div>
              <label>Pegar lista desde Excel o texto (una línea por destinatario)
                <textarea id="rl-pegar" rows="3" placeholder="Pega columnas de Excel o usa ; entre datos:&#10;Nombre ; Teléfono ; Dirección ; CP ; Población ; Contacto">${h(l.textoPegado || '')}</textarea>
              </label>
              <div class="acc" style="margin-top:6px">
                <button type="button" class="btn sm" id="rl-pegar-add">Añadir lista pegada</button>
                <button type="button" class="btn sm sec" id="rl-fila-add">+ Añadir fila vacía</button>
                ${nDest ? '<button type="button" class="btn sm sec" id="rl-dest-vaciar">Vaciar lista</button>' : ''}
              </div>
            </div>
          </div>

          ${nDest ? `
            <div class="tabla reg-lote-tbl" style="margin-top:10px">
              <table>
                <thead>
                  <tr>
                    <th style="width:34px">#</th>
                    <th style="width:98px">Tipo</th>
                    <th>Nombre *</th>
                    <th style="width:115px">Teléfono</th>
                    <th>Dirección</th>
                    <th style="width:74px">C.P.</th>
                    <th style="width:115px">Población</th>
                    <th style="width:115px">Contacto</th>
                    <th style="width:40px"></th>
                  </tr>
                </thead>
                <tbody>
                  ${l.destinatarios.map((d, idx) => `
                    <tr>
                      <td class="mut">${idx + 1}</td>
                      <td>
                        <select class="rl-d-tipo" data-idx="${idx}" ${d.destinatario_id ? 'disabled' : ''}>
                          <option value="particular" ${d.tipo === 'particular' ? 'selected' : ''}>Particular</option>
                          <option value="empresa" ${d.tipo === 'empresa' ? 'selected' : ''}>Empresa</option>
                        </select>
                      </td>
                      <td><input type="text" class="rl-d-nom" data-idx="${idx}" value="${h(d.nombre)}" placeholder="Nombre *" /></td>
                      <td><input type="text" class="rl-d-tel" data-idx="${idx}" value="${h(d.telefono || '')}" placeholder="Teléfono" /></td>
                      <td><input type="text" class="rl-d-dir" data-idx="${idx}" value="${h(d.direccion || '')}" placeholder="Dirección" /></td>
                      <td><input type="text" class="rl-d-cp" data-idx="${idx}" value="${h(d.cp || '')}" placeholder="CP" /></td>
                      <td><input type="text" class="rl-d-pob" data-idx="${idx}" value="${h(d.poblacion || '')}" placeholder="Población" /></td>
                      <td><input type="text" class="rl-d-con" data-idx="${idx}" value="${h(d.contacto || '')}" placeholder="Contacto" /></td>
                      <td><button type="button" class="btn sm pel rl-d-del" data-idx="${idx}" title="Quitar">✕</button></td>
                    </tr>`).join('')}
                </tbody>
              </table>
            </div>` : '<p class="mut" style="margin:10px 0 0">Aún no has añadido destinatarios. Pega tus filas desde Excel, busca guardados o pulsa «+ Añadir fila vacía».</p>'}

          <div class="acc" style="margin-top:14px">
            <button type="submit" class="btn" id="rl-guardar-print" ${ST.guardandoLote ? 'disabled' : ''}>${ST.guardandoLote ? 'Generando lote…' : `Generar e imprimir ${nDest || ''} albaranes`}</button>
            <button type="button" class="btn sec" id="rl-guardar-solo" ${ST.guardandoLote ? 'disabled' : ''}>Solo generar lote</button>
            <button type="button" class="btn sec" id="rl-cancelar" ${ST.guardandoLote ? 'disabled' : ''}>Cancelar</button>
          </div>
        </div>
      </form>`
  }

  function renderModalFirma() {
    if (!ST.firmarAlbId) return ''
    const a = ST.albaranes.find((x) => x.id === ST.firmarAlbId)
    if (!a) return ''
    const ls = Array.isArray(a.lineas) ? a.lineas : []
    const resumen = ls.map((l) => `${l.cantidad}× ${l.nombre}`).join(', ')
    const puedeElegirRep = ['gerente', 'oficina'].includes(Nube.perfil?.rol)
    return `
      <div class="reg-modal-bg" id="rfir-bg">
        <form class="reg-modal" id="rfir-form">
          <h2>Entregar y firmar · ${h(a.numero)}</h2>
          <div class="mut" style="margin-bottom:10px">
            <b>${h(a.destinatario_nombre)}</b>${a.destinatario_direccion ? ' · ' + h(a.destinatario_direccion) : ''}${a.destinatario_poblacion ? ' (' + h(a.destinatario_poblacion) + ')' : ''}
            ${resumen ? `<br />Artículos: ${h(resumen)}` : ''}
          </div>
          <label>Nombre de quien recibe *
            <input id="rfir-nom" type="text" required maxlength="120" placeholder="Nombre y apellidos de quien recoge el regalo" />
          </label>
          <label style="margin-top:8px;display:block">DNI / NIF *
            <input id="rfir-dni" type="text" required maxlength="30" placeholder="Ej. 12345678A" />
          </label>
          ${puedeElegirRep ? `
            <label style="margin-top:8px;display:block">Repartidor / entregado por
              <input id="rfir-rep" type="text" maxlength="120" value="${h(Nube.perfil?.nombre || '')}" placeholder="Quién realizó la entrega" />
            </label>` : `<div class="mut" style="margin-top:8px">Repartidor: <b>${h(Nube.perfil?.nombre || '')}</b></div>`}
          <div class="reg-canvas-wrap">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px">
              <label style="margin:0">Firma del receptor *</label>
              <button type="button" class="btn sm sec" id="rfir-limpiar">Borrar firma</button>
            </div>
            <canvas id="rfir-canvas" class="reg-canvas" width="480" height="190"></canvas>
            <div class="mut" style="font-size:12px;margin-top:4px">Firma con el dedo en el móvil o con el ratón. Una vez firmado, el albarán queda bloqueado.</div>
          </div>
          <div class="acc" style="margin-top:12px">
            <button type="submit" class="btn" id="rfir-ok" ${ST.guardandoFirma ? 'disabled' : ''}>${ST.guardandoFirma ? 'Guardando firma…' : 'Confirmar entrega y firma'}</button>
            <button type="button" class="btn sec" id="rfir-cancel" ${ST.guardandoFirma ? 'disabled' : ''}>Cancelar</button>
          </div>
        </form>
      </div>`
  }

  function enlazarModalFirma() {
    if (!ST.firmarAlbId) return
    const canvas = $('#rfir-canvas')
    const form = $('#rfir-form')
    if (!canvas || !form) return
    const ctx = canvas.getContext('2d')
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    ctx.strokeStyle = '#111111'
    ctx.lineWidth = 2.6
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'

    let dibujando = false
    let trazoLen = 0
    let ultimoP = null
    const pos = (e) => {
      const r = canvas.getBoundingClientRect()
      return {
        x: (e.clientX - r.left) * (canvas.width / r.width),
        y: (e.clientY - r.top) * (canvas.height / r.height),
      }
    }
    canvas.onpointerdown = (e) => {
      e.preventDefault()
      canvas.setPointerCapture(e.pointerId)
      dibujando = true
      const p = pos(e)
      ultimoP = p
      ctx.beginPath()
      ctx.moveTo(p.x, p.y)
      ctx.lineTo(p.x + 0.1, p.y + 0.1)
      ctx.stroke()
    }
    canvas.onpointermove = (e) => {
      if (!dibujando) return
      e.preventDefault()
      const p = pos(e)
      if (ultimoP) trazoLen += Math.hypot(p.x - ultimoP.x, p.y - ultimoP.y)
      ultimoP = p
      ctx.lineTo(p.x, p.y)
      ctx.stroke()
    }
    const soltar = () => { dibujando = false; ultimoP = null }
    canvas.onpointerup = soltar
    canvas.onpointercancel = soltar

    const bLim = $('#rfir-limpiar')
    if (bLim) {
      bLim.onclick = () => {
        ctx.fillStyle = '#ffffff'
        ctx.fillRect(0, 0, canvas.width, canvas.height)
        trazoLen = 0
        ultimoP = null
      }
    }
    const cerrar = () => {
      if (ST.guardandoFirma) return
      ST.firmarAlbId = null
      pintar()
    }
    const bCan = $('#rfir-cancel'); if (bCan) bCan.onclick = cerrar
    const bg = $('#rfir-bg'); if (bg) bg.onclick = (e) => { if (e.target === bg) cerrar() }

    form.onsubmit = async (e) => {
      e.preventDefault()
      if (ST.guardandoFirma) return
      const nombre = $('#rfir-nom')?.value.trim() || ''
      const dni = $('#rfir-dni')?.value.trim() || ''
      const rep = $('#rfir-rep')?.value.trim() || null
      if (!nombre) { toast('Escribe el nombre de quien recibe'); $('#rfir-nom')?.focus(); return }
      if (!dni) { toast('Escribe el DNI / NIF de quien recibe'); $('#rfir-dni')?.focus(); return }
      if (trazoLen < 25) { toast('Pide al receptor que trace su firma en el recuadro'); return }

      const albActual = ST.albaranes.find((x) => x.id === ST.firmarAlbId)
      const firma = canvas.toDataURL('image/png')
      ST.guardandoFirma = true
      const bOk = $('#rfir-ok'); if (bOk) { bOk.disabled = true; bOk.textContent = 'Guardando firma…' }
      try {
        const alb = await Nube.api('rpc/tn_firmar_albaran_regalo', 'POST', {
          p_id: ST.firmarAlbId,
          p_nombre: nombre,
          p_dni: dni,
          p_firma: firma,
          p_repartidor: rep,
          p_actualizado: albActual?.actualizado || null,
        })
        if (alb?.id) {
          const i = ST.albaranes.findIndex((x) => x.id === alb.id)
          if (i >= 0) ST.albaranes[i] = alb
          ST.detAlbId = alb.id
        }
        ST.firmarAlbId = null
        ST.guardandoFirma = false
        toast(`Albarán ${alb?.numero || ''} firmado y entregado`)
        pintar()
      } catch (err) {
        ST.guardandoFirma = false
        if (String(err.message || '').includes('cambió desde oficina')) {
          await cargarDatos().catch(() => {})
          pintar()
          toast(err.message)
          return
        }
        if (bOk) { bOk.disabled = false; bOk.textContent = 'Confirmar entrega y firma' }
        toast('No se pudo guardar la firma: ' + err.message)
      }
    }
  }

  function pintar() {
    const main = $('#main')
    if (!puede()) {
      main.innerHTML = '<h1>Albaranes de regalo</h1><div class="card"><p>Este apartado es solo para <b>gerente, oficina, dependienta y repartidor</b>.</p><a class="btn" href="#/">Volver al inicio</a></div>'
      return
    }
    if (!puedeGestionar() && ST.tab !== 'albaranes') ST.tab = 'albaranes'
    main.innerHTML = `
      <div class="reg-cab">
        <div>
          <h1>Albaranes de regalo</h1>
          <div class="mut">${esRepartidor() ? 'Entregas de regalo pendientes y recogida de firma en el móvil' : 'Albaranes de envío sin tocar stock en Sage 50 y base de datos de destinatarios'}</div>
        </div>
      </div>
      ${renderTabs()}
      <div id="reg-body">
        ${ST.tab === 'albaranes' ? renderAlbaranes() : ST.tab === 'nuevo' ? renderFormAlbaran() : ST.tab === 'lote' ? renderFormLote() : renderDestinatarios()}
      </div>
      ${renderModalFirma()}`
    enlazarEventos()
    enlazarModalFirma()
  }

  function leerFormActual() {
    const f = ST.form
    if (!f || !$('#reg-form-alb')) return
    f.remitente_nombre = $('#rf-rem-nom')?.value.trim() || ''
    f.remitente_telefono = $('#rf-rem-tel')?.value.trim() || ''
    f.fecha = $('#rf-fecha')?.value || hoy()
    f.ref_venta = $('#rf-ref')?.value.trim() || ''
    f.destinatario_tipo = $('#rf-dest-tipo')?.value || 'particular'
    f.destinatario_nombre = $('#rf-dest-nom')?.value.trim() || ''
    f.destinatario_contacto = $('#rf-dest-con')?.value.trim() || ''
    f.destinatario_telefono = $('#rf-dest-tel')?.value.trim() || ''
    f.destinatario_direccion = $('#rf-dest-dir')?.value.trim() || ''
    f.destinatario_cp = $('#rf-dest-cp')?.value.trim() || ''
    f.destinatario_poblacion = $('#rf-dest-pob')?.value.trim() || ''
    if ($('#rf-dest-upd')) f.actualizar_ficha_dest = $('#rf-dest-upd').checked
    f.dedicatoria = $('#rf-dedic')?.value.trim() || ''
    f.observaciones = $('#rf-obs')?.value.trim() || ''
  }

  function leerLoteActual() {
    const l = ST.lote
    if (!l || !$('#reg-form-lote')) return
    l.remitente_nombre = $('#rl-rem-nom')?.value.trim() || ''
    l.remitente_telefono = $('#rl-rem-tel')?.value.trim() || ''
    l.fecha = $('#rl-fecha')?.value || ''
    l.ref_venta = $('#rl-ref')?.value.trim() || ''
    l.dedicatoria = $('#rl-dedic')?.value.trim() || ''
    l.observaciones = $('#rl-obs')?.value.trim() || ''
    if ($('#rl-pegar')) l.textoPegado = $('#rl-pegar').value
  }

  function enlazarEventos() {
    $$('.reg-tab').forEach((b) => {
      b.onclick = () => {
        if (ST.tab === 'nuevo') leerFormActual()
        if (ST.tab === 'lote') leerLoteActual()
        const next = b.dataset.tab
        if (next === 'nuevo' && !ST.form) ST.form = nuevoBorrador()
        if (next === 'lote' && !ST.lote) ST.lote = nuevoLote()
        ST.tab = next
        pintar()
      }
    })

    if (ST.tab === 'albaranes') enlazarAlbaranes()
    else if (ST.tab === 'nuevo') enlazarFormAlbaran()
    else if (ST.tab === 'lote') enlazarFormLote()
    else enlazarDestinatarios()
  }

  function enlazarAlbaranes() {
    const q = $('#reg-q-alb')
    if (q) {
      q.oninput = () => {
        ST.qAlb = q.value
        const pos = q.selectionStart
        pintar()
        const q2 = $('#reg-q-alb'); if (q2) { q2.focus(); q2.setSelectionRange(pos, pos) }
      }
    }
    const est = $('#reg-est-alb'); if (est) est.onchange = () => { ST.estadoAlb = est.value; pintar() }
    const ano = $('#reg-ano-alb'); if (ano) ano.onchange = () => { ST.anoAlb = ano.value; pintar() }
    const bn = $('#reg-btn-nuevo'); if (bn) bn.onclick = () => { ST.form = nuevoBorrador(); ST.tab = 'nuevo'; pintar() }
    const bl = $('#reg-btn-lote'); if (bl) bl.onclick = () => { if (!ST.lote) ST.lote = nuevoLote(); ST.tab = 'lote'; pintar() }
    const bCsv = $('#reg-btn-csv'); if (bCsv) bCsv.onclick = () => exportarExcel(filtrarAlbaranes())

    const bPrintLote = $('#reg-print-ultimo-lote')
    if (bPrintLote) {
      bPrintLote.onclick = () => {
        const albs = (ST.ultimoLote || []).map((id) => ST.albaranes.find((a) => a.id === id)).filter(Boolean)
        if (albs.length) imprimirAlbaranes(albs)
      }
    }
    const bCerrarBanner = $('#reg-cerrar-banner')
    if (bCerrarBanner) bCerrarBanner.onclick = () => { ST.ultimoLote = null; pintar() }

    const bPrintSel = $('#reg-btn-print-sel')
    if (bPrintSel) {
      bPrintSel.onclick = () => {
        const albs = filtrarAlbaranes().filter((a) => ST.selAlb.has(a.id))
        if (albs.length) imprimirAlbaranes(albs)
      }
    }

    const selAll = $('#reg-sel-all')
    if (selAll) {
      selAll.onchange = () => {
        const visibles = filtrarAlbaranes()
        if (selAll.checked) visibles.forEach((a) => ST.selAlb.add(a.id))
        else visibles.forEach((a) => ST.selAlb.delete(a.id))
        pintar()
      }
    }
    $$('.reg-sel-one').forEach((chk) => {
      chk.onchange = () => {
        const id = chk.dataset.id
        if (chk.checked) ST.selAlb.add(id)
        else ST.selAlb.delete(id)
        pintar()
      }
    })

    $$('[data-alb-ver]').forEach((tr) => {
      tr.onclick = (e) => {
        if (e.target.closest('button,a,input')) return
        const id = tr.dataset.albVer
        ST.detAlbId = ST.detAlbId === id ? null : id
        pintar()
      }
    })
    $$('[data-alb-firmar]').forEach((b) => {
      b.onclick = (e) => {
        e.stopPropagation()
        ST.firmarAlbId = b.dataset.albFirmar
        pintar()
      }
    })
    $$('[data-alb-print]').forEach((b) => {
      b.onclick = (e) => {
        e.stopPropagation()
        const alb = ST.albaranes.find((x) => x.id === b.dataset.albPrint)
        if (alb) imprimirAlbaran(alb)
      }
    })
    $$('[data-alb-ent]').forEach((b) => {
      b.onclick = async (e) => {
        e.stopPropagation()
        await cambiarEstadoAlbaran(b.dataset.albEnt, 'entregado')
      }
    })
    $$('[data-alb-pend]').forEach((b) => {
      b.onclick = async (e) => {
        e.stopPropagation()
        await cambiarEstadoAlbaran(b.dataset.albPend, 'pendiente')
      }
    })
    $$('[data-alb-edit]').forEach((b) => {
      b.onclick = () => {
        const a = ST.albaranes.find((x) => x.id === b.dataset.albEdit)
        if (!a) return
        ST.form = nuevoBorrador({
          ...a,
          lineas: (Array.isArray(a.lineas) ? a.lineas : []).map((l) => ({ ...l })),
          actualizar_ficha_dest: false,
        })
        ST.tab = 'nuevo'
        pintar()
      }
    })
    $$('[data-alb-rep]').forEach((b) => {
      b.onclick = () => {
        const a = ST.albaranes.find((x) => x.id === b.dataset.albRep)
        if (!a) return
        ST.form = nuevoBorrador({
          remitente_cod: a.remitente_cod || '',
          remitente_nombre: a.remitente_nombre || '',
          remitente_telefono: a.remitente_telefono || '',
          destinatario_id: a.destinatario_id || null,
          destinatario_tipo: a.destinatario_tipo || 'particular',
          destinatario_nombre: a.destinatario_nombre || '',
          destinatario_contacto: a.destinatario_contacto || '',
          destinatario_telefono: a.destinatario_telefono || '',
          destinatario_direccion: a.destinatario_direccion || '',
          destinatario_cp: a.destinatario_cp || '',
          destinatario_poblacion: a.destinatario_poblacion || '',
          lineas: (Array.isArray(a.lineas) ? a.lineas : []).map((l) => ({ ...l })),
          dedicatoria: a.dedicatoria || '',
          observaciones: a.observaciones || '',
          actualizar_ficha_dest: false,
        })
        ST.tab = 'nuevo'
        toast('Datos copiados en un nuevo albarán')
        pintar()
      }
    })
    $$('[data-alb-anu]').forEach((b) => {
      b.onclick = async () => {
        const a = ST.albaranes.find((x) => x.id === b.dataset.albAnu)
        if (!a) return
        const motivo = window.prompt(`¿Seguro que deseas anular el albarán ${a.numero}?\nEscribe el motivo (opcional):`, '')
        if (motivo === null) return
        try {
          await Nube.api('tn_albaranes_regalo?id=eq.' + encodeURIComponent(a.id), 'PATCH', {
            estado: 'anulado',
            anulado_motivo: motivo.trim().slice(0, 300),
          })
          a.estado = 'anulado'
          a.anulado_motivo = motivo.trim().slice(0, 300)
          toast(`Albarán ${a.numero} anulado`)
          pintar()
        } catch (err) {
          toast('No se pudo anular: ' + err.message)
        }
      }
    })
  }

  async function cambiarEstadoAlbaran(id, estado) {
    try {
      const rows = await Nube.apiRep('tn_albaranes_regalo?id=eq.' + encodeURIComponent(id) + '&estado=neq.anulado', 'PATCH', { estado })
      if (!rows || !rows.length) {
        await cargarDatos()
        toast('Este albarán ya estaba anulado y no se puede cambiar')
        pintar()
        return
      }
      const idx = ST.albaranes.findIndex((x) => x.id === id)
      if (idx >= 0) ST.albaranes[idx] = rows[0]
      toast(estado === 'entregado' ? 'Marcado como entregado' : 'Marcado como pendiente')
      pintar()
    } catch (err) {
      toast('Error al actualizar estado: ' + err.message)
    }
  }

  function enlazarBuscadorDocsSage(qEl, btnVer, resEl, getClienteCod, onSeleccionar) {
    if (!qEl || !resEl) return
    let tDoc = null
    const ejecutar = async (forzarLista = false) => {
      const v = qEl.value.trim()
      if (!forzarLista && v.length < 2) { resEl.innerHTML = ''; return }
      resEl.innerHTML = '<div class="mut" style="padding:6px">Buscando en Sage 50…</div>'
      try {
        const docs = await buscarDocsSage(forzarLista && !v ? getClienteCod() : '', v)
        resEl.innerHTML = renderListaDocsSage(docs)
        $$('.reg-doc-opt', resEl).forEach((btn) => {
          btn.onclick = async () => {
            btn.disabled = true
            try {
              const doc = await cargarLineasDocSage(btn.dataset.tipo, btn.dataset.clave)
              onSeleccionar(doc)
            } catch (err) {
              toast(err.message || 'No se pudo cargar ese documento')
              btn.disabled = false
            }
          }
        })
      } catch (err) {
        resEl.innerHTML = `<div class="mut ko" style="padding:6px">${h(err.message || 'No se pudo consultar Sage 50')}</div>`
      }
    }
    qEl.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); ejecutar(true) } }
    qEl.oninput = () => { clearTimeout(tDoc); tDoc = setTimeout(() => ejecutar(false), 240) }
    if (btnVer) btnVer.onclick = () => ejecutar(true)
  }

  function enlazarFormAlbaran() {
    const f = ST.form
    let tCli = null, tArt = null

    enlazarBuscadorDocsSage($('#rf-doc-q'), $('#rf-doc-ver'), $('#rf-doc-res'), () => f.remitente_cod, (doc) => {
      leerFormActual()
      if (aplicarDocSage(f, doc)) {
        toast(`Cargados ${f.lineas.length} artículos de ${doc.tipo === 'factura' ? 'factura' : 'albarán'} ${doc.numero}`)
        pintar()
      }
    })

    const hRem = historialRemitente(f.remitente_cod, f.remitente_nombre)
    if (hRem) {
      $$('[data-rem-dest-i]').forEach((btn) => {
        btn.onclick = () => {
          const d = hRem.destinatarios[+btn.dataset.remDestI]
          if (!d) return
          leerFormActual()
          seleccionarDestinatarioEnForm(f, d)
          pintar()
        }
      })
      const bRemTxt = $('#rf-rem-usar-texto')
      if (bRemTxt) {
        bRemTxt.onclick = () => {
          leerFormActual()
          if (hRem.ultimaDedicatoria) f.dedicatoria = hRem.ultimaDedicatoria
          if (hRem.ultimaObs) f.observaciones = hRem.ultimaObs
          toast('Dedicatoria y observaciones cargadas del historial')
          pintar()
        }
      }
    }

    const hDest = historialDestinatario(f.destinatario_id, f.destinatario_nombre, f.remitente_cod, f.remitente_nombre)
    if (hDest?.ultimo) {
      const bRepArt = $('#rf-dest-repetir-art')
      if (bRepArt) {
        bRepArt.onclick = () => {
          leerFormActual()
          const ls = Array.isArray(hDest.ultimo.lineas) ? hDest.ultimo.lineas : []
          f.lineas = ls.map((l) => ({ cod: l.cod || '', nombre: l.nombre || '', cantidad: Math.max(1, Number(l.cantidad) || 1), nota: l.nota || '' }))
          toast(`Cargados ${f.lineas.length} artículos del último regalo`)
          pintar()
        }
      }
      const bDestTxt = $('#rf-dest-usar-texto')
      if (bDestTxt) {
        bDestTxt.onclick = () => {
          leerFormActual()
          if (hDest.dedicSugerida) f.dedicatoria = hDest.dedicSugerida
          if (hDest.obsSugerida) f.observaciones = hDest.obsSugerida
          toast('Dedicatoria y observaciones cargadas del historial')
          pintar()
        }
      }
    }

    const bAUno = $('#rf-lineas-a-uno')
    if (bAUno) {
      bAUno.onclick = () => {
        leerFormActual()
        f.lineas.forEach((l) => { l.cantidad = 1 })
        toast('Todas las líneas puestas a 1 unidad')
        pintar()
      }
    }

    const cliQ = $('#rf-cli-q'), cliRes = $('#rf-cli-res')
    if (cliQ && cliRes) {
      cliQ.oninput = () => {
        clearTimeout(tCli)
        const v = cliQ.value.trim()
        if (v.length < 2) { cliRes.innerHTML = ''; return }
        tCli = setTimeout(async () => {
          try {
            const rows = await buscarClientesSage(v)
            cliRes.innerHTML = rows.length ? rows.map((c) => `
              <button type="button" class="vis-cli" data-cod="${h(c.cod)}" data-nom="${h(c.nombre)}" data-tel="${h(c.telefono || '')}">
                <b>${h(c.nombre)}</b> <span class="mut">· Cód. ${h(c.cod)}${c.poblacion ? ' · ' + h(c.poblacion) : ''}${c.telefono ? ' · ' + h(c.telefono) : ''}</span>
              </button>`).join('') : '<div class="mut" style="padding:6px">Sin coincidencias en Sage 50 (puedes escribir el nombre manualmente abajo).</div>'
            $$('.vis-cli', cliRes).forEach((btn) => {
              btn.onclick = () => {
                leerFormActual()
                f.remitente_cod = btn.dataset.cod
                f.remitente_nombre = btn.dataset.nom
                f.remitente_telefono = btn.dataset.tel
                pintar()
              }
            })
          } catch (e) {
            cliRes.innerHTML = '<div class="mut ko" style="padding:6px">No se pudo consultar Sage 50</div>'
          }
        }, 220)
      }
    }

    const clrRem = $('#rf-rem-clear')
    if (clrRem) clrRem.onclick = () => { leerFormActual(); f.remitente_cod = ''; pintar() }

    const destQ = $('#rf-dest-q'), destRes = $('#rf-dest-res')
    if (destQ && destRes) {
      destQ.oninput = () => {
        const v = norm(destQ.value).trim()
        if (v.length < 1) { destRes.innerHTML = ''; return }
        const toks = v.split(/\s+/)
        const rows = ST.destinatarios.filter((d) => {
          const b = norm([d.nombre, d.contacto, d.telefono, d.direccion, d.poblacion].join(' '))
          return toks.every((tk) => b.includes(tk))
        }).slice(0, 15)
        destRes.innerHTML = rows.length ? rows.map((d) => `
          <button type="button" class="vis-cli" data-did="${h(d.id)}">
            <b>${h(d.nombre)}</b> <span class="tag">${d.tipo === 'empresa' ? 'Empresa' : 'Particular'}</span>
            <span class="mut">${h([d.poblacion, d.telefono, d.direccion].filter(Boolean).join(' · '))}</span>
          </button>`).join('') : '<div class="mut" style="padding:6px">No está guardado todavía: rellena los datos abajo y se guardará automáticamente.</div>'
        $$('.vis-cli', destRes).forEach((btn) => {
          btn.onclick = () => {
            const d = ST.destinatarios.find((x) => x.id === btn.dataset.did)
            if (!d) return
            leerFormActual()
            seleccionarDestinatarioEnForm(f, d)
            pintar()
          }
        })
      }
    }

    const btnDestNuevo = $('#rf-dest-nuevo')
    if (btnDestNuevo) {
      btnDestNuevo.onclick = () => {
        leerFormActual()
        f.destinatario_id = null
        f.destinatario_tipo = 'particular'
        f.destinatario_nombre = ''
        f.destinatario_contacto = ''
        f.destinatario_telefono = ''
        f.destinatario_direccion = ''
        f.destinatario_cp = ''
        f.destinatario_poblacion = ''
        if (f._autoObs && f.observaciones === f._autoObs) f.observaciones = ''
        if (f._autoDedic && f.dedicatoria === f._autoDedic) f.dedicatoria = ''
        f._autoObs = ''
        f._autoDedic = ''
        pintar()
      }
    }

    enlazarSelectorCP($('#rf-dest-cp'), $('#rf-dest-pob'), (cp, pob) => {
      f.destinatario_cp = cp
      f.destinatario_poblacion = pob
    })

    const artQ = $('#rf-art-q'), artRes = $('#rf-art-res')
    if (artQ && artRes) {
      artQ.oninput = () => {
        clearTimeout(tArt)
        const v = artQ.value.trim()
        if (v.length < 2) { artRes.innerHTML = ''; return }
        tArt = setTimeout(async () => {
          try {
            const rows = await buscarArticulosSage(v)
            artRes.innerHTML = rows.length ? rows.map((a) => `
              <button type="button" class="vis-cli" data-cod="${h(a.cod)}" data-nom="${h(a.nombre)}">
                <b>${h(a.nombre)}</b> <span class="mut">· Cód. ${h(a.cod)}${a.bodega ? ' · ' + h(a.bodega) : ''}${a.denominacion ? ' · ' + h(a.denominacion) : ''}</span>
              </button>`).join('') : '<div class="mut" style="padding:6px">Sin coincidencias en Sage 50 (usa «+ Línea libre» si es un artículo especial).</div>'
            $$('.vis-cli', artRes).forEach((btn) => {
              btn.onclick = () => {
                leerFormActual()
                const existente = f.lineas.find((l) => l.cod && l.cod === btn.dataset.cod)
                if (existente) existente.cantidad = (Number(existente.cantidad) || 1) + 1
                else f.lineas.push({ cod: btn.dataset.cod, nombre: btn.dataset.nom, cantidad: 1, nota: '' })
                artQ.value = ''
                artRes.innerHTML = ''
                $('#rf-lineas').innerHTML = renderLineasForm(f.lineas)
                enlazarLineas()
              }
            })
          } catch (e) {
            artRes.innerHTML = '<div class="mut ko" style="padding:6px">No se pudo buscar en Sage 50</div>'
          }
        }, 220)
      }
    }

    const btnLibre = $('#rf-art-libre')
    if (btnLibre) {
      btnLibre.onclick = () => {
        leerFormActual()
        f.lineas.push({ cod: '', nombre: '', cantidad: 1, nota: '' })
        $('#rf-lineas').innerHTML = renderLineasForm(f.lineas)
        enlazarLineas()
        const inputs = $$('.rf-l-nom')
        if (inputs.length) inputs[inputs.length - 1].focus()
      }
    }

    enlazarLineas()

    const btnCanc = $('#rf-cancelar')
    if (btnCanc) btnCanc.onclick = () => { ST.form = null; ST.tab = 'albaranes'; pintar() }

    const formEl = $('#reg-form-alb')
    if (formEl) {
      formEl.onsubmit = async (e) => {
        e.preventDefault()
        const accion = e.submitter?.dataset?.accion || 'guardar'
        await guardarAlbaran(accion === 'imprimir')
      }
    }
  }

  function enlazarLineas() {
    const f = ST.form
    $$('.rf-l-cant').forEach((el) => { el.oninput = () => { f.lineas[+el.dataset.i].cantidad = Math.max(1, parseInt(el.value, 10) || 1) } })
    $$('.rf-l-nom').forEach((el) => { el.oninput = () => { f.lineas[+el.dataset.i].nombre = el.value } })
    $$('.rf-l-nota').forEach((el) => { el.oninput = () => { f.lineas[+el.dataset.i].nota = el.value } })
    $$('.rf-l-del').forEach((el) => {
      el.onclick = () => {
        f.lineas.splice(+el.dataset.i, 1)
        $('#rf-lineas').innerHTML = renderLineasForm(f.lineas)
        enlazarLineas()
      }
    })
  }

  async function guardarAlbaran(imprimirDespues) {
    leerFormActual()
    const f = ST.form
    if (!f.remitente_nombre) { toast('Indica quién envía el regalo'); return }
    if (!f.destinatario_nombre) { toast('Indica a quién va el regalo'); return }
    const lineasLimpias = f.lineas
      .map((l) => ({ cod: (l.cod || '').trim(), nombre: (l.nombre || '').trim(), cantidad: Math.max(1, parseInt(l.cantidad, 10) || 1), nota: (l.nota || '').trim() }))
      .filter((l) => l.nombre)
    if (!lineasLimpias.length) { toast('Añade al menos un artículo al albarán'); return }

    try {
      const payload = {
        id: f.id || null,
        fecha: f.fecha,
        remitente_cod: f.remitente_cod || null,
        remitente_nombre: f.remitente_nombre,
        remitente_telefono: f.remitente_telefono,
        destinatario_id: f.destinatario_id || null,
        actualizar_ficha_dest: !!f.actualizar_ficha_dest,
        destinatario_tipo: f.destinatario_tipo,
        destinatario_nombre: f.destinatario_nombre,
        destinatario_contacto: f.destinatario_contacto,
        destinatario_telefono: f.destinatario_telefono,
        destinatario_direccion: f.destinatario_direccion,
        destinatario_cp: f.destinatario_cp,
        destinatario_poblacion: f.destinatario_poblacion,
        lineas: lineasLimpias,
        dedicatoria: f.dedicatoria,
        observaciones: f.observaciones,
        ref_venta: f.ref_venta,
      }

      const res = await Nube.api('rpc/tn_guardar_albaran_regalo', 'POST', { p_datos: payload })
      const guardado = res?.albaran
      const destRes = res?.destinatario

      if (destRes) {
        const idxD = ST.destinatarios.findIndex((x) => x.id === destRes.id)
        if (idxD >= 0) ST.destinatarios[idxD] = destRes
        else {
          ST.destinatarios.push(destRes)
          ST.destinatarios.sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'))
        }
      }

      if (guardado) {
        const idx = ST.albaranes.findIndex((x) => x.id === guardado.id)
        if (idx >= 0) ST.albaranes[idx] = guardado
        else ST.albaranes.unshift(guardado)
      }

      ST.form = null
      ST.tab = 'albaranes'
      ST.detAlbId = guardado?.id || null
      toast(`Albarán ${guardado?.numero || ''} guardado`)
      pintar()
      if (imprimirDespues && guardado) imprimirAlbaran(guardado)
    } catch (err) {
      toast('Error al guardar: ' + err.message)
    }
  }

  function enlazarDestinatarios() {
    const q = $('#reg-q-dest')
    if (q) {
      q.oninput = () => {
        ST.qDest = q.value
        const pos = q.selectionStart
        pintar()
        const q2 = $('#reg-q-dest'); if (q2) { q2.focus(); q2.setSelectionRange(pos, pos) }
      }
    }
    const tipo = $('#reg-tipo-dest'); if (tipo) tipo.onchange = () => { ST.tipoDest = tipo.value; pintar() }
    const bn = $('#reg-btn-nuevo-dest')
    if (bn) bn.onclick = () => { ST.editDest = { tipo: 'particular', nombre: '', contacto: '', telefono: '', direccion: '', cp: '', poblacion: '', notas: '' }; pintar() }

    const formD = $('#reg-form-dest')
    if (formD) {
      enlazarSelectorCP($('#rd-cp'), $('#rd-pob'))
      const canc = $('#rd-cancelar'); if (canc) canc.onclick = () => { ST.editDest = null; pintar() }
      formD.onsubmit = async (e) => {
        e.preventDefault()
        const datos = {
          tipo: $('#rd-tipo').value,
          nombre: $('#rd-nom').value.trim(),
          contacto: $('#rd-con').value.trim(),
          telefono: $('#rd-tel').value.trim(),
          direccion: $('#rd-dir').value.trim(),
          cp: $('#rd-cp').value.trim(),
          poblacion: $('#rd-pob').value.trim(),
          notas: $('#rd-notas').value.trim(),
        }
        if (!datos.nombre) { toast('Escribe el nombre del destinatario'); return }
        try {
          if (ST.editDest.id) {
            const [upd] = await Nube.apiRep('tn_destinatarios?id=eq.' + encodeURIComponent(ST.editDest.id), 'PATCH', datos)
            const idx = ST.destinatarios.findIndex((x) => x.id === ST.editDest.id)
            if (idx >= 0 && upd) ST.destinatarios[idx] = upd
            toast('Destinatario actualizado')
          } else {
            const [creado] = await Nube.apiRep('tn_destinatarios', 'POST', datos)
            if (creado) {
              ST.destinatarios.push(creado)
              ST.destinatarios.sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'))
            }
            toast('Destinatario guardado')
          }
          ST.editDest = null
          pintar()
        } catch (err) {
          toast('No se pudo guardar: ' + err.message)
        }
      }
    }

    $$('[data-dest-alb]').forEach((b) => {
      b.onclick = () => {
        const d = ST.destinatarios.find((x) => x.id === b.dataset.destAlb)
        if (!d) return
        ST.form = nuevoBorrador()
        seleccionarDestinatarioEnForm(ST.form, d)
        ST.tab = 'nuevo'
        pintar()
      }
    })
    $$('[data-dest-hist]').forEach((b) => {
      b.onclick = () => {
        const id = b.dataset.destHist
        ST.histDestId = ST.histDestId === id ? null : id
        pintar()
      }
    })
    $$('[data-dest-edit]').forEach((b) => {
      b.onclick = () => {
        const d = ST.destinatarios.find((x) => x.id === b.dataset.destEdit)
        if (d) { ST.editDest = { ...d }; pintar() }
      }
    })
    $$('[data-dest-del]').forEach((b) => {
      b.onclick = async () => {
        const d = ST.destinatarios.find((x) => x.id === b.dataset.destDel)
        if (!d) return
        if (!window.confirm(`¿Borrar a «${d.nombre}» de la lista de destinatarios?\nLos albaranes ya emitidos conservarán sus datos.`)) return
        try {
          await Nube.api('tn_destinatarios?id=eq.' + encodeURIComponent(d.id), 'PATCH', { activo: false })
          ST.destinatarios = ST.destinatarios.filter((x) => x.id !== d.id)
          toast('Destinatario borrado')
          pintar()
        } catch (err) {
          toast('No se pudo borrar: ' + err.message)
        }
      }
    })
    $$('[data-alb-print]').forEach((b) => {
      b.onclick = () => {
        const alb = ST.albaranes.find((x) => x.id === b.dataset.albPrint)
        if (alb) imprimirAlbaran(alb)
      }
    })
  }

  async function abrir() {
    preparar('regalos')
    $('#titulo').textContent = 'Albaranes de regalo'
    document.title = 'Albaranes de regalo · TN Central'
    if (!puede()) { pintar(); return }
    if (!ST.cargado) {
      $('#main').innerHTML = '<h1>Albaranes de regalo</h1><div class="card"><p class="mut">Cargando albaranes y destinatarios…</p></div>'
    }
    try {
      await cargarDatos()
    } catch (err) {
      $('#main').innerHTML = `<h1>Albaranes de regalo</h1><div class="card"><p class="ko">No se pudieron cargar los datos: ${h(err.message)}</p></div>`
      return
    }
    pintar()
  }

  function enlazarFormLote() {
    const l = ST.lote
    if (!l) return

    enlazarBuscadorDocsSage($('#rl-doc-q'), $('#rl-doc-ver'), $('#rl-doc-res'), () => l.remitente_cod, (doc) => {
      leerLoteActual()
      if (aplicarDocSage(l, doc)) {
        toast(`Cargados ${l.lineas.length} artículos de ${doc.tipo === 'factura' ? 'factura' : 'albarán'} ${doc.numero}`)
        pintar()
      }
    })

    const hRem = historialRemitente(l.remitente_cod, l.remitente_nombre)
    if (hRem) {
      const bCargarDests = $('#rl-rem-cargar-dest')
      if (bCargarDests) {
        bCargarDests.onclick = () => {
          leerLoteActual()
          const yaIds = new Set(l.destinatarios.map((d) => d.destinatario_id).filter(Boolean))
          const yaSinIdNoms = new Set(l.destinatarios.filter((d) => !d.destinatario_id).map((d) => norm(d.nombre || '').trim()).filter(Boolean))
          let anadidos = 0
          let recortados = false
          for (const d of hRem.destinatarios) {
            const nomKey = norm(d.nombre || '').trim()
            if (d.destinatario_id ? (yaIds.has(d.destinatario_id) || (nomKey && yaSinIdNoms.has(nomKey))) : (nomKey && yaSinIdNoms.has(nomKey))) continue
            if (l.destinatarios.length >= 200) { recortados = true; break }
            l.destinatarios.push({
              destinatario_id: d.destinatario_id || null,
              tipo: d.tipo || 'particular',
              nombre: d.nombre || '',
              contacto: d.contacto || '',
              telefono: d.telefono || '',
              direccion: d.direccion || '',
              cp: d.cp || '',
              poblacion: d.poblacion || '',
              observaciones: '',
            })
            if (d.destinatario_id) yaIds.add(d.destinatario_id)
            else if (nomKey) yaSinIdNoms.add(nomKey)
            anadidos += 1
          }
          toast(anadidos
            ? `Añadidos ${anadidos} destinatarios habituales al lote${recortados ? ' (límite de 200 por lote)' : ''}`
            : (recortados ? 'El lote ya alcanzó el máximo de 200 destinatarios' : 'Esos destinatarios ya estaban en la lista'))
          pintar()
        }
      }
      const bRemTxt = $('#rl-rem-usar-texto')
      if (bRemTxt) {
        bRemTxt.onclick = () => {
          leerLoteActual()
          if (hRem.ultimaDedicatoria) l.dedicatoria = hRem.ultimaDedicatoria
          if (hRem.ultimaObs) l.observaciones = hRem.ultimaObs
          toast('Dedicatoria y observaciones cargadas del historial')
          pintar()
        }
      }
      const bRemArt = $('#rl-rem-repetir-art')
      if (bRemArt) {
        bRemArt.onclick = () => {
          leerLoteActual()
          const ls = Array.isArray(hRem.ultimo?.lineas) ? hRem.ultimo.lineas : []
          l.lineas = ls.map((x) => ({ cod: x.cod || '', nombre: x.nombre || '', cantidad: Math.max(1, Number(x.cantidad) || 1), nota: x.nota || '' }))
          toast(`Cargados ${l.lineas.length} artículos del último regalo`)
          pintar()
        }
      }
    }

    const bLoteUno = $('#rl-lineas-a-uno')
    if (bLoteUno) {
      bLoteUno.onclick = () => {
        leerLoteActual()
        l.lineas.forEach((x) => { x.cantidad = 1 })
        toast('Todas las líneas puestas a 1 unidad')
        pintar()
      }
    }

    let tRem = null
    const qRem = $('#rl-rem-q')
    const sugRem = $('#rl-rem-sug')
    if (qRem && sugRem) {
      qRem.oninput = () => {
        clearTimeout(tRem)
        const v = qRem.value.trim()
        if (v.length < 2) { sugRem.innerHTML = ''; return }
        tRem = setTimeout(async () => {
          try {
            const rs = await buscarClientesSage(v)
            if (!rs.length) { sugRem.innerHTML = '<div class="mut" style="padding:6px">Sin clientes en Sage 50 con ese texto</div>'; return }
            sugRem.innerHTML = rs.map((c) => `
              <button type="button" data-cod="${h(c.cod)}" data-nom="${h(c.nombre)}" data-tel="${h(c.telefono || '')}">
                <b>${h(c.nombre)}</b>
                <div class="mut">Cód. ${h(c.cod)}${c.poblacion ? ' · ' + h(c.poblacion) : ''}${c.telefono ? ' · ' + h(c.telefono) : ''}</div>
              </button>`).join('')
            sugRem.querySelectorAll('button').forEach((b) => {
              b.onclick = () => {
                leerLoteActual()
                l.remitente_cod = b.dataset.cod
                l.remitente_nombre = b.dataset.nom
                l.remitente_telefono = b.dataset.tel
                pintar()
              }
            })
          } catch (err) {
            sugRem.innerHTML = `<div class="ko" style="padding:6px">${h(err.message)}</div>`
          }
        }, 220)
      }
    }
    const bLimRem = $('#rl-rem-limpiar')
    if (bLimRem) bLimRem.onclick = () => { leerLoteActual(); l.remitente_cod = ''; pintar() }

    let tArt = null
    const qArt = $('#rl-art-q')
    const sugArt = $('#rl-art-sug')
    if (qArt && sugArt) {
      qArt.oninput = () => {
        clearTimeout(tArt)
        const v = qArt.value.trim()
        if (v.length < 2) { sugArt.innerHTML = ''; return }
        tArt = setTimeout(async () => {
          try {
            const rs = await buscarArticulosSage(v)
            if (!rs.length) { sugArt.innerHTML = '<div class="mut" style="padding:6px">Sin artículos en Sage 50 con ese texto</div>'; return }
            sugArt.innerHTML = rs.map((a) => `
              <button type="button" data-cod="${h(a.cod)}" data-nom="${h(a.nombre)}">
                <b>${h(a.nombre)}</b>
                <div class="mut">Cód. ${h(a.cod)}${a.bodega ? ' · ' + h(a.bodega) : ''}${a.denominacion ? ' · ' + h(a.denominacion) : ''}</div>
              </button>`).join('')
            sugArt.querySelectorAll('button').forEach((b) => {
              b.onclick = () => {
                leerLoteActual()
                const ex = l.lineas.find((x) => x.cod && x.cod === b.dataset.cod)
                if (ex) ex.cantidad = (Number(ex.cantidad) || 1) + 1
                else l.lineas.push({ cod: b.dataset.cod, nombre: b.dataset.nom, cantidad: 1, nota: '' })
                pintar()
                const qa2 = $('#rl-art-q'); if (qa2) qa2.focus()
              }
            })
          } catch (err) {
            sugArt.innerHTML = `<div class="ko" style="padding:6px">${h(err.message)}</div>`
          }
        }, 220)
      }
    }

    const bLibre = $('#rl-art-libre-add')
    const iLibre = $('#rl-art-libre')
    if (bLibre) {
      bLibre.onclick = () => {
        const nom = iLibre?.value.trim()
        if (!nom) return
        leerLoteActual()
        l.lineas.push({ cod: '', nombre: nom, cantidad: 1, nota: '' })
        pintar()
        const il2 = $('#rl-art-libre'); if (il2) il2.focus()
      }
    }
    if (iLibre && bLibre) {
      iLibre.onkeydown = (e) => {
        if (e.key === 'Enter') {
          e.preventDefault()
          bLibre.click()
        }
      }
    }
    ;[qRem, qArt, $('#rl-dest-q')].forEach((inp) => {
      if (inp) inp.onkeydown = (e) => { if (e.key === 'Enter') e.preventDefault() }
    })
    $$('.rl-lin-cant').forEach((inp) => {
      inp.onchange = () => {
        const i = Number(inp.dataset.idx)
        const v = Math.max(1, parseInt(inp.value, 10) || 1)
        l.lineas[i].cantidad = v
        inp.value = v
      }
    })
    $$('.rl-lin-nota').forEach((inp) => {
      inp.oninput = () => { l.lineas[Number(inp.dataset.idx)].nota = inp.value }
    })
    $$('.rl-lin-del').forEach((b) => {
      b.onclick = () => {
        leerLoteActual()
        l.lineas.splice(Number(b.dataset.idx), 1)
        pintar()
      }
    })

    const qDest = $('#rl-dest-q')
    const sugDest = $('#rl-dest-sug')
    if (qDest && sugDest) {
      qDest.oninput = () => {
        const t = norm(qDest.value)
        if (t.length < 1) { sugDest.innerHTML = ''; return }
        const rs = ST.destinatarios.filter((d) => norm([d.nombre, d.contacto, d.telefono, d.direccion, d.poblacion].join(' ')).includes(t)).slice(0, 15)
        if (!rs.length) { sugDest.innerHTML = '<div class="mut" style="padding:6px">Ningún destinatario guardado coincide</div>'; return }
        sugDest.innerHTML = rs.map((d) => `
          <button type="button" data-id="${h(d.id)}">
            <b>${h(d.nombre)}</b> <span class="tag">${d.tipo === 'empresa' ? 'Empresa' : 'Particular'}</span>
            <div class="mut">${h([d.direccion, d.cp, d.poblacion, d.telefono].filter(Boolean).join(' · '))}</div>
          </button>`).join('')
        sugDest.querySelectorAll('button').forEach((b) => {
          b.onclick = () => {
            const d = ST.destinatarios.find((x) => x.id === b.dataset.id)
            if (!d) return
            leerLoteActual()
            l.destinatarios.push({
              destinatario_id: d.id,
              tipo: d.tipo || 'particular',
              nombre: d.nombre || '',
              contacto: d.contacto || '',
              telefono: d.telefono || '',
              direccion: d.direccion || '',
              cp: d.cp || '',
              poblacion: d.poblacion || '',
              observaciones: '',
            })
            pintar()
            const qd2 = $('#rl-dest-q'); if (qd2) qd2.focus()
          }
        })
      }
    }

    const bPegar = $('#rl-pegar-add')
    if (bPegar) {
      bPegar.onclick = async () => {
        if (bPegar.disabled) return
        leerLoteActual()
        const nuevos = parsearLineasDestinatarios(l.textoPegado)
        if (!nuevos.length) { toast('Pega al menos una línea con el nombre del destinatario'); return }
        if (l.destinatarios.length + nuevos.length > 200) {
          toast('El máximo por lote es de 200 destinatarios')
          return
        }
        bPegar.disabled = true
        l.textoPegado = ''
        const ta = $('#rl-pegar')
        if (ta) ta.value = ''
        try {
          if (nuevos.some((d) => d.cp && !d.poblacion)) {
            await cargarCPs()
            nuevos.forEach((d) => {
              if (d.cp && !d.poblacion) {
                const pobs = pobsDeCP(d.cp)
                if (pobs.length === 1) d.poblacion = pobs[0]
              }
            })
          }
          l.destinatarios.push(...nuevos)
          toast(`${nuevos.length} destinatarios añadidos al lote`)
          pintar()
        } finally {
          bPegar.disabled = false
        }
      }
    }

    const bFila = $('#rl-fila-add')
    if (bFila) {
      bFila.onclick = () => {
        leerLoteActual()
        if (l.destinatarios.length >= 200) { toast('El máximo por lote es de 200 destinatarios'); return }
        l.destinatarios.push({
          destinatario_id: null, tipo: 'particular', nombre: '', contacto: '',
          telefono: '', direccion: '', cp: '', poblacion: '', observaciones: '',
        })
        pintar()
      }
    }

    const bVaciar = $('#rl-dest-vaciar')
    if (bVaciar) {
      bVaciar.onclick = () => {
        leerLoteActual()
        l.destinatarios = []
        pintar()
      }
    }

    const bindCampo = (sel, key) => {
      $$(sel).forEach((el) => {
        el.oninput = () => { l.destinatarios[Number(el.dataset.idx)][key] = el.value }
        el.onchange = () => { l.destinatarios[Number(el.dataset.idx)][key] = el.value }
      })
    }
    bindCampo('.rl-d-tipo', 'tipo')
    bindCampo('.rl-d-nom', 'nombre')
    bindCampo('.rl-d-tel', 'telefono')
    bindCampo('.rl-d-dir', 'direccion')
    bindCampo('.rl-d-cp', 'cp')
    bindCampo('.rl-d-pob', 'poblacion')
    bindCampo('.rl-d-con', 'contacto')
    $$('.rl-d-cp').forEach((cpEl) => {
      const idx = Number(cpEl.dataset.idx)
      const dest = l.destinatarios[idx]
      const pobEl = $(`.rl-d-pob[data-idx="${idx}"]`)
      if (dest && pobEl) {
        enlazarSelectorCP(cpEl, pobEl, (cp, pob) => {
          if (!l.destinatarios.includes(dest)) return
          dest.cp = cp
          dest.poblacion = pob
        })
      }
    })

    $$('.rl-d-del').forEach((b) => {
      b.onclick = () => {
        leerLoteActual()
        l.destinatarios.splice(Number(b.dataset.idx), 1)
        pintar()
      }
    })

    const guardarLote = async (imprimirDespues) => {
      if (ST.guardandoLote) return
      leerLoteActual()
      if (!l.fecha) { toast('Indica la fecha de los albaranes'); $('#rl-fecha')?.focus(); return }
      if (!l.remitente_nombre) { toast('Escribe quién envía el regalo'); $('#rl-rem-nom')?.focus(); return }
      if (!l.lineas.length) { toast('Añade al menos un artículo para cada caja'); $('#rl-art-q')?.focus(); return }
      if (!l.destinatarios.length) { toast('Añade al menos un destinatario al lote'); $('#rl-pegar')?.focus(); return }
      if (l.destinatarios.length > 200) { toast('El máximo por lote es de 200 destinatarios'); return }
      const sinNombre = l.destinatarios.findIndex((d) => !String(d.nombre || '').trim())
      if (sinNombre >= 0) {
        toast(`Falta el nombre en el destinatario #${sinNombre + 1}`)
        return
      }

      ST.guardandoLote = true
      pintar()
      try {
        const res = await Nube.api('rpc/tn_guardar_lote_regalo', 'POST', {
          p_datos: {
            fecha: l.fecha,
            remitente_cod: l.remitente_cod || null,
            remitente_nombre: l.remitente_nombre,
            remitente_telefono: l.remitente_telefono,
            lineas: l.lineas.map((x) => ({
              cod: x.cod || '',
              nombre: x.nombre,
              cantidad: Math.max(1, Number(x.cantidad) || 1),
              nota: x.nota || '',
            })),
            dedicatoria: l.dedicatoria,
            observaciones: l.observaciones,
            ref_venta: l.ref_venta,
            destinatarios: l.destinatarios.map((d) => ({
              destinatario_id: d.destinatario_id || null,
              tipo: d.tipo || 'particular',
              nombre: String(d.nombre || '').trim(),
              contacto: String(d.contacto || '').trim(),
              telefono: String(d.telefono || '').trim(),
              direccion: String(d.direccion || '').trim(),
              cp: String(d.cp || '').trim(),
              poblacion: String(d.poblacion || '').trim(),
              observaciones: String(d.observaciones || '').trim(),
            })),
          },
        })

        const destsNuevos = Array.isArray(res?.destinatarios) ? res.destinatarios : []
        const albsNuevos = Array.isArray(res?.albaranes) ? res.albaranes : []
        if (destsNuevos.length) {
          ST.destinatarios.push(...destsNuevos)
          ST.destinatarios.sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'))
        }
        if (albsNuevos.length) {
          ST.albaranes.unshift(...[...albsNuevos].reverse())
        }
        ST.ultimoLote = albsNuevos.map((a) => a.id)
        ST.lote = null
        ST.tab = 'albaranes'
        ST.guardandoLote = false
        toast(`Lote creado: ${albsNuevos.length} albaranes`)
        pintar()
        if (imprimirDespues && albsNuevos.length) imprimirAlbaranes(albsNuevos)
      } catch (err) {
        ST.guardandoLote = false
        pintar()
        toast('Error al generar el lote: ' + err.message)
      }
    }

    const form = $('#reg-form-lote')
    if (form) form.onsubmit = (e) => { e.preventDefault(); guardarLote(true) }
    const bSolo = $('#rl-guardar-solo'); if (bSolo) bSolo.onclick = () => guardarLote(false)
    const bCanc = $('#rl-cancelar'); if (bCanc) bCanc.onclick = () => { ST.lote = null; ST.tab = 'albaranes'; pintar() }
  }

  function reiniciar() {
    ST.tab = 'albaranes'
    ST.albaranes = []
    ST.destinatarios = []
    ST.cargado = false
    ST.qAlb = ''
    ST.estadoAlb = 'todos'
    ST.anoAlb = 'todos'
    ST.qDest = ''
    ST.tipoDest = 'todos'
    ST.editAlb = null
    ST.editDest = null
    ST.histDestId = null
    ST.detAlbId = null
    ST.form = null
    ST.lote = null
    ST.selAlb = new Set()
    ST.ultimoLote = null
    ST.guardandoLote = false
    ST.firmarAlbId = null
    ST.guardandoFirma = false
    const area = $('#reg-print-area')
    if (area) area.innerHTML = ''
  }

  return { abrir, imprimirAlbaran, imprimirAlbaranes, reiniciar }
}

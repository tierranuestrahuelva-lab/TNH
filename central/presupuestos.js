/* Presupuestos para hostelería y eventos: elegir vinos de la tarifa, cajas y descuentos,
   ordenar el resultado, imprimir un PDF limpio con la marca y copiar el resumen para WhatsApp. */
'use strict'
window.TNPresupuestos = function ({ Nube, P, $, h, toast, preparar }) {
  const api = (...a) => Nube.api(...a)
  const red = (n) => Math.round((Number(n) || 0) * 100) / 100
  const eur = (n) => red(n).toLocaleString('es-ES', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' €'
  const fEs = (s) => (s && /^\d{4}-\d{2}-\d{2}/.test(s) ? s.slice(8, 10) + '/' + s.slice(5, 7) + '/' + s.slice(0, 4) : s || '')
  const hoyISO = () => new Date().toLocaleDateString('sv-SE')
  const IVA_VINO = 21

  const EMPRESA = {
    razon: 'CONSTANTIN BECERRA, S.L.',
    nif: 'B21295688',
    direccion: 'C/ Fernando El Católico, 34 · 21003 Huelva',
    telefono: '959 541 579',
    whatsapp: '699 414 559',
    email: 'tnh@tierranuestrahuelva.es',
    web: 'www.tierranuestrahuelva.es',
  }

  const ORDENES = [
    ['alfabetico', 'Por orden alfabético'],
    ['do', 'Por denominación de origen'],
    ['tipo', 'Por tipo de vino'],
  ]
  const DETALLES = [
    ['sencillo', 'Sencillo (vino, cajas e importe)'],
    ['normal', 'Normal (con precio por botella y descuento)'],
    ['completo', 'Completo (además D.O., bodega y uvas)'],
  ]

  let MAE = null
  let tarifas = [] // [[cod, nombre]]
  let busqRes = []
  let cliRes = []
  let cliAbierto = false
  let presu = null

  function nuevo() {
    return {
      numero: numeroNuevo(),
      fecha: hoyISO(),
      validez: 30,
      cliente: '',
      cliente_detalle: '',
      tarifa: tarifas[0]?.[0] || '05',
      orden: 'alfabetico',
      detalle: 'normal',
      notas: '',
      lineas: [],
    }
  }

  function numeroNuevo() {
    const k = 'tn-presupuesto-contador'
    const hoy = hoyISO().replaceAll('-', '')
    let c = {}
    try { c = JSON.parse(localStorage.getItem(k)) || {} } catch (e) { c = {} }
    const n = c.dia === hoy ? (c.n || 0) + 1 : 1
    localStorage.setItem(k, JSON.stringify({ dia: hoy, n }))
    return 'PRE-' + hoy + '-' + String(n).padStart(2, '0')
  }

  function guardarBorrador() {
    try { localStorage.setItem('tn-presupuesto-borrador', JSON.stringify(presu)) } catch (e) { /* sin espacio */ }
  }
  function cargarBorrador() {
    try {
      const b = JSON.parse(localStorage.getItem('tn-presupuesto-borrador'))
      if (b && Array.isArray(b.lineas)) return { ...nuevo(), ...b }
    } catch (e) { /* borrador corrupto */ }
    return null
  }

  const sinIva = () => /s(\/|in\s?\/?)iva/i.test(nombreTarifa(presu?.tarifa))
  function nombreTarifa(cod) {
    const t = tarifas.find((x) => x[0] === cod)
    return t ? t[1] : cod || ''
  }

  async function cargarBase() {
    if (!MAE) {
      const l = await api('sage_maestros?select=tipo,cod,nombre')
      MAE = {}
      l.forEach((x) => ((MAE[x.tipo] = MAE[x.tipo] || {})[x.cod] = x.nombre || x.cod))
    }
    const todas = Object.entries(MAE.tarifa || {}).filter(([, n]) => !/no usar/i.test(n)).sort((a, b) => a[0].localeCompare(b[0]))
    let visibles = null
    const rol = Nube.perfil?.rol
    if (rol && !['gerente', 'oficina', 'dependienta'].includes(rol)) {
      try {
        const r = await api('tn_tarifas_rol?select=tarifa&rol=eq.' + rol)
        visibles = new Set(r.map((x) => x.tarifa))
      } catch (e) { visibles = null }
    }
    tarifas = (visibles ? todas.filter(([c]) => visibles.has(c)) : todas).map(([c, n]) => [c, c + ' · ' + n])
    if (!tarifas.length) tarifas = todas.map(([c, n]) => [c, c + ' · ' + n])
    // tarifa de hostelería por defecto
    if (!presu) {
      const rest = tarifas.find(([, n]) => /restaur/i.test(n) && /s(\/|in\s?\/?)iva/i.test(n)) || tarifas.find(([, n]) => /restaur/i.test(n))
      presu = cargarBorrador() || nuevo()
      if (!tarifas.some(([c]) => c === presu.tarifa)) presu.tarifa = rest ? rest[0] : tarifas[0]?.[0] || '05'
    }
  }

  async function buscarVinos(q) {
    const palabras = String(q || '').trim().split(/\s+/).filter((w) => w.length >= 2)
    if (!palabras.length) { busqRes = []; return }
    try {
      const r = await api('rpc/tn_buscar_vinos', 'POST', {
        p_palabras: palabras, p_tarifa: presu.tarifa, p_limite: 15, p_orden: 'nombre',
      })
      busqRes = r?.resultados || []
    } catch (e) {
      busqRes = []
      toast('No se pudieron buscar vinos: ' + e.message, 4500)
    }
  }

  async function buscarClientes(q) {
    const t = String(q || '').trim()
    if (t.length < 3) { cliRes = []; return }
    const like = '*' + t.replace(/[%*,()]/g, ' ') + '*'
    try {
      cliRes = await api('sage_clientes?select=cod,nombre,tarifa,poblacion&or=(nombre.ilike.' + encodeURIComponent(like) + ',cod.ilike.' + encodeURIComponent(like) + ')&order=nombre&limit=12')
    } catch (e) { cliRes = []; toast('No se pudieron buscar clientes: ' + e.message, 4500) }
  }

  async function preciosDeTarifa() {
    // al cambiar la tarifa, actualiza los precios de las líneas ya puestas
    if (!presu.lineas.length) return
    const inn = 'cod=in.(' + presu.lineas.map((l) => '"' + encodeURIComponent(l.cod) + '"').join(',') + ')'
    try {
      const t = await api('sage_tarifas?select=cod,precio&tarifa=eq.' + encodeURIComponent(presu.tarifa) + '&' + inn)
      const ix = Object.fromEntries(t.map((x) => [x.cod, +x.precio]))
      presu.lineas.forEach((l) => { if (ix[l.cod]) l.precio = ix[l.cod] })
    } catch (e) { toast('No se pudieron actualizar los precios: ' + e.message, 4500) }
  }

  function ordenadas() {
    const l = [...presu.lineas]
    const clave = presu.orden === 'do' ? (x) => (x.denominacion || 'zz') + '|' + x.nombre
      : presu.orden === 'tipo' ? (x) => (x.familia || 'zz') + '|' + x.nombre
        : (x) => x.nombre
    l.sort((a, b) => clave(a).localeCompare(clave(b), 'es'))
    return l
  }

  function calcular() {
    const lineas = ordenadas().map((l) => {
      const botellas = (Number(l.cajas) || 0) * (Number(l.bot_caja) || 6)
      const bruto = red(botellas * (Number(l.precio) || 0))
      const dto = red(bruto * (Number(l.dto) || 0) / 100)
      const importe = red(bruto - dto)
      return { ...l, botellas, bruto, importe }
    })
    const suma = red(lineas.reduce((s, x) => s + x.importe, 0))
    if (sinIva()) {
      const cuota = red(suma * IVA_VINO / 100)
      return { lineas, base: suma, cuota, total: red(suma + cuota), ivaIncluido: false }
    }
    const base = red(suma / (1 + IVA_VINO / 100))
    return { lineas, base, cuota: red(suma - base), total: suma, ivaIncluido: true }
  }

  function grupoDe(l) {
    if (presu.orden === 'do') return l.denominacion || 'Sin denominación'
    if (presu.orden === 'tipo') return l.familia || 'Otros'
    return null
  }

  function filasHTML(calc, paraImpresion) {
    const det = presu.detalle
    const cols = det === 'sencillo' ? 3 : 6
    let out = ''
    let grupoActual = null
    for (const l of calc.lineas) {
      const g = grupoDe(l)
      if (g !== null && g !== grupoActual) {
        grupoActual = g
        out += `<tr class="pre-grupo"><td colspan="${cols}">${h(g)}</td></tr>`
      }
      const extra = det === 'completo'
        ? `<div class="pre-vino-det">${[l.denominacion, l.bodega, l.variedades].filter(Boolean).map(h).join(' · ')}</div>` : ''
      const nom = `<b>${h(l.nombre)}</b>${l.volumen ? ' <span class="pre-vol">' + h(l.volumen) + '</span>' : ''}${extra}`
      if (det === 'sencillo') {
        out += `<tr><td>${nom}</td><td class="t-num">${l.cajas} × ${l.bot_caja} bot.</td><td class="t-num">${eur(l.importe)}</td></tr>`
      } else {
        out += `<tr><td>${nom}</td><td class="t-num">${l.cajas}</td><td class="t-num">${l.botellas}</td><td class="t-num">${eur(l.precio)}</td><td class="t-num">${+l.dto ? (+l.dto).toLocaleString('es-ES') + ' %' : ''}</td><td class="t-num">${eur(l.importe)}</td></tr>`
      }
    }
    return out
  }

  function htmlHoja(calc) {
    const det = presu.detalle
    const cabecera = det === 'sencillo'
      ? '<tr><th>Vino</th><th class="t-num">Cantidad</th><th class="t-num">Importe</th></tr>'
      : '<tr><th>Vino</th><th class="t-num">Cajas</th><th class="t-num">Botellas</th><th class="t-num">Precio/bot.</th><th class="t-num">Dto.</th><th class="t-num">Importe</th></tr>'
    const validezHasta = new Date(new Date(presu.fecha).getTime() + (Number(presu.validez) || 0) * 864e5)
    return `
      <section class="fac-hoja pre-hoja" aria-label="Vista previa del presupuesto">
        <header class="fac-cab">
          <div>
            <img class="fac-logo" src="assets/logo.svg" alt="Tierra Nuestra · Vinos de España" />
            <div class="fac-emp-datos">
              <strong>${h(EMPRESA.razon)}</strong>
              ${h(EMPRESA.direccion)}<br>
              Tel. ${h(EMPRESA.telefono)} · ${h(EMPRESA.email)}<br>
              ${h(EMPRESA.web)}
            </div>
          </div>
          <div class="fac-meta">
            <div class="fac-doc-tit">PRESUPUESTO</div>
            <table class="fac-meta-t">
              <tr><th>Número</th><td>${h(presu.numero)}</td></tr>
              <tr><th>Fecha</th><td>${h(fEs(presu.fecha))}</td></tr>
              <tr><th>Válido hasta</th><td>${h(validezHasta.toLocaleDateString('es-ES'))}</td></tr>
            </table>
          </div>
        </header>

        <div class="fac-cli-box">
          <div class="fac-cli-lbl">PRESUPUESTO PARA</div>
          <div class="fac-cli-nom">${h(presu.cliente || '—')}</div>
          ${presu.cliente_detalle ? `<div class="fac-cli-det"><span>${h(presu.cliente_detalle)}</span></div>` : ''}
        </div>

        <table class="fac-tabla pre-tabla">
          <thead>${cabecera}</thead>
          <tbody>${filasHTML(calc, true)}</tbody>
        </table>

        <div class="fac-resumen">
          <div class="fac-pago">
            ${presu.notas ? `<div><b>Observaciones:</b><br>${h(presu.notas).replace(/\n/g, '<br>')}</div>` : ''}
            <div class="mut" style="font-size:12px">Precios ${calc.ivaIncluido ? 'con IVA incluido' : 'sin IVA'} según tarifa ${h(nombreTarifa(presu.tarifa).replace(/^\d+\s*·\s*/, ''))}. Presupuesto sin compromiso; disponibilidad sujeta a stock.</div>
          </div>
          <div>
            <table class="fac-iva-t">
              <tr><th>Base imponible</th><td>${eur(calc.base)}</td></tr>
              <tr><th>IVA ${IVA_VINO} %</th><td>${eur(calc.cuota)}</td></tr>
            </table>
            <div class="fac-grand"><span>TOTAL</span><strong>${eur(calc.total)}</strong></div>
            ${calc.ivaIncluido ? '<div class="mut" style="text-align:right;font-size:11.5px;margin-top:3px">IVA incluido</div>' : ''}
          </div>
        </div>

        <footer class="fac-pie">
          ${h(EMPRESA.razon)} · NIF ${h(EMPRESA.nif)} · ${h(EMPRESA.direccion)} · Tel. ${h(EMPRESA.telefono)} · ${h(EMPRESA.email)}
          <div class="fac-legal">Gracias por su confianza. Para cualquier ajuste de este presupuesto, estamos a su disposición.</div>
        </footer>
      </section>`
  }

  function textoWhatsApp(calc) {
    const L = []
    L.push('*PRESUPUESTO · TIERRA NUESTRA*')
    if (presu.cliente) L.push('Para: ' + presu.cliente)
    L.push('Fecha: ' + fEs(presu.fecha) + ' · Nº ' + presu.numero)
    L.push('')
    let grupoActual = null
    for (const l of calc.lineas) {
      const g = grupoDe(l)
      if (g !== null && g !== grupoActual) {
        grupoActual = g
        L.push('_' + g + '_')
      }
      const cant = l.cajas + (l.cajas === 1 ? ' caja' : ' cajas') + ' (' + l.botellas + ' bot.)'
      const precio = presu.detalle === 'sencillo' ? eur(l.importe) : eur(l.precio) + '/bot. · ' + eur(l.importe)
      L.push('• ' + l.nombre + ' — ' + cant + ' — ' + precio)
    }
    L.push('')
    if (!calc.ivaIncluido) {
      L.push('Base: ' + eur(calc.base) + ' · IVA ' + IVA_VINO + ' %: ' + eur(calc.cuota))
      L.push('*TOTAL: ' + eur(calc.total) + '*')
    } else {
      L.push('*TOTAL: ' + eur(calc.total) + '* (IVA incluido)')
    }
    if (presu.notas) { L.push(''); L.push(presu.notas) }
    L.push('')
    L.push('Presupuesto válido ' + (presu.validez || 30) + ' días, sin compromiso. Quedamos a su disposición para cualquier ajuste.')
    L.push('Tierra Nuestra · ' + EMPRESA.direccion + ' · Tel. ' + EMPRESA.telefono)
    return L.join('\n')
  }

  function pintar() {
    const main = $('#main')
    if (!main) return
    const calc = calcular()
    const wa = presu.lineas.length ? textoWhatsApp(calc) : ''
    main.innerHTML = `
      <div class="fac-wrap">
        <div class="fac-top fac-no-print">
          <h1>Presupuestos</h1>
          <div class="mut">Elija los vinos, las cajas y el descuento. Después imprima el PDF o copie el texto para WhatsApp.</div>
        </div>

        <div class="card fac-no-print">
          <div class="fac-sec-h"><b>Cliente y tarifa</b>
            <div class="fac-acc-inline">
              <button type="button" class="btn sm sec" id="pre-b-cli">${cliAbierto ? 'Cerrar búsqueda' : 'Buscar cliente de Sage'}</button>
              <button type="button" class="btn sm sec" id="pre-nuevo">Nuevo presupuesto</button>
            </div>
          </div>
          ${cliAbierto ? `
            <div class="fac-cli-busq">
              <div class="fac-bar" style="display:flex;gap:8px">
                <input id="pre-q-cli" type="search" placeholder="Nombre del cliente…" style="flex:1" />
                <button type="button" class="btn sm" id="pre-go-cli">Buscar</button>
              </div>
              <div class="fac-cli-res">
                ${cliRes.map((c, i) => `<button type="button" class="fac-cli-opt" data-pcli="${i}"><strong>${h(c.nombre)}</strong> <span>${h(c.poblacion || '')} · tarifa ${h(c.tarifa || '')}</span></button>`).join('') || '<div class="mut" style="padding:6px">Escriba al menos 3 letras y pulse Buscar.</div>'}
              </div>
            </div>` : ''}
          <div class="fac-grid-cab">
            <label>Cliente<input id="pre-cliente" value="${h(presu.cliente)}" placeholder="Restaurante, empresa o particular…" /></label>
            <label>Detalle (población, evento…)<input id="pre-clidet" value="${h(presu.cliente_detalle)}" /></label>
            <label>Tarifa de precios
              <select id="pre-tarifa">${tarifas.map(([c, n]) => `<option value="${h(c)}"${presu.tarifa === c ? ' selected' : ''}>${h(n)}</option>`).join('')}</select>
            </label>
            <label>Válido (días)<input id="pre-validez" type="number" min="1" max="365" value="${h(presu.validez)}" /></label>
          </div>
        </div>

        <div class="card fac-no-print">
          <div class="fac-sec-h"><b>Añadir vinos</b></div>
          <div class="fac-bar" style="display:flex;gap:8px">
            <input id="pre-q" type="search" placeholder="Escriba el vino que le venga a la cabeza: nombre, bodega, D.O., uva…" style="flex:1" autocomplete="off" />
          </div>
          <div class="fac-cli-res" id="pre-res">
            ${busqRes.map((v, i) => `
              <button type="button" class="fac-cli-opt" data-padd="${i}">
                <span><strong>${h(v.nombre)}</strong> <span class="mut">${[v.denominacion, v.bodega].filter(Boolean).map(h).join(' · ')}</span></span>
                <span>${eur(v.precio)}${+v.stock > 0 ? '' : ' · <span class="ko">sin stock</span>'}</span>
              </button>`).join('') || '<div class="mut" style="padding:6px">Los vinos que busque aparecerán aquí; pulse uno para añadirlo.</div>'}
          </div>
        </div>

        <div class="card fac-no-print">
          <div class="fac-sec-h"><b>Contenido del presupuesto</b>
            <div class="fac-acc-inline">
              <select id="pre-orden" title="Orden de los vinos">${ORDENES.map(([v, n]) => `<option value="${v}"${presu.orden === v ? ' selected' : ''}>${n}</option>`).join('')}</select>
              <select id="pre-detalle" title="Cuánta información mostrar">${DETALLES.map(([v, n]) => `<option value="${v}"${presu.detalle === v ? ' selected' : ''}>${n}</option>`).join('')}</select>
            </div>
          </div>
          ${presu.lineas.length ? `
            <div class="pre-lineas">
              ${presu.lineas.map((l, i) => `
                <div class="pre-lin" data-li="${i}">
                  <div class="pre-lin-nom"><b>${h(l.nombre)}</b><div class="mut">${[l.denominacion, l.bodega].filter(Boolean).map(h).join(' · ')}</div></div>
                  <label>Cajas<input class="pl-cajas" data-li="${i}" type="number" min="0" step="1" value="${h(l.cajas)}"></label>
                  <label>Bot./caja<input class="pl-bot" data-li="${i}" type="number" min="1" step="1" value="${h(l.bot_caja)}"></label>
                  <label>Precio/bot.<input class="pl-precio" data-li="${i}" type="number" min="0" step="0.01" value="${h(l.precio)}"></label>
                  <label>Dto. %<input class="pl-dto" data-li="${i}" type="number" min="0" max="100" step="0.5" value="${h(l.dto || 0)}"></label>
                  <button type="button" class="btn sm sec pl-del" data-li="${i}" title="Quitar">✕</button>
                </div>`).join('')}
            </div>
            <label style="display:block;margin-top:10px">Observaciones (opcional, salen en el presupuesto)
              <input id="pre-notas" value="${h(presu.notas)}" placeholder="Ej. Entrega incluida en Huelva capital" />
            </label>
          ` : '<div class="mut">Aún no hay vinos. Búsquelos arriba y pulse para añadirlos.</div>'}
        </div>

        ${presu.lineas.length ? `
          <div class="card fac-no-print pre-acciones">
            <button type="button" class="btn" id="pre-imprimir">Imprimir / guardar PDF</button>
            <button type="button" class="btn sec" id="pre-copiar">Copiar texto para WhatsApp</button>
            <a class="btn sec" href="https://wa.me/?text=${encodeURIComponent(wa)}" target="_blank" rel="noopener">Abrir en WhatsApp</a>
            <div class="mut" style="margin-top:6px">En «Imprimir» elija <b>Guardar como PDF</b> y tendrá el presupuesto listo para enviar.</div>
          </div>
          ${htmlHoja(calc)}
        ` : ''}
      </div>`
    enlazar()
  }

  function enlazar() {
    const bind = (sel, key, num) => {
      const el = $(sel)
      if (el) el.oninput = () => { presu[key] = num ? +el.value : el.value; guardarBorrador(); refrescarHoja() }
    }
    bind('#pre-cliente', 'cliente')
    bind('#pre-clidet', 'cliente_detalle')
    bind('#pre-validez', 'validez', true)
    bind('#pre-notas', 'notas')

    const tarifaEl = $('#pre-tarifa')
    if (tarifaEl) tarifaEl.onchange = async () => {
      presu.tarifa = tarifaEl.value
      await preciosDeTarifa()
      guardarBorrador()
      pintar()
    }
    const ordenEl = $('#pre-orden')
    if (ordenEl) ordenEl.onchange = () => { presu.orden = ordenEl.value; guardarBorrador(); pintar() }
    const detEl = $('#pre-detalle')
    if (detEl) detEl.onchange = () => { presu.detalle = detEl.value; guardarBorrador(); pintar() }

    if ($('#pre-nuevo')) $('#pre-nuevo').onclick = () => {
      if (presu.lineas.length && !confirm('¿Empezar un presupuesto nuevo? Se vaciará el actual.')) return
      presu = nuevo()
      busqRes = []
      guardarBorrador()
      pintar()
    }

    if ($('#pre-b-cli')) $('#pre-b-cli').onclick = () => { cliAbierto = !cliAbierto; pintar() }
    const buscarCli = async () => { await buscarClientes($('#pre-q-cli')?.value || ''); pintar(); const q = $('#pre-q-cli'); if (q) { q.value = $('#pre-q-cli')?.value || q.value; q.focus() } }
    if ($('#pre-go-cli')) $('#pre-go-cli').onclick = buscarCli
    if ($('#pre-q-cli')) $('#pre-q-cli').onkeydown = (e) => { if (e.key === 'Enter') buscarCli() }
    document.querySelectorAll('[data-pcli]').forEach((b) => {
      b.onclick = () => {
        const c = cliRes[+b.dataset.pcli]
        if (!c) return
        presu.cliente = c.nombre
        presu.cliente_detalle = c.poblacion || ''
        cliAbierto = false
        if (c.tarifa && tarifas.some(([t]) => t === c.tarifa)) {
          presu.tarifa = c.tarifa
          preciosDeTarifa().then(() => { guardarBorrador(); pintar() })
          return
        }
        guardarBorrador()
        pintar()
      }
    })

    const q = $('#pre-q')
    if (q) {
      let esp
      q.oninput = () => {
        clearTimeout(esp)
        esp = setTimeout(async () => {
          await buscarVinos(q.value)
          const res = $('#pre-res')
          if (res && document.activeElement === q) {
            res.innerHTML = busqRes.map((v, i) => `
              <button type="button" class="fac-cli-opt" data-padd="${i}">
                <span><strong>${h(v.nombre)}</strong> <span class="mut">${[v.denominacion, v.bodega].filter(Boolean).map(h).join(' · ')}</span></span>
                <span>${eur(v.precio)}${+v.stock > 0 ? '' : ' · <span class="ko">sin stock</span>'}</span>
              </button>`).join('') || '<div class="mut" style="padding:6px">Ningún vino coincide con la tarifa elegida.</div>'
            enlazarAnadir()
          }
        }, 350)
      }
    }
    enlazarAnadir()

    function enlazarAnadir() {
      document.querySelectorAll('[data-padd]').forEach((b) => {
        b.onclick = () => {
          const v = busqRes[+b.dataset.padd]
          if (!v) return
          const ya = presu.lineas.find((x) => x.cod === v.cod)
          if (ya) { ya.cajas = (Number(ya.cajas) || 0) + 1 } else {
            presu.lineas.push({
              cod: v.cod, nombre: v.nombre, bodega: v.bodega || '', denominacion: v.denominacion || '',
              variedades: v.variedades || '', familia: v.familia || '', volumen: v.volumen || '',
              precio: +v.precio || 0, cajas: 1, bot_caja: 6, dto: 0,
            })
          }
          guardarBorrador()
          pintar()
          toast(v.nombre + ' añadido')
        }
      })
    }

    document.querySelectorAll('.pl-cajas,.pl-bot,.pl-precio,.pl-dto').forEach((el) => {
      el.oninput = () => {
        const l = presu.lineas[+el.dataset.li]
        if (!l) return
        const key = el.classList.contains('pl-cajas') ? 'cajas' : el.classList.contains('pl-bot') ? 'bot_caja' : el.classList.contains('pl-precio') ? 'precio' : 'dto'
        l[key] = +el.value
        guardarBorrador()
        refrescarHoja()
      }
    })
    document.querySelectorAll('.pl-del').forEach((b) => {
      b.onclick = () => { presu.lineas.splice(+b.dataset.li, 1); guardarBorrador(); pintar() }
    })

    if ($('#pre-imprimir')) $('#pre-imprimir').onclick = () => window.print()
    if ($('#pre-copiar')) $('#pre-copiar').onclick = async () => {
      const wa = textoWhatsApp(calcular())
      try {
        await navigator.clipboard.writeText(wa)
        toast('Texto copiado. Péguelo en su WhatsApp.')
      } catch (e) {
        const ta = document.createElement('textarea')
        ta.value = wa; document.body.appendChild(ta); ta.select()
        document.execCommand('copy'); ta.remove()
        toast('Texto copiado. Péguelo en su WhatsApp.')
      }
    }
  }

  function refrescarHoja() {
    const hoja = $('.pre-hoja')
    if (hoja) hoja.outerHTML = htmlHoja(calcular())
  }

  async function vista() {
    preparar('presupuestos')
    const rol = Nube.perfil?.rol
    if (!P.personal || rol === 'almacen' || rol === 'repartidor') {
      toast('Su puesto no tiene acceso a Presupuestos.')
      location.hash = '#/'
      return
    }
    $('#main').innerHTML = '<h1>Presupuestos</h1><div class="mut">Cargando tarifas…</div>'
    try { await cargarBase() } catch (e) {
      $('#main').innerHTML = '<h1>Presupuestos</h1><div class="card">No se pudieron cargar las tarifas: ' + h(e.message) + '</div>'
      return
    }
    pintar()
  }

  return { vista }
}

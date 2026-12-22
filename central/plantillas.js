/* Plantillas Excel de pedidos de compra por bodega o grupo de bodegas y equivalencias con Sage 50.
 * Rellena el archivo .xlsx original de cada bodega conservando formato, logotipos y fórmulas. */
'use strict'
window.TNPlantillasCompra = function ({ Nube, P, $, h, toast, preparar }) {
  const api = (...a) => Nube.api(...a)
  const puedeVer = () => P.personal && P.ve('compras')
  const puedeEditar = () => P.personal && (P.gerente || !!Nube.perfil?.perms?.some((p) => p.modulo === 'compras' && p.editar))
  const norm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim()
  const hoyISO = () => new Date().toLocaleDateString('sv-SE')
  const fecES = (iso) => (iso ? String(iso).slice(0, 10).split('-').reverse().join('/') : '')
  const escNombre = (s) => String(s || 'pedido').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-zA-Z0-9_-]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 60) || 'pedido'
  const colLetra = (n) => { let s = '', k = n; while (k > 0) { const m = (k - 1) % 26; s = String.fromCharCode(65 + m) + s; k = Math.floor((k - 1) / 26) } return s }
  const valTexto = (v) => {
    if (v == null) return ''
    if (typeof v === 'object') {
      if (v.richText) return v.richText.map((t) => t.text || '').join('')
      if (v.text != null) return String(v.text)
      if (v.result != null) return String(v.result)
      return ''
    }
    return String(v)
  }
  const esFormula = (v) => !!(v && typeof v === 'object' && ('formula' in v || 'sharedFormula' in v))

  let excelProm = null
  function cargarExcelJS() {
    if (window.ExcelJS) return Promise.resolve(window.ExcelJS)
    if (!excelProm) {
      excelProm = new Promise((ok, ko) => {
        const s = document.createElement('script')
        s.src = './assets/exceljs.min.js'
        s.onload = () => (window.ExcelJS ? ok(window.ExcelJS) : ko(new Error('No se cargó ExcelJS')))
        s.onerror = () => { excelProm = null; ko(new Error('No se pudo cargar el módulo de Excel')) }
        document.head.appendChild(s)
      })
    }
    return excelProm
  }

  function b64ABuf(b64) {
    const bin = atob(b64), u = new Uint8Array(bin.length)
    for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i)
    return u.buffer
  }
  function bufAB64(buf) {
    const u = new Uint8Array(buf), partes = []
    for (let i = 0; i < u.length; i += 0x8000) partes.push(String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)))
    return btoa(partes.join(''))
  }

  async function listarPlantillas() {
    return (await api('tn_plantillas_compra?select=id,nombre,grupo,proveedor_patron,archivo_nombre,config,equivalencias,actualizado&order=grupo.asc,nombre.asc')) || []
  }

  // Sugerir mejor fila del catálogo de la bodega para un artículo de Sage
  function sugerirFila(art, catalogo) {
    if (!catalogo?.length) return null
    const eanArt = String(art.ean || '').replace(/\D/g, '')
    if (eanArt.length >= 8) {
      const exacto = catalogo.find((c) => {
        const ce = String(c.ean || '').replace(/\D/g, '')
        return ce && (ce === eanArt || ce.endsWith(eanArt) || eanArt.endsWith(ce))
      })
      if (exacto) return exacto
    }
    const palabras = norm(art.nombre).split(' ').filter((w) => w.length >= 2 && !['de', 'la', 'el', 'los', 'las', 'en', 'con', 'tinto', 'vino', 'bot', 'botella'].includes(w))
    const esMagnum = /magnum|1[\.,]5\s*l|150\s*cl/i.test(art.nombre) || +art.volumen === 1.5
    const esEstuche = /estuche|c\/est|est\b/i.test(art.nombre)
    const esRose = /rose|rosado/i.test(norm(art.nombre))
    const esMini = /mini|200\s*ml|20\s*cl/i.test(art.nombre)
    const esMedia = /375|37[\.,]5|50\s*cl|1\/2|3\/8/i.test(art.nombre)
    if (!palabras.length) return null
    let mejor = null, mejorP = 0
    for (const c of catalogo) {
      const nc = norm(c.nombre + ' ' + (c.formato || ''))
      let pPalabras = 0
      for (const w of palabras) if (nc.includes(w)) pPalabras += w.length >= 5 ? 3 : 2
      if (pPalabras < 2) continue
      let p = pPalabras
      const cMag = /magnum|1[\.,]5|150/i.test(c.nombre + ' ' + (c.formato || ''))
      const cEst = /estuche/i.test(c.nombre)
      const cRose = /rose|rosado/i.test(nc)
      const cMini = /mini|20\s*cl|0[\.,]2/i.test(c.nombre + ' ' + (c.formato || ''))
      const cMed = /375|37[\.,]5|0[\.,]50|1\/2/i.test(c.nombre + ' ' + (c.formato || ''))
      if (esMagnum === cMag) p += 2; else p -= 3
      if (esEstuche === cEst) p += 2; else p -= 2
      if (esRose === cRose) p += 2; else p -= 3
      if (esMini === cMini) p += 1; else p -= 3
      if (esMedia === cMed) p += 1; else p -= 3
      if (p > mejorP) { mejorP = p; mejor = c }
    }
    return mejorP >= 4 ? mejor : null
  }

  function elegirPlantillaParaPedido(plantillas, proveedor, lineas) {
    if (!plantillas.length) return null
    const cods = new Set((lineas || []).map((l) => String(l.codigo || l.art || '')))
    const np = norm(proveedor)
    let mejor = plantillas[0], mejorScore = -1
    for (const pl of plantillas) {
      let s = 0
      for (const eq of pl.equivalencias || []) if (cods.has(String(eq.cod_sage))) s += 10
      const pats = String(pl.proveedor_patron || '').split(',').map(norm).filter(Boolean)
      for (const pat of pats) if (np && (np.includes(pat) || pat.includes(np))) s += 4
      if (np && norm(pl.nombre).split(' ').some((w) => w.length >= 4 && np.includes(w))) s += 2
      if (s > mejorScore) { mejorScore = s; mejor = pl }
    }
    return mejor
  }

  // Analiza automáticamente un .xlsx subido por el usuario para detectar hoja, filas y columnas
  async function analizarXlsx(buf) {
    const ExcelJS = await cargarExcelJS()
    const wb = new ExcelJS.Workbook()
    await wb.xlsx.load(buf)
    const hojas = wb.worksheets.map((ws) => ws.name)
    const ws = wb.worksheets.find((s) => /pedido|order/i.test(s.name)) || wb.worksheets[0]
    let filaCab = 1, colNombre = 'A', colRef = '', colEan = '', colFormato = '', colUdCaja = '', colCantidad = 'C', colObs = '', modo = 'cajas'
    const maxR = Math.min(ws.rowCount || 1, 60), maxC = Math.min(ws.columnCount || 1, 30)
    for (let r = 1; r <= maxR; r++) {
      let hits = 0
      const cols = {}
      for (let c = 1; c <= maxC; c++) {
        const t = norm(valTexto(ws.getRow(r).getCell(c).value))
        if (!t) continue
        const L = colLetra(c)
        if (/^(concepto|descripcion|product description|articulo|vino|producto)$/.test(t)) { cols.nombre = L; hits += 2 }
        else if (/^(referencia|product code|codigo|ref|material|sku)$/.test(t)) { cols.ref = L; hits += 2 }
        else if (/^ean|codigo de barras/.test(t)) { cols.ean = L; hits += 2 }
        else if (/^(formato|capacidad)$/.test(t)) { cols.formato = L; hits += 1 }
        else if (/ud.?\/?caja|u\/caja|unit per case/.test(t)) { cols.ud = L; hits += 1 }
        else if (/^(n.? cajas|cajas|uds|unidades|cantidad|order quantity)$/.test(t)) { cols.cant = L; hits += 2; if (/uds|unidades|quantity/.test(t)) modo = 'botellas' }
        else if (/^observaciones/.test(t)) { cols.obs = L; hits += 1 }
      }
      if (hits >= 3) {
        filaCab = r
        if (cols.nombre) colNombre = cols.nombre
        if (cols.ref) colRef = cols.ref
        if (cols.ean) colEan = cols.ean
        if (cols.formato) colFormato = cols.formato
        if (cols.ud) colUdCaja = cols.ud
        if (cols.cant) colCantidad = cols.cant
        if (cols.obs) colObs = cols.obs
        break
      }
    }
    const cfg = {
      hoja: ws.name,
      fila_inicio: Math.min(filaCab + 1, ws.rowCount || 1),
      fila_fin: Math.max(ws.rowCount || 1, filaCab + 1),
      col_nombre: colNombre,
      col_ref: colRef,
      col_ean: colEan,
      col_formato: colFormato,
      col_ud_caja: colUdCaja,
      col_cantidad: colCantidad,
      col_obs: colObs,
      modo_cantidad: modo,
      limpiar_cols: [colCantidad, colObs].filter(Boolean),
      cabecera: {},
    }
    cfg.catalogo = extraerCatalogoDeWB(wb, cfg)
    return { hojas, cfg }
  }

  function extraerCatalogoDeWB(wb, cfg) {
    const ws = wb.getWorksheet(cfg.hoja) || wb.worksheets[0]
    if (!ws) return []
    const masterUd = {}
    const ms = wb.getWorksheet('MASTERDATA')
    if (ms) {
      for (let r = 2; r <= ms.rowCount; r++) {
        const mat = valTexto(ms.getRow(r).getCell(2).value).trim()
        const uc = parseInt(valTexto(ms.getRow(r).getCell(4).value), 10)
        if (mat && uc > 0) masterUd[mat] = uc
      }
    }
    const cat = []
    const fin = Math.min(Number(cfg.fila_fin) || ws.rowCount, ws.rowCount)
    for (let r = Math.max(1, Number(cfg.fila_inicio) || 1); r <= fin; r++) {
      const nombre = cfg.col_nombre ? valTexto(ws.getCell(cfg.col_nombre + r).value).trim() : ''
      if (!nombre) continue
      const ref = cfg.col_ref ? valTexto(ws.getCell(cfg.col_ref + r).value).trim() : ''
      if (cfg.col_ref && !ref) continue
      const ean = cfg.col_ean ? valTexto(ws.getCell(cfg.col_ean + r).value).trim() : ''
      const formato = cfg.col_formato ? valTexto(ws.getCell(cfg.col_formato + r).value).trim() : ''
      const ucRaw = cfg.col_ud_caja ? valTexto(ws.getCell(cfg.col_ud_caja + r).value).trim() : ''
      let ud = parseInt((ucRaw.match(/\d+/) || [])[0], 10) || masterUd[ref] || 0
      if (!ud) { const m = nombre.match(/c\s*\/\s*(\d+)/i); if (m) ud = parseInt(m[1], 10) }
      cat.push({ fila: r, ref, ean, nombre, formato, ud_caja: ud || (cfg.modo_cantidad === 'cajas' ? 6 : 1) })
    }
    return cat
  }

  function reenlazarEquivalencias(anteriores, nuevoCat, mismaHoja = false, usarRef = true) {
    const conservadas = [], perdidas = []
    for (const eq of anteriores || []) {
      let hit = null
      if (usarRef && eq.ref_bodega) {
        const porRef = nuevoCat.filter((c) => c.ref && c.ref === eq.ref_bodega)
        if (porRef.length === 1) hit = porRef[0]
      }
      if (!hit && mismaHoja && eq.fila) {
        const enFila = nuevoCat.find((c) => Number(c.fila) === Number(eq.fila))
        if (enFila && (!usarRef || !eq.ref_bodega || enFila.ref === eq.ref_bodega) && (!eq.nombre_bodega || norm(enFila.nombre) === norm(eq.nombre_bodega))) hit = enFila
      }
      if (!hit && eq.nombre_bodega) {
        const iguales = nuevoCat.filter((c) => norm(c.nombre) === norm(eq.nombre_bodega))
        if (iguales.length === 1) hit = iguales[0]
      }
      if (hit) conservadas.push({ ...eq, fila: hit.fila, ref_bodega: hit.ref, nombre_bodega: hit.nombre, uds_caja: eq.uds_caja || hit.ud_caja })
      else perdidas.push(eq)
    }
    return { conservadas, perdidas }
  }

  // Genera y descarga el .xlsx relleno a partir de la plantilla original
  async function generarYDescargarExcel(plantilla, datosPedido) {
    toast('Preparando el Excel de la bodega…')
    const [ExcelJS, archRows] = await Promise.all([
      cargarExcelJS(),
      api('tn_plantillas_compra_archivo?select=archivo_b64&plantilla_id=eq.' + encodeURIComponent(plantilla.id)),
    ])
    if (!archRows?.length || !archRows[0].archivo_b64) throw new Error('No se encontró el archivo Excel de esta plantilla')
    const wb = new ExcelJS.Workbook()
    await wb.xlsx.load(b64ABuf(archRows[0].archivo_b64))
    const cfg = plantilla.config || {}
    const ws = wb.getWorksheet(cfg.hoja) || wb.worksheets[0]
    if (!ws) throw new Error('No se encontró la hoja «' + cfg.hoja + '» en el Excel')

    // 1. Limpiar cantidades anteriores en filas de catálogo (sin tocar nunca fórmulas)
    const colsLimpiar = Array.isArray(cfg.limpiar_cols) && cfg.limpiar_cols.length ? cfg.limpiar_cols : [cfg.col_cantidad, cfg.col_obs].filter(Boolean)
    const ini = Number(cfg.fila_inicio) || 1
    const fin = Math.min(Number(cfg.fila_fin) || ws.rowCount, ws.rowCount)
    for (let r = ini; r <= fin; r++) {
      for (const col of colsLimpiar) {
        const cell = ws.getCell(col + r)
        if (!esFormula(cell.value)) cell.value = null
      }
    }

    // 2. Cabecera (fecha, nº pedido, notas generales)
    const cab = cfg.cabecera || {}
    if (cab.fecha && datosPedido.fecha) {
      const c = ws.getCell(cab.fecha)
      if (!esFormula(c.value)) c.value = cab.fecha_prefijo ? cab.fecha_prefijo + fecES(datosPedido.fecha) : new Date(datosPedido.fecha + 'T12:00:00')
    }
    if (cab.pedido && datosPedido.numero) {
      const c = ws.getCell(cab.pedido)
      if (!esFormula(c.value)) c.value = (cab.pedido_prefijo || '') + datosPedido.numero
    }
    if (cab.notas && datosPedido.notas && datosPedido.notas.trim()) {
      const c = ws.getCell(cab.notas)
      if (!esFormula(c.value)) c.value = (cab.notas_prefijo || '') + datosPedido.notas.trim()
    }

    // 3. Escribir cantidades por fila (sumando si dos líneas apuntan a la misma fila)
    const porFila = new Map()
    for (const lin of datosPedido.lineas || []) {
      if (!lin.fila || !lin.valor || !String(lin.valor).trim()) continue
      const prev = porFila.get(lin.fila)
      const valStr = String(lin.valor).trim()
      const num = /^-?\d+([.,]\d+)?$/.test(valStr) ? Number(valStr.replace(',', '.')) : null
      if (!prev) {
        porFila.set(lin.fila, { val: num !== null ? num : valStr, obs: (lin.obs || '').trim() })
      } else {
        if (typeof prev.val === 'number' && num !== null) prev.val += num
        else prev.val = `${prev.val} + ${valStr}`
        if (lin.obs && lin.obs.trim()) prev.obs = prev.obs ? `${prev.obs}; ${lin.obs.trim()}` : lin.obs.trim()
      }
    }
    for (const [fila, item] of porFila.entries()) {
      const cell = ws.getCell(cfg.col_cantidad + fila)
      if (!esFormula(cell.value)) cell.value = item.val
      if (cfg.col_obs && item.obs) {
        const co = ws.getCell(cfg.col_obs + fila)
        if (!esFormula(co.value)) co.value = item.obs
      }
    }

    const out = await wb.xlsx.writeBuffer()
    const blob = new Blob([out], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `Pedido_${escNombre(plantilla.nombre)}_${datosPedido.fecha || hoyISO()}.xlsx`
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 2000)
    toast('Excel descargado con el formato de la bodega')
  }

  // Modal de revisión y descarga para un pedido (desde Sage #/v/compras o desde #/miscompras)
  async function abrirModalExportar(pedido) {
    if (!puedeVer()) return toast('Su puesto no tiene acceso a compras')
    let plantillas = []
    try { plantillas = await listarPlantillas() } catch (e) { return toast('No se pudieron cargar las plantillas: ' + e.message, 5000) }
    if (!plantillas.length) {
      if (confirm('Aún no hay ninguna plantilla Excel guardada. ¿Quiere ir a «Plantillas de bodegas» para subir la primera?')) location.hash = '#/plantillas-compra'
      return
    }
    document.getElementById('pl-modal-bg')?.remove()
    const bg = document.createElement('div')
    bg.id = 'pl-modal-bg'
    bg.className = 'pl-modal-bg'
    let actual = elegirPlantillaParaPedido(plantillas, pedido.proveedor, pedido.lineas) || plantillas[0]
    let fecha = (pedido.fecha || hoyISO()).slice(0, 10)
    let numero = pedido.numero || ''
    let notas = pedido.notas || ''
    let filasEstado = []

    const calcularCantidad = (udsOrig, uniOrig, modoPl, udsCaja) => {
      if (!(udsOrig > 0)) return { valor: '', aviso: '' }
      const uc = Math.max(1, Number(udsCaja) || 1)
      if (modoPl === 'cajas') {
        if (uniOrig === 'cajas') return { valor: String(udsOrig), aviso: '' }
        const cajas = udsOrig / uc
        if (Math.abs(cajas - Math.round(cajas)) < 1e-6) return { valor: String(Math.round(cajas)), aviso: '' }
        return { valor: String(Math.round(cajas * 100) / 100), aviso: `No es caja completa (${udsOrig} bot. ÷ ${uc}/caja)` }
      }
      if (uniOrig === 'cajas') return { valor: String(udsOrig * uc), aviso: '' }
      return { valor: String(udsOrig), aviso: uc > 1 && udsOrig % uc !== 0 ? `No es caja completa (múltiplo de ${uc})` : '' }
    }

    const calcularFilas = () => {
      const cfg = actual.config || {}
      const cat = cfg.catalogo || []
      const eqMap = new Map((actual.equivalencias || []).map((e) => [String(e.cod_sage), e]))
      filasEstado = (pedido.lineas || []).map((l) => {
        const cod = String(l.codigo || l.art || '')
        const eq = eqMap.get(cod)
        const sug = !eq ? sugerirFila({ cod, nombre: l.nombre, ean: l.ean }, cat) : null
        const udsOrig = Number(l.cantidad != null ? l.cantidad : l.uds) || 0
        const uniOrig = l.unidad || 'botellas'
        const modoPl = eq?.unidad_plantilla || cfg.modo_cantidad || 'cajas'
        const udsCaja = Number(eq?.uds_caja) || Number(eq ? cat.find((c) => c.fila === eq.fila)?.ud_caja : sug?.ud_caja) || (modoPl === 'cajas' ? 6 : 1)
        const { valor, aviso } = calcularCantidad(udsOrig, uniOrig, modoPl, udsCaja)
        return {
          cod, nombre: l.nombre || cod, udsOrig, uniOrig,
          fila: eq ? eq.fila : (sug ? sug.fila : ''),
          enlazado: !!eq,
          sugerido: !eq && !!sug,
          guardarEq: !eq && !!sug && puedeEditar(),
          udsCaja,
          modoPl, valor, obs: '', aviso,
        }
      })
    }

    const pintar = () => {
      const cfg = actual.config || {}
      const cat = cfg.catalogo || []
      const grupos = [...new Set(plantillas.map((p) => p.grupo || 'Otras bodegas'))]
      const opcionesPl = grupos.map((g) => `<optgroup label="${h(g)}">${plantillas.filter((p) => (p.grupo || 'Otras bodegas') === g).map((p) => `<option value="${h(p.id)}"${p.id === actual.id ? ' selected' : ''}>${h(p.nombre)} (${(p.equivalencias || []).length} enlaces)</option>`).join('')}</optgroup>`).join('')
      const sinEnlace = filasEstado.filter((f) => !f.fila).length
      bg.innerHTML = `<div class="pl-modal" role="dialog" aria-modal="true" aria-label="Descargar pedido en plantilla Excel">
        <div class="pl-modal-cab"><h2>Rellenar plantilla Excel de bodega</h2><button type="button" class="btn sm sec" id="pl-cerrar">Cerrar</button></div>
        <p class="mut">Pedido para <b>${h(pedido.proveedor || 'Sin proveedor')}</b>${pedido.origen ? ' · ' + h(pedido.origen) : ''}. Se descargará el mismo Excel de la bodega (${h(actual.archivo_nombre)}) manteniendo su diseño y fórmulas.</p>
        <div class="pl-grid">
          <label>Plantilla de bodega<select id="pl-sel">${opcionesPl}</select></label>
          <label>Fecha del pedido<input type="date" id="pl-fecha" value="${h(fecha)}"></label>
          <label>Nº pedido / referencia<input type="text" id="pl-num" value="${h(numero)}" placeholder="Opcional"></label>
        </div>
        <div class="mut" style="margin:6px 0">Esta plantilla pide cantidades en <b>${cfg.modo_cantidad === 'botellas' ? 'botellas / unidades' : 'cajas'}</b> (columna <b>${h(cfg.col_cantidad || '?')}</b> de la hoja «${h(cfg.hoja || '')}»).${sinEnlace ? ` <span class="ko">Hay ${sinEnlace} artículo(s) sin fila elegida.</span>` : ''}</div>
        <div class="tabla pl-tabla"><table>
          <tr><th>Tu artículo (Sage)</th><th>Pedido</th><th>Fila en la plantilla de la bodega</th><th>Cantidad en Excel${cfg.modo_cantidad === 'cajas' ? ' (cajas)' : ' (uds.)'}</th>${cfg.col_obs ? '<th>Observaciones / promo</th>' : ''}</tr>
          ${filasEstado.map((f, i) => `<tr>
            <td><b>${h(f.nombre)}</b><div class="mut">${h(f.cod)} ${f.enlazado ? '<span class="tag ok">Enlazado</span>' : f.sugerido ? '<span class="tag warn">Sugerido</span>' : '<span class="tag ko">Sin enlace</span>'}</div></td>
            <td>${h(f.udsOrig)} ${h(f.uniOrig)}</td>
            <td>
              <select data-pl-fila="${i}" class="pl-fila-sel">
                <option value="">— No incluir en el Excel —</option>
                ${cat.map((c) => `<option value="${h(c.fila)}"${Number(f.fila) === Number(c.fila) ? ' selected' : ''}>F${h(c.fila)}${c.ref ? ' · ' + h(c.ref) : ''} · ${h(c.nombre)}${c.formato ? ' (' + h(c.formato) + ')' : ''}${Number(c.ud_caja) > 1 ? ' [c/' + h(c.ud_caja) + ']' : ''}</option>`).join('')}
              </select>
              ${!f.enlazado && puedeEditar() ? `<label class="pl-chk"><input type="checkbox" data-pl-save="${i}"${f.guardarEq ? ' checked' : ''}> Guardar esta equivalencia para próximos pedidos</label>` : ''}
            </td>
            <td>
              <input type="text" data-pl-val="${i}" value="${h(f.valor)}" class="pl-val-in" placeholder="p. ej. 5 o 10+2">
              ${f.aviso ? `<div class="mut warn">${h(f.aviso)}</div>` : ''}
            </td>
            ${cfg.col_obs ? `<td><input type="text" data-pl-obs="${i}" value="${h(f.obs)}" placeholder="Opcional"></td>` : ''}
          </tr>`).join('')}
        </table></div>
        <label style="display:block;margin-top:10px">Observaciones generales del pedido<input type="text" id="pl-notas" value="${h(notas)}" placeholder="Opcional (palet, horario, promo…)" style="width:100%"></label>
        <div class="row" style="margin-top:14px;justify-content:space-between">
          <a href="#/plantillas-compra" class="btn sm sec" id="pl-gestionar">Gestionar plantillas y equivalencias</a>
          <div class="row">
            <button type="button" class="btn sec" id="pl-cancelar">Cancelar</button>
            <button type="button" class="btn" id="pl-descargar">Descargar Excel relleno</button>
          </div>
        </div>
      </div>`

      const cerrar = () => bg.remove()
      bg.querySelector('#pl-cerrar').onclick = cerrar
      bg.querySelector('#pl-cancelar').onclick = cerrar
      bg.querySelector('#pl-gestionar').onclick = cerrar
      bg.onclick = (e) => { if (e.target === bg) cerrar() }
      bg.querySelector('#pl-sel').onchange = (e) => { actual = plantillas.find((p) => p.id === e.target.value) || actual; calcularFilas(); pintar() }
      bg.querySelector('#pl-fecha').oninput = (e) => { fecha = e.target.value }
      bg.querySelector('#pl-num').oninput = (e) => { numero = e.target.value }
      bg.querySelector('#pl-notas').oninput = (e) => { notas = e.target.value }
      bg.querySelectorAll('[data-pl-fila]').forEach((el) => {
        el.onchange = () => {
          const idx = +el.dataset.plFila, fila = el.value ? +el.value : ''
          const f = filasEstado[idx]; f.fila = fila
          const item = cat.find((c) => c.fila === fila)
          if (item && item.ud_caja) {
            f.udsCaja = Number(item.ud_caja) || f.udsCaja
            if (!f.valorEditado) {
              const calc = calcularCantidad(f.udsOrig, f.uniOrig, f.modoPl, f.udsCaja)
              if (f.uniOrig !== f.modoPl) f.valor = calc.valor
              f.aviso = calc.aviso
            } else {
              f.aviso = ''
            }
          }
          if (fila && !f.enlazado && puedeEditar()) f.guardarEq = true
          pintar()
        }
      })
      bg.querySelectorAll('[data-pl-save]').forEach((el) => { el.onchange = () => { filasEstado[+el.dataset.plSave].guardarEq = el.checked } })
      bg.querySelectorAll('[data-pl-val]').forEach((el) => {
        el.oninput = () => {
          const f = filasEstado[+el.dataset.plVal]
          f.valor = el.value
          f.valorEditado = true
          if (f.aviso) { f.aviso = ''; el.parentElement?.querySelector('.warn')?.remove() }
        }
      })
      bg.querySelectorAll('[data-pl-obs]').forEach((el) => { el.oninput = () => { filasEstado[+el.dataset.plObs].obs = el.value } })

      bg.querySelector('#pl-descargar').onclick = async (e) => {
        const btn = e.target
        const activas = filasEstado.filter((f) => f.fila && String(f.valor).trim() !== '')
        if (!activas.length) return toast('Elige al menos una fila y una cantidad antes de descargar')
        btn.disabled = true
        try {
          // Guardar nuevas equivalencias marcadas para recordarlas en próximos pedidos
          const nuevasEq = filasEstado.filter((f) => f.fila && f.guardarEq && !f.enlazado)
          if (nuevasEq.length && puedeEditar()) {
            const lista = [...(actual.equivalencias || [])]
            for (const f of nuevasEq) {
              const item = cat.find((c) => c.fila === Number(f.fila))
              if (!item) continue
              const iExist = lista.findIndex((x) => String(x.cod_sage) === String(f.cod))
              const reg = { cod_sage: f.cod, nombre_sage: f.nombre, fila: item.fila, ref_bodega: item.ref, nombre_bodega: item.nombre, unidad_plantilla: cfg.modo_cantidad || 'cajas', uds_caja: f.udsCaja || item.ud_caja || 1 }
              if (iExist >= 0) lista[iExist] = reg; else lista.push(reg)
            }
            await api('tn_plantillas_compra?id=eq.' + encodeURIComponent(actual.id), 'PATCH', { equivalencias: lista, actualizado: new Date().toISOString() })
            actual.equivalencias = lista
          }
          await generarYDescargarExcel(actual, { fecha, numero, notas, lineas: activas })
          cerrar()
        } catch (err) {
          toast('No se pudo generar el Excel: ' + err.message, 6000)
        } finally { btn.disabled = false }
      }
    }

    calcularFilas()
    document.body.appendChild(bg)
    pintar()
  }

  // ---------- Pantalla completa #/plantillas-compra ----------
  async function vista() {
    preparar('plantillas-compra', 'Plantillas de bodegas')
    if (!puedeVer()) { $('#main').innerHTML = '<h1>Plantillas de bodegas</h1><div class="card">Su puesto no tiene acceso a compras.</div>'; return }
    $('#main').innerHTML = '<h1>Plantillas Excel de bodegas</h1><div class="mut">Cargando plantillas…</div>'
    let plantillas = []
    try { plantillas = await listarPlantillas() } catch (e) { $('#main').innerHTML = `<h1>Plantillas Excel de bodegas</h1><div class="card">No se pudieron cargar: ${h(e.message)}</div>`; return }

    let vistaActual = 'lista' // 'lista' | 'editar' | 'equivalencias'
    let sel = null

    const pintarLista = () => {
      vistaActual = 'lista'; sel = null
      const grupos = [...new Set(plantillas.map((p) => p.grupo || 'Sin grupo'))]
      $('#main').innerHTML = `<h1>Plantillas Excel de bodegas</h1>
        <p class="mut">Guarde una vez el Excel de cada bodega o grupo y enlace solo los artículos de Sage que trabajáis. Así, al hacer un pedido (desde Sage o desde Mis compras), se descarga el mismo Excel de la bodega relleno y sin erratas.</p>
        <div class="row" style="margin-bottom:14px">
          ${puedeEditar() ? '<button class="btn" id="pl-nueva">+ Subir nueva plantilla (.xlsx)</button>' : ''}
          <a class="btn sec" href="#/v/compras">Pedidos de compra de Sage</a>
          <a class="btn sec" href="#/miscompras">Mis compras (borradores)</a>
        </div>
        ${plantillas.length ? grupos.map((g) => `<h2 style="margin-top:16px">${h(g)}</h2><div class="pl-cards">${plantillas.filter((p) => (p.grupo || 'Sin grupo') === g).map((p) => {
          const cfg = p.config || {}
          return `<div class="card pl-card">
            <h3>${h(p.nombre)}</h3>
            <div class="mut">${h(p.archivo_nombre)} · Hoja «${h(cfg.hoja || '')}» · ${(cfg.catalogo || []).length} filas en plantilla · <b>${(p.equivalencias || []).length} artículos enlazados</b></div>
            <div class="mut">Pide cantidades en <b>${cfg.modo_cantidad === 'botellas' ? 'botellas / unidades' : 'cajas'}</b> (columna ${h(cfg.col_cantidad || '?')})</div>
            <div class="row" style="margin-top:10px">
              <button class="btn sm" data-eq="${h(p.id)}">Equivalencias (${(p.equivalencias || []).length})</button>
              ${puedeEditar() ? `<button class="btn sm sec" data-cfg="${h(p.id)}">Configurar / Cambiar Excel</button><button class="btn sm sec" data-del="${h(p.id)}">Borrar</button>` : ''}
            </div>
          </div>`
        }).join('')}</div>`).join('') : '<div class="card mut">Todavía no hay plantillas guardadas.</div>'}`

      if ($('#pl-nueva')) $('#pl-nueva').onclick = () => pintarEditor(null)
      $('#main').querySelectorAll('[data-eq]').forEach((b) => { b.onclick = () => pintarEquivalencias(plantillas.find((p) => p.id === b.dataset.eq)) })
      $('#main').querySelectorAll('[data-cfg]').forEach((b) => { b.onclick = () => pintarEditor(plantillas.find((p) => p.id === b.dataset.cfg)) })
      $('#main').querySelectorAll('[data-del]').forEach((b) => {
        b.onclick = async () => {
          const p = plantillas.find((x) => x.id === b.dataset.del)
          if (!p || !confirm(`¿Borrar la plantilla «${p.nombre}» y sus equivalencias?`)) return
          try { await api('tn_plantillas_compra?id=eq.' + encodeURIComponent(p.id), 'DELETE'); plantillas = plantillas.filter((x) => x.id !== p.id); toast('Plantilla borrada'); pintarLista() }
          catch (err) { toast('No se pudo borrar: ' + err.message, 5000) }
        }
      })
    }

    const pintarEditor = (pl) => {
      vistaActual = 'editar'; sel = pl
      let nuevoB64 = null, nuevoNombre = pl?.archivo_nombre || '', hojas = pl?.config?.hoja ? [pl.config.hoja] : []
      let cfg = structuredClone(pl?.config || { hoja: '', fila_inicio: 2, fila_fin: 100, col_nombre: 'A', col_ref: '', col_ean: '', col_formato: '', col_ud_caja: '', col_cantidad: 'C', col_obs: '', modo_cantidad: 'cajas', limpiar_cols: [], cabecera: {}, catalogo: [] })
      let nuevoWB = null

      const render = () => {
        const cab = cfg.cabecera || {}
        $('#main').innerHTML = `<h1>${pl ? 'Configurar plantilla: ' + h(pl.nombre) : 'Subir nueva plantilla de bodega'}</h1>
          <p><button type="button" class="btn sm sec" id="pl-volver">← Volver a plantillas</button></p>
          <form class="card pl-form" id="pl-form">
            <div class="pl-grid">
              <label>Nombre de la bodega<input id="f-nombre" required maxlength="200" value="${h(pl?.nombre || '')}" placeholder="Ej. Bodegas Luis Cañas"></label>
              <label>Grupo de bodegas<input id="f-grupo" maxlength="200" value="${h(pl?.grupo || '')}" placeholder="Ej. Familia Luis Cañas"></label>
              <label>Palabras para sugerirla en pedidos<input id="f-pat" maxlength="500" value="${h(pl?.proveedor_patron || '')}" placeholder="Ej. luis cañas, familia luiscañas"></label>
            </div>
            <label style="display:block;margin-top:10px">Archivo Excel de la bodega (.xlsx)
              <input type="file" id="f-file" accept=".xlsx">
              <div class="mut">${nuevoNombre ? 'Archivo actual: <b>' + h(nuevoNombre) + '</b>' : 'Sube el .xlsx original de la bodega.'} Si es un .xls antiguo, ábrelo en Excel → Guardar como → Libro de Excel (.xlsx).</div>
            </label>
            <h3 style="margin-top:14px">Columnas de la plantilla</h3>
            <div class="pl-grid">
              <label>Hoja del Excel${hojas.length > 1 ? `<select id="f-hoja">${hojas.map((s) => `<option value="${h(s)}"${s === cfg.hoja ? ' selected' : ''}>${h(s)}</option>`).join('')}</select>` : `<input id="f-hoja" required value="${h(cfg.hoja || '')}" placeholder="Ej. PEDIDO o Hoja1">`}</label>
              <label>Primera fila de productos<input type="number" id="f-ini" min="1" value="${h(cfg.fila_inicio || 2)}" required></label>
              <label>Última fila de productos<input type="number" id="f-fin" min="1" value="${h(cfg.fila_fin || 100)}" required></label>
              <label>Columna nombre/vino<input id="f-cnom" value="${h(cfg.col_nombre || 'A')}" required maxlength="3"></label>
              <label>Columna cantidad a rellenar<input id="f-ccant" value="${h(cfg.col_cantidad || 'C')}" required maxlength="3"></label>
              <label>La plantilla pide<select id="f-modo"><option value="cajas"${cfg.modo_cantidad === 'cajas' ? ' selected' : ''}>Cajas</option><option value="botellas"${cfg.modo_cantidad === 'botellas' ? ' selected' : ''}>Botellas / unidades</option></select></label>
              <label>Columna referencia bodega (opcional)<input id="f-cref" value="${h(cfg.col_ref || '')}" maxlength="3" placeholder="Ej. B"></label>
              <label>Columna EAN (opcional)<input id="f-cean" value="${h(cfg.col_ean || '')}" maxlength="3" placeholder="Ej. D"></label>
              <label>Columna formato/capacidad (opcional)<input id="f-cfmt" value="${h(cfg.col_formato || '')}" maxlength="3" placeholder="Ej. C"></label>
              <label>Columna uds./caja (opcional)<input id="f-cud" value="${h(cfg.col_ud_caja || '')}" maxlength="3" placeholder="Ej. D"></label>
              <label>Columna observaciones línea (opcional)<input id="f-cobs" value="${h(cfg.col_obs || '')}" maxlength="3" placeholder="Ej. G"></label>
              <label>Celda fecha pedido (opcional)<input id="f-cfecha" value="${h(cab.fecha || '')}" maxlength="6" placeholder="Ej. K3"></label>
              <label>Celda nº pedido (opcional)<input id="f-cped" value="${h(cab.pedido || '')}" maxlength="6" placeholder="Ej. C4"></label>
              <label>Celda notas generales (opcional)<input id="f-cnot" value="${h(cab.notas || '')}" maxlength="6" placeholder="Ej. A29"></label>
            </div>
            <div class="mut" id="f-resumen" style="margin-top:8px">Filas detectadas en el catálogo de la plantilla: <b>${(cfg.catalogo || []).length}</b></div>
            <div class="row" style="margin-top:14px">
              <button class="btn" id="f-guardar">Guardar plantilla</button>
              <button type="button" class="btn sec" id="f-cancelar">Cancelar</button>
            </div>
          </form>`

        $('#pl-volver').onclick = pintarLista
        $('#f-cancelar').onclick = pintarLista
        $('#f-file').onchange = async (e) => {
          const f = e.target.files?.[0]; if (!f) return
          if (!/\.xlsx$/i.test(f.name)) { toast('Sube un archivo .xlsx (si es .xls, guárdalo antes como .xlsx en Excel)', 6000); e.target.value = ''; return }
          try {
            toast('Leyendo el Excel…')
            const buf = await f.arrayBuffer()
            const res = await analizarXlsx(buf)
            nuevoB64 = bufAB64(buf)
            nuevoNombre = f.name
            hojas = res.hojas
            const ExcelJS = await cargarExcelJS()
            nuevoWB = new ExcelJS.Workbook(); await nuevoWB.xlsx.load(buf)
            if (!pl) cfg = res.cfg
            else {
              cfg.catalogo = extraerCatalogoDeWB(nuevoWB, cfg)
              if (!cfg.catalogo.length) cfg = res.cfg
            }
            if (!$('#f-nombre').value.trim()) $('#f-nombre').value = f.name.replace(/\.xlsx$/i, '')
            render()
            toast(`Excel leído: ${cfg.catalogo.length} filas de productos detectadas`)
          } catch (err) { toast('No se pudo leer el Excel: ' + err.message, 6000) }
        }
        $('#pl-form').onsubmit = async (e) => {
          e.preventDefault()
          if (!pl && !nuevoB64) return toast('Sube primero el archivo .xlsx de la bodega')
          const btn = $('#f-guardar'); btn.disabled = true
          try {
            const up = (id) => ($(id)?.value || '').trim().toUpperCase().replace(/[^A-Z]/g, '')
            const upCell = (id) => ($(id)?.value || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '')
            const baseCfg = pl?.config || cfg
            const nextCfg = structuredClone(cfg)
            const prevCant = baseCfg.col_cantidad || ''
            const prevObs = baseCfg.col_obs || ''
            nextCfg.hoja = $('#f-hoja').value.trim()
            nextCfg.fila_inicio = +$('#f-ini').value || 2
            nextCfg.fila_fin = +$('#f-fin').value || 100
            nextCfg.col_nombre = up('#f-cnom') || 'A'
            nextCfg.col_cantidad = up('#f-ccant') || 'C'
            nextCfg.modo_cantidad = $('#f-modo').value
            nextCfg.col_ref = up('#f-cref')
            nextCfg.col_ean = up('#f-cean')
            nextCfg.col_formato = up('#f-cfmt')
            nextCfg.col_ud_caja = up('#f-cud')
            nextCfg.col_obs = up('#f-cobs')
            const quitarLimpiar = new Set([prevCant !== nextCfg.col_cantidad ? prevCant : '', prevObs !== nextCfg.col_obs ? prevObs : ''].filter(Boolean))
            nextCfg.limpiar_cols = [...new Set([...(baseCfg.limpiar_cols || []).filter((c) => !quitarLimpiar.has(c)), nextCfg.col_cantidad, nextCfg.col_obs].filter(Boolean))]
            nextCfg.cabecera = { ...(nextCfg.cabecera || {}), fecha: upCell('#f-cfecha'), pedido: upCell('#f-cped'), notas: upCell('#f-cnot') }
            const cambioEstructura = !!(pl && !nuevoWB && (
              (baseCfg.hoja || '') !== (nextCfg.hoja || '') ||
              Number(baseCfg.fila_inicio) !== Number(nextCfg.fila_inicio) ||
              Number(baseCfg.fila_fin) !== Number(nextCfg.fila_fin) ||
              (baseCfg.col_nombre || '') !== (nextCfg.col_nombre || '') ||
              (baseCfg.col_ref || '') !== (nextCfg.col_ref || '') ||
              (baseCfg.col_ean || '') !== (nextCfg.col_ean || '') ||
              (baseCfg.col_formato || '') !== (nextCfg.col_formato || '') ||
              (baseCfg.col_ud_caja || '') !== (nextCfg.col_ud_caja || '') ||
              (baseCfg.modo_cantidad || '') !== (nextCfg.modo_cantidad || '')
            ))
            let wbParaCat = nuevoWB
            if (cambioEstructura) {
              const [ExcelJS, archRows] = await Promise.all([
                cargarExcelJS(),
                api('tn_plantillas_compra_archivo?select=archivo_b64&plantilla_id=eq.' + encodeURIComponent(pl.id)),
              ])
              if (!archRows?.length || !archRows[0].archivo_b64) throw new Error('No se encontró el archivo Excel guardado de esta plantilla')
              wbParaCat = new ExcelJS.Workbook()
              await wbParaCat.xlsx.load(b64ABuf(archRows[0].archivo_b64))
            }
            if (wbParaCat) {
              if (!wbParaCat.getWorksheet(nextCfg.hoja)) {
                throw new Error(`No existe la hoja «${nextCfg.hoja}» en el Excel (disponibles: ${wbParaCat.worksheets.map((s) => s.name).join(', ')})`)
              }
              nextCfg.catalogo = extraerCatalogoDeWB(wbParaCat, nextCfg)
            }
            let equivalencias = pl?.equivalencias || []
            let msgRe = ''
            if (pl && (nuevoB64 || cambioEstructura) && equivalencias.length) {
              const mismaHoja = !nuevoB64 && (baseCfg.hoja || '') === (nextCfg.hoja || '')
              const usarRef = !mismaHoja || (baseCfg.col_ref || '') === (nextCfg.col_ref || '')
              const r = reenlazarEquivalencias(equivalencias, nextCfg.catalogo || [], mismaHoja, usarRef)
              equivalencias = r.conservadas
              msgRe = r.perdidas.length ? ` · ${r.conservadas.length} enlaces conservados, ${r.perdidas.length} cambiaron de referencia` : ` · los ${r.conservadas.length} enlaces se han mantenido`
            }
            const datos = {
              nombre: $('#f-nombre').value.trim(),
              grupo: $('#f-grupo').value.trim(),
              proveedor_patron: $('#f-pat').value.trim(),
              archivo_nombre: nuevoNombre,
              config: nextCfg,
              equivalencias,
              actualizado: new Date().toISOString(),
            }
            let id = pl?.id
            if (pl) {
              await api('tn_plantillas_compra?id=eq.' + encodeURIComponent(pl.id), 'PATCH', datos)
            } else {
              id = crypto.randomUUID()
              await api('tn_plantillas_compra', 'POST', { id, ...datos })
            }
            if (nuevoB64) {
              await api('tn_plantillas_compra_archivo?on_conflict=plantilla_id', 'POST', { plantilla_id: id, archivo_b64: nuevoB64, actualizado: new Date().toISOString() })
            }
            plantillas = await listarPlantillas()
            toast('Plantilla guardada' + msgRe, 5000)
            pintarEquivalencias(plantillas.find((x) => x.id === id))
          } catch (err) { toast('No se pudo guardar: ' + err.message, 6000) } finally { btn.disabled = false }
        }
      }
      render()
    }

    const pintarEquivalencias = (pl) => {
      if (!pl) return pintarLista()
      vistaActual = 'equivalencias'; sel = pl
      const cfg = pl.config || {}, cat = cfg.catalogo || []
      let resultadosSage = []

      const guardarLista = async (nuevaLista, msg) => {
        await api('tn_plantillas_compra?id=eq.' + encodeURIComponent(pl.id), 'PATCH', { equivalencias: nuevaLista, actualizado: new Date().toISOString() })
        pl.equivalencias = nuevaLista
        if (msg) toast(msg)
        render()
      }

      const render = () => {
        const eqs = pl.equivalencias || []
        const yaEnlazados = new Set(eqs.map((e) => String(e.cod_sage)))
        $('#main').innerHTML = `<h1>Equivalencias: ${h(pl.nombre)}</h1>
          <p class="mut">Aquí enlazas <b>solo los artículos de Sage que trabajáis</b> con su fila exacta en «${h(pl.archivo_nombre)}» (${cat.length} filas en el catálogo de la bodega).</p>
          <p><button type="button" class="btn sm sec" id="eq-volver">← Volver a plantillas</button></p>
          ${puedeEditar() ? `<div class="card">
            <h3>Añadir artículos de Sage</h3>
            <div class="row">
              <input type="search" id="eq-q" placeholder="Buscar artículo de Sage por nombre, código, EAN o bodega" style="flex:1;min-width:220px">
              <button type="button" class="btn sm" id="eq-buscar">Buscar en Sage</button>
              <button type="button" class="btn sm sec" id="eq-bodega">Traer artículos de esta bodega</button>
            </div>
            <div id="eq-res" style="margin-top:10px"></div>
          </div>` : ''}
          <h2 style="margin-top:16px">Artículos enlazados (${eqs.length})</h2>
          ${eqs.length ? `<div class="tabla"><table>
            <tr><th>Artículo de Sage</th><th>Fila en el Excel de la bodega</th><th>Uds./caja</th>${puedeEditar() ? '<th></th>' : ''}</tr>
            ${eqs.map((e, i) => `<tr>
              <td><b>${h(e.nombre_sage)}</b><div class="mut">${h(e.cod_sage)}</div></td>
              <td>${puedeEditar()
                ? `<select data-eq-fila="${i}" class="pl-fila-sel">${cat.map((c) => `<option value="${h(c.fila)}"${Number(c.fila) === Number(e.fila) ? ' selected' : ''}>F${h(c.fila)}${c.ref ? ' · ' + h(c.ref) : ''} · ${h(c.nombre)}${c.formato ? ' (' + h(c.formato) + ')' : ''}${Number(c.ud_caja) > 1 ? ' [c/' + h(c.ud_caja) + ']' : ''}</option>`).join('')}</select>`
                : `Fila ${h(e.fila)}${e.ref_bodega ? ' · ' + h(e.ref_bodega) : ''} · ${h(e.nombre_bodega)}`}</td>
              <td>${puedeEditar() ? `<input type="number" min="1" step="1" value="${h(e.uds_caja || 6)}" data-eq-ud="${i}" style="width:70px">` : h(e.uds_caja || 1)}</td>
              ${puedeEditar() ? `<td><button type="button" class="btn sm sec" data-eq-del="${i}">Quitar</button></td>` : ''}
            </tr>`).join('')}
          </table></div>` : '<div class="card mut">Aún no hay artículos enlazados. Busca un artículo arriba para enlazarlo.</div>'}`

        $('#eq-volver').onclick = pintarLista
        if (!puedeEditar()) return

        const pintarRes = () => {
          const box = $('#eq-res')
          if (!resultadosSage.length) { box.innerHTML = ''; return }
          const libres = resultadosSage.filter((a) => !yaEnlazados.has(String(a.cod)))
          if (!libres.length) { box.innerHTML = '<div class="mut">Todos los artículos encontrados ya están enlazados.</div>'; return }
          box.innerHTML = `<div class="tabla"><table><tr><th>Artículo en Sage</th><th>Fila sugerida en el Excel</th><th>Uds./caja</th><th></th></tr>
            ${libres.map((a, i) => {
              const sug = sugerirFila(a, cat)
              return `<tr>
                <td><b>${h(a.nombre)}</b><div class="mut">${h(a.cod)}${a.bodega ? ' · ' + h(a.bodega) : ''}${a.ean ? ' · EAN ' + h(a.ean) : ''}</div></td>
                <td><select data-add-fila="${i}" class="pl-fila-sel">
                  <option value="">— Elegir fila del Excel —</option>
                  ${cat.map((c) => `<option value="${h(c.fila)}"${sug && Number(c.fila) === Number(sug.fila) ? ' selected' : ''}>F${h(c.fila)}${c.ref ? ' · ' + h(c.ref) : ''} · ${h(c.nombre)}${c.formato ? ' (' + h(c.formato) + ')' : ''}${Number(c.ud_caja) > 1 ? ' [c/' + h(c.ud_caja) + ']' : ''}</option>`).join('')}
                </select></td>
                <td><input type="number" min="1" step="1" value="${h(sug?.ud_caja || (cfg.modo_cantidad === 'cajas' ? 6 : 1))}" data-add-ud="${i}" style="width:70px"></td>
                <td><button type="button" class="btn sm" data-add-ok="${i}">Enlazar</button></td>
              </tr>`
            }).join('')}</table></div>`
          box.querySelectorAll('[data-add-fila]').forEach((s) => {
            s.onchange = () => {
              const item = cat.find((c) => c.fila === +s.value)
              const udIn = box.querySelector(`[data-add-ud="${s.dataset.addFila}"]`)
              if (item && item.ud_caja && udIn) udIn.value = item.ud_caja
            }
          })
          box.querySelectorAll('[data-add-ok]').forEach((b) => {
            b.onclick = async () => {
              const idx = +b.dataset.addOk, art = libres[idx]
              const fila = +box.querySelector(`[data-add-fila="${idx}"]`).value
              const ud = Math.max(1, +box.querySelector(`[data-add-ud="${idx}"]`).value || 1)
              if (!fila) return toast('Elige primero la fila de la plantilla')
              const item = cat.find((c) => c.fila === fila)
              if (!item) return
              b.disabled = true
              try {
                const nueva = [...eqs, { cod_sage: art.cod, nombre_sage: art.nombre, fila: item.fila, ref_bodega: item.ref, nombre_bodega: item.nombre, unidad_plantilla: cfg.modo_cantidad || 'cajas', uds_caja: ud }]
                await guardarLista(nueva, 'Artículo enlazado')
              } catch (err) { toast('No se pudo guardar: ' + err.message, 5000); b.disabled = false }
            }
          })
        }

        const buscarSage = async (texto) => {
          const q = texto.trim().replace(/[%_,()."\\]/g, ' ')
          if (q.length < 2) return toast('Escribe al menos dos letras o cifras')
          $('#eq-res').innerHTML = '<div class="mut">Buscando en Sage…</div>'
          try {
            const qn = norm(q), f = encodeURIComponent('*' + q + '*'), fn = encodeURIComponent('*' + qn + '*')
            resultadosSage = (await api(`sage_articulos?select=cod,nombre,ean,bodega,volumen&baja=is.false&or=(nombre_n.ilike.${fn},cod.ilike.${f},ean.ilike.${f},bodega.ilike.${f})&order=nombre.asc&limit=40`)) || []
            if (!resultadosSage.length) $('#eq-res').innerHTML = '<div class="mut">Ningún artículo de Sage coincide.</div>'
            else pintarRes()
          } catch (err) { $('#eq-res').innerHTML = `<div class="mut ko">Error buscando en Sage: ${h(err.message)}</div>` }
        }

        $('#eq-buscar').onclick = () => buscarSage($('#eq-q').value)
        $('#eq-q').onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); buscarSage($('#eq-q').value) } }
        $('#eq-bodega').onclick = () => {
          const primer = (pl.proveedor_patron || pl.grupo || pl.nombre).split(',')[0].trim()
          $('#eq-q').value = primer
          buscarSage(primer)
        }
        $('#main').querySelectorAll('[data-eq-fila]').forEach((s) => {
          s.onchange = async () => {
            const idx = +s.dataset.eqFila, item = cat.find((c) => c.fila === +s.value)
            if (!item) return
            const copia = structuredClone(eqs)
            copia[idx] = { ...copia[idx], fila: item.fila, ref_bodega: item.ref, nombre_bodega: item.nombre, uds_caja: item.ud_caja || copia[idx].uds_caja }
            try { await guardarLista(copia, 'Equivalencia actualizada') } catch (err) { toast('Error: ' + err.message, 5000) }
          }
        })
        $('#main').querySelectorAll('[data-eq-ud]').forEach((inp) => {
          inp.onchange = async () => {
            const idx = +inp.dataset.eqUd, copia = structuredClone(eqs)
            copia[idx].uds_caja = Math.max(1, +inp.value || 1)
            try { await guardarLista(copia, 'Unidades por caja guardadas') } catch (err) { toast('Error: ' + err.message, 5000) }
          }
        })
        $('#main').querySelectorAll('[data-eq-del]').forEach((b) => {
          b.onclick = async () => {
            const idx = +b.dataset.eqDel, copia = eqs.filter((_, i) => i !== idx)
            try { await guardarLista(copia, 'Equivalencia quitada') } catch (err) { toast('Error: ' + err.message, 5000) }
          }
        })
        pintarRes()
      }
      render()
    }

    pintarLista()
  }

  return { vista, abrirModalExportar }
}

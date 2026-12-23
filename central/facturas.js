/* Facturas adaptadas: cargar facturas de Sage 50, adaptar conceptos manteniendo los 3 tipos de IVA (21%, 10%, 4%), guardar historial e imprimir con logotipo y datos fiscales. */
'use strict'
window.TNFacturas = function ({ Nube, P, $, h, toast, preparar }) {
  const api = (...a) => Nube.api(...a)
  const red = (n) => Math.round((Number(n) || 0) * 100) / 100
  const eur = (n) => red(n).toLocaleString('es-ES', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' €'
  const num = (n, d = 2) => (Number(n) || 0).toLocaleString('es-ES', { minimumFractionDigits: d, maximumFractionDigits: d })
  const cantFmt = (n) => {
    const x = Number(n) || 0
    return Number.isInteger(x) ? String(x) : x.toLocaleString('es-ES', { minimumFractionDigits: 0, maximumFractionDigits: 3 })
  }
  const fEs = (s) => (s && /^\d{4}-\d{2}-\d{2}/.test(s) ? s.slice(8, 10) + '/' + s.slice(5, 7) + '/' + s.slice(0, 4) : s || '')
  const hoyISO = () => new Date().toLocaleDateString('sv-SE')

  const DEF_EMPRESA = {
    razon: 'CONSTANTIN BECERRA, S.L.',
    nif: 'B21295688',
    direccion: 'C/ Fernando El Católico, 34',
    cp_poblacion: '21003 Huelva',
    telefono: '959 541 579 · Oficinas 959 541 578',
    email: 'tnh@tierranuestrahuelva.es',
    web: 'www.tierranuestrahuelva.es',
    iban: 'ES78 2100 8475 9402 0023 3650',
    rgseaa: 'R.G.S.E.A.A. 40.054787/H',
    registro_mercantil: 'Tomo: 568 Libro: 0 Folio: 177 Sección: 8 Hoja: H-8661/H Inscripción: 1ª Fecha: 08/05/2000 Registro Mercantil de Huelva',
    pie_legal: 'Pago mediante transferencia bancaria, efectivo, tarjeta (TPV) o Bizum.',
  }

  let tab = 'sage' // 'sage' | 'editor' | 'historial' | 'ajustes'
  let conceptos = []
  let empresa = { ...DEF_EMPRESA }
  let sageLista = []
  let sageFiltro = ''
  let historial = []
  let histFiltro = ''
  let cargando = false
  let verOrigSage = false
  let buscarCliAbierto = false
  let cliRes = []
  let fac = nuevaVacia()

  function nuevaVacia() {
    return {
      id: null,
      factura_sage: null,
      numero: '',
      fecha: hoyISO(),
      fecha_operacion: hoyISO(),
      cliente_cod: '',
      cliente_nombre: '',
      cliente_nif: '',
      cliente_direccion: '',
      cliente_poblacion: '',
      cliente_conceptos: {},
      forma_pago: 'Transferencia bancaria',
      notas: '',
      lineas: [{ concepto: 'Regalos de empresa en caja con logotipo o anagrama de la empresa, reparto a domicilio', cantidad: 1, pvp_iva: 0, total_iva: 0, iva: 21 }],
      sageOrig: null,
    }
  }

  function permitido() {
    const r = Nube.perfil?.rol
    return r === 'gerente' || r === 'oficina' || r === 'dependienta'
  }

  function conceptoSugerido(iva, cliCon) {
    const v = Number(iva)
    const cc = cliCon || fac?.cliente_conceptos || {}
    if (cc && typeof cc === 'object' && cc[String(v)]) return cc[String(v)]
    const exacto = conceptos.find((c) => Number(c.iva_sugerido) === v)
    if (exacto) return exacto.texto
    if (v === 10) return 'Almuerzo'
    if (v === 4) return 'Productos de alimentación básicos'
    return 'Regalos de empresa en caja con logotipo o anagrama de la empresa, reparto a domicilio'
  }

  function calcular(lineas) {
    const mapa = new Map()
    const out = (lineas || []).map((l) => {
      const cantidad = Number(l.cantidad) || 0
      const iva = Number(l.iva) || 0
      const factor = 1 + iva / 100
      let total
      if (l.total_iva != null) total = red(l.total_iva)
      else if (l.pvp_iva != null) total = red(cantidad * (Number(l.pvp_iva) || 0))
      else total = red(red(cantidad * (Number(l.precio_unit) || 0)) * factor)
      const base = factor ? red(total / factor) : total
      const cuota = red(total - base)
      const pvp_iva = cantidad ? Math.round((total / cantidad) * 10000) / 10000 : total
      const precio_unit = cantidad ? Math.round((base / cantidad) * 10000) / 10000 : base
      const k = String(iva)
      if (!mapa.has(k)) mapa.set(k, { iva, total: 0 })
      const g = mapa.get(k)
      g.total = red(g.total + total)
      return { concepto: l.concepto || '', cantidad, pvp_iva, total_iva: total, precio_unit, iva, base, cuota, total }
    })
    const resumen = [...mapa.values()]
      .filter((g) => g.total !== 0 || out.length <= 1)
      .sort((a, b) => b.iva - a.iva)
      .map((g) => {
        const factor = 1 + g.iva / 100
        const base = factor ? red(g.total / factor) : red(g.total)
        const cuota = red(g.total - base)
        return { iva: g.iva, base, cuota, total: red(g.total) }
      })
    const total = red(resumen.reduce((s, g) => s + g.total, 0))
    const base_total = red(resumen.reduce((s, g) => s + g.base, 0))
    const iva_total = red(resumen.reduce((s, g) => s + g.cuota, 0))
    return { lineas: out, resumen, base_total, iva_total, total }
  }

  async function cargarBase() {
    try {
      const [cs, cf] = await Promise.all([
        api('tn_facturas_conceptos?select=id,texto,iva_sugerido,orden&order=orden.asc,texto.asc'),
        api('tn_facturas_config?select=id,datos&id=eq.empresa'),
      ])
      if (Array.isArray(cs)) conceptos = cs
      if (cf?.[0]?.datos) empresa = { ...DEF_EMPRESA, ...cf[0].datos }
    } catch (e) {
      toast('No se pudo cargar la configuración: ' + e.message, 4500)
    }
  }

  async function buscarSage(texto) {
    cargando = true; pintar()
    try {
      sageLista = await api('rpc/tn_facturas_sage_buscar', 'POST', { p_texto: texto || '', p_limite: 50 }) || []
    } catch (e) {
      toast('No se pudieron cargar las facturas de Sage: ' + e.message, 4500)
      sageLista = []
    }
    cargando = false; pintar()
  }

  async function cargarHistorial() {
    cargando = true; pintar()
    try {
      historial = await api('tn_facturas_adaptadas?select=*&order=fecha.desc,creado.desc&limit=100') || []
    } catch (e) {
      toast('No se pudo cargar el historial: ' + e.message, 4500)
      historial = []
    }
    cargando = false; pintar()
  }

  function lineasAgrupadasDesdeSage(det) {
    const t = det.totales_iva || []
    const cc = det.cliente?.conceptos || fac?.cliente_conceptos || {}
    if (!t.length) return [{ concepto: conceptoSugerido(21, cc), cantidad: 1, pvp_iva: 0, total_iva: 0, iva: 21 }]
    return t.map((g) => {
      const tot = red(g.total)
      return {
        concepto: conceptoSugerido(g.iva, cc),
        cantidad: 1,
        pvp_iva: tot,
        total_iva: tot,
        iva: Number(g.iva),
      }
    })
  }

  function lineasDetalleDesdeSage(det) {
    const ls = (det.lineas || []).filter((l) => Number(l.importe) !== 0 || Number(l.importe_iva) !== 0)
    if (!ls.length) return lineasAgrupadasDesdeSage(det)
    return ls.map((l) => {
      const u = Number(l.unidades) || 1
      const tot = red(l.importe_iva)
      return {
        concepto: l.descripcion || conceptoSugerido(l.iva_pct),
        cantidad: u,
        pvp_iva: u ? Math.round((tot / u) * 10000) / 10000 : tot,
        total_iva: tot,
        iva: Number(l.iva_pct),
      }
    })
  }

  async function abrirDesdeSage(numFac) {
    toast('Cargando factura ' + numFac + '…', 1500)
    try {
      const det = await api('rpc/tn_factura_sage_detalle', 'POST', { p_factura: numFac })
      if (!det || !det.factura) return toast('No se encontró la factura ' + numFac)
      fac = {
        id: null,
        factura_sage: det.factura,
        numero: det.factura,
        fecha: det.fecha || hoyISO(),
        fecha_operacion: det.fecha || hoyISO(),
        cliente_cod: det.cliente?.cod || '',
        cliente_nombre: det.cliente?.nombre || '',
        cliente_nif: det.cliente?.nif || '',
        cliente_direccion: det.cliente?.direccion || '',
        cliente_poblacion: det.cliente?.poblacion || '',
        cliente_conceptos: det.cliente?.conceptos || {},
        forma_pago: 'Transferencia bancaria',
        notas: '',
        lineas: lineasAgrupadasDesdeSage(det),
        sageOrig: det,
      }
      verOrigSage = false
      buscarCliAbierto = false
      tab = 'editor'
      pintar()
    } catch (e) {
      toast('Error al cargar la factura: ' + e.message, 5000)
    }
  }

  function abrirDesdeHistorial(item, duplicar = false) {
    fac = {
      id: duplicar ? null : item.id,
      factura_sage: item.factura_sage || null,
      numero: duplicar ? '' : (item.numero || ''),
      fecha: duplicar ? hoyISO() : (item.fecha || hoyISO()),
      fecha_operacion: duplicar ? hoyISO() : (item.fecha_operacion || item.fecha || hoyISO()),
      cliente_cod: item.cliente_cod || '',
      cliente_nombre: item.cliente_nombre || '',
      cliente_nif: item.cliente_nif || '',
      cliente_direccion: item.cliente_direccion || '',
      cliente_poblacion: item.cliente_poblacion || '',
      cliente_conceptos: {},
      forma_pago: item.forma_pago || 'Transferencia bancaria',
      notas: item.notas || '',
      lineas: Array.isArray(item.lineas) && item.lineas.length
        ? item.lineas.map((l) => {
            const cant = Number(l.cantidad) || 1
            const iva = Number(l.iva) || 0
            const tot = l.total_iva != null ? red(l.total_iva) : l.total != null ? red(l.total) : red(red(cant * (Number(l.precio_unit) || 0)) * (1 + iva / 100))
            return {
              concepto: l.concepto || '',
              cantidad: cant,
              pvp_iva: cant ? Math.round((tot / cant) * 10000) / 10000 : tot,
              total_iva: tot,
              iva,
            }
          })
        : [{ concepto: 'Regalos de empresa en caja con logotipo o anagrama de la empresa, reparto a domicilio', cantidad: 1, pvp_iva: 0, total_iva: 0, iva: 21 }],
      sageOrig: item.total_sage != null
        ? { factura: item.factura_sage, base_total: Number(item.base_sage), total: Number(item.total_sage), totales_iva: [], lineas: [] }
        : null,
    }
    verOrigSage = false
    buscarCliAbierto = false
    tab = 'editor'
    pintar()
  }

  async function guardarFactura(imprimirDespues = false) {
    if (!fac.numero.trim()) return toast('Indique el número de factura antes de guardar.', 3500)
    if (!fac.cliente_nombre.trim()) return toast('Indique el nombre del cliente.', 3500)
    const calc = calcular(fac.lineas)
    const payload = {
      factura_sage: fac.factura_sage || null,
      numero: fac.numero.trim(),
      fecha: fac.fecha || hoyISO(),
      fecha_operacion: fac.fecha_operacion || fac.fecha || hoyISO(),
      cliente_cod: fac.cliente_cod || null,
      cliente_nombre: fac.cliente_nombre.trim(),
      cliente_nif: fac.cliente_nif.trim(),
      cliente_direccion: fac.cliente_direccion.trim(),
      cliente_poblacion: fac.cliente_poblacion.trim(),
      lineas: calc.lineas,
      resumen_iva: calc.resumen,
      base_total: calc.base_total,
      iva_total: calc.iva_total,
      total: calc.total,
      base_sage: fac.sageOrig ? red(fac.sageOrig.base_total) : null,
      total_sage: fac.sageOrig ? red(fac.sageOrig.total) : null,
      forma_pago: fac.forma_pago.trim(),
      notas: fac.notas.trim(),
      creado_nombre: Nube.perfil?.nombre || Nube.perfil?.email || '',
      actualizado: new Date().toISOString(),
    }
    try {
      if (fac.id) {
        await api('tn_facturas_adaptadas?id=eq.' + encodeURIComponent(fac.id), 'PATCH', payload)
      } else {
        const res = await api('tn_facturas_adaptadas?select=id', 'POST', [payload])
        if (res?.[0]?.id) fac.id = res[0].id
      }
      // Recordar dirección y conceptos habituales de este cliente para futuras facturas
      const claveCli = fac.cliente_cod || (fac.cliente_nif.trim() ? 'NIF:' + fac.cliente_nif.trim().toUpperCase() : '')
      if (claveCli) {
        const cc = { ...(fac.cliente_conceptos || {}) }
        const hab = Array.isArray(cc.habituales) ? [...cc.habituales] : []
        for (const l of calc.lineas) {
          const txt = (l.concepto || '').trim()
          if (!txt) continue
          cc[String(Number(l.iva))] = txt
          if (!hab.includes(txt)) hab.unshift(txt)
        }
        cc.habituales = hab.slice(0, 10)
        fac.cliente_conceptos = cc
        try {
          await api('tn_facturas_clientes?on_conflict=cod', 'POST', [{
            cod: claveCli,
            direccion: fac.cliente_direccion.trim(),
            poblacion: fac.cliente_poblacion.trim(),
            conceptos: cc,
            actualizado: new Date().toISOString(),
          }])
        } catch (e) { /* opcional */ }
      }
      toast('Factura guardada en el historial.')
      if (imprimirDespues) setTimeout(() => window.print(), 180)
    } catch (e) {
      toast('No se pudo guardar: ' + e.message, 5000)
    }
  }

  function cuadreSage(calc) {
    if (!fac.sageOrig) return ''
    const diffT = red(calc.total - Number(fac.sageOrig.total || 0))
    const diffB = red(calc.base_total - Number(fac.sageOrig.base_total || 0))
    const ok = Math.abs(diffT) <= 0.02 && Math.abs(diffB) <= 0.02
    if (ok) {
      return `<div class="fac-cuadre ok">✓ Cuadra exacto con Sage ${h(fac.sageOrig.factura || '')} · Base ${eur(fac.sageOrig.base_total)} · Total ${eur(fac.sageOrig.total)}</div>`
    }
    const signo = diffT > 0 ? '+' : ''
    return `<div class="fac-cuadre warn">⚠ Diferencia con Sage ${h(fac.sageOrig.factura || '')}: Base ${diffB > 0 ? '+' : ''}${eur(diffB)} · Total ${signo}${eur(diffT)} (Sage: ${eur(fac.sageOrig.total)}) <button type="button" class="btn sm sec" id="fac-ajustar">Ajustar última línea</button></div>`
  }

  function htmlHojaA4(calc) {
    const e = empresa
    const reg = (e.registro_mercantil || '').trim()
    return `
      <section class="fac-hoja" id="fac-hoja" aria-label="Vista previa de factura">
        <header class="fac-cab">
          <div class="fac-emisor">
            <img class="fac-logo" src="assets/logo.svg" alt="Tierra Nuestra · Vinos de España" />
            <div class="fac-emp-datos">
              <strong>${h(e.razon)}</strong>
              <div>NIF: ${h(e.nif)}</div>
              <div>${h(e.direccion)} · ${h(e.cp_poblacion)}</div>
              <div>Tel. ${h(e.telefono)}</div>
              <div>${h(e.email)}${e.web ? ' · ' + h(e.web) : ''}</div>
            </div>
          </div>
          <div class="fac-meta">
            <div class="fac-doc-tit">FACTURA</div>
            <table class="fac-meta-t">
              <tr><th>Número</th><td><strong>${h(fac.numero || '—')}</strong></td></tr>
              <tr><th>Fecha factura</th><td>${h(fEs(fac.fecha))}</td></tr>
              <tr><th>Fecha operación</th><td>${h(fEs(fac.fecha_operacion || fac.fecha))}</td></tr>
              ${fac.forma_pago ? `<tr><th>Forma de pago</th><td>${h(fac.forma_pago)}</td></tr>` : ''}
            </table>
          </div>
        </header>

        <div class="fac-cli-box">
          <div class="fac-cli-lbl">DATOS DEL CLIENTE</div>
          <div class="fac-cli-nom">${h(fac.cliente_nombre || '—')}</div>
          <div class="fac-cli-det">
            ${fac.cliente_nif ? `<span><strong>NIF/CIF:</strong> ${h(fac.cliente_nif)}</span>` : ''}
            ${fac.cliente_direccion ? `<span>${h(fac.cliente_direccion)}</span>` : ''}
            ${fac.cliente_poblacion ? `<span>${h(fac.cliente_poblacion)}</span>` : ''}
          </div>
        </div>

        <table class="fac-tabla">
          <thead>
            <tr>
              <th class="t-con">Concepto</th>
              <th class="t-num">Cant.</th>
              <th class="t-num">Precio</th>
              <th class="t-num">IVA</th>
              <th class="t-num">Importe</th>
            </tr>
          </thead>
          <tbody>
            ${calc.lineas.map((l) => `
              <tr>
                <td class="t-con">${h(l.concepto || '—')}</td>
                <td class="t-num">${h(cantFmt(l.cantidad))}</td>
                <td class="t-num">${h(num(l.precio_unit, 2))} €</td>
                <td class="t-num">${h(cantFmt(l.iva))} %</td>
                <td class="t-num"><strong>${h(num(l.base, 2))} €</strong></td>
              </tr>`).join('')}
          </tbody>
        </table>

        <div class="fac-resumen">
          <div class="fac-pago">
            ${e.iban ? `<div><strong>IBAN para transferencias:</strong><br/>${h(e.iban)}</div>` : ''}
            ${fac.notas ? `<div class="fac-notas"><strong>Observaciones:</strong><br/>${h(fac.notas)}</div>` : ''}
          </div>
          <div class="fac-totales">
            <table class="fac-iva-t">
              <thead>
                <tr><th>Base imponible</th><th>% IVA</th><th>Cuota IVA</th></tr>
              </thead>
              <tbody>
                ${calc.resumen.map((g) => `
                  <tr>
                    <td>${h(num(g.base, 2))} €</td>
                    <td>${h(cantFmt(g.iva))} %</td>
                    <td>${h(num(g.cuota, 2))} €</td>
                  </tr>`).join('')}
              </tbody>
            </table>
            <div class="fac-grand">
              <span>TOTAL FACTURA</span>
              <strong>${eur(calc.total)}</strong>
            </div>
          </div>
        </div>

        <footer class="fac-pie">
          ${e.pie_legal ? `<div>${h(e.pie_legal)}</div>` : ''}
          <div class="fac-legal">
            ${h(e.razon)} · NIF ${h(e.nif)} · ${h(e.direccion)}, ${h(e.cp_poblacion)}${e.rgseaa ? ' · ' + h(e.rgseaa) : ''}${reg ? ' · ' + h(reg) : ''}
          </div>
        </footer>
      </section>`
  }

  function pintarTabs() {
    const items = [
      ['sage', '1. Desde Sage'],
      ['editor', '2. Editor e impresión'],
      ['historial', '3. Historial'],
      ['ajustes', '4. Conceptos y pie legal'],
    ]
    return `<div class="fac-tabs fac-no-print">${items.map(([k, t]) =>
      `<button type="button" class="fac-tab ${tab === k ? 'on' : ''}" data-ftab="${k}">${t}</button>`
    ).join('')}</div>`
  }

  function htmlTabSage() {
    return `
      <div class="card fac-no-print">
        <div class="fac-bar">
          <input id="fac-q-sage" type="search" value="${h(sageFiltro)}" placeholder="Buscar factura por número (ej. 2609317), cliente o NIF…" />
          <button type="button" class="btn" id="fac-b-sage">Buscar</button>
          <button type="button" class="btn sec" id="fac-nueva">+ Nueva manual</button>
        </div>
        <div class="mut" style="margin-top:6px">Se leen directamente las facturas de Sage 50 (sincronizadas cada 10 min). Pulse en cualquiera para adaptar sus conceptos manteniendo exactos los 3 tipos de IVA.</div>
      </div>
      ${cargando ? '<div class="card">Buscando facturas de Sage…</div>' : (
        sageLista.length
          ? `<div class="fac-lista fac-no-print">${sageLista.map((f) => `
              <div class="card fac-item" data-fsage="${h(f.factura)}">
                <div class="fac-item-m">
                  <div><strong>Factura ${h(f.factura)}</strong> · <span class="mut">${h(fEs(f.fecha))}</span></div>
                  <div>${h(f.cliente_nombre)} ${f.cliente_nif ? `<span class="mut">(${h(f.cliente_nif)})</span>` : ''}</div>
                  <div class="fac-chips">
                    <span class="fac-chip">${f.lineas} lín.</span>
                    ${(f.ivas || []).map((iv) => `<span class="fac-chip iva">IVA ${cantFmt(iv)} %</span>`).join('')}
                  </div>
                </div>
                <div class="fac-item-r">
                  <div class="fac-imp">${eur(f.total)}</div>
                  <button type="button" class="btn sm" data-fsage="${h(f.factura)}">Adaptar →</button>
                </div>
              </div>`).join('')}</div>`
          : '<div class="card">No se encontraron facturas con ese criterio.</div>'
      )}`
  }

  function htmlTabEditor() {
    const calc = calcular(fac.lineas)
    const ivaOpts = [21, 10, 4, 0]
    return `
      <div class="fac-no-print">
        ${cuadreSage(calc)}

        <div class="card">
          <div class="fac-sec-h">
            <b>Datos de la factura y del cliente</b>
            <div class="fac-acc-inline">
              <button type="button" class="btn sm sec" id="fac-b-cli">Buscar cliente de Sage</button>
              ${fac.sageOrig?.lineas?.length ? `
                <button type="button" class="btn sm sec" id="fac-b-agrupar">Agrupar por IVA</button>
                <button type="button" class="btn sm sec" id="fac-b-detalle">Línea por línea</button>
                <button type="button" class="btn sm sec" id="fac-b-verorig">${verOrigSage ? 'Ocultar' : 'Ver'} original Sage</button>
              ` : ''}
            </div>
          </div>

          ${buscarCliAbierto ? `
            <div class="fac-cli-busq">
              <div class="fac-bar">
                <input id="fac-q-cli" type="search" placeholder="Nombre, NIF o código del cliente…" />
                <button type="button" class="btn sm" id="fac-go-cli">Buscar</button>
              </div>
              <div class="fac-cli-res">
                ${cliRes.map((c, i) => `<button type="button" class="fac-cli-opt" data-fcli="${i}"><strong>${h(c.nombre)}</strong> <span>${h(c.nif)} · ${h(c.poblacion)}</span></button>`).join('')}
              </div>
            </div>` : ''}

          ${verOrigSage && fac.sageOrig?.lineas?.length ? `
            <div class="fac-orig">
              <b>Líneas originales en Sage (${h(fac.sageOrig.factura)}):</b>
              <table>
                <thead><tr><th>Artículo</th><th>Uds.</th><th>Base</th><th>IVA</th><th>Total</th></tr></thead>
                <tbody>
                  ${fac.sageOrig.lineas.map((l) => `<tr><td>${h(l.descripcion)}</td><td>${cantFmt(l.unidades)}</td><td>${eur(l.importe)}</td><td>${cantFmt(l.iva_pct)} %</td><td>${eur(l.importe_iva)}</td></tr>`).join('')}
                </tbody>
              </table>
            </div>` : ''}

          <div class="fac-grid-cab">
            <label>Nº Factura<input id="f-num" value="${h(fac.numero)}" placeholder="Ej. 2609317" /></label>
            <label>Fecha factura<input id="f-fecha" type="date" value="${h(fac.fecha)}" /></label>
            <label>Fecha operación<input id="f-fop" type="date" value="${h(fac.fecha_operacion || fac.fecha)}" /></label>
            <label>Forma de pago
              <input id="f-pago" list="fac-pagos" value="${h(fac.forma_pago)}" />
              <datalist id="fac-pagos">
                <option value="Transferencia bancaria"></option>
                <option value="Contado / Efectivo"></option>
                <option value="Tarjeta (TPV)"></option>
                <option value="Bizum"></option>
                <option value="Recibo domiciliado 30 días"></option>
              </datalist>
            </label>
          </div>

          <div class="fac-grid-cli">
            <label>Cliente (Razón social / Nombre)<input id="f-cnom" value="${h(fac.cliente_nombre)}" /></label>
            <label>NIF / CIF<input id="f-cnif" value="${h(fac.cliente_nif)}" /></label>
            <label>Dirección<input id="f-cdir" value="${h(fac.cliente_direccion)}" placeholder="Calle, número, piso… (se recuerda para este cliente)" /></label>
            <label>CP y Población<input id="f-cpob" value="${h(fac.cliente_poblacion)}" /></label>
          </div>
        </div>

        <div class="card">
          <div class="fac-sec-h">
            <b>Conceptos e importes (IVA 21 %, 10 % y 4 %)</b>
            <button type="button" class="btn sm" id="fac-add-lin">+ Añadir línea</button>
          </div>

          ${(() => {
            const cc = fac.cliente_conceptos || {}
            const lista = []
            const vistos = new Set()
            for (const k of ['21', '10', '4', '0']) {
              if (cc[k] && !vistos.has(cc[k])) { vistos.add(cc[k]); lista.push({ texto: cc[k], iva: Number(k) }) }
            }
            for (const t of (Array.isArray(cc.habituales) ? cc.habituales : [])) {
              if (t && !vistos.has(t)) { vistos.add(t); lista.push({ texto: t, iva: null }) }
            }
            if (!lista.length) return ''
            return `<div class="fac-cli-hab"><span class="mut">Habituales de este cliente (clic para aplicar):</span><div class="fac-chips">${lista.map((x, idx) =>
              `<button type="button" class="fac-chip-btn" data-chab="${idx}">${h(x.texto)}${x.iva != null ? ' · ' + x.iva + ' %' : ''}</button>`
            ).join('')}</div></div>`
          })()}

          <div class="fac-lineas">
            ${fac.lineas.map((l, i) => {
              const lc = calc.lineas[i]
              const extraIva = !ivaOpts.includes(Number(l.iva)) ? `<option value="${l.iva}" selected>${cantFmt(l.iva)} %</option>` : ''
              return `
                <div class="fac-lin" data-li="${i}">
                  <div class="fac-lin-con">
                    <input class="fl-con" data-li="${i}" value="${h(l.concepto)}" placeholder="Escriba cualquier concepto o elija uno guardado…" />
                    <div class="fac-lin-pick">
                      <select class="fl-pick" data-li="${i}" title="Elegir concepto guardado">
                        <option value="">Elegir concepto guardado…</option>
                        ${conceptos.map((c) => `<option value="${h(c.texto)}">${h(c.texto)} (${cantFmt(c.iva_sugerido)} %)</option>`).join('')}
                      </select>
                      <button type="button" class="btn sm sec fl-plus" data-li="${i}" title="Añadir otro concepto a esta misma línea">+ Añadir texto</button>
                      <button type="button" class="btn sm sec fl-save" data-li="${i}" title="Guardar lo escrito en la lista de conceptos">★ Guardar</button>
                    </div>
                  </div>
                  <label class="fac-lin-n">Cant.<input type="number" step="any" class="fl-cant" data-li="${i}" value="${l.cantidad}" /></label>
                  <label class="fac-lin-n">PVP c/IVA<input type="number" step="any" class="fl-pvp" data-li="${i}" value="${lc.pvp_iva}" /></label>
                  <label class="fac-lin-n">Total c/IVA<input type="number" step="0.01" class="fl-tot" data-li="${i}" value="${lc.total.toFixed(2)}" /></label>
                  <label class="fac-lin-iva">IVA
                    <select class="fl-iva" data-li="${i}">
                      ${ivaOpts.map((v) => `<option value="${v}" ${Number(l.iva) === v ? 'selected' : ''}>${v} %</option>`).join('')}
                      ${extraIva}
                    </select>
                  </label>
                  <div class="fac-lin-acc">
                    <button type="button" class="btn sm sec fl-dup" data-li="${i}" title="Duplicar línea">⧉</button>
                    <button type="button" class="btn sm sec fl-del" data-li="${i}" title="Borrar línea">✕</button>
                  </div>
                  <div class="mut fl-ded" data-li="${i}" style="grid-column:1 / -1;font-size:12px">Base deducida: <b>${eur(lc.base)}</b> · IVA (${cantFmt(lc.iva)} %): <b>${eur(lc.cuota)}</b></div>
                </div>`
            }).join('')}
          </div>

          <label style="display:block;margin-top:10px">Observaciones (opcional, aparece en la factura)
            <input id="f-notas" value="${h(fac.notas)}" placeholder="Ej. Entrega en oficinas · Albarán nº…" />
          </label>

          <div class="fac-acciones">
            <button type="button" class="btn" id="fac-imprimir">🖨 Guardar e imprimir / PDF</button>
            <button type="button" class="btn sec" id="fac-guardar">Guardar en historial</button>
            <button type="button" class="btn sec" id="fac-solo-imp">Solo imprimir</button>
          </div>
          ${!empresa.registro_mercantil ? '<div class="mut" style="margin-top:8px">Nota: aún no está puesto el texto del Registro Mercantil en el pie. Puede escribirlo en la pestaña <b>4. Conceptos y pie legal</b>.</div>' : ''}
        </div>

        <h2 style="margin:16px 0 8px">Vista previa A4 (así saldrá impresa)</h2>
      </div>

      ${htmlHojaA4(calc)}`
  }

  function htmlTabHistorial() {
    const q = histFiltro.trim().toLowerCase()
    const lista = q
      ? historial.filter((x) =>
          (x.numero || '').toLowerCase().includes(q) ||
          (x.cliente_nombre || '').toLowerCase().includes(q) ||
          (x.cliente_nif || '').toLowerCase().includes(q))
      : historial
    return `
      <div class="card fac-no-print">
        <div class="fac-bar">
          <input id="fac-q-hist" type="search" value="${h(histFiltro)}" placeholder="Filtrar historial por nº de factura, cliente o NIF…" />
          <button type="button" class="btn sec" id="fac-ref-hist">Actualizar</button>
        </div>
      </div>
      ${cargando ? '<div class="card">Cargando historial…</div>' : (
        lista.length
          ? `<div class="fac-lista fac-no-print">${lista.map((x) => `
              <div class="card fac-item">
                <div class="fac-item-m">
                  <div><strong>Factura ${h(x.numero)}</strong> · <span class="mut">${h(fEs(x.fecha))}</span> ${x.factura_sage ? `<span class="fac-chip">Sage ${h(x.factura_sage)}</span>` : ''}</div>
                  <div>${h(x.cliente_nombre)} ${x.cliente_nif ? `<span class="mut">(${h(x.cliente_nif)})</span>` : ''}</div>
                  <div class="mut">${(x.lineas || []).map((l) => l.concepto).filter(Boolean).slice(0, 3).map(h).join(' · ')}</div>
                </div>
                <div class="fac-item-r">
                  <div class="fac-imp">${eur(x.total)}</div>
                  <div class="fac-acc-inline">
                    <button type="button" class="btn sm" data-hopen="${h(x.id)}">Abrir</button>
                    <button type="button" class="btn sm sec" data-hdup="${h(x.id)}">Duplicar</button>
                    <button type="button" class="btn sm sec" data-hdel="${h(x.id)}">🗑</button>
                  </div>
                </div>
              </div>`).join('')}</div>`
          : '<div class="card">Todavía no hay facturas adaptadas guardadas.</div>'
      )}`
  }

  function htmlTabAjustes() {
    const e = empresa
    return `
      <div class="card fac-no-print">
        <b>Lista de conceptos guardados</b>
        <div class="mut" style="margin:4px 0 10px">Estos conceptos aparecen en el desplegable al adaptar cualquier factura (compartidos entre gerencia, oficina y tienda).</div>
        <div class="fac-bar" style="margin-bottom:10px">
          <input id="nc-txt" placeholder="Nuevo concepto (ej. Regalos de empresa con logotipo)…" />
          <select id="nc-iva" style="width:auto">
            <option value="21">IVA 21 %</option>
            <option value="10">IVA 10 %</option>
            <option value="4">IVA 4 %</option>
          </select>
          <button type="button" class="btn" id="nc-add">+ Añadir</button>
        </div>
        <div class="fac-con-lista">
          ${conceptos.map((c) => `
            <div class="fac-con-row">
              <span>${h(c.texto)} <span class="fac-chip iva">${cantFmt(c.iva_sugerido)} %</span></span>
              <button type="button" class="btn sm sec" data-cdel="${h(c.id)}">Borrar</button>
            </div>`).join('')}
        </div>
      </div>

      <div class="card fac-no-print">
        <b>Datos de empresa y pie legal de la factura</b>
        <div class="mut" style="margin:4px 0 10px">Se imprimen automáticamente en el membrete y en el pie de todas las facturas.</div>
        <div class="fac-grid-cli">
          <label>Razón social<input id="e-razon" value="${h(e.razon)}" /></label>
          <label>NIF / CIF<input id="e-nif" value="${h(e.nif)}" /></label>
          <label>Dirección<input id="e-dir" value="${h(e.direccion)}" /></label>
          <label>CP y Población<input id="e-pob" value="${h(e.cp_poblacion)}" /></label>
          <label>Teléfonos<input id="e-tel" value="${h(e.telefono)}" /></label>
          <label>Correo electrónico<input id="e-mail" value="${h(e.email)}" /></label>
          <label>Web<input id="e-web" value="${h(e.web)}" /></label>
          <label>IBAN<input id="e-iban" value="${h(e.iban)}" /></label>
          <label>RGSEAA<input id="e-rgs" value="${h(e.rgseaa)}" /></label>
        </div>
        <label style="display:block;margin-top:8px">Registro Mercantil (Tomo, Libro, Folio, Hoja, Inscripción)
          <input id="e-reg" value="${h(e.registro_mercantil)}" placeholder="Ej. Inscrita en el Registro Mercantil de Huelva, Tomo …, Libro …, Folio …, Hoja H-…, Inscripción 1ª" />
        </label>
        <label style="display:block;margin-top:8px">Texto adicional en el pie (forma de pago / nota legal)
          <input id="e-pie" value="${h(e.pie_legal)}" />
        </label>
        <div class="fac-acciones">
          <button type="button" class="btn" id="e-guardar">Guardar datos fiscales</button>
        </div>
      </div>`
  }

  function actualizarPreviewSinPerderFoco() {
    const calc = calcular(fac.lineas)
    const hoja = $('#fac-hoja')
    if (hoja) hoja.outerHTML = htmlHojaA4(calc)
    document.querySelectorAll('.fl-ded').forEach((el) => {
      const lc = calc.lineas[+el.dataset.li]
      if (lc) el.innerHTML = `Base deducida: <b>${eur(lc.base)}</b> · IVA (${cantFmt(lc.iva)} %): <b>${eur(lc.cuota)}</b>`
    })
    const cuadreEl = $('.fac-cuadre')
    if (cuadreEl) {
      cuadreEl.outerHTML = cuadreSage(calc)
      const bAj = $('#fac-ajustar')
      if (bAj) bAj.onclick = ajustarUltimaLinea
    }
  }

  function ajustarUltimaLinea() {
    if (!fac.sageOrig || !fac.lineas.length) return
    const i = fac.lineas.length - 1
    const calc = calcular(fac.lineas)
    const diffTot = red(Number(fac.sageOrig.total) - calc.total)
    const l = fac.lineas[i]
    const nuevoTot = red(calc.lineas[i].total + diffTot)
    const c = Number(l.cantidad) || 1
    l.total_iva = nuevoTot
    l.pvp_iva = c ? Math.round((nuevoTot / c) * 10000) / 10000 : nuevoTot
    pintar()
  }

  function enlazarEventos() {
    document.querySelectorAll('[data-ftab]').forEach((b) => {
      b.onclick = () => {
        tab = b.dataset.ftab
        if (tab === 'historial') cargarHistorial()
        else if (tab === 'sage' && !sageLista.length) buscarSage(sageFiltro)
        else pintar()
      }
    })

    if (tab === 'sage') {
      const q = $('#fac-q-sage')
      const ir = () => { sageFiltro = q?.value || ''; buscarSage(sageFiltro) }
      if ($('#fac-b-sage')) $('#fac-b-sage').onclick = ir
      if (q) q.onkeydown = (e) => { if (e.key === 'Enter') ir() }
      if ($('#fac-nueva')) $('#fac-nueva').onclick = () => { fac = nuevaVacia(); tab = 'editor'; pintar() }
      document.querySelectorAll('[data-fsage]').forEach((el) => {
        el.onclick = (e) => { e.stopPropagation(); abrirDesdeSage(el.dataset.fsage) }
      })
    }

    if (tab === 'editor') {
      const bind = (sel, key) => { const el = $(sel); if (el) el.oninput = () => { fac[key] = el.value; actualizarPreviewSinPerderFoco() } }
      bind('#f-num', 'numero')
      bind('#f-fecha', 'fecha')
      bind('#f-fop', 'fecha_operacion')
      bind('#f-pago', 'forma_pago')
      bind('#f-cnom', 'cliente_nombre')
      bind('#f-cnif', 'cliente_nif')
      bind('#f-cdir', 'cliente_direccion')
      bind('#f-cpob', 'cliente_poblacion')
      bind('#f-notas', 'notas')

      if ($('#fac-ajustar')) $('#fac-ajustar').onclick = ajustarUltimaLinea
      if ($('#fac-b-verorig')) $('#fac-b-verorig').onclick = () => { verOrigSage = !verOrigSage; pintar() }
      if ($('#fac-b-agrupar')) $('#fac-b-agrupar').onclick = () => { fac.lineas = lineasAgrupadasDesdeSage(fac.sageOrig); pintar() }
      if ($('#fac-b-detalle')) $('#fac-b-detalle').onclick = () => { fac.lineas = lineasDetalleDesdeSage(fac.sageOrig); pintar() }
      if ($('#fac-b-cli')) $('#fac-b-cli').onclick = () => { buscarCliAbierto = !buscarCliAbierto; pintar() }
      if ($('#fac-go-cli')) {
        const buscarCli = async () => {
          const q = $('#fac-q-cli')?.value || ''
          try { cliRes = await api('rpc/tn_facturas_clientes_buscar', 'POST', { p_texto: q, p_limite: 20 }) || [] } catch (e) { toast(e.message) }
          pintar()
        }
        $('#fac-go-cli').onclick = buscarCli
        if ($('#fac-q-cli')) $('#fac-q-cli').onkeydown = (e) => { if (e.key === 'Enter') buscarCli() }
      }
      document.querySelectorAll('[data-fcli]').forEach((b) => {
        b.onclick = () => {
          const c = cliRes[+b.dataset.fcli]
          if (!c) return
          fac.cliente_cod = c.cod
          fac.cliente_nombre = c.nombre
          fac.cliente_nif = c.nif
          fac.cliente_direccion = c.direccion || ''
          fac.cliente_poblacion = c.poblacion || ''
          fac.cliente_conceptos = c.conceptos || {}
          buscarCliAbierto = false
          pintar()
        }
      })

      document.querySelectorAll('[data-chab]').forEach((b) => {
        b.onclick = () => {
          const cc = fac.cliente_conceptos || {}
          const lista = []
          const vistos = new Set()
          for (const k of ['21', '10', '4', '0']) if (cc[k] && !vistos.has(cc[k])) { vistos.add(cc[k]); lista.push({ texto: cc[k], iva: Number(k) }) }
          for (const t of (Array.isArray(cc.habituales) ? cc.habituales : [])) if (t && !vistos.has(t)) { vistos.add(t); lista.push({ texto: t, iva: null }) }
          const elegido = lista[+b.dataset.chab]
          if (!elegido || !fac.lineas.length) return
          const idx = elegido.iva != null ? fac.lineas.findIndex((l) => Number(l.iva) === elegido.iva) : 0
          fac.lineas[idx >= 0 ? idx : 0].concepto = elegido.texto
          pintar()
        }
      })

      if ($('#fac-add-lin')) $('#fac-add-lin').onclick = () => {
        fac.lineas.push({ concepto: conceptoSugerido(21), cantidad: 1, pvp_iva: 0, total_iva: 0, iva: 21 })
        pintar()
      }

      document.querySelectorAll('.fl-con').forEach((el) => {
        el.oninput = () => { fac.lineas[+el.dataset.li].concepto = el.value; actualizarPreviewSinPerderFoco() }
      })
      document.querySelectorAll('.fl-pick').forEach((el) => {
        el.onchange = () => {
          if (!el.value) return
          const i = +el.dataset.li
          fac.lineas[i].concepto = el.value
          pintar()
        }
      })
      document.querySelectorAll('.fl-plus').forEach((el) => {
        el.onclick = () => {
          const i = +el.dataset.li
          const sel = document.querySelector(`.fl-pick[data-li="${i}"]`)
          const txt = sel?.value || ''
          if (!txt) return toast('Elija primero un concepto en el desplegable de al lado.')
          const cur = (fac.lineas[i].concepto || '').trim()
          fac.lineas[i].concepto = cur ? cur + ' · ' + txt : txt
          pintar()
        }
      })
      document.querySelectorAll('.fl-save').forEach((el) => {
        el.onclick = async () => {
          const i = +el.dataset.li
          const texto = (fac.lineas[i]?.concepto || '').trim()
          const iva_sugerido = Number(fac.lineas[i]?.iva ?? 21)
          if (!texto) return toast('Escriba primero el concepto que quiere guardar.')
          if (conceptos.some((c) => c.texto.toLowerCase() === texto.toLowerCase())) {
            return toast('Ese concepto ya está en la lista guardada.')
          }
          try {
            await api('tn_facturas_conceptos', 'POST', [{ texto, iva_sugerido, orden: (conceptos.length + 1) * 10 }])
            await cargarBase()
            toast('Concepto guardado en la lista para próximas facturas.')
            pintar()
          } catch (e) { toast('No se pudo guardar: ' + e.message, 4500) }
        }
      })
      document.querySelectorAll('.fl-cant').forEach((el) => {
        el.oninput = () => {
          const i = +el.dataset.li
          const c = Number(el.value) || 0
          fac.lineas[i].cantidad = c
          const tot = red(c * (Number(fac.lineas[i].pvp_iva) || 0))
          fac.lineas[i].total_iva = tot
          const totEl = document.querySelector(`.fl-tot[data-li="${i}"]`)
          if (totEl) totEl.value = tot.toFixed(2)
          actualizarPreviewSinPerderFoco()
        }
      })
      document.querySelectorAll('.fl-pvp').forEach((el) => {
        el.oninput = () => {
          const i = +el.dataset.li
          const pvp = Number(el.value) || 0
          fac.lineas[i].pvp_iva = pvp
          const tot = red((Number(fac.lineas[i].cantidad) || 0) * pvp)
          fac.lineas[i].total_iva = tot
          const totEl = document.querySelector(`.fl-tot[data-li="${i}"]`)
          if (totEl) totEl.value = tot.toFixed(2)
          actualizarPreviewSinPerderFoco()
        }
      })
      document.querySelectorAll('.fl-tot').forEach((el) => {
        el.oninput = () => {
          const i = +el.dataset.li
          const tot = Number(el.value) || 0
          const c = Number(fac.lineas[i].cantidad) || 1
          fac.lineas[i].total_iva = tot
          fac.lineas[i].pvp_iva = Math.round((tot / c) * 10000) / 10000
          const pvpEl = document.querySelector(`.fl-pvp[data-li="${i}"]`)
          if (pvpEl) pvpEl.value = fac.lineas[i].pvp_iva
          actualizarPreviewSinPerderFoco()
        }
      })
      document.querySelectorAll('.fl-iva').forEach((el) => {
        el.onchange = () => { fac.lineas[+el.dataset.li].iva = Number(el.value); actualizarPreviewSinPerderFoco() }
      })
      document.querySelectorAll('.fl-dup').forEach((el) => {
        el.onclick = () => { const i = +el.dataset.li; fac.lineas.splice(i + 1, 0, { ...fac.lineas[i] }); pintar() }
      })
      document.querySelectorAll('.fl-del').forEach((el) => {
        el.onclick = () => {
          const i = +el.dataset.li
          if (fac.lineas.length <= 1) return toast('Debe quedar al menos una línea.')
          fac.lineas.splice(i, 1); pintar()
        }
      })

      if ($('#fac-imprimir')) $('#fac-imprimir').onclick = () => guardarFactura(true)
      if ($('#fac-guardar')) $('#fac-guardar').onclick = () => guardarFactura(false)
      if ($('#fac-solo-imp')) $('#fac-solo-imp').onclick = () => window.print()
    }

    if (tab === 'historial') {
      const q = $('#fac-q-hist')
      if (q) q.oninput = () => { histFiltro = q.value; pintar() }
      if ($('#fac-ref-hist')) $('#fac-ref-hist').onclick = cargarHistorial
      document.querySelectorAll('[data-hopen]').forEach((b) => {
        b.onclick = () => { const x = historial.find((h0) => h0.id === b.dataset.hopen); if (x) abrirDesdeHistorial(x, false) }
      })
      document.querySelectorAll('[data-hdup]').forEach((b) => {
        b.onclick = () => { const x = historial.find((h0) => h0.id === b.dataset.hdup); if (x) abrirDesdeHistorial(x, true) }
      })
      document.querySelectorAll('[data-hdel]').forEach((b) => {
        b.onclick = async () => {
          if (!confirm('¿Borrar esta factura del historial? No afecta a Sage 50.')) return
          try {
            await api('tn_facturas_adaptadas?id=eq.' + encodeURIComponent(b.dataset.hdel), 'DELETE')
            historial = historial.filter((x) => x.id !== b.dataset.hdel)
            toast('Factura borrada del historial.'); pintar()
          } catch (e) { toast('No se pudo borrar: ' + e.message, 4500) }
        }
      })
    }

    if (tab === 'ajustes') {
      if ($('#nc-add')) $('#nc-add').onclick = async () => {
        const texto = ($('#nc-txt')?.value || '').trim()
        const iva_sugerido = Number($('#nc-iva')?.value || 21)
        if (!texto) return toast('Escriba el texto del concepto.')
        try {
          await api('tn_facturas_conceptos', 'POST', [{ texto, iva_sugerido, orden: (conceptos.length + 1) * 10 }])
          await cargarBase()
          toast('Concepto añadido.'); pintar()
        } catch (e) { toast('No se pudo añadir: ' + e.message, 4500) }
      }
      document.querySelectorAll('[data-cdel]').forEach((b) => {
        b.onclick = async () => {
          try {
            await api('tn_facturas_conceptos?id=eq.' + encodeURIComponent(b.dataset.cdel), 'DELETE')
            conceptos = conceptos.filter((c) => c.id !== b.dataset.cdel)
            toast('Concepto eliminado.'); pintar()
          } catch (e) { toast('No se pudo eliminar: ' + e.message, 4500) }
        }
      })
      if ($('#e-guardar')) $('#e-guardar').onclick = async () => {
        const datos = {
          razon: ($('#e-razon')?.value || '').trim() || DEF_EMPRESA.razon,
          nif: ($('#e-nif')?.value || '').trim(),
          direccion: ($('#e-dir')?.value || '').trim(),
          cp_poblacion: ($('#e-pob')?.value || '').trim(),
          telefono: ($('#e-tel')?.value || '').trim(),
          email: ($('#e-mail')?.value || '').trim(),
          web: ($('#e-web')?.value || '').trim(),
          iban: ($('#e-iban')?.value || '').trim(),
          rgseaa: ($('#e-rgs')?.value || '').trim(),
          registro_mercantil: ($('#e-reg')?.value || '').trim(),
          pie_legal: ($('#e-pie')?.value || '').trim(),
        }
        try {
          await api('tn_facturas_config?on_conflict=id', 'POST', [{ id: 'empresa', datos, actualizado: new Date().toISOString() }])
          empresa = datos
          toast('Datos fiscales y pie legal guardados.')
        } catch (e) { toast('No se pudo guardar: ' + e.message, 4500) }
      }
    }
  }

  function pintar() {
    const main = $('#main')
    if (!main) return
    main.innerHTML = `
      <div class="fac-wrap">
        <div class="fac-top fac-no-print">
          <h1>Facturas adaptadas</h1>
          ${pintarTabs()}
        </div>
        ${tab === 'sage' ? htmlTabSage() : tab === 'editor' ? htmlTabEditor() : tab === 'historial' ? htmlTabHistorial() : htmlTabAjustes()}
      </div>`
    enlazarEventos()
  }

  async function vista() {
    preparar('facturas')
    if (!permitido()) {
      toast('Su puesto no tiene acceso a Facturas adaptadas.')
      location.hash = '#/'
      return
    }
    pintar()
    await cargarBase()
    if (tab === 'sage' && !sageLista.length) await buscarSage(sageFiltro)
    else pintar()
  }

  return { vista }
}

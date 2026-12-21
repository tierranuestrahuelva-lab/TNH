/* Albaranes de regalo y base de datos de destinatarios · TN Central */
'use strict'
window.TNRegalos = function ({ Nube, P, $, $$, h, norm, hoy, toast, preparar }) {
  const ROLES_OK = ['gerente', 'oficina', 'dependienta']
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
  }

  const puede = () => {
    const rol = Nube.perfil?.rol
    if (rol) return ROLES_OK.includes(rol)
    return false
  }
  const puedeBorrarDest = () => ['gerente', 'oficina'].includes(Nube.perfil?.rol)
  const limpiarPostgrest = (s) => norm(s).replace(/[,()*%]/g, ' ').replace(/\s+/g, ' ').trim()
  const fmtFecha = (iso) => {
    if (!iso) return ''
    const m = String(iso).slice(0, 10).match(/^(\d{4})-(\d{2})-(\d{2})$/)
    return m ? `${m[3]}/${m[2]}/${m[1]}` : iso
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
    const [albs, dests] = await Promise.all([
      Nube.todas('tn_albaranes_regalo?select=*&order=fecha.desc,seq.desc'),
      Nube.todas('tn_destinatarios?select=*&activo=eq.true&order=nombre.asc'),
    ])
    ST.albaranes = albs || []
    ST.destinatarios = dests || []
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

  function imprimirAlbaran(alb) {
    let area = $('#reg-print-area')
    if (!area) {
      area = document.createElement('div')
      area.id = 'reg-print-area'
      document.body.appendChild(area)
    }
    const lineas = Array.isArray(alb.lineas) ? alb.lineas : []
    const totalUds = lineas.reduce((s, l) => s + (Number(l.cantidad) || 0), 0)
    const dirLinea2 = [alb.destinatario_cp, alb.destinatario_poblacion].filter(Boolean).join(' ')
    area.innerHTML = `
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
          <div class="reg-h-firma-campo">
            <span>Recibido por (nombre y DNI):</span>
            <div class="reg-h-linea"></div>
          </div>
          <div class="reg-h-firma-campo">
            <span>Fecha y hora de entrega:</span>
            <div class="reg-h-linea"></div>
          </div>
          <div class="reg-h-firma-box">Firma del receptor</div>
        </div>

        <div class="reg-h-pie">
          Tierra Nuestra Huelva · Albarán de entrega de regalo (sin precios) · ${h(alb.numero || '')}
        </div>
      </div>`

    const prevTitle = document.title
    const nombreDoc = `${alb.numero || 'Albaran-regalo'} - ${alb.destinatario_nombre || ''}`.trim()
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

  function renderTabs() {
    return `
      <div class="reg-tabs" role="tablist">
        <button type="button" class="reg-tab ${ST.tab === 'albaranes' ? 'on' : ''}" data-tab="albaranes">Albaranes (${ST.albaranes.length})</button>
        <button type="button" class="reg-tab ${ST.tab === 'nuevo' ? 'on' : ''}" data-tab="nuevo">${ST.form?.id ? 'Editar ' + h(ST.form.numero) : '+ Nuevo albarán'}</button>
        <button type="button" class="reg-tab ${ST.tab === 'destinatarios' ? 'on' : ''}" data-tab="destinatarios">Destinatarios (${ST.destinatarios.length})</button>
      </div>`
  }

  function renderAlbaranes() {
    const lista = filtrarAlbaranes()
    const anoActual = String(new Date().getFullYear())
    const anos = [...new Set(ST.albaranes.map((a) => String(a.ano)).concat(anoActual))].sort((a, b) => b.localeCompare(a))
    const nEsteAno = ST.albaranes.filter((a) => String(a.ano) === anoActual && a.estado !== 'anulado').length
    const nPend = ST.albaranes.filter((a) => a.estado === 'pendiente').length
    const nEnt = ST.albaranes.filter((a) => a.estado === 'entregado').length

    const tagEstado = (e) => e === 'entregado'
      ? '<span class="tag hoy">Entregado</span>'
      : e === 'anulado'
        ? '<span class="tag reg-tag-ko">Anulado</span>'
        : '<span class="tag warn">Pendiente</span>'

    return `
      <div class="estado reg-stats">
        <div class="stat"><b>${nEsteAno}</b><span>Albaranes en ${anoActual}</span></div>
        <div class="stat"><b>${nPend}</b><span>Pendientes de entregar</span></div>
        <div class="stat"><b>${nEnt}</b><span>Entregados</span></div>
        <div class="stat"><b>${ST.destinatarios.length}</b><span>Destinatarios guardados</span></div>
      </div>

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
          <button type="button" class="btn" id="reg-btn-nuevo">+ Nuevo albarán</button>
        </div>
      </div>

      ${lista.length === 0 ? `
        <div class="card" style="margin-top:10px">
          <p class="mut" style="margin:0">${ST.albaranes.length ? 'No hay albaranes que coincidan con esa búsqueda.' : 'Todavía no hay albaranes de regalo. Pulsa «+ Nuevo albarán» para crear el primero.'}</p>
        </div>` : `
        <div class="tabla">
          <table>
            <thead>
              <tr>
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
                return `
                  <tr class="clic ${a.estado === 'anulado' ? 'baja' : ''}" data-alb-ver="${h(a.id)}">
                    <td style="white-space:nowrap"><b>${h(a.numero)}</b>${a.ref_venta ? `<div class="mut">Ref. ${h(a.ref_venta)}</div>` : ''}</td>
                    <td style="white-space:nowrap">${h(fmtFecha(a.fecha))}</td>
                    <td><b>${h(a.remitente_nombre)}</b>${a.remitente_cod ? `<div class="mut">Sage ${h(a.remitente_cod)}</div>` : ''}</td>
                    <td><b>${h(a.destinatario_nombre)}</b><div class="mut">${h([a.destinatario_poblacion, a.destinatario_telefono].filter(Boolean).join(' · '))}</div></td>
                    <td>${h(resumen)}</td>
                    <td>${tagEstado(a.estado)}</td>
                    <td class="acc">
                      <button type="button" class="btn sm" data-alb-print="${h(a.id)}">Imprimir</button>
                      ${a.estado === 'pendiente' ? `<button type="button" class="btn sm sec" data-alb-ent="${h(a.id)}">Entregado</button>` : ''}
                      ${a.estado === 'entregado' ? `<button type="button" class="btn sm sec" data-alb-pend="${h(a.id)}">Pendiente</button>` : ''}
                    </td>
                  </tr>
                  ${abierto ? `
                    <tr class="det">
                      <td colspan="7">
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
                        ${ls.length ? `
                          <table style="margin-top:8px">
                            <thead><tr><th style="width:70px">Uds.</th><th>Artículo</th><th>Detalle</th></tr></thead>
                            <tbody>${ls.map((l) => `<tr><td><b>${h(l.cantidad)}</b></td><td>${h(l.nombre)}${l.cod ? ` <span class="mut">(${h(l.cod)})</span>` : ''}</td><td>${h(l.nota || '')}</td></tr>`).join('')}</tbody>
                          </table>` : ''}
                        <div class="acc" style="margin-top:10px">
                          <button type="button" class="btn sm" data-alb-print="${h(a.id)}">Imprimir / PDF</button>
                          <button type="button" class="btn sm sec" data-alb-edit="${h(a.id)}">Editar</button>
                          <button type="button" class="btn sm sec" data-alb-rep="${h(a.id)}">Repetir regalo</button>
                          ${a.estado !== 'anulado' ? `<button type="button" class="btn sm sec ko" data-alb-anu="${h(a.id)}">Anular</button>` : ''}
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
    return `
      <form id="reg-form-alb" class="reg-form">
        <div class="card">
          <div class="reg-paso-cab">
            <h3>1. Quién envía el regalo (Remitente)</h3>
            ${f.numero ? `<span class="tag">${h(f.numero)}</span>` : '<span class="tag">Numeración automática REG-YYYY-NNNN</span>'}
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
            <label>Ref. ticket / factura Sage (opcional)
              <input id="rf-ref" type="text" value="${h(f.ref_venta)}" placeholder="Ej. SF-2026/1234" />
            </label>
          </div>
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
        </div>

        <div class="card">
          <div class="reg-paso-cab">
            <h3>3. Artículos del regalo</h3>
            <span class="mut">No rebaja stock en Sage 50 · Sin precios en el albarán</span>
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
    if (!lineas.length) return '<p class="mut" style="margin:8px 0 0">Aún no has añadido artículos. Búscalos arriba en Sage 50 o pulsa «+ Línea libre».</p>'
    return `
      <div class="tabla">
        <table>
          <thead>
            <tr>
              <th style="width:105px">Uds.</th>
              <th>Artículo</th>
              <th>Detalle opcional</th>
              <th style="width:44px"></th>
            </tr>
          </thead>
          <tbody>
            ${lineas.map((l, i) => `
              <tr>
                <td><input type="number" min="1" step="1" class="rf-l-cant" data-i="${i}" value="${h(l.cantidad)}" style="width:76px" /></td>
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

  function pintar() {
    const main = $('#main')
    if (!puede()) {
      main.innerHTML = '<h1>Albaranes de regalo</h1><div class="card"><p>Este apartado es solo para <b>gerente, oficina y dependienta</b>.</p><a class="btn" href="#/">Volver al inicio</a></div>'
      return
    }
    main.innerHTML = `
      <div class="reg-cab">
        <div>
          <h1>Albaranes de regalo</h1>
          <div class="mut">Albaranes de envío sin tocar stock en Sage 50 y base de datos de destinatarios</div>
        </div>
      </div>
      ${renderTabs()}
      <div id="reg-body">
        ${ST.tab === 'albaranes' ? renderAlbaranes() : ST.tab === 'nuevo' ? renderFormAlbaran() : renderDestinatarios()}
      </div>`
    enlazarEventos()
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

  function enlazarEventos() {
    $$('.reg-tab').forEach((b) => {
      b.onclick = () => {
        if (ST.tab === 'nuevo') leerFormActual()
        const next = b.dataset.tab
        if (next === 'nuevo' && !ST.form) ST.form = nuevoBorrador()
        ST.tab = next
        pintar()
      }
    })

    if (ST.tab === 'albaranes') enlazarAlbaranes()
    else if (ST.tab === 'nuevo') enlazarFormAlbaran()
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

    $$('[data-alb-ver]').forEach((tr) => {
      tr.onclick = (e) => {
        if (e.target.closest('button,a')) return
        const id = tr.dataset.albVer
        ST.detAlbId = ST.detAlbId === id ? null : id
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

  function enlazarFormAlbaran() {
    const f = ST.form
    let tCli = null, tArt = null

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
            f.destinatario_id = d.id
            f.destinatario_tipo = d.tipo || 'particular'
            f.destinatario_nombre = d.nombre || ''
            f.destinatario_contacto = d.contacto || ''
            f.destinatario_telefono = d.telefono || ''
            f.destinatario_direccion = d.direccion || ''
            f.destinatario_cp = d.cp || ''
            f.destinatario_poblacion = d.poblacion || ''
            f.actualizar_ficha_dest = false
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
        pintar()
      }
    }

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
        ST.form = nuevoBorrador({
          destinatario_id: d.id,
          destinatario_tipo: d.tipo || 'particular',
          destinatario_nombre: d.nombre || '',
          destinatario_contacto: d.contacto || '',
          destinatario_telefono: d.telefono || '',
          destinatario_direccion: d.direccion || '',
          destinatario_cp: d.cp || '',
          destinatario_poblacion: d.poblacion || '',
        })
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
    const area = $('#reg-print-area')
    if (area) area.innerHTML = ''
  }

  return { abrir, imprimirAlbaran, reiniciar }
}

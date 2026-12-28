/* Carteles de ofertas y catas: formulario sencillo con la marca de Tierra Nuestra;
   descarga en vertical (tienda, con QR a la web de vinos) y cuadrado (Instagram/WhatsApp).
   Se dibuja en canvas con las fuentes Fira y el logo oficiales; el QR se genera en local (qrcode-generator, MIT). */
'use strict'
window.TNCarteles = function ({ Nube, P, $, h, toast, preparar }) {
  const VINO = '#830040', LILA = '#B771A0', GRIS = '#555555'
  const QR_URL = 'https://tierranuestrahuelva-lab.github.io/TNH/vinos/'
  const WEB = 'tierranuestrahuelva.es/vinos'
  const DIRS = 'C/ Fernando El Católico, 34 · Huelva · Tfno. 959 541 579'
  const TLFS = 'Tfno. 959 541 579 · WhatsApp 699 414 559'
  const RESERVAS = 'Reservas: 699 414 559 (WhatsApp) · tnh@tierranuestrahuelva.es'

  let logoImg = null
  let datos = {
    tipo: 'oferta',
    titulo: '', subtitulo: '',
    antes: '', precio: '', notaPrecio: 'Precio por botella · hasta fin de existencias',
    fecha: '', hora: '20:00', detalle: 'En nuestra tienda', precioCata: '',
  }

  function cargarLogo() {
    if (logoImg) return Promise.resolve(logoImg)
    return new Promise((res, rej) => {
      const img = new Image()
      img.onload = () => { logoImg = img; res(img) }
      img.onerror = rej
      img.src = 'assets/logo.svg'
    })
  }

  async function fuentes() {
    try { await Promise.all([
      document.fonts.load('400 20px Fira'), document.fonts.load('600 20px Fira'), document.fonts.load('500 20px FiraC'),
    ]) } catch (e) { /* sin fuentes: sale con las de sistema */ }
  }

  // ---------- dibujo ----------
  function qrCanvas(texto, modulos) {
    const qr = qrcode(0, 'M')
    qr.addData(texto); qr.make()
    const n = qr.getModuleCount(), borde = 2, total = n + borde * 2
    const cv = document.createElement('canvas')
    cv.width = cv.height = total * 8
    const c = cv.getContext('2d')
    c.fillStyle = '#ffffff'; c.fillRect(0, 0, cv.width, cv.height)
    c.fillStyle = VINO
    for (let r = 0; r < n; r++) for (let col = 0; col < n; col++)
      if (qr.isDark(r, col)) c.fillRect((col + borde) * 8, (r + borde) * 8, 8, 8)
    return { cv, total }
  }

  function lineasQueCaben(ctx, texto, ancho) {
    const palabras = String(texto).split(/\s+/).filter(Boolean)
    const lineas = []
    let act = ''
    for (const p of palabras) {
      const prueba = act ? act + ' ' + p : p
      if (ctx.measureText(prueba).width <= ancho || !act) act = prueba
      else { lineas.push(act); act = p }
    }
    if (act) lineas.push(act)
    return lineas
  }

  function textoCentrado(ctx, txt, x, y, font, color, espaciado) {
    ctx.font = font; ctx.fillStyle = color
    if ('letterSpacing' in ctx) ctx.letterSpacing = (espaciado || 0) + 'px'
    ctx.fillText(txt, x, y)
    if ('letterSpacing' in ctx) ctx.letterSpacing = '0px'
  }

  // medidas base del diseño de la muestra (794×1123 vertical, 1080×1080 cuadrado); se escala al tamaño final
  function pintar(ctx, W, H, formato) {
    const s = formato === 'vertical' ? W / 794 : W / 1080
    ctx.save(); ctx.scale(s, s)
    const w = W / s, hgt = H / s
    ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, w, hgt)
    ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'
    const cx = w / 2, pad = formato === 'vertical' ? 40 : 56
    const esOferta = datos.tipo === 'oferta'
    const logoW = formato === 'vertical' ? 210 : 300
    const lw = formato === 'vertical' ? logoW : logoW
    const lh = lw * (logoImg.height / logoImg.width)
    if (formato === 'vertical') ctx.drawImage(logoImg, pad, pad, lw, lh)
    else ctx.drawImage(logoImg, cx - lw / 2, pad, lw, lh)

    const rotulo = esOferta ? 'OFERTA DEL MES' : 'CATA DE VINOS'
    const rotY = formato === 'vertical' ? (esOferta ? 245 : 245) : (esOferta ? 175 : 165)
    ctx.textBaseline = 'alphabetic'
    ctx.font = `500 ${formato === 'vertical' ? 30 : 34}px FiraC`
    const esp = (formato === 'vertical' ? 30 : 34) * 0.35
    textoCentrado(ctx, rotulo, cx + esp / 2, rotY, ctx.font, LILA, esp)

    // título con saltos automáticos
    const titulo = (datos.titulo || (esOferta ? 'Nombre del vino' : 'Título de la cata')).trim()
    let tam = formato === 'vertical' ? (esOferta ? 64 : 58) : (esOferta ? 76 : 72)
    let lns
    for (;;) {
      ctx.font = `600 ${tam}px Fira`
      lns = lineasQueCaben(ctx, titulo, w - pad * 2 - 20)
      if (lns.length <= 3 || tam <= 30) break
      tam -= 4
    }
    let y = rotY + tam * 0.9 + 16
    ctx.font = `600 ${tam}px Fira`
    lns.forEach((l, i) => textoCentrado(ctx, l, cx, y + i * tam * 1.12, ctx.font, '#000000', 0))
    y += (lns.length - 1) * tam * 1.12

    if (esOferta && datos.subtitulo) {
      const ss = formato === 'vertical' ? 26 : 30
      textoCentrado(ctx, datos.subtitulo, cx, y + ss + 22, `400 ${ss}px Fira`, GRIS, 0)
    }

    const piePie = formato === 'vertical' ? 22 : 24
    const contacto = formato === 'vertical' ? 19 : 22
    const yPie = hgt - pad - piePie
    textoCentrado(ctx, 'VINOS DE ESPAÑA', cx + piePie * 0.25, yPie, `500 ${piePie}px FiraC`, VINO, piePie * 0.5)
    const yContacto = yPie - contacto - 14
    textoCentrado(ctx, esOferta ? (formato === 'vertical' ? DIRS : TLFS) : RESERVAS, cx, yContacto, `400 ${contacto}px Fira`, GRIS, 0)

    if (esOferta) {
      // bloque de precio + QR, repartido en el espacio restante
      const zonaTop = y + (datos.subtitulo ? 80 : 50)
      const zonaBot = yContacto - 30
      const hayQR = formato === 'vertical'
      const qrTam = 150
      const precioTam = formato === 'vertical' ? 96 : 110
      const altoBloque = precioTam + 34 + (hayQR ? qrTam + 46 : 26)
      let yb = zonaTop + Math.max(0, (zonaBot - zonaTop - altoBloque) / 2)
      const antes = String(datos.antes || '').trim(), precio = String(datos.precio || '').trim()
      ctx.textBaseline = 'alphabetic'
      if (precio) {
        ctx.font = `600 ${precioTam}px Fira`
        const tPr = precio.includes('€') ? precio : precio + ' €'
        const wPr = ctx.measureText(tPr).width
        let x0 = cx - wPr / 2
        if (antes) {
          const aTam = Math.round(precioTam * 0.4)
          ctx.font = `400 ${aTam}px Fira`
          const tAn = antes.includes('€') ? antes : antes + ' €'
          const wAn = ctx.measureText(tAn).width + 16
          x0 = cx - (wPr + wAn) / 2
          ctx.textAlign = 'left'
          ctx.fillStyle = '#999999'
          ctx.fillText(tAn, x0, yb + precioTam * 0.72)
          ctx.strokeStyle = '#999999'; ctx.lineWidth = 2
          const yT = yb + precioTam * 0.72 - aTam * 0.32
          ctx.beginPath(); ctx.moveTo(x0, yT); ctx.lineTo(x0 + wAn - 16, yT); ctx.stroke()
          x0 += wAn
        }
        ctx.textAlign = 'left'
        ctx.font = `600 ${precioTam}px Fira`
        ctx.fillStyle = VINO
        ctx.fillText(tPr, x0, yb + precioTam * 0.72)
        ctx.textAlign = 'center'
      }
      yb += precioTam + 14
      const nota = datos.notaPrecio || ''
      if (nota) { textoCentrado(ctx, nota, cx, yb, `400 ${formato === 'vertical' ? 20 : 24}px Fira`, GRIS, 0); yb += formato === 'vertical' ? 20 : 24 }
      if (hayQR) {
        const q = qrCanvas(QR_URL)
        const qy = yb + 30
        ctx.drawImage(q.cv, cx - qrTam / 2, qy, qrTam, qrTam)
        textoCentrado(ctx, 'Consúltelo en nuestra web', cx, qy + qrTam + 24, '400 16px Fira', GRIS, 0)
      }
    } else {
      // cata: fecha, detalle, reserva, QR
      const zonaTop = y + 60
      const zonaBot = yContacto - 30
      const hayQR = formato === 'vertical'
      const tamF = formato === 'vertical' ? 30 : 34
      const qrTam = 150
      const altoBloque = tamF * 3 + 60 + (hayQR ? qrTam + 50 : 0)
      let yb = zonaTop + Math.max(0, (zonaBot - zonaTop - altoBloque) / 2) + tamF
      const fechaTxt = fechaBonita(datos.fecha)
      const horaTxt = (datos.hora || '').trim()
      if (fechaTxt || horaTxt) {
        const partes = []
        if (fechaTxt) partes.push(fechaTxt)
        if (horaTxt) partes.push(horaTxt + ' h')
        lineaConResalte(ctx, partes.join(' · '), cx, yb, tamF)
        yb += tamF * 1.6
      }
      const det = [datos.detalle, datos.precioCata ? (String(datos.precioCata).includes('€') ? datos.precioCata : datos.precioCata + ' € por persona') : ''].filter(Boolean).join(' · ')
      if (det) { textoCentrado(ctx, det, cx, yb, `400 ${formato === 'vertical' ? 24 : 27}px Fira`, GRIS, 0); yb += (formato === 'vertical' ? 24 : 27) * 1.5 }
      const rs = formato === 'vertical' ? 20 : 22
      textoCentrado(ctx, 'PREVIA RESERVA · PLAZAS LIMITADAS', cx + rs * 0.125, yb + 8, `500 ${rs}px FiraC`, LILA, rs * 0.25)
      yb += rs + 8
      if (hayQR) {
        const q = qrCanvas(QR_URL)
        const qy = yb + 26
        ctx.drawImage(q.cv, cx - qrTam / 2, qy, qrTam, qrTam)
        textoCentrado(ctx, 'Consúltelo en nuestra web', cx, qy + qrTam + 24, '400 16px Fira', GRIS, 0)
      }
    }
    ctx.restore()
  }

  function lineaConResalte(ctx, txt, cx, y, tam) {
    // la fecha en granate y negrita dentro de la línea
    ctx.font = `400 ${tam}px Fira`
    const sep = ' · '
    const partes = txt.split(sep)
    const medidas = partes.map((p, i) => {
      ctx.font = i === 0 ? `600 ${tam}px Fira` : `400 ${tam}px Fira`
      return { p, w: ctx.measureText(p).width, b: i === 0 }
    })
    ctx.font = `400 ${tam}px Fira`
    const wSep = ctx.measureText(sep).width
    const total = medidas.reduce((s, m) => s + m.w, 0) + wSep * (medidas.length - 1)
    let x = cx - total / 2
    ctx.textAlign = 'left'
    medidas.forEach((m, i) => {
      ctx.font = m.b ? `600 ${tam}px Fira` : `400 ${tam}px Fira`
      ctx.fillStyle = m.b ? VINO : '#000000'
      ctx.fillText(m.p, x, y)
      x += m.w + (i < medidas.length - 1 ? wSep : 0)
    })
    ctx.textAlign = 'center'
  }

  const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']
  const DIAS = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado']
  function fechaBonita(iso) {
    if (!iso) return ''
    const d = new Date(iso + 'T12:00:00')
    if (isNaN(d)) return ''
    return `${DIAS[d.getDay()]} ${d.getDate()} de ${MESES[d.getMonth()]}`
  }

  function lienzo(formato) {
    const cv = document.createElement('canvas')
    if (formato === 'vertical') { cv.width = 1240; cv.height = 1754 }  // A4 a 150 ppp para imprimir en tienda
    else { cv.width = 1080; cv.height = 1080 }
    pintar(cv.getContext('2d'), cv.width, cv.height, formato)
    return cv
  }

  let dibujando = 0
  async function refrescar() {
    const t = ++dibujando
    await Promise.all([cargarLogo(), fuentes()])
    if (t !== dibujando) return
    for (const formato of ['vertical', 'cuadrado']) {
      const dest = $('#prev-' + formato)
      if (!dest) return
      const cv = lienzo(formato)
      dest.width = cv.width; dest.height = cv.height
      dest.getContext('2d').drawImage(cv, 0, 0)
    }
  }

  function descargar(formato) {
    const esOferta = datos.tipo === 'oferta'
    const nombre = `cartel-${datos.tipo}-${formato === 'vertical' ? 'tienda' : 'instagram'}.png`
    lienzo(formato).toBlob((b) => {
      const a = document.createElement('a')
      a.href = URL.createObjectURL(b); a.download = nombre; a.click()
      setTimeout(() => URL.revokeObjectURL(a.href), 4000)
      toast('Descargado ' + nombre)
    }, 'image/png')
  }

  // ---------- buscador de vinos de Sage ----------
  let buscaT = null
  async function buscarVinos(q) {
    try {
      const filtro = q.trim().split(/\s+/).map((p) => `nombre.ilike.*${p}*`).join(',')
      return await Nube.api(`sage_articulos?select=cod,nombre,denominacion,bodega,pvp&baja=eq.false&and=(${filtro})&order=nombre&limit=8`)
    } catch (e) { return [] }
  }

  function pintarSugerencias(filas) {
    const caja = $('#ct-sug')
    if (!caja) return
    if (!filas.length) { caja.hidden = true; caja.innerHTML = ''; return }
    caja.innerHTML = filas.map((r, i) => `<div class="ct-op" data-i="${i}"><b>${h(r.nombre)}</b><span class="mut">${h(r.cod)}${r.pvp ? ' · ' + Number(r.pvp).toLocaleString('es-ES', { minimumFractionDigits: 2 }) + ' €' : ''}</span></div>`).join('')
    caja.hidden = false
    caja.querySelectorAll('.ct-op').forEach((el) => (el.onclick = () => {
      const r = filas[+el.dataset.i]
      datos.titulo = r.nombre
      datos.subtitulo = [r.denominacion, r.bodega].filter(Boolean).join(' · ')
      if (r.pvp) datos.antes = Number(r.pvp).toLocaleString('es-ES', { minimumFractionDigits: 2 })
      caja.hidden = true
      formulario()
      refrescar()
    }))
  }

  // ---------- vista ----------
  function formulario() {
    const esOferta = datos.tipo === 'oferta'
    const f = $('#ct-form')
    if (!f) return
    f.innerHTML = `
      <label class="ct-campo"><span>Tipo de cartel</span>
        <select id="ct-tipo">
          <option value="oferta"${esOferta ? ' selected' : ''}>Oferta de vino</option>
          <option value="cata"${!esOferta ? ' selected' : ''}>Cata o evento</option>
        </select></label>
      ${esOferta ? `<label class="ct-campo"><span>Buscar el vino en Sage (opcional)</span>
        <input id="ct-busca" type="search" placeholder="Escriba el nombre del vino…" autocomplete="off">
        <div id="ct-sug" class="ct-sug" hidden></div></label>` : ''}
      <label class="ct-campo"><span>${esOferta ? 'Nombre del vino' : 'Título de la cata'}</span>
        <input id="ct-titulo" value="${h(datos.titulo)}" placeholder="${esOferta ? 'Ej.: Viña Tondonia Reserva 2012' : 'Ej.: Los blancos del verano'}"></label>
      ${esOferta ? `
      <label class="ct-campo"><span>Denominación y bodega (opcional)</span>
        <input id="ct-subtitulo" value="${h(datos.subtitulo)}" placeholder="Ej.: D.O.Ca. Rioja · R. López de Heredia"></label>
      <div class="ct-fila">
        <label class="ct-campo"><span>Precio de antes (opcional)</span>
          <input id="ct-antes" value="${h(datos.antes)}" placeholder="Ej.: 32,50" inputmode="decimal"></label>
        <label class="ct-campo"><span>Precio de oferta</span>
          <input id="ct-precio" value="${h(datos.precio)}" placeholder="Ej.: 26,95" inputmode="decimal"></label>
      </div>
      <label class="ct-campo"><span>Nota bajo el precio</span>
        <input id="ct-nota" value="${h(datos.notaPrecio)}"></label>`
      : `
      <div class="ct-fila">
        <label class="ct-campo"><span>Fecha</span><input id="ct-fecha" type="date" value="${h(datos.fecha)}"></label>
        <label class="ct-campo"><span>Hora</span><input id="ct-hora" type="time" value="${h(datos.hora)}"></label>
      </div>
      <div class="ct-fila">
        <label class="ct-campo"><span>Lugar</span><input id="ct-detalle" value="${h(datos.detalle)}"></label>
        <label class="ct-campo"><span>Precio por persona (opcional)</span><input id="ct-preciocata" value="${h(datos.precioCata)}" placeholder="Ej.: 15" inputmode="decimal"></label>
      </div>`}
      <div class="mut" style="margin-top:6px">El vertical lleva el QR a la web de vinos y la dirección de la tienda; el cuadrado, los teléfonos. Ambos se descargan como imagen PNG.</div>`
    $('#ct-tipo').onchange = (e) => { datos.tipo = e.target.value; formulario(); refrescar() }
    const ata = (id, k, num) => {
      const el = $(id)
      if (el) el.oninput = () => { datos[k] = el.value.trim(); refrescar() }
    }
    ata('#ct-titulo', 'titulo'); ata('#ct-subtitulo', 'subtitulo'); ata('#ct-antes', 'antes'); ata('#ct-precio', 'precio'); ata('#ct-nota', 'notaPrecio')
    ata('#ct-fecha', 'fecha'); ata('#ct-hora', 'hora'); ata('#ct-detalle', 'detalle'); ata('#ct-preciocata', 'precioCata')
    const busca = $('#ct-busca')
    if (busca) {
      busca.oninput = () => {
        clearTimeout(buscaT)
        const q = busca.value
        if (q.trim().length < 3) { pintarSugerencias([]); return }
        buscaT = setTimeout(async () => pintarSugerencias(await buscarVinos(q)), 300)
      }
      busca.onblur = () => setTimeout(() => { const c = $('#ct-sug'); if (c) c.hidden = true }, 250)
    }
  }

  function vista() {
    preparar('carteles')
    $('#titulo').textContent = 'Carteles de ofertas y catas'; document.title = 'Carteles · TN Central'
    $('#main').innerHTML = `<h1>Carteles de ofertas y catas</h1>
      <div class="mut">Rellene los datos y descargue el cartel: vertical para la tienda (A4, con QR a la web) y cuadrado para Instagram o WhatsApp.</div>
      <div class="ct-grid">
        <div class="card"><form id="ct-form" class="ct-form" onsubmit="return false"></form></div>
        <div class="ct-previas">
          <div class="card ct-prev"><b>Vertical · tienda (A4 con QR)</b><canvas id="prev-vertical" class="ct-canvas"></canvas>
            <button class="btn" id="ct-dl-v" type="button">Descargar vertical</button></div>
          <div class="card ct-prev"><b>Cuadrado · Instagram / WhatsApp</b><canvas id="prev-cuadrado" class="ct-canvas c"></canvas>
            <button class="btn" id="ct-dl-c" type="button">Descargar cuadrado</button></div>
        </div>
      </div>`
    formulario()
    refrescar()
    $('#ct-dl-v').onclick = () => descargar('vertical')
    $('#ct-dl-c').onclick = () => descargar('cuadrado')
  }

  return { vista }
}

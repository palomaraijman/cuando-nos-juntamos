'use client'
import React, { useState, useEffect } from 'react'
import { supabase } from '../lib/supabase'

const DIAS_NOMBRES = ['LUN', 'MAR', 'MIÉ', 'JUE', 'VIE', 'SÁB', 'DOM']
const HORAS = ['8:00','9:00','10:00','11:00','12:00','13:00','14:00','15:00','16:00','17:00','18:00','19:00','20:00','21:00','22:00','23:00','0:00']

function getWeekDays(offset = 0) {
  const today = new Date()
  const dayOfWeek = today.getDay()
  const monday = new Date(today)
  monday.setDate(today.getDate() - (dayOfWeek === 0 ? 6 : dayOfWeek - 1) + offset * 7)
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(monday)
    d.setDate(monday.getDate() + i)
    return d
  })
}

function generarCodigo() {
  return 'CNJ-' + Math.random().toString(36).substr(2, 3).toUpperCase()
}

const avatarColors = [
  { bg: '#ff89ab22', border: '#ff89ab', text: '#ff89ab' },
  { bg: '#fd900022', border: '#fd9000', text: '#fd9000' },
  { bg: '#f288ff22', border: '#f288ff', text: '#f288ff' },
  { bg: '#ff709d22', border: '#ff709d', text: '#ff709d' },
  { bg: '#ffd70022', border: '#ffd700', text: '#ffd700' },
]

const C = {
  surface: '#220216',
  surfaceLow: '#2a041c',
  surfaceMid: '#330823',
  surfaceHigh: '#3c0d2a',
  surfaceHighest: '#451231',
  primary: '#ff89ab',
  primaryContainer: '#ff709d',
  secondary: '#fd9000',
  tertiary: '#f288ff',
  onSurface: '#ffdceb',
  onSurfaceVar: '#d39bb6',
  outline: '#663a51',
}

export default function App() {
  const [pantalla, setPantalla] = useState('login')
  const [tab, setTab] = useState('grupos')
  const [usuario, setUsuario] = useState<any>(null)
  const [nombre, setNombre] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [grupo, setGrupo] = useState(null)
  const [nombreGrupo, setNombreGrupo] = useState('')
  const [codigoUnirse, setCodigoUnirse] = useState('')
  const [miembros, setMiembros] = useState([])
  const [misDisponibilidades, setMisDisponibilidades] = useState({})
  const [todasDisponibilidades, setTodasDisponibilidades] = useState([])
  const [mensaje, setMensaje] = useState('')
  const [cargando, setCargando] = useState(false)
  const [weekOffset, setWeekOffset] = useState(0)
  const [modoCrear, setModoCrear] = useState(false)
  const [modoUnirse, setModoUnirse] = useState(false)

  const weekDays = getWeekDays(weekOffset)
  const todayStr = new Date().toDateString()
  const primerDia = weekDays[0]
  const ultimoDia = weekDays[6]
  const semanaLabel = `${primerDia.toLocaleDateString('es-AR', { day: 'numeric', month: 'long' })} – ${ultimoDia.toLocaleDateString('es-AR', { day: 'numeric', month: 'long' })}`

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session) {
        setUsuario(session.user)
        setPantalla('app')
        cargarGrupoDelUsuario(session.user.id)
      }
    })
  }, [])

  async function cargarGrupoDelUsuario(userId: any) {
    const { data } = await supabase
      .from('miembros_grupo')
      .select('grupo_id, grupos(*)')
      .eq('usuario_id', userId)
      .order('created_at', { ascending: false })
      .limit(1)
      .single()
    if (data) {
      setGrupo(data.grupos)
      cargarMiembros(data.grupo_id)
      cargarMisDisponibilidades(data.grupo_id, userId)
      cargarTodasDisponibilidades(data.grupo_id)
    }
  }

  async function cargarMiembros(grupoId) {
    const { data } = await supabase.from('miembros_grupo').select('*').eq('grupo_id', grupoId)
    setMiembros(data || [])
  }

  async function cargarMisDisponibilidades(grupoId, userId) {
    const { data } = await supabase.from('disponibilidades').select('*').eq('grupo_id', grupoId).eq('usuario_id', userId)
    const mapa = {}
    data?.forEach(d => { mapa[`${d.dia}-${d.horario}`] = d.disponible })
    setMisDisponibilidades(mapa)
  }

  async function cargarTodasDisponibilidades(grupoId) {
    const { data } = await supabase.from('disponibilidades').select('*').eq('grupo_id', grupoId).eq('disponible', true)
    setTodasDisponibilidades(data || [])
  }

  async function registrarse() {
    if (!nombre || !email || !password) return setMensaje('Completá todos los campos')
    setCargando(true)
    const { data, error } = await supabase.auth.signUp({ email, password, options: { data: { nombre } } })
    if (error) { setMensaje(error.message); setCargando(false); return }
    setUsuario(data.user)
    setPantalla('app')
    setCargando(false)
  }

  async function iniciarSesion() {
    if (!email || !password) return setMensaje('Completá todos los campos')
    setCargando(true)
    const { data, error } = await supabase.auth.signInWithPassword({ email, password })
    if (error) { setMensaje('Email o contraseña incorrectos'); setCargando(false); return }
    setUsuario(data.user)
    setPantalla('app')
    cargarGrupoDelUsuario(data.user.id)
    setCargando(false)
  }

  async function cerrarSesion() {
    await supabase.auth.signOut()
    setUsuario(null); setGrupo(null); setPantalla('login')
  }

  async function crearGrupo() {
    if (!nombreGrupo) return setMensaje('Ponele un nombre al grupo')
    setCargando(true)
    const codigo = generarCodigo()
    const { data, error } = await supabase.from('grupos').insert({ nombre: nombreGrupo, codigo, creado_por: usuario.id }).select().single()
    if (error) { setMensaje('Error al crear el grupo'); setCargando(false); return }
    await supabase.from('miembros_grupo').insert({ grupo_id: data.id, usuario_id: usuario.id, nombre_usuario: usuario.user_metadata?.nombre || email })
    setGrupo(data)
    cargarMiembros(data.id)
    setModoCrear(false)
    setMensaje('¡Grupo creado!')
    setCargando(false)
  }

  async function unirseAGrupo() {
    if (!codigoUnirse) return setMensaje('Ingresá el código')
    const { data: g } = await supabase.from('grupos').select('*').eq('codigo', codigoUnirse.toUpperCase()).single()
    if (!g) return setMensaje('Código incorrecto')
    await supabase.from('miembros_grupo').upsert({ grupo_id: g.id, usuario_id: usuario.id, nombre_usuario: usuario.user_metadata?.nombre || email })
    setGrupo(g)
    cargarMiembros(g.id)
    cargarMisDisponibilidades(g.id, usuario.id)
    cargarTodasDisponibilidades(g.id)
    setModoUnirse(false)
    setMensaje('¡Te uniste al grupo!')
  }

  async function toggleDisponibilidad(diaKey, horario) {
    if (!grupo) return
    const clave = `${diaKey}-${horario}`
    const nueva = !misDisponibilidades[clave]
    setMisDisponibilidades(prev => ({ ...prev, [clave]: nueva }))
    await supabase.from('disponibilidades').upsert(
      { grupo_id: grupo.id, usuario_id: usuario.id, dia: diaKey, horario, disponible: nueva },
      { onConflict: 'grupo_id,usuario_id,dia,horario' }
    )
    cargarTodasDisponibilidades(grupo.id)
  }

  function calcularCoincidencias() {
    const conteos = {}
    todasDisponibilidades.forEach(d => {
      const clave = `${d.dia}-${d.horario}`
      conteos[clave] = (conteos[clave] || 0) + 1
    })
    return Object.entries(conteos)
      .map(([clave, count]) => ({ clave, count, porcentaje: count / Math.max(miembros.length, 1) }))
      .sort((a, b) => b.count - a.count)
  }

  function coincidenciaColor(porcentaje) {
    if (porcentaje >= 1) return C.tertiary
    if (porcentaje >= 0.75) return C.primary
    if (porcentaje >= 0.5) return C.secondary
    if (porcentaje > 0) return `${C.primary}44`
    return C.surfaceHigh
  }

  function coincidenciaGlow(porcentaje) {
    if (porcentaje >= 1) return `0 0 12px ${C.tertiary}88`
    if (porcentaje >= 0.75) return `0 0 8px ${C.primary}66`
    return 'none'
  }

  const mapaCoinc = {}
  if (grupo && miembros.length > 0) {
    const conteos = {}
    todasDisponibilidades.forEach(d => {
      const clave = `${d.dia}-${d.horario}`
      conteos[clave] = (conteos[clave] || 0) + 1
    })
    Object.entries(conteos).forEach(([clave, count]) => {
      mapaCoinc[clave] = count / miembros.length
    })
  }

  const mejorCoinc = calcularCoincidencias()[0]

  // ESTILOS BASE
  const page = {
    background: C.surface,
    minHeight: '100vh',
    color: C.onSurface,
    fontFamily: "'Be Vietnam Pro', system-ui, sans-serif",
    paddingBottom: '80px',
  }

  const topBar = {
    background: C.surface,
    padding: '16px 24px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    position: 'sticky',
    top: 0,
    zIndex: 50,
  }

  const logoStyle = {
    fontFamily: "'Plus Jakarta Sans', sans-serif",
    fontSize: '20px',
    fontWeight: '800',
    color: C.primary,
    letterSpacing: '-0.5px',
  }

  const mainContent = {
    padding: '0 20px',
    maxWidth: '480px',
    margin: '0 auto',
  }

  const btnPrimary = {
    background: `linear-gradient(135deg, ${C.primary}, ${C.secondary})`,
    color: '#000',
    border: 'none',
    borderRadius: '50px',
    padding: '14px 28px',
    fontWeight: '700',
    fontSize: '15px',
    cursor: 'pointer',
    width: '100%',
    marginTop: '8px',
    fontFamily: "'Plus Jakarta Sans', sans-serif",
  }

  const btnSecondary = {
    background: C.surfaceHighest,
    color: C.primary,
    border: 'none',
    borderRadius: '50px',
    padding: '14px 28px',
    fontWeight: '700',
    fontSize: '15px',
    cursor: 'pointer',
    width: '100%',
    marginTop: '8px',
    fontFamily: "'Plus Jakarta Sans', sans-serif",
  }

  const inputStyle = {
    background: C.surfaceLow,
    border: `1px solid ${C.outline}33`,
    borderRadius: '16px',
    padding: '14px 18px',
    color: C.onSurface,
    fontSize: '15px',
    width: '100%',
    marginBottom: '12px',
    outline: 'none',
    fontFamily: "'Be Vietnam Pro', sans-serif",
  }

  const card = {
    background: C.surfaceLow,
    borderRadius: '20px',
    padding: '20px',
    marginBottom: '16px',
  }

  const cardHigh = {
    background: C.surfaceHigh,
    borderRadius: '20px',
    padding: '20px',
    marginBottom: '16px',
  }

  const bottomNav = {
    position: 'fixed',
    bottom: 0,
    left: 0,
    right: 0,
    background: C.surfaceLow,
    display: 'flex',
    padding: '8px 0 16px',
    zIndex: 50,
    borderTop: `1px solid ${C.outline}33`,
  }

  const navTabStyle = (active) => ({
    flex: 1,
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: '4px',
    padding: '8px',
    cursor: 'pointer',
    color: active ? C.primary : C.onSurfaceVar,
    fontSize: '10px',
    fontWeight: active ? '700' : '400',
    fontFamily: "'Be Vietnam Pro', sans-serif",
    letterSpacing: '0.05em',
    textTransform: 'uppercase',
  })

  const sectionLabel = {
    fontSize: '11px',
    fontWeight: '700',
    letterSpacing: '0.2em',
    color: C.primary,
    textTransform: 'uppercase',
    marginBottom: '6px',
  }

  const headline = {
    fontFamily: "'Plus Jakarta Sans', sans-serif",
    fontSize: '36px',
    fontWeight: '800',
    lineHeight: '1.1',
    letterSpacing: '-1px',
    marginBottom: '12px',
  }

  const msgStyle = {
    background: `${C.primary}22`,
    border: `1px solid ${C.primary}44`,
    borderRadius: '14px',
    padding: '12px 16px',
    marginBottom: '16px',
    fontSize: '14px',
    color: C.primary,
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
  }

  // PANTALLA LOGIN
  if (pantalla === 'login') {
    return (
      <div style={page}>
        <div style={{ ...mainContent, paddingTop: '40px' }}>
          <div style={{ textAlign: 'center', marginBottom: '40px' }}>
            <div style={{ ...logoStyle, fontSize: '28px', marginBottom: '8px' }}>¿Cuándo nos juntamos?</div>
            <div style={{ color: C.onSurfaceVar, fontSize: '15px' }}>Coordiná horarios con tus amigas</div>
          </div>

          {mensaje && (
            <div style={msgStyle}>
              <span>{mensaje}</span>
              <span onClick={() => setMensaje('')} style={{ cursor: 'pointer' }}>✕</span>
            </div>
          )}

          <div style={card}>
            <div style={{ ...sectionLabel, marginBottom: '16px' }}>Crear cuenta</div>
            <input style={inputStyle} placeholder="Tu nombre" value={nombre} onChange={e => setNombre(e.target.value)} />
            <input style={inputStyle} placeholder="Email" type="email" value={email} onChange={e => setEmail(e.target.value)} />
            <input style={inputStyle} placeholder="Contraseña" type="password" value={password} onChange={e => setPassword(e.target.value)} />
            <button style={btnPrimary} onClick={registrarse} disabled={cargando}>
              {cargando ? 'Cargando...' : 'Empezar'}
            </button>
          </div>

          <div style={{ textAlign: 'center', color: C.onSurfaceVar, fontSize: '13px', margin: '8px 0' }}>¿Ya tenés cuenta?</div>

          <button style={btnSecondary} onClick={iniciarSesion} disabled={cargando}>
            Iniciar sesión
          </button>
        </div>
      </div>
    )
  }

  // APP PRINCIPAL
  return (
    <div style={page}>
      {/* TOP BAR */}
      <div style={topBar}>
        <div style={logoStyle}>¿Cuándo nos juntamos?</div>
        <div
          onClick={cerrarSesion}
          style={{
            width: '36px', height: '36px', borderRadius: '50%',
            background: C.surfaceHigh, display: 'flex', alignItems: 'center',
            justifyContent: 'center', cursor: 'pointer', fontSize: '18px',
            border: `1.5px solid ${C.primary}44`,
          }}
        >
          {(usuario?.user_metadata?.nombre || usuario?.email || 'U').slice(0, 1).toUpperCase()}
        </div>
      </div>

      {mensaje && (
        <div style={{ ...mainContent, marginTop: '8px' }}>
          <div style={msgStyle}>
            <span>{mensaje}</span>
            <span onClick={() => setMensaje('')} style={{ cursor: 'pointer' }}>✕</span>
          </div>
        </div>
      )}

      <div style={mainContent}>

        {/* ===== TAB: GRUPOS ===== */}
        {tab === 'grupos' && (
          <>
            <div style={{ paddingTop: '24px', marginBottom: '24px' }}>
              <div style={sectionLabel}>¡Hola, {usuario?.user_metadata?.nombre || 'amiga'}!</div>
              <div style={headline}>
                El plan perfecto{' '}
                <span style={{ background: `linear-gradient(135deg, ${C.primary}, ${C.secondary})`, WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>
                  está por empezar.
                </span>
              </div>
              <div style={{ color: C.onSurfaceVar, fontSize: '15px', lineHeight: '1.6' }}>
                Coordiná horarios y encontrá el momento perfecto para juntarse.
              </div>
            </div>

            {/* Acciones crear / unirse */}
            {!grupo && !modoCrear && !modoUnirse && (
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginBottom: '20px' }}>
                <div
                  onClick={() => setModoCrear(true)}
                  style={{
                    background: `${C.primaryContainer}33`,
                    border: `1px solid ${C.primaryContainer}44`,
                    borderRadius: '20px', padding: '24px 16px',
                    cursor: 'pointer', textAlign: 'center',
                  }}
                >
                  <div style={{ fontSize: '28px', marginBottom: '8px' }}>✦</div>
                  <div style={{ fontFamily: "'Plus Jakarta Sans', sans-serif", fontWeight: '700', fontSize: '15px', color: C.onSurface, marginBottom: '4px' }}>Crear grupo</div>
                  <div style={{ fontSize: '12px', color: C.onSurfaceVar }}>Iniciá la aventura</div>
                </div>
                <div
                  onClick={() => setModoUnirse(true)}
                  style={{
                    background: `${C.secondary}22`,
                    border: `1px solid ${C.secondary}44`,
                    borderRadius: '20px', padding: '24px 16px',
                    cursor: 'pointer', textAlign: 'center',
                  }}
                >
                  <div style={{ fontSize: '28px', marginBottom: '8px' }}>◎</div>
                  <div style={{ fontFamily: "'Plus Jakarta Sans', sans-serif", fontWeight: '700', fontSize: '15px', color: C.onSurface, marginBottom: '4px' }}>Unirse</div>
                  <div style={{ fontSize: '12px', color: C.onSurfaceVar }}>Con código</div>
                </div>
              </div>
            )}

            {/* Formulario crear */}
            {modoCrear && (
              <div style={card}>
                <div style={sectionLabel}>Nuevo grupo</div>
                <input style={inputStyle} placeholder="Nombre del grupo (ej: Salida de verano)" value={nombreGrupo} onChange={e => setNombreGrupo(e.target.value)} />
                <button style={btnPrimary} onClick={crearGrupo} disabled={cargando}>{cargando ? 'Creando...' : 'Crear grupo'}</button>
                <button style={{ ...btnSecondary, marginTop: '8px' }} onClick={() => setModoCrear(false)}>Cancelar</button>
              </div>
            )}

            {/* Formulario unirse */}
            {modoUnirse && (
              <div style={card}>
                <div style={sectionLabel}>Unirse a un grupo</div>
                <input style={inputStyle} placeholder="Código (ej: CNJ-847)" value={codigoUnirse} onChange={e => setCodigoUnirse(e.target.value)} />
                <button style={{ ...btnPrimary, background: `linear-gradient(135deg, ${C.secondary}, ${C.primary})` }} onClick={unirseAGrupo}>Unirme ahora</button>
                <button style={{ ...btnSecondary, marginTop: '8px' }} onClick={() => setModoUnirse(false)}>Cancelar</button>
              </div>
            )}

            {/* Grupo activo */}
            {grupo && (
              <div style={{ marginBottom: '20px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: '16px' }}>
                  <div>
                    <div style={{ fontFamily: "'Plus Jakarta Sans', sans-serif", fontWeight: '700', fontSize: '22px' }}>{grupo.nombre}</div>
                    <div style={{ height: '3px', width: '40px', background: C.tertiary, borderRadius: '99px', marginTop: '6px' }}></div>
                  </div>
                  <div style={{ fontSize: '13px', color: C.onSurfaceVar }}>{miembros.length} integrante{miembros.length !== 1 ? 's' : ''}</div>
                </div>

                <div style={card}>
                  <div style={sectionLabel}>Código para invitar</div>
                  <div style={{
                    fontSize: '28px', fontWeight: '800', letterSpacing: '6px',
                    color: C.primary, textAlign: 'center', padding: '16px',
                    background: C.surfaceMid, borderRadius: '14px', margin: '8px 0 12px',
                    fontFamily: "'Plus Jakarta Sans', sans-serif",
                  }}>
                    {grupo.codigo}
                  </div>
                  <div style={{ display: 'flex', gap: '8px', justifyContent: 'center', marginBottom: '12px' }}>
                    {miembros.map((m, i) => (
                      <div key={m.id} style={{
                        width: '36px', height: '36px', borderRadius: '50%',
                        background: avatarColors[i % 5].bg,
                        border: `1.5px solid ${avatarColors[i % 5].border}`,
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                        fontSize: '13px', fontWeight: '700',
                        color: avatarColors[i % 5].text,
                        fontFamily: "'Plus Jakarta Sans', sans-serif",
                      }}>
                        {(m.nombre_usuario || 'U').slice(0, 2).toUpperCase()}
                      </div>
                    ))}
                  </div>
                  <button
                    style={btnPrimary}
                    onClick={() => {
                      navigator.clipboard.writeText(`Uníte a "${grupo.nombre}" con el código: ${grupo.codigo}`)
                      setMensaje('¡Código copiado! Mandáselo a tus amigas.')
                    }}
                  >
                    Copiar para compartir
                  </button>
                </div>

                {mejorCoinc && (
                  <div style={{
                    ...cardHigh,
                    border: `1px solid ${C.tertiary}33`,
                  }}>
                    <div style={sectionLabel}>Mejor momento</div>
                    <div style={{
                      fontFamily: "'Plus Jakarta Sans', sans-serif",
                      fontSize: '28px', fontWeight: '800', color: C.tertiary,
                      textShadow: `0 0 20px ${C.tertiary}66`,
                    }}>
                      {(() => {
                        const partes = mejorCoinc.clave.split('-')
                        const hora = partes[partes.length - 1]
                        const diaNum = partes[2]
                        const mesNum = parseInt(partes[1]) + 1
                        return `${diaNum}/${mesNum} a las ${hora}`
                      })()}
                    </div>
                    <div style={{ color: C.onSurfaceVar, fontSize: '14px', marginTop: '4px' }}>
                      {mejorCoinc.count} de {miembros.length} amigas confirmaron
                    </div>
                  </div>
                )}
              </div>
            )}
          </>
        )}

        {/* ===== TAB: MI AGENDA (CALENDARIO) ===== */}
        {tab === 'agenda' && (
          <>
            <div style={{ paddingTop: '24px', marginBottom: '20px' }}>
              <div style={sectionLabel}>Mi agenda</div>
              <div style={{ ...headline, fontSize: '32px' }}>Define tus tiempos libres.</div>
              <div style={{ color: C.onSurfaceVar, fontSize: '14px', lineHeight: '1.6' }}>
                Tocá los bloques para marcar cuándo estás disponible. El grupo lo ve en tiempo real.
              </div>
            </div>

            {!grupo ? (
              <div style={{ ...card, textAlign: 'center', color: C.onSurfaceVar }}>
                Primero uníte o creá un grupo desde la pestaña Grupos.
              </div>
            ) : (
              <>
                {/* Info grupo */}
                <div style={{ ...card, display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '12px' }}>
                  <div style={{
                    width: '44px', height: '44px', borderRadius: '14px',
                    background: `${C.primary}22`, display: 'flex', alignItems: 'center',
                    justifyContent: 'center', fontSize: '20px',
                  }}>✦</div>
                  <div>
                    <div style={{ fontWeight: '700', fontSize: '15px' }}>{grupo.nombre}</div>
                    <div style={{ color: C.onSurfaceVar, fontSize: '13px' }}>{miembros.length} participantes activos</div>
                  </div>
                </div>

                {/* Atajos */}
                <div style={{ ...card, marginBottom: '12px' }}>
                  <div style={sectionLabel}>Atajos</div>
                  <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                    {['Mañanas', 'Tardes', 'Noches', 'Limpiar todo'].map(atajo => (
                      <button
                        key={atajo}
                        onClick={() => {
                          if (atajo === 'Limpiar todo') {
                            setMisDisponibilidades({})
                            return
                          }
                          const horasAtajo = {
                            'Mañanas': ['8:00','9:00','10:00','11:00'],
                            'Tardes': ['12:00','13:00','14:00','15:00','16:00','17:00'],
                            'Noches': ['18:00','19:00','20:00','21:00','22:00','23:00'],
                          }
                          const nuevas = { ...misDisponibilidades }
                          weekDays.forEach(d => {
                            const diaKey = `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`
                            horasAtajo[atajo].forEach(h => {
                              nuevas[`${diaKey}-${h}`] = true
                            })
                          })
                          setMisDisponibilidades(nuevas)
                        }}
                        style={{
                          background: atajo === 'Limpiar todo' ? 'transparent' : `${C.secondary}33`,
                          color: atajo === 'Limpiar todo' ? C.primary : C.secondary,
                          border: `1px solid ${atajo === 'Limpiar todo' ? C.primary : C.secondary}44`,
                          borderRadius: '50px', padding: '8px 16px',
                          fontSize: '13px', fontWeight: '600', cursor: 'pointer',
                        }}
                      >
                        {atajo}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Navegación semana */}
                <div style={{
                  display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                  marginBottom: '12px', padding: '0 4px',
                }}>
                  <button onClick={() => setWeekOffset(w => w - 1)} style={{
                    background: C.surfaceMid, border: 'none', color: C.primary,
                    borderRadius: '50px', padding: '8px 16px', cursor: 'pointer', fontSize: '16px',
                  }}>‹</button>
                  <div style={{ fontSize: '14px', fontWeight: '600', color: C.primary }}>{semanaLabel}</div>
                  <button onClick={() => setWeekOffset(w => w + 1)} style={{
                    background: C.surfaceMid, border: 'none', color: C.primary,
                    borderRadius: '50px', padding: '8px 16px', cursor: 'pointer', fontSize: '16px',
                  }}>›</button>
                </div>

                {/* Grilla calendario */}
                <div style={{ ...card, overflowX: 'auto', padding: '16px 12px' }}>
                  <div style={{
                    display: 'grid',
                    gridTemplateColumns: '36px repeat(7, 1fr)',
                    gap: '3px',
                    minWidth: '300px',
                  }}>
                    <div></div>
                    {weekDays.map((d, i) => (
                      <div key={i} style={{
                        textAlign: 'center', padding: '4px 0',
                        fontFamily: "'Plus Jakarta Sans', sans-serif",
                      }}>
                        <div style={{ fontSize: '9px', fontWeight: '700', color: C.onSurfaceVar, letterSpacing: '0.1em' }}>{DIAS_NOMBRES[i]}</div>
                        <div style={{
                          fontSize: '15px', fontWeight: '800',
                          color: d.toDateString() === todayStr ? C.primary : C.onSurface,
                        }}>{d.getDate()}</div>
                      </div>
                    ))}

                    {HORAS.map(hora => (
                      <React.Fragment key={hora}>
                        <div style={{
                          fontSize: '9px', color: C.onSurfaceVar,
                          display: 'flex', alignItems: 'center',
                          justifyContent: 'flex-end', paddingRight: '4px',
                        }}>{hora}</div>
                        {weekDays.map((d, di) => {
                          const diaKey = `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`
                          const clave = `${diaKey}-${hora}`
                          const selected = misDisponibilidades[clave]
                          const coincPorc = mapaCoinc[clave] || 0
                          return (
                            <div
                              key={di}
                              onClick={() => toggleDisponibilidad(diaKey, hora)}
                              style={{
                                height: '24px',
                                borderRadius: '6px',
                                cursor: 'pointer',
                                background: selected
                                  ? coincPorc >= 0.75 ? C.tertiary : C.primary
                                  : coincPorc > 0 ? `${C.secondary}55` : C.surfaceHigh,
                                boxShadow: selected && coincPorc >= 0.75
                                  ? `0 0 8px ${C.tertiary}88`
                                  : selected ? `0 0 6px ${C.primary}66` : 'none',
                                transition: 'all 0.15s',
                                display: 'flex', alignItems: 'center', justifyContent: 'center',
                              }}
                            >
                              {selected && (
                                <div style={{ width: '6px', height: '6px', borderRadius: '50%', background: '#00000066' }}></div>
                              )}
                            </div>
                          )
                        })}
                      </React.Fragment>
                    ))}
                  </div>
                </div>

                {/* Leyenda */}
                <div style={{ display: 'flex', gap: '16px', flexWrap: 'wrap', padding: '0 4px', marginBottom: '16px' }}>
                  {[
                    { color: C.surfaceHigh, label: 'Sin planes' },
                    { color: C.primary, label: 'Tu disponibilidad' },
                    { color: C.secondary, label: 'Coincidencia parcial' },
                    { color: C.tertiary, label: 'Match perfecto', glow: true },
                  ].map(l => (
                    <div key={l.label} style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '11px', color: C.onSurfaceVar }}>
                      <div style={{
                        width: '12px', height: '12px', borderRadius: '3px', background: l.color,
                        boxShadow: l.glow ? `0 0 8px ${C.tertiary}` : 'none',
                      }}></div>
                      {l.label}
                    </div>
                  ))}
                </div>
              </>
            )}
          </>
        )}

        {/* ===== TAB: CALOR (COINCIDENCIAS) ===== */}
        {tab === 'calor' && (
          <>
            <div style={{ paddingTop: '24px', marginBottom: '20px' }}>
              <div style={sectionLabel}>Vista de grupo</div>
              <div style={{ ...headline, fontSize: '32px' }}>Coincidencia Semanal</div>
            </div>

            {!grupo ? (
              <div style={{ ...card, textAlign: 'center', color: C.onSurfaceVar }}>
                Primero uníte o creá un grupo.
              </div>
            ) : (
              <>
                {/* Heatmap */}
                <div style={{ ...card, overflowX: 'auto' }}>
                  <div style={{ marginBottom: '12px', fontSize: '13px', color: C.onSurfaceVar }}>
                    Pulsá un bloque brillante para ver quién puede asistir.
                  </div>
                  <div style={{
                    display: 'grid',
                    gridTemplateColumns: '36px repeat(7, 1fr)',
                    gap: '3px',
                    minWidth: '300px',
                  }}>
                    <div></div>
                    {weekDays.map((d, i) => (
                      <div key={i} style={{ textAlign: 'center', padding: '2px 0' }}>
                        <div style={{ fontSize: '9px', fontWeight: '700', color: C.onSurfaceVar }}>{DIAS_NOMBRES[i]}</div>
                        <div style={{ fontSize: '13px', fontWeight: '800', color: d.toDateString() === todayStr ? C.primary : C.onSurface }}>{d.getDate()}</div>
                      </div>
                    ))}
                    {HORAS.map(hora => (
                      <React.Fragment key={hora}>
                        <div style={{ fontSize: '9px', color: C.onSurfaceVar, display: 'flex', alignItems: 'center', justifyContent: 'flex-end', paddingRight: '4px' }}>{hora}</div>
                        {weekDays.map((d, di) => {
                          const diaKey = `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`
                          const clave = `${diaKey}-${hora}`
                          const porc = mapaCoinc[clave] || 0
                          return (
                            <div key={di} style={{
                              height: '24px', borderRadius: '6px',
                              background: coincidenciaColor(porc),
                              boxShadow: coincidenciaGlow(porc),
                              transition: 'all 0.15s',
                            }} />
                          )
                        })}
                      </React.Fragment>
                    ))}
                  </div>
                </div>

                {/* Mejor momento destacado */}
                {mejorCoinc && (
                  <div style={{
                    ...cardHigh,
                    border: `1px solid ${C.tertiary}44`,
                  }}>
                    <div style={{ ...sectionLabel, color: C.secondary }}>Mejor momento</div>
                    <div style={{
                      fontFamily: "'Plus Jakarta Sans', sans-serif",
                      fontSize: '36px', fontWeight: '900',
                      color: C.tertiary,
                      textShadow: `0 0 30px ${C.tertiary}88`,
                      lineHeight: '1.1',
                      marginBottom: '8px',
                    }}>
                      {(() => {
                        const partes = mejorCoinc.clave.split('-')
                        const hora = partes[partes.length - 1]
                        const diaNum = partes[2]
                        const mesNum = parseInt(partes[1]) + 1
                        return `${diaNum}/${mesNum} · ${hora}`
                      })()}
                    </div>
                    <div style={{ color: C.onSurfaceVar, fontSize: '14px' }}>
                      {mejorCoinc.count} de {miembros.length} amigas pueden en este horario.
                    </div>
                  </div>
                )}

                {/* Lista de mejores momentos */}
                <div style={sectionLabel}>Todos los horarios</div>
                {calcularCoincidencias().length === 0 && (
                  <div style={{ ...card, textAlign: 'center', color: C.onSurfaceVar }}>
                    Todavía nadie marcó disponibilidad. ¡Avisales a tus amigas!
                  </div>
                )}
                {calcularCoincidencias().slice(0, 8).map(({ clave, count, porcentaje }) => {
                  const partes = clave.split('-')
                  const hora = partes[partes.length - 1]
                  const diaNum = partes[2]
                  const mesNum = parseInt(partes[1]) + 1
                  const color = coincidenciaColor(porcentaje)
                  return (
                    <div key={clave} style={{
                      background: C.surfaceLow,
                      borderRadius: '14px', padding: '14px 16px',
                      marginBottom: '8px', display: 'flex',
                      justifyContent: 'space-between', alignItems: 'center',
                      border: porcentaje >= 1 ? `1px solid ${C.tertiary}44` : `1px solid ${C.outline}22`,
                    }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                        <div style={{
                          width: '10px', height: '10px', borderRadius: '50%',
                          background: color,
                          boxShadow: porcentaje >= 0.75 ? `0 0 8px ${color}` : 'none',
                        }}></div>
                        <div>
                          <div style={{ fontFamily: "'Plus Jakarta Sans', sans-serif", fontWeight: '700', fontSize: '15px' }}>
                            {diaNum}/{mesNum}
                          </div>
                          <div style={{ color: C.onSurfaceVar, fontSize: '13px' }}>{hora} hs</div>
                        </div>
                      </div>
                      <div style={{
                        background: `${color}33`, color: color,
                        borderRadius: '50px', padding: '4px 12px',
                        fontSize: '13px', fontWeight: '700',
                        fontFamily: "'Plus Jakarta Sans', sans-serif",
                      }}>
                        {count}/{miembros.length}
                      </div>
                    </div>
                  )
                })}

                {/* Leyenda */}
                <div style={{ display: 'flex', gap: '16px', flexWrap: 'wrap', padding: '4px', marginTop: '8px' }}>
                  {[
                    { color: C.tertiary, label: 'Todas pueden' },
                    { color: C.primary, label: 'Mayoría' },
                    { color: C.secondary, label: 'Mitad' },
                  ].map(l => (
                    <div key={l.label} style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '11px', color: C.onSurfaceVar }}>
                      <div style={{ width: '10px', height: '10px', borderRadius: '50%', background: l.color }}></div>
                      {l.label}
                    </div>
                  ))}
                </div>
              </>
            )}
          </>
        )}

      </div>

      {/* BOTTOM NAV */}
      <div style={bottomNav}>
        {[
          { id: 'grupos', label: 'Grupos', icon: '⬡' },
          { id: 'agenda', label: 'Mi agenda', icon: '◫' },
          { id: 'calor', label: 'Calor', icon: '◈' },
        ].map(t => (
          <div key={t.id} onClick={() => setTab(t.id)} style={navTabStyle(tab === t.id)}>
            <div style={{ fontSize: '20px', lineHeight: '1' }}>{t.icon}</div>
            <div>{t.label}</div>
          </div>
        ))}
      </div>
    </div>
  )
}
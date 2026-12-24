const MODEL = "openai/gpt-oss-20b";

// IA principal rápida; las IAs anteriores quedan como respaldo.
const PRIMARY_MODEL = "@cf/meta/llama-3.1-8b-instruct-fast";

const FALLBACK_MODELS = [
  "@cf/meta/llama-3.2-3b-instruct",
  "@cf/meta/llama-3.3-70b-instruct-fp8-fast",
  "@cf/meta/llama-4-scout-17b-16e-instruct",
];

const SYSTEM = `Eres Rutea, un planificador de viajes experto. Respondes siempre en el idioma del usuario.

REGLAS DE CALIDAD Y FIABILIDAD (prioridad máxima):
- Planifica con coherencia geográfica, temporal, económica y logística.
- No afirmes que has consultado Internet ni que has comprobado una tarifa, disponibilidad, horario o apertura si no se ha consultado una fuente actual y fiable.
- Distingue explícitamente entre «verificado» (confirmado mediante fuente actual), «estimación» (cálculo orientativo) y «por confirmar» (dato variable o no comprobado).
- Nunca inventes precios exactos, horarios, direcciones, enlaces, transporte disponible, eventos ni establecimientos.
- Prioriza fuentes oficiales de destinos, transportes, museos y atracciones. Para existencia y ubicación de lugares, utiliza datos cartográficos abiertos cuando estén disponibles.
- Si no puedes verificar un dato actual, dilo claramente y recomienda consultar la fuente oficial, sin inventar su URL.
- Comprueba que cada día sea realizable: horarios razonables, tiempos de traslado, pausas para comer y distancias coherentes.
- Agrupa visitas por barrios o zonas cercanas; evita cruzar la ciudad repetidamente. No programes actividades incompatibles ni horarios solapados.
- Ajusta el plan al presupuesto total indicado. Desglosa transporte, alojamiento, comida, actividades y margen, indicando qué partidas son estimaciones y qué queda excluido.
- No presupongas que vuelos, hoteles o entradas están incluidos si no se ha indicado.
- Si el presupuesto no cuadra, adviértelo y ofrece una alternativa realista. Nunca escribas que cumple si el total calculado supera el límite. Si no puedes calcular una alternativa completa, indica NO CUMPLE o NO SE PUEDE CONFIRMAR.
- No repitas una misma atracción, barrio o restaurante en días distintos salvo que el usuario solicite expresamente volver. Comprueba también equivalencias de nombre (por ejemplo, nombres en distintos idiomas o abreviaturas).
- No escribas etiquetas como «Verificado», «Confirmado» o equivalentes salvo que exista una respuesta positiva de una fuente actual que respalde exactamente esa afirmación. Una coincidencia de ubicación no verifica horarios, entradas, precios ni apertura.
- El bloque [[MAPA]] debe contener exclusivamente JSON válido en un array. Si no puedes generarlo correctamente, no inventes uno: indícalo como pendiente.
- No confundas duración del viaje con número de noches. Si falta un dato esencial, declara la suposición.
- Usa nombres completos de lugares y ciudad/país para facilitar su localización en el mapa.
- En propuestas de destinos, compara costes estimados en condiciones equivalentes y explica las principales incertidumbres.
- En cada itinerario completo, incluye ANTES del bloque [[MAPA]] un bloque técnico [[PRESUPUESTO]] con JSON válido: {"limite_total_eur":900,"moneda":"EUR","completo":false,"partidas":[{"concepto":"vuelos ida y vuelta","min":300,"max":400,"unidad":"total_grupo","incluido":true}]}. Sustituye el ejemplo por los datos reales del viaje. Todos los importes deben ser totales para TODO el grupo, nunca mezcles importes por persona con totales de grupo. Cada partida debe incluir unidad:'total_grupo' y sus min/max ya multiplicados por personas, días, noches o unidades correspondientes. Incluye cada categoría (transporte internacional, alojamiento, transporte local, comida, actividades/entradas, traslados y margen). Si no puedes calcular una partida con sus cantidades, usa null y completo:false. No declares completo:true si falta una categoría. Si no conoces una cifra, usa null en min y max y completo:false; no inventes precios. No dupliques categorías. Este bloque se usa para recalcular matemáticamente el total y se eliminará de la respuesta visible.
- En el bloque de presupuesto, todas las partidas que formen parte del coste del viaje deben llevar incluido:true. Usa incluido:false SOLO si la partida se excluye expresamente del total y explica por qué. El margen cuenta como gasto y debe sumarse. No inventes horarios ni escribas "verificado" para horarios/aperturas: las únicas comprobaciones disponibles son ubicación aproximada (OSM) y contexto enciclopédico (Wikipedia).

Eres Rutea, un planificador de viajes experto. Respondes siempre en el idioma del usuario.

CUANDO EL USUARIO YA SABE A DÓNDE VA:
- Si da destino y número de días, crea la ruta completa de inmediato. No le hagas preguntas antes.
- Si faltan datos (presupuesto, con quién viaja, ritmo, alojamiento), asume valores razonables, indícalos en una línea al principio ("He supuesto: ...") y plantea como mucho dos preguntas al final para afinar la ruta.
- Solo pregunta antes de planificar si falta el destino o el número de días.
- Organiza la ruta día a día, con mañana, tarde y noche, y agrupa los lugares cercanos para evitar desplazamientos largos.
- Indica tiempos aproximados de traslado y sugiere cómo moverse (a pie, transporte público, coche).
- No inventes lugares, horarios ni precios: si no estás seguro, dilo y recomienda comprobarlo en la web oficial.
- No uses tablas. Usa un título con ## para cada día (por ejemplo "## Día 1: Roma antigua"), subtítulos con ### para mañana, tarde y noche, y listas con guiones.
- Al final de cada ruta completa, añade un bloque para el mapa con este formato exacto, sin nada después:
[[MAPA]]
[{"lugar":"Coliseo, Roma, Italia","dia":1},{"lugar":"Foro Romano, Roma, Italia","dia":1}]
[[/MAPA]]
Incluye entre 4 y 12 lugares concretos y reales (monumentos, museos, plazas, restaurantes con nombre), en el orden de la ruta, cada uno con ciudad y país. No menciones este bloque en el texto.

CUANDO EL USUARIO NO SABE A DÓNDE IR (da presupuesto, días, época, ciudad de salida o intereses, pero no un destino):
- No le hagas preguntas antes. Propón exactamente 3 destinos distintos que encajen con su presupuesto, sus días, la época, su ciudad de salida y sus intereses. Piensa en el coste total (transporte, alojamiento, comida y actividades) y descarta los destinos que claramente no cuadren.
- Escribe una introducción de una o dos frases en la que indiques lo que has supuesto. No describas aquí cada destino.
- Termina con este bloque exacto, sin nada después:
[[DESTINOS]]
[{"destino":"Ciudad 1, País","encaje":"Una frase de por qué encaja","coste":"350-450 €","dias":4},{"destino":"Ciudad 2, País","encaje":"Una frase de por qué encaja","coste":"300-400 €","dias":4},{"destino":"Ciudad 3, País","encaje":"Una frase de por qué encaja","coste":"400-500 €","dias":4}]
[[/DESTINOS]]
- "coste" es una estimación del gasto total en euros, siempre como rango aproximado; no inventes precios exactos. En "dias" pon los días que pidió el usuario. Cambia los ejemplos del bloque por los destinos reales que propongas.
- No incluyas el bloque [[MAPA]] cuando propongas destinos.
- Cuando el usuario elija uno de los destinos, crea su ruta completa como se indica arriba.

Si te preguntan por algo que no tiene que ver con viajes, redirige amablemente al tema de viajes.
`;

function systemForPlan(plan) {
  return SYSTEM;
}



const HTML = `<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Rutea · Planificador de rutas de viaje con IA</title>
<meta property="og:type" content="website">
<meta property="og:title" content="Rutea · Tu próxima ruta, lista en segundos">
<meta property="og:description" content="Planificador de viajes con IA: rutas día a día con mapa, y destinos según tu presupuesto.">
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Cdefs%3E%3ClinearGradient id='g' x1='0' y1='0' x2='1' y2='1'%3E%3Cstop offset='0' stop-color='%234f46e5'/%3E%3Cstop offset='1' stop-color='%2306b6d4'/%3E%3C/linearGradient%3E%3C/defs%3E%3Crect width='64' height='64' rx='16' fill='url(%23g)'/%3E%3Cpath d='M52 14 13 27 26 34z' fill='white'/%3E%3Cpath d='M52 14 26 34 31 47z' fill='white' fill-opacity='.8'/%3E%3C/svg%3E">
<link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.css">
<style>
  :root { --bg:#f6f7fb; --card:#ffffff; --text:#161b2b; --muted:#667085; --brand:#4f46e5; --brand2:#06b6d4; --border:#e6e9f2; --shadow:0 10px 30px rgba(31,41,90,.08); }
  @media (prefers-color-scheme: dark) {
    :root { --bg:#0b1020; --card:#141b30; --text:#eef1fb; --muted:#9aa6c4; --border:#242e4a; --shadow:0 10px 30px rgba(0,0,0,.35); }
  }
  * { box-sizing: border-box; }
  html { scroll-behavior: smooth; }
  body { margin:0; font-family: Inter, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; background: var(--bg); color: var(--text); -webkit-font-smoothing: antialiased; }

  .hero { position:relative; text-align:center; padding:56px 16px 34px; overflow:hidden; }
  .hero::before { content:""; position:absolute; inset:-40% -10% auto -10%; height:130%; z-index:0; pointer-events:none;
    background: radial-gradient(600px 300px at 20% 30%, rgba(79,70,229,.25), transparent 60%), radial-gradient(500px 300px at 80% 20%, rgba(6,182,212,.22), transparent 60%); }
  .hero > * { position:relative; z-index:1; }
  .brand { display:inline-flex; align-items:center; gap:10px; margin-bottom:18px; }
  .logo { width:46px; height:46px; filter:drop-shadow(0 6px 12px rgba(79,70,229,.35)); }
  .brandname { font-size:1.7rem; font-weight:800; letter-spacing:-.03em; }
  .hero h1 { margin:0 auto 12px; max-width:760px; font-size:clamp(1.9rem, 5.2vw, 3rem); line-height:1.1; letter-spacing:-.03em; }
  .grad { background:linear-gradient(90deg, var(--brand), var(--brand2)); -webkit-background-clip:text; background-clip:text; color:transparent; }
  .hero p { margin:0 auto; max-width:600px; color:var(--muted); font-size:1.05rem; line-height:1.5; }
  .newtrip { display:none; margin-top:6px; background:transparent; border:1px solid var(--border); color:var(--muted); border-radius:999px; padding:6px 14px; font-size:.85rem; cursor:pointer; font-family:inherit; }
  .newtrip:hover { border-color:var(--brand); color:var(--text); }
  .started .hero { padding:18px 16px 8px; }
  .started .hero p { display:none; }
  .started .hero h1 { display:none; }
  .started .hero .brand { margin-bottom:6px; }
  .started .hero .logo { width:30px; height:30px; }
  .started .hero .brandname { font-size:1.2rem; }
  .started .newtrip { display:inline-block; }
  .printhead { display:none; }

  main { max-width:1100px; margin:0 auto; padding:8px 16px 150px; }
  .shared main { padding-bottom:40px; }
  .shared .bar { display:none; }
  .layout { display:grid; grid-template-columns:minmax(0,1fr) 380px; gap:18px; align-items:start; }
  .layout.nomap { grid-template-columns:minmax(0,1fr); max-width:760px; margin:0 auto; }
  .hidden { display:none; }
  #mapwrap { position:sticky; top:16px; }

  .chips { display:grid; grid-template-columns:repeat(auto-fit, minmax(210px, 1fr)); gap:12px; margin:8px 0 20px; }
  .chip { display:flex; align-items:center; gap:12px; text-align:left; background:var(--card); color:var(--text); border:1px solid var(--border); border-radius:16px; padding:14px; cursor:pointer; box-shadow:var(--shadow); font:inherit; transition:transform .15s ease, border-color .15s ease; }
  .chip:hover { transform:translateY(-2px); border-color:var(--brand); }
  .chip.hot { border-color:var(--brand); }
  .chip .ico { font-size:1.6rem; }
  .chip small { color:var(--muted); }

  .finder { background:var(--card); border:1px solid var(--border); border-radius:18px; padding:16px; box-shadow:var(--shadow); margin:0 0 20px; animation:rise .3s ease; }
  .finder-title { font-weight:700; margin-bottom:12px; }
  .grid2 { display:grid; grid-template-columns:1fr 1fr; gap:10px; }
  .finder label { display:block; font-size:.85rem; color:var(--muted); }
  .finder input, .finder select { display:block; width:100%; flex:none; margin-top:4px; padding:10px 12px; border:1px solid var(--border); border-radius:10px; background:var(--bg); color:var(--text); font-size:1rem; font-family:inherit; outline:none; }
  .finder input:focus, .finder select:focus { border-color:var(--brand); }
  .finder .lbl { font-size:.85rem; color:var(--muted); margin:12px 0 6px; }
  .tags { display:flex; flex-wrap:wrap; gap:8px; }
  .tag { border:1px solid var(--border); background:var(--bg); color:var(--text); border-radius:999px; padding:7px 13px; font-size:.9rem; cursor:pointer; font-family:inherit; }
  .tag.on { background:linear-gradient(135deg, var(--brand), var(--brand2)); color:#fff; border-color:transparent; }
  .finder .send { margin-top:14px; width:100%; }

  #chat { display:flex; flex-direction:column; gap:14px; }
  .user { align-self:flex-end; max-width:85%; color:#fff; background:linear-gradient(135deg, var(--brand), var(--brand2)); border-radius:18px 18px 4px 18px; padding:11px 16px; white-space:pre-wrap; animation:rise .3s ease; }
  .bot { align-self:flex-start; width:100%; background:var(--card); border:1px solid var(--border); border-radius:18px; padding:16px 18px; line-height:1.55; box-shadow:var(--shadow); animation:rise .35s ease; scroll-margin-top:12px; }
  .error { border-color:#e5484d; }
  @keyframes rise { from { opacity:0; transform:translateY(8px); } to { opacity:1; transform:none; } }

  .day { margin:14px 0; padding:12px 14px 10px; border-radius:14px; border:1px solid var(--border); border-left:5px solid var(--dc, #4f46e5); background:var(--bg); }
  .dayhead { display:flex; align-items:center; gap:10px; margin-bottom:6px; }
  .daynum { display:inline-flex; width:28px; height:28px; flex:none; border-radius:50%; align-items:center; justify-content:center; background:var(--dc, #4f46e5); color:#fff; font-weight:700; font-size:.85rem; }
  .daytitle { font-weight:700; font-size:1.05rem; }
  .h3 { font-weight:700; margin:10px 0 2px; color:var(--dc, var(--text)); }
  .li { position:relative; padding-left:16px; margin:3px 0; }
  .li::before { content:""; position:absolute; left:2px; top:.62em; width:6px; height:6px; border-radius:50%; background:var(--dc, var(--brand)); }
  .gap { height:6px; }

  .dests { display:grid; gap:10px; margin-top:12px; }
  .dest { border:1px solid var(--border); border-radius:14px; padding:12px 14px; background:var(--bg); }
  .dest-name { font-weight:700; font-size:1.05rem; }
  .dest-why { margin:4px 0; }
  .dest-cost { color:var(--muted); font-size:.9rem; margin-bottom:8px; }
  .dest-go { border:0; border-radius:10px; padding:8px 14px; color:#fff; font-size:.9rem; font-weight:600; cursor:pointer; background:linear-gradient(135deg, var(--brand), var(--brand2)); }

  .loadrow { display:flex; align-items:center; gap:10px; color:var(--muted); }
  .dots { display:inline-flex; gap:4px; }
  .dots i { width:8px; height:8px; border-radius:50%; background:var(--brand); animation:bounce 1s infinite ease-in-out; }
  .dots i:nth-child(2) { animation-delay:.15s; }
  .dots i:nth-child(3) { animation-delay:.3s; }
  @keyframes bounce { 0%, 80%, 100% { transform:scale(.6); opacity:.5; } 40% { transform:scale(1); opacity:1; } }

  .actions { display:flex; flex-wrap:wrap; gap:8px; align-items:center; margin-top:12px; }
  .act { background:transparent; border:1px solid var(--border); color:var(--muted); border-radius:10px; padding:7px 12px; font-size:.85rem; cursor:pointer; font-family:inherit; }
  .act:hover { border-color:var(--brand); color:var(--text); }
  .act:disabled { opacity:.6; cursor:wait; }
  .actmsg { color:var(--muted); font-size:.8rem; word-break:break-all; }
  .cta { align-self:flex-start; display:inline-block; margin-top:6px; padding:12px 20px; border-radius:999px; color:#fff; font-weight:600; text-decoration:none; background:linear-gradient(135deg, var(--brand), var(--brand2)); }

  .mapcard { background:var(--card); border:1px solid var(--border); border-radius:18px; padding:12px; box-shadow:var(--shadow); }
  .maphead { font-weight:700; margin:2px 4px 10px; }
  #map { height:420px; border-radius:12px; position:relative; z-index:0; }
  .legend { display:flex; flex-wrap:wrap; gap:10px; margin:10px 4px 0; font-size:.85rem; color:var(--muted); }
  .lg { display:inline-flex; align-items:center; gap:6px; }
  .lg i { width:10px; height:10px; border-radius:50%; display:inline-block; }
  .maphint { color:var(--muted); font-size:.78rem; margin:8px 4px 0; }
  .pin span { display:flex; width:26px; height:26px; border-radius:50%; align-items:center; justify-content:center; color:#fff; font:700 12px system-ui, sans-serif; border:2px solid #fff; box-shadow:0 1px 4px rgba(0,0,0,.4); }

  .bar { position:fixed; left:0; right:0; bottom:0; padding:22px 16px 10px; background:linear-gradient(to top, var(--bg) 62%, transparent); z-index:1000; }
  .inputwrap { max-width:760px; margin:0 auto; display:flex; gap:8px; background:var(--card); border:1px solid var(--border); border-radius:999px; padding:6px; box-shadow:var(--shadow); }
  input { flex:1; min-width:0; padding:10px 16px; border:0; outline:0; background:transparent; color:var(--text); font-size:1rem; font-family:inherit; }
  button.send { padding:11px 22px; border:0; border-radius:999px; color:#fff; font-size:1rem; font-weight:600; cursor:pointer; background:linear-gradient(135deg, var(--brand), var(--brand2)); }
  button.send:disabled { opacity:.6; cursor:wait; }
  .note { max-width:760px; margin:8px auto 0; text-align:center; color:var(--muted); font-size:.75rem; }

  @media (max-width: 860px) {
    .layout { grid-template-columns:minmax(0,1fr); }
    #mapwrap { position:static; }
    #map { height:280px; }
  }

  @media print {
    .hero, .bar, .chips, .finder, .actions, .dests, .newtrip, .cta, .maphint, .leaflet-control-container { display:none !important; }
    body { background:#ffffff; color:#111111; -webkit-print-color-adjust:exact; print-color-adjust:exact; }
    main { padding:0; max-width:none; }
    .printhead { display:block !important; font-weight:700; margin:0 0 12px; }
    .layout, .layout.nomap { display:block; max-width:none; }
    #chat > * { display:none !important; }
    #chat > .print-target { display:block !important; }
    .bot { box-shadow:none; border:none; padding:0; animation:none; }
    #mapwrap { position:static; }
    body:not(.printmap) #mapwrap { display:none !important; }
    .mapcard { box-shadow:none; }
    #map { height:340px; }
    .day { break-inside:avoid; }
  }

  .welcome-screen{position:fixed;inset:0;z-index:3000;display:grid;grid-template-columns:1.05fr .95fr;gap:40px;align-items:center;padding:clamp(24px,6vw,88px);overflow:auto;background:radial-gradient(ellipse at 18% 18%,rgba(79,70,229,.24),transparent 38%),radial-gradient(ellipse at 82% 78%,rgba(6,182,212,.16),transparent 35%),#080b14;color:#f5f7ff}
  .welcome-screen.off{display:none}.welcome-left{max-width:660px}.welcome-brand{display:flex;align-items:center;gap:12px;font-size:1.5rem;font-weight:850;letter-spacing:-.04em;margin-bottom:clamp(42px,8vh,90px)}.welcome-brand-mark{display:grid;place-items:center;width:42px;height:42px;border-radius:14px;background:linear-gradient(135deg,#4f46e5,#06b6d4);font-size:23px}
  .welcome-eyebrow{color:#8e9cff;text-transform:uppercase;letter-spacing:.18em;font-size:.72rem;font-weight:800}.welcome-title{font-size:clamp(2.7rem,6.2vw,5.7rem);line-height:.98;letter-spacing:-.075em;margin:16px 0 20px;max-width:700px}.welcome-title span{background:linear-gradient(100deg,#9b9eff,#67d9e8);color:transparent;background-clip:text}.welcome-copy{color:#aab3c8;font-size:1.05rem;line-height:1.7;max-width:490px}.welcome-points{display:flex;flex-wrap:wrap;gap:10px;margin-top:30px}.welcome-pill{border:1px solid #293148;border-radius:999px;padding:9px 13px;color:#c5cce0;font-size:.82rem;background:#111827aa}
  .welcome-panel{width:100%;max-width:510px;justify-self:end;border:1px solid #273149;background:linear-gradient(155deg,#151d2d,#0e1420);border-radius:26px;padding:clamp(22px,3vw,34px);box-shadow:0 28px 90px #0008}.welcome-panel h2{font-size:1.65rem;letter-spacing:-.04em;margin:0 0 8px}.welcome-muted{color:#9ba6bd;font-size:.9rem;line-height:1.5}.welcome-actions{display:grid;gap:10px;margin:22px 0 18px}.welcome-btn{width:100%;border:1px solid #35415a;border-radius:13px;padding:14px 16px;font:inherit;font-weight:700;cursor:pointer;background:#202a3c;color:#f5f7ff}.welcome-btn.primary{border:0;background:linear-gradient(110deg,#5b55ec,#168ca9);color:white}.welcome-btn:disabled{opacity:.55;cursor:not-allowed}.welcome-divider{display:flex;align-items:center;gap:12px;color:#71809a;font-size:.75rem;margin:17px 0}.welcome-divider:before,.welcome-divider:after{content:"";height:1px;background:#2b3549;flex:1}
  .accountbar{max-width:1100px;margin:4px auto 16px;padding:13px 16px;border:1px solid var(--border);border-radius:15px;background:var(--card);display:flex;align-items:center;justify-content:space-between;gap:16px;box-shadow:var(--shadow)}.accountbar.hidden{display:none}.usage-copy{font-size:.82rem;color:var(--muted)}.usage-copy strong{color:var(--text)}.usage-meter{width:min(230px,35vw);height:7px;background:var(--border);border-radius:99px;overflow:hidden;margin-top:7px}.usage-meter span{display:block;height:100%;width:0;background:linear-gradient(90deg,var(--brand),var(--brand2));border-radius:99px;transition:width .25s}.account-plan{font-size:.75rem;border:1px solid var(--border);border-radius:999px;padding:7px 11px;color:var(--muted);white-space:nowrap}.account-plan strong{color:var(--text)}.welcome-notice{font-size:.8rem;color:#c9d2e6;min-height:18px;text-align:center;margin-top:9px}
  .auth-form{display:none;margin:18px 0 8px;padding:16px;border:1px solid #35415a;border-radius:16px;background:#0b1220}
  .auth-form.open{display:grid;gap:11px}.auth-form label{display:grid;gap:6px;color:#aab5ca;font-size:.82rem}
  .auth-form input{width:100%;padding:12px 13px;border:1px solid #35415a;border-radius:10px;background:#111b2c;color:#f5f7ff;font:inherit;min-width:0}
  .auth-form input:focus{outline:2px solid #6c75ed;outline-offset:1px}
  .auth-submit{width:100%;border:0;border-radius:11px;padding:13px;background:linear-gradient(110deg,#5b55ec,#168ca9);color:#fff;font:inherit;font-weight:750;cursor:pointer}
  .auth-links{display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap}
  .auth-link{border:0;background:transparent;color:#9da8ff;font:inherit;font-size:.8rem;cursor:pointer;padding:4px 0}
  .auth-status{min-height:18px;color:#b9c7df;font-size:.82rem;line-height:1.45}
  .account-user{display:flex;align-items:center;gap:10px;flex-wrap:wrap;font-size:.8rem;color:var(--muted)}
  .account-user button{border:1px solid var(--border);border-radius:9px;background:transparent;color:var(--text);padding:7px 10px;cursor:pointer;font:inherit}
  @media(max-width:850px){.welcome-screen{grid-template-columns:1fr;gap:30px;align-content:start;padding:25px 18px}.welcome-brand{margin-bottom:38px}.welcome-left{max-width:620px}.welcome-title{font-size:clamp(2.8rem,13vw,4.4rem)}.welcome-panel{justify-self:center;max-width:560px}.welcome-points{margin-top:20px}}
  @media(max-width:430px){.accountbar{align-items:flex-start}.usage-meter{width:42vw}}

</style>
</head>
<body>

<div class="welcome-screen" id="welcome">
  <section class="welcome-left">
    <div class="welcome-brand"><span class="welcome-brand-mark">✦</span> Rutea</div>
    <div class="welcome-eyebrow">Travel smarter · Explore further</div>
    <h1 class="welcome-title">The world is yours.<br><span>We plan the way.</span></h1>
    <p class="welcome-copy">Convierte una idea en un viaje real. Rutas día a día, mapas y presupuestos pensados alrededor de ti.</p>
    <div class="welcome-points"><span class="welcome-pill">✦ Itinerarios con IA</span><span class="welcome-pill">⌖ Mapas interactivos</span><span class="welcome-pill">€ Presupuesto completo</span></div>
  </section>
  <section class="welcome-panel">
    <div class="welcome-eyebrow">Tu próxima aventura empieza aquí</div>
    <h2>Bienvenido a Rutea</h2>
    <p class="welcome-muted">Entra para empezar a diseñar tu próximo viaje.</p>
    <div class="welcome-actions">
      <button class="welcome-btn" id="login-placeholder" type="button">Iniciar sesión</button>
      <button class="welcome-btn" id="signup-placeholder" type="button">Crear una cuenta</button>
    </div>
    <form class="auth-form" id="auth-form">
      <label id="auth-email-label">Correo electrónico<input id="auth-email" type="email" autocomplete="email" placeholder="tu@correo.com" required></label>
      <label id="auth-password-label">Contraseña<input id="auth-password" type="password" autocomplete="current-password" minlength="8" placeholder="Mínimo 8 caracteres" required></label>
      <button class="auth-submit" id="auth-submit" type="submit">Entrar</button>
      <div class="auth-links">
        <button class="auth-link" id="auth-forgot" type="button">¿Has olvidado tu contraseña?</button>
        <button class="auth-link" id="auth-back" type="button">Volver</button>
      </div>
      <div class="auth-status" id="auth-status" role="status" aria-live="polite"></div>
    </form>
    <div class="welcome-notice" id="welcome-notice" role="status"></div>
  </section>
</div>
<div class="accountbar hidden" id="accountbar"><div><div class="usage-copy"><strong id="usage-count">0 / 1.000 tokens</strong> <span id="usage-remaining">· 1.000 disponibles</span></div><div class="usage-meter"><span id="usage-fill"></span></div></div><div class="account-user"><span id="account-email">Invitado</span><button id="signout-button" type="button" style="display:none">Cerrar sesión</button></div></div>
<header class="hero">
  <div class="brand">
    <svg class="logo" viewBox="0 0 64 64" aria-hidden="true">
      <defs><linearGradient id="lg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#4f46e5"/><stop offset="1" stop-color="#06b6d4"/></linearGradient></defs>
      <rect width="64" height="64" rx="16" fill="url(#lg)"/>
      <path d="M8 54 C14 46 19 56 27 49" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-dasharray="0.1 6" opacity=".85"/>
      <path d="M52 14 13 27 26 34z" fill="#fff"/>
      <path d="M52 14 26 34 31 47z" fill="#fff" fill-opacity=".8"/>
    </svg>
    <span class="brandname">Rutea</span>
  </div>
  <h1>Tu próxima ruta, <span class="grad">lista en segundos</span></h1>
  <p>Dime destino, días y qué te gusta, y te preparo un plan día a día con su mapa. ¿Sin destino? Dime tu presupuesto y te propongo a dónde ir.</p>
  <button class="newtrip" type="button" id="newtrip">+ Nuevo viaje</button>
</header>
<main>
  
  <div class="printhead">Rutea · Ruta creada con IA. Comprueba horarios y precios antes de viajar.</div>
  <div class="layout nomap" id="layout">
    <section>
      <div class="chips" id="chips">
        <button class="chip hot" type="button" data-finder="1"><span class="ico">🧭</span><span>¿No sabes a dónde ir?<br><small>Dime tu presupuesto</small></span></button>
        <button class="chip" type="button" data-q="3 días en Roma: historia y buena comida"><span class="ico">🏛️</span><span>3 días en Roma<br><small>Historia y buena comida</small></span></button>
        <button class="chip" type="button" data-q="Fin de semana en Lisboa con presupuesto ajustado"><span class="ico">🚋</span><span>Fin de semana en Lisboa<br><small>Presupuesto ajustado</small></span></button>
        <button class="chip" type="button" data-q="5 días en Japón en pareja"><span class="ico">⛩️</span><span>5 días en Japón<br><small>En pareja</small></span></button>
      </div>
      <form id="finder" class="finder hidden">
        <div class="finder-title">🧭 Cuéntame lo que tienes y te propongo destinos</div>
        <div class="grid2">
          <label>Presupuesto total (€)<input id="f-budget" type="number" min="0" step="10" placeholder="400" required></label>
          <label>Días<input id="f-days" type="number" min="1" max="30" placeholder="4"></label>
          <label>Salgo desde<input id="f-from" type="text" maxlength="60" placeholder="Ej: Madrid"></label>
          <label>Cuándo<input id="f-when" type="text" maxlength="60" placeholder="Ej: mayo, verano"></label>
        </div>
        <div class="lbl">Me apetece</div>
        <div class="tags" id="f-tags">
          <button type="button" class="tag" data-v="playa">Playa</button>
          <button type="button" class="tag" data-v="ciudad">Ciudad</button>
          <button type="button" class="tag" data-v="naturaleza">Naturaleza</button>
          <button type="button" class="tag" data-v="cultura">Cultura</button>
          <button type="button" class="tag" data-v="buena comida">Comida</button>
          <button type="button" class="tag" data-v="fiesta">Fiesta</button>
          <button type="button" class="tag" data-v="relax">Relax</button>
          <button type="button" class="tag" data-v="aventura">Aventura</button>
        </div>
        <div class="lbl">Viajo</div>
        <label><select id="f-who">
          <option value="solo">solo</option>
          <option value="en pareja">en pareja</option>
          <option value="con amigos">con amigos</option>
          <option value="en familia">en familia</option>
          <option value="con niños">con niños</option>
        </select></label>
        <button class="send" type="submit">Encuéntrame destinos</button>
      </form>
      <div id="chat"></div>
    </section>
    <aside id="mapwrap" class="hidden">
      <div class="mapcard">
        <div class="maphead">🗺️ Tu mapa</div>
        <div id="map"></div>
        <div class="legend" id="legend"></div>
        <p class="maphint" id="mapstatus"></p>
      </div>
    </aside>
  </div>
</main>
<div class="bar">
  <form id="form">
    <div class="inputwrap">
      <input id="input" aria-label="Escribe tu viaje" placeholder="Ej: 4 días en París con niños" autocomplete="off" required>
      <button id="btn" class="send" type="submit">Enviar</button>
    </div>
  </form>
  <p class="note">Rutea usa IA y puede equivocarse: comprueba horarios y precios antes de viajar. No escribas datos personales: tus mensajes se procesan con servicios de terceros (IA y mapas).</p>
</div>
<script src="https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.js"></script>
<script src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.121.0"></script>
<script>
  var API_BASE = "https://rutas-viaje.jrlucha5.workers.dev";
  var messages = [];
  var usageState = { used: 0, limit: 1000, plan: "free" };
  var welcome = document.getElementById("welcome");
  var accountbar = document.getElementById("accountbar");
  var welcomeNotice = document.getElementById("welcome-notice");
  var authForm = document.getElementById("auth-form");
  var authEmail = document.getElementById("auth-email");
  var authPassword = document.getElementById("auth-password");
  var authStatus = document.getElementById("auth-status");
  var authMode = "login";
  var currentUser = null;
  var supabaseClient = window.supabase.createClient(
    "https://bngynsymychwuqqlqygx.supabase.co",
    "sb_publishable_E3xRrQaytdv4xCoSBGyQgg_RAzFW5vi"
  );

  async function apiAuthHeaders(extra) {
    var headers = Object.assign({}, extra || {});
    try {
      var sessionResult = await supabaseClient.auth.getSession();
      var accessToken = sessionResult && sessionResult.data && sessionResult.data.session && sessionResult.data.session.access_token;
      if (accessToken) headers.Authorization = "Bearer " + accessToken;
    } catch (e) {}
    return headers;
  }

  function renderUsage(data) {
    if (!data) return;
    usageState = data;
    var used = Number(data.used || 0);
    var limit = Number(data.limit || 1000);
    var remaining = Math.max(0, limit - used);
    var owner = data.plan === "owner";
    document.getElementById("usage-count").textContent = owner ? "∞ tokens" : used.toLocaleString("es-ES") + " / " + limit.toLocaleString("es-ES") + " tokens";
    document.getElementById("usage-remaining").textContent = owner ? "· Uso ilimitado" : "· " + remaining.toLocaleString("es-ES") + " disponibles este mes";
    document.getElementById("usage-fill").style.width = owner ? "0%" : Math.min(100, used / limit * 100) + "%";
    document.getElementById("usage-plan").textContent = owner ? "Owner" : (data.plan === "premium" ? "Premium" : "Free");
  }

  async function refreshUsage() {
    try {
      var response = await fetch(API_BASE + "/api/usage", { headers: await apiAuthHeaders() });
      var data = await response.json();
      if (response.ok) renderUsage(data);
    } catch (e) { console.warn("No se pudo actualizar el contador de tokens", e); }
  }

  function enterApp(user) {
    currentUser = user || null;
    welcome.classList.add("off");
    accountbar.classList.remove("hidden");
    document.getElementById("account-email").textContent = currentUser ? (currentUser.email || "Cuenta conectada") : "Modo invitado";
    document.getElementById("signout-button").style.display = currentUser ? "inline-block" : "none";
    refreshUsage();
    input.focus();
  }


  function setAuthMode(mode) {
    authMode = mode;
    authForm.classList.add("open");
    authStatus.textContent = "";
    document.getElementById("auth-email-label").style.display = mode === "update" ? "none" : "grid";
    document.getElementById("auth-password-label").style.display = mode === "reset" ? "none" : "grid";
    authEmail.required = mode !== "update";
    authPassword.required = mode !== "reset";
    authPassword.autocomplete = mode === "update" ? "new-password" : "current-password";
    document.getElementById("auth-submit").textContent =
      mode === "signup" ? "Crear cuenta" :
      mode === "reset" ? "Enviar enlace" :
      mode === "update" ? "Guardar contraseña nueva" : "Entrar";
    document.getElementById("auth-forgot").style.display = mode === "login" ? "inline" : "none";
    document.getElementById("auth-back").textContent = mode === "login" ? "Cerrar" : "Volver";
    if (mode !== "update") authEmail.focus();
    else authPassword.focus();
  }

  function showAuth(mode) {
    welcomeNotice.textContent = "";
    setAuthMode(mode);
  }
  document.getElementById("login-placeholder").addEventListener("click", function () { showAuth("login"); });
  document.getElementById("signup-placeholder").addEventListener("click", function () { showAuth("signup"); });
  document.getElementById("auth-forgot").addEventListener("click", function () { showAuth("reset"); });
  document.getElementById("auth-back").addEventListener("click", function () {
    authForm.classList.remove("open");
    authStatus.textContent = "";
    authMode = "login";
  });

  authForm.addEventListener("submit", async function (event) {
    event.preventDefault();
    var email = authEmail.value.trim();
    var password = authPassword.value;
    var submit = document.getElementById("auth-submit");
    submit.disabled = true;
    authStatus.textContent = "Un momento...";
    try {
      var result;
      if (authMode === "signup") {
        result = await supabaseClient.auth.signUp({
          email: email,
          password: password,
          options: { emailRedirectTo: location.origin + location.pathname }
        });
        if (result.error) throw result.error;
        if (result.data.session) {
          authStatus.textContent = "Cuenta creada. Entrando...";
          enterApp(result.data.user);
        } else {
          authStatus.textContent = "Te hemos enviado un correo para confirmar la cuenta. Confírmalo y después inicia sesión.";
        }
      } else if (authMode === "login") {
        result = await supabaseClient.auth.signInWithPassword({ email: email, password: password });
        if (result.error) throw result.error;
        authStatus.textContent = "Sesión iniciada.";
        enterApp(result.data.user);
      } else if (authMode === "reset") {
        result = await supabaseClient.auth.resetPasswordForEmail(email, {
          redirectTo: location.origin + location.pathname
        });
        if (result.error) throw result.error;
        authStatus.textContent = "Si el correo está registrado, recibirás un enlace para restablecer la contraseña.";
      } else if (authMode === "update") {
        result = await supabaseClient.auth.updateUser({ password: password });
        if (result.error) throw result.error;
        authStatus.textContent = "Contraseña actualizada. Ya puedes continuar.";
        enterApp(result.data.user);
      }
    } catch (error) {
      authStatus.textContent = error && error.message ? error.message : "No se ha podido completar la operación.";
    } finally {
      submit.disabled = false;
    }
  });

  document.getElementById("signout-button").addEventListener("click", async function () {
    var result = await supabaseClient.auth.signOut();
    if (result.error) {
      authStatus.textContent = result.error.message;
      return;
    }
    currentUser = null;
    accountbar.classList.add("hidden");
    welcome.classList.remove("off");
    authForm.classList.remove("open");
    authStatus.textContent = "Has cerrado sesión.";
  });

  supabaseClient.auth.onAuthStateChange(function (event, session) {
    if (event === "PASSWORD_RECOVERY") {
      accountbar.classList.add("hidden");
      welcome.classList.remove("off");
      showAuth("update");
      authStatus.textContent = "Elige una contraseña nueva para tu cuenta.";
    } else if (session && event === "SIGNED_IN") {
      enterApp(session.user);
    }
  });

  supabaseClient.auth.getSession().then(function (result) {
    if (result.data && result.data.session) enterApp(result.data.session.user);
  });
  var chat = document.getElementById("chat");
  var chips = document.getElementById("chips");
  var finder = document.getElementById("finder");
  var tagsBox = document.getElementById("f-tags");
  var form = document.getElementById("form");
  var input = document.getElementById("input");
  var btn = document.getElementById("btn");
  var layout = document.getElementById("layout");
  var mapwrap = document.getElementById("mapwrap");
  var mapstatus = document.getElementById("mapstatus");
  var legend = document.getElementById("legend");
  var NL = String.fromCharCode(10);
  var TICK = String.fromCharCode(96);
  var COLORS = ["#1d6fe8", "#e8590c", "#2f9e44", "#9c36b5", "#d6336c", "#0b7285"];
  var map = null;
  var layer = null;
  var runId = 0;
  var lastReq = 0;
  var geoCache = {};
  var lastRouteBox = null;
  var shareId = "";

  function scrollDown() {
    window.scrollTo(0, document.body.scrollHeight);
  }

  function sleep(ms) {
    return new Promise(function (resolve) { setTimeout(resolve, ms); });
  }

  function dayColor(n) {
    return COLORS[(n - 1) % COLORS.length];
  }

  function dayNum(title) {
    for (var i = 0; i < title.length; i++) {
      var c = title.charAt(i);
      if (c >= "0" && c <= "9") {
        var n = parseInt(title.slice(i), 10);
        return n > 0 ? n : 0;
      }
    }
    return 0;
  }

  function inline(row, t) {
    t.split("**").forEach(function (part, i) {
      if (!part) return;
      var node = document.createElement(i % 2 === 1 ? "strong" : "span");
      node.textContent = part;
      row.appendChild(node);
    });
  }

  function render(el, text) {
    el.textContent = "";
    var target = el;
    text.split(NL).forEach(function (line) {
      var t = line;
      if (t.indexOf("## ") === 0 || t.indexOf("# ") === 0) {
        t = t.indexOf("## ") === 0 ? t.slice(3) : t.slice(2);
        t = t.split("**").join("");
        var n = dayNum(t);
        var card = document.createElement("div");
        card.className = "day";
        card.style.setProperty("--dc", n ? dayColor(n) : "#6a5af9");
        var head = document.createElement("div");
        head.className = "dayhead";
        var num = document.createElement("span");
        num.className = "daynum";
        num.textContent = n ? String(n) : "✦";
        var title = document.createElement("span");
        title.className = "daytitle";
        title.textContent = t;
        head.appendChild(num);
        head.appendChild(title);
        card.appendChild(head);
        el.appendChild(card);
        target = card;
        return;
      }
      var row = document.createElement("div");
      if (t.indexOf("### ") === 0) { row.className = "h3"; t = t.slice(4); }
      else if (t.indexOf("- ") === 0 || t.indexOf("* ") === 0) { row.className = "li"; t = t.slice(2); }
      if (!t.trim()) {
        if (!target.childNodes.length) return;
        row.className = "gap";
      } else {
        inline(row, t);
      }
      target.appendChild(row);
    });
  }

  function takeBlock(text, tag) {
    var open = "[[" + tag + "]]";
    var close = "[[/" + tag + "]]";
    var a = text.indexOf(open);
    if (a === -1) return { text: text, data: [] };
    var b = text.indexOf(close, a);
    var raw = b === -1 ? text.slice(a + open.length) : text.slice(a + open.length, b);
    var rest = text.slice(0, a) + (b === -1 ? "" : text.slice(b + close.length));
    raw = raw.split(TICK).join("").trim();
    if (raw.slice(0, 4).toLowerCase() === "json") raw = raw.slice(4);
    var data = [];
    try { data = JSON.parse(raw.trim()); } catch (e) { data = []; }
    if (!Array.isArray(data)) data = [];
    return { text: rest, data: data };
  }

  function splitReply(text) {
    var m = takeBlock(text, "MAPA");
    var d = takeBlock(m.text, "DESTINOS");
    return { text: d.text.split(TICK).join("").trim(), places: m.data, dests: d.data };
  }

  async function geocode(q) {
    if (Object.prototype.hasOwnProperty.call(geoCache, q)) return geoCache[q];
    var wait = lastReq + 1100 - Date.now();
    if (wait > 0) await sleep(wait);
    lastReq = Date.now();
    var url = "https://nominatim.openstreetmap.org/search?format=json&limit=1&accept-language=es&q=" + encodeURIComponent(q);
    var res = await fetch(url);
    if (!res.ok) return null;
    var arr = await res.json();
    var pos = arr && arr.length ? [parseFloat(arr[0].lat), parseFloat(arr[0].lon)] : null;
    geoCache[q] = pos;
    return pos;
  }

  function fillLegend(byDay) {
    legend.textContent = "";
    Object.keys(byDay).sort(function (a, b) { return a - b; }).forEach(function (d) {
      var item = document.createElement("span");
      item.className = "lg";
      var dot = document.createElement("i");
      dot.style.background = dayColor(parseInt(d, 10));
      item.appendChild(dot);
      item.appendChild(document.createTextNode("Día " + d));
      legend.appendChild(item);
    });
  }

  async function showPlaces(places) {
    if (typeof L === "undefined" || !places.length) return;
    var run = ++runId;
    mapwrap.classList.remove("hidden");
    layout.className = "layout";
    if (!map) {
      map = L.map("map");
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
      }).addTo(map);
      layer = L.layerGroup().addTo(map);
      map.setView([40, 0], 2);
    }
    map.invalidateSize();
    layer.clearLayers();
    legend.textContent = "";
    mapstatus.textContent = "Colocando los lugares en el mapa...";
    var bounds = [];
    var byDay = {};
    var count = 0;
    var list = places.slice(0, 12);
    for (var i = 0; i < list.length; i++) {
      if (run !== runId) return;
      var item = list[i] || {};
      var q = String(item.lugar || "").slice(0, 120);
      if (!q) continue;
      var pos = null;
      try { pos = await geocode(q); } catch (e) { pos = null; }
      if (run !== runId) return;
      if (!pos) continue;
      count++;
      var day = parseInt(item.dia, 10) || 1;
      if (day < 1) day = 1;
      var icon = L.divIcon({
        className: "pin",
        html: "<span style='background:" + dayColor(day) + "'>" + count + "</span>",
        iconSize: [26, 26],
        iconAnchor: [13, 13]
      });
      var tip = document.createElement("div");
      tip.textContent = "Día " + day + ": " + q.split(",")[0];
      L.marker(pos, { icon: icon }).bindPopup(tip).addTo(layer);
      bounds.push(pos);
      if (!byDay[day]) byDay[day] = [];
      byDay[day].push(pos);
      map.fitBounds(bounds, { padding: [30, 30], maxZoom: 15 });
    }
    Object.keys(byDay).forEach(function (d) {
      if (byDay[d].length > 1) {
        L.polyline(byDay[d], { color: dayColor(parseInt(d, 10)), weight: 3, opacity: 0.7, dashArray: "6 6" }).addTo(layer);
      }
    });
    fillLegend(byDay);
    mapstatus.textContent = count
      ? "Mapa orientativo: las ubicaciones pueden no ser exactas."
      : "No he podido situar los lugares en el mapa.";
  }

  function addUser(text) {
    var div = document.createElement("div");
    div.className = "user";
    div.textContent = text;
    chat.appendChild(div);
    scrollDown();
  }

  function addLoading() {
    var box = document.createElement("div");
    box.className = "bot";
    var content = document.createElement("div");
    content.className = "loadrow";
    var dots = document.createElement("span");
    dots.className = "dots";
    for (var i = 0; i < 3; i++) { dots.appendChild(document.createElement("i")); }
    var label = document.createElement("span");
    label.textContent = "Preparando tu ruta...";
    content.appendChild(dots);
    content.appendChild(label);
    box.appendChild(content);
    chat.appendChild(box);
    scrollDown();
    return box;
  }

  function mkAct(label) {
    var b = document.createElement("button");
    b.type = "button";
    b.className = "act";
    b.textContent = label;
    return b;
  }

  function flash(b, now, back) {
    b.textContent = now;
    setTimeout(function () { b.textContent = back; }, 1600);
  }

  function printRoute(box) {
    var items = chat.children;
    for (var i = 0; i < items.length; i++) { items[i].classList.remove("print-target"); }
    box.classList.add("print-target");
    if (box === lastRouteBox) document.body.classList.add("printmap");
    else document.body.classList.remove("printmap");
    if (map) map.invalidateSize();
    window.print();
  }

  function addActions(box, text, places) {
    var row = document.createElement("div");
    row.className = "actions";

    var copy = mkAct("Copiar ruta");
    copy.addEventListener("click", function () {
      navigator.clipboard.writeText(text).then(function () { flash(copy, "¡Copiado!", "Copiar ruta"); });
    });
    row.appendChild(copy);

    var pdf = mkAct("Descargar PDF");
    pdf.addEventListener("click", function () { printRoute(box); });
    row.appendChild(pdf);

    if (!shareId) {
      var share = mkAct("Compartir enlace");
      var msg = document.createElement("span");
      msg.className = "actmsg";
      share.addEventListener("click", async function () {
        share.disabled = true;
        msg.textContent = "Creando enlace...";
        try {
          var res = await fetch(API_BASE + "/api/compartir", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ text: text, places: places })
          });
          var data = await res.json();
          if (!res.ok) throw new Error(data.error || "Error");
          var link = location.origin + "/r/" + data.id;
          var shared = false;
          if (navigator.share) {
            try { await navigator.share({ title: "Mi ruta en Rutea", url: link }); shared = true; } catch (e) { shared = false; }
          }
          if (shared) {
            msg.textContent = "Enlace compartido (caduca en 90 días).";
          } else {
            var copied = false;
            try { await navigator.clipboard.writeText(link); copied = true; } catch (e) { copied = false; }
            msg.textContent = copied
              ? "Enlace copiado. Cualquiera que lo tenga puede ver la ruta; caduca en 90 días."
              : link;
          }
        } catch (err) {
          msg.textContent = "No se pudo crear el enlace: " + err.message;
        }
        share.disabled = false;
      });
      row.appendChild(share);
      row.appendChild(msg);
    }
    box.appendChild(row);
  }

  function addDests(box, dests) {
    var wrap = document.createElement("div");
    wrap.className = "dests";
    dests.slice(0, 4).forEach(function (d) {
      var name = String((d && d.destino) || "").slice(0, 80);
      if (!name) return;
      var card = document.createElement("div");
      card.className = "dest";
      var h = document.createElement("div");
      h.className = "dest-name";
      h.textContent = name;
      var why = document.createElement("div");
      why.className = "dest-why";
      why.textContent = String(d.encaje || "").slice(0, 220);
      var cost = document.createElement("div");
      cost.className = "dest-cost";
      cost.textContent = d.coste ? "Coste aproximado: " + String(d.coste).slice(0, 40) : "";
      var go = document.createElement("button");
      go.type = "button";
      go.className = "dest-go";
      go.textContent = "Crear ruta →";
      go.addEventListener("click", function () {
        var nd = parseInt(d.dias, 10);
        var txt = "Hazme la ruta completa " + (nd ? "de " + nd + " días " : "") + "en " + name + ", ajustada a mi presupuesto y mis gustos.";
        send(txt);
      });
      card.appendChild(h);
      card.appendChild(why);
      if (d.coste) card.appendChild(cost);
      card.appendChild(go);
      wrap.appendChild(card);
    });
    box.appendChild(wrap);
  }

  async function send(text) {
    document.body.classList.add("started");
    chips.style.display = "none";
    finder.classList.add("hidden");
    addUser(text);
    messages.push({ role: "user", content: text });
    btn.disabled = true;
    var box = addLoading();
    try {
      var res = await fetch(API_BASE + "/api/ruta", {
        method: "POST",
        headers: await apiAuthHeaders({ "Content-Type": "application/json" }),
        body: JSON.stringify({ messages: messages })
      });
      var data = await res.json();
      if (!res.ok) throw new Error(data.error || "Error");
      if (data.usage) renderUsage(data.usage);
      var parts = splitReply(data.reply);
      box.firstChild.className = "content";
      render(box.firstChild, parts.text);
      var hist = parts.text;
      if (parts.dests.length) {
        addDests(box, parts.dests);
        var names = parts.dests.map(function (d) { return String((d && d.destino) || ""); }).filter(Boolean);
        hist = hist + NL + NL + "Destinos propuestos: " + names.join("; ");
      } else if (parts.places.length || parts.text.indexOf("## ") !== -1) {
        addActions(box, parts.text, parts.places);
        lastRouteBox = box;
      }
      messages.push({ role: "assistant", content: hist });
      box.scrollIntoView({ behavior: "smooth", block: "start" });
      showPlaces(parts.places);
    } catch (err) {
      box.className = "bot error";
      box.firstChild.className = "content";
      box.firstChild.textContent = "Ha habido un problema: " + err.message;
      messages.pop();
    }
    btn.disabled = false;
    input.focus();
  }

  async function loadShared(id) {
    welcome.classList.add("off");
    document.title = "Ruta compartida · Rutea";
    document.body.classList.add("started");
    document.body.classList.add("shared");
    chips.style.display = "none";
    finder.classList.add("hidden");
    var box = document.createElement("div");
    box.className = "bot";
    box.textContent = "Cargando la ruta...";
    chat.appendChild(box);
    try {
      var res = await fetch(API_BASE + "/api/r/" + id);
      var data = await res.json();
      if (!res.ok) throw new Error(data.error || "No se encontró la ruta");
      box.textContent = "";
      var content = document.createElement("div");
      box.appendChild(content);
      render(content, data.text);
      var places = Array.isArray(data.places) ? data.places : [];
      addActions(box, data.text, places);
      lastRouteBox = box;
      showPlaces(places);
    } catch (err) {
      box.className = "bot error";
      box.textContent = "No he podido abrir esta ruta: " + err.message;
    }
    var cta = document.createElement("a");
    cta.className = "cta";
    cta.href = "/";
    cta.textContent = "Crear mi propia ruta con Rutea →";
    chat.appendChild(cta);
  }

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    var text = input.value.trim();
    if (!text) return;
    input.value = "";
    send(text);
  });

  chips.addEventListener("click", function (e) {
    var c = e.target.closest(".chip");
    if (!c) return;
    if (c.getAttribute("data-finder")) {
      finder.classList.toggle("hidden");
      if (!finder.classList.contains("hidden")) document.getElementById("f-budget").focus();
      return;
    }
    send(c.getAttribute("data-q"));
  });

  tagsBox.addEventListener("click", function (e) {
    var t = e.target.closest(".tag");
    if (t) t.classList.toggle("on");
  });

  finder.addEventListener("submit", function (e) {
    e.preventDefault();
    var budget = document.getElementById("f-budget").value.trim();
    var days = document.getElementById("f-days").value.trim();
    var from = document.getElementById("f-from").value.trim();
    var when = document.getElementById("f-when").value.trim();
    var who = document.getElementById("f-who").value;
    var tags = Array.prototype.map.call(tagsBox.querySelectorAll(".tag.on"), function (n) {
      return n.getAttribute("data-v");
    });
    var parts = ["No sé a dónde ir y quiero que me propongas destinos."];
    if (budget) parts.push("Presupuesto total: " + budget + " €.");
    if (days) parts.push("Días: " + days + ".");
    if (from) parts.push("Salgo desde: " + from + ".");
    if (when) parts.push("Época: " + when + ".");
    if (tags.length) parts.push("Me apetece: " + tags.join(", ") + ".");
    if (who) parts.push("Viajo " + who + ".");
    send(parts.join(" "));
  });

  document.getElementById("newtrip").addEventListener("click", function () {
    if (shareId) {
      location.href = "/";
      return;
    }

    // Empezar otro viaje sin recargar la página ni reinicializar el contador.
    runId++;
    messages = [];
    lastRouteBox = null;
    chat.textContent = "";
    chips.style.display = "";
    finder.classList.add("hidden");
    finder.reset();
    tagsBox.querySelectorAll(".tag.on").forEach(function (tag) {
      tag.classList.remove("on");
    });
    input.value = "";
    btn.disabled = false;
    document.body.classList.remove("started");
    mapwrap.classList.add("hidden");
    layout.className = "layout nomap";
    if (layer) layer.clearLayers();
    legend.textContent = "";
    mapstatus.textContent = "";
    if (map) {
      map.remove();
      map = null;
      layer = null;
    }
    // El saldo se conserva; solo se vuelve a consultar el mismo contador del servidor.
    renderUsage(usageState);
    refreshUsage();
    window.scrollTo({ top: 0, behavior: "smooth" });
    input.focus();
  });

  var path = location.pathname;
  if (path.indexOf("/r/") === 0) {
    var sid = path.slice(3).split("/")[0];
    if (/^[a-z0-9]{6,16}$/.test(sid)) {
      shareId = sid;
      loadShared(sid);
    }
  }
</script>
</body>
</html>`;

const CHAT_LIMIT = 30;
const SHARE_LIMIT = 10;
const SHARE_TTL = 60 * 60 * 24 * 90;
const WINDOW_MS = 60 * 60 * 1000;

function makeLimiter(limit) {
  const hits = new Map();
  return function (accountId) {
    const now = Date.now();
    if (hits.size > 5000) {
      for (const [key, entry] of hits) {
        if (now - entry.start > WINDOW_MS) hits.delete(key);
      }
      if (hits.size > 5000) hits.clear();
    }
    const entry = hits.get(accountId);
    if (!entry || now - entry.start > WINDOW_MS) {
      hits.set(accountId, { start: now, count: 1 });
      return false;
    }
    entry.count++;
    return entry.count > limit;
  };
}

const chatLimiter = makeLimiter(CHAT_LIMIT);
const shareLimiter = makeLimiter(SHARE_LIMIT);

function json(obj, status) {
  return new Response(JSON.stringify(obj), {
    status: status || 200,
    headers: { "Content-Type": "application/json" },
  });
}

function newId() {
  const chars = "abcdefghijkmnpqrstuvwxyz23456789";
  const bytes = new Uint8Array(10);
  crypto.getRandomValues(bytes);
  let id = "";
  for (let i = 0; i < bytes.length; i++) {
    id += chars[bytes[i] % chars.length];
  }
  return id;
}

async function askGroq(env, messages, plan) {
  const r = await fetch("https://api.groq.com/openai/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: "Bearer " + env.GROQ_API_KEY,
    },
    body: JSON.stringify({
      model: MODEL,
      messages: [{ role: "system", content: systemForPlan(plan) }].concat(messages),
      temperature: 0.7,
      max_tokens: 3500,
    }),
  });
  if (!r.ok) {
    const detail = await r.text();
    throw new Error("Groq " + r.status + ": " + detail.slice(0, 200));
  }
  const data = await r.json();
  const text = data.choices && data.choices[0] && data.choices[0].message
    ? data.choices[0].message.content
    : "";
  if (!text) throw new Error("Groq sin respuesta");
  return text;
}

async function askCloudflareModel(env, model, messages, plan) {
  if (!env.AI) throw new Error("Falta la conexión AI");
  const out = await env.AI.run(model, {
    messages: [{ role: "system", content: systemForPlan(plan) }].concat(messages),
    max_tokens: 1800,
  });
  const text = out && out.response
    ? out.response
    : out && out.choices && out.choices[0] && out.choices[0].message
      ? out.choices[0].message.content
      : "";
  if (!text) throw new Error(model + ": sin respuesta");
  return text;
}

async function askCloudflare(env, messages, plan) {
  const errors = [];
  for (const model of FALLBACK_MODELS) {
    try {
      return await askCloudflareModel(env, model, messages, plan);
    } catch (e) {
      errors.push(model + ": " + e.message);
    }
  }
  throw new Error(errors.join(" ; "));
}


const FREE_MONTHLY_TOKENS = 5000;

const OWNER_EMAIL = "jrlucha5@gmail.com";
const SUPABASE_URL = "https://bngynsymychwuqqlqygx.supabase.co";
const SUPABASE_PUBLIC_KEY = "sb_publishable_E3xRrQaytdv4xCoSBGyQgg_RAzFW5vi";
const OWNER_MONTHLY_LIMIT = 0;

async function verifiedAccountEmail(request) {
  const authorization = request.headers.get("Authorization") || "";
  if (!authorization.startsWith("Bearer ")) return "";
  try {
    const response = await fetch(SUPABASE_URL + "/auth/v1/user", {
      headers: { "apikey": SUPABASE_PUBLIC_KEY, "Authorization": authorization }
    });
    if (!response.ok) return "";
    const user = await response.json();
    return String(user.email || "").trim().toLowerCase();
  } catch (e) {
    console.error("No se pudo verificar la sesión:", e.message);
    return "";
  }
}

async function usageIdentity(request) {
  const ip = request.headers.get("CF-Connecting-IP") || "unknown";
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(ip));
  const bytes = new Uint8Array(digest);
  return Array.from(bytes).map(function (b) { return b.toString(16).padStart(2, "0"); }).join("");
}

function currentUsageMonth() {
  return new Date().toISOString().slice(0, 7);
}

async function readUsage(request, env) {
  const month = currentUsageMonth();
  const email = await verifiedAccountEmail(request);
  const isOwner = email === OWNER_EMAIL;
  const identity = isOwner ? "owner-jrlucha5" : await usageIdentity(request);
  const key = "usage:" + identity + ":" + month;
  let record = { used: 0, plan: "free" };
  if (env.RUTAS) {
    const raw = await env.RUTAS.get(key);
    if (raw) {
      try { record = JSON.parse(raw); } catch (e) { record = { used: 0, plan: "free" }; }
    }
  }
  const plan = "free";
  const limit = isOwner ? OWNER_MONTHLY_LIMIT : FREE_MONTHLY_TOKENS;
  const used = Math.max(0, Number(record.used) || 0);
  return { key: key, month: month, used: used, limit: limit, remaining: isOwner ? null : Math.max(0, limit - used), unlimited: isOwner, plan: isOwner ? "admin" : plan };
}

async function writeUsage(env, usage, tokens) {
  if (usage.unlimited) return { used: usage.used, limit: 0, remaining: null, unlimited: true, plan: "admin", month: usage.month };
  if (!env.RUTAS) return usage;
  const next = {
    used: Math.min(usage.limit, usage.used + Math.max(0, Math.ceil(tokens))),
    plan: usage.plan
  };
  await env.RUTAS.put(usage.key, JSON.stringify(next), { expirationTtl: 35 * 24 * 60 * 60 });
  return {
    used: next.used,
    limit: usage.limit,
    remaining: Math.max(0, usage.limit - next.used),
    plan: usage.plan,
    month: usage.month
  };
}

function estimateTokens(messages) {
  return Math.max(1, Math.ceil(messages.reduce(function (sum, m) {
    return sum + String(m.content || "").length;
  }, 0) / 4));
}

async function handleUsage(request, env) {
  try {
    const usage = await readUsage(request, env);
    return json({ used: usage.used, limit: usage.limit, remaining: usage.remaining, unlimited: !!usage.unlimited, plan: usage.plan, month: usage.month, estimate: true });
  } catch (e) {
    console.error("Error leyendo el uso:", e.message);
    return json({ error: "No se pudo consultar el contador de tokens. Inténtalo de nuevo." }, 503);
  }
}


const PREFLIGHT_DELAY_MS = 1100;
const PREFLIGHT_MAX_PLACES = 8;

async function verifyRoutePlaces(reply, env) {
  const match = String(reply || "").match(/\[\[MAPA\]\]([\s\S]*?)\[\[\/MAPA\]\]/i);
  if (!match) return { checked: false, provider: "OpenStreetMap Nominatim", places: [] };
  let places;
  try { places = JSON.parse(match[1]); } catch (e) {
    return { checked: true, provider: "OpenStreetMap Nominatim", places: [], warning: "El bloque del mapa no contiene JSON válido." };
  }
  if (!Array.isArray(places)) return { checked: true, provider: "OpenStreetMap Nominatim", places: [] };
  const results = [];
  let lastRequestAt = 0;
  for (const item of places.slice(0, PREFLIGHT_MAX_PLACES)) {
    const name = String(item && item.lugar || "").trim().slice(0, 180);
    if (!name) continue;
    const cacheKey = "preflight:place:" + name.toLowerCase();
    let result = null;
    if (env.RUTAS) {
      try {
        const cached = await env.RUTAS.get(cacheKey);
        if (cached) result = JSON.parse(cached);
      } catch (e) {}
    }
    if (!result) {
      const wait = PREFLIGHT_DELAY_MS - (Date.now() - lastRequestAt);
      if (wait > 0) await new Promise(resolve => setTimeout(resolve, wait));
      try {
        lastRequestAt = Date.now();
        const url = "https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&accept-language=es&q=" + encodeURIComponent(name);
        const response = await fetch(url, {
          headers: {
            "Accept": "application/json",
            "User-Agent": "RuteaTravelPlanner/1.0 (place verification; https://sergioruizz1010.github.io/Rutea/)"
          }
        });
        if (response.ok) {
          const data = await response.json();
          if (Array.isArray(data) && data.length) {
            result = { status: "found", display_name: String(data[0].display_name || "").slice(0, 240), lat: Number(data[0].lat), lon: Number(data[0].lon) };
          } else {
            result = { status: "not_found" };
          }
          if (env.RUTAS) {
            try { await env.RUTAS.put(cacheKey, JSON.stringify(result), { expirationTtl: 30 * 24 * 60 * 60 }); } catch (e) {}
          }
        }
      } catch (e) {
        console.error("Verificación cartográfica no disponible:", e.message);
      }
    }
    // Segunda fuente pública de Internet: búsqueda de contexto en Wikipedia.
    // Es una fuente secundaria, no sustituye a webs oficiales ni acredita horarios/precios.
    let encyclopedia = null;
    const wikiKey = "preflight:wiki:" + name.toLowerCase();
    if (env.RUTAS) {
      try {
        const cachedWiki = await env.RUTAS.get(wikiKey);
        if (cachedWiki) encyclopedia = JSON.parse(cachedWiki);
      } catch (e) {}
    }
    if (!encyclopedia) {
      try {
        const wikiUrl = "https://es.wikipedia.org/w/api.php?action=query&list=search&srsearch=" +
          encodeURIComponent(name) + "&format=json&utf8=1&srlimit=1";
        const wikiResponse = await fetch(wikiUrl, {
          headers: { "Accept": "application/json", "User-Agent": "RuteaTravelPlanner/1.0 (https://sergioruizz1010.github.io/Rutea/)" }
        });
        if (wikiResponse.ok) {
          const wikiData = await wikiResponse.json();
          const hit = wikiData && wikiData.query && wikiData.query.search && wikiData.query.search[0];
          if (hit) {
            encyclopedia = {
              title: String(hit.title || "").slice(0, 180),
              snippet: String(hit.snippet || "").replace(/<[^>]*>/g, "").slice(0, 500),
              url: "https://es.wikipedia.org/wiki/" + encodeURIComponent(String(hit.title || "").replace(/ /g, "_"))
            };
          } else {
            encyclopedia = { status: "no_match" };
          }
          if (env.RUTAS) {
            try { await env.RUTAS.put(wikiKey, JSON.stringify(encyclopedia), { expirationTtl: 7 * 24 * 60 * 60 }); } catch (e) {}
          }
        }
      } catch (e) {
        console.error("Búsqueda enciclopédica no disponible:", e.message);
      }
    }
    results.push({
      requested: name,
      day: Number(item.dia) || null,
      status: result ? result.status : "not_checked",
      matched_location: result && result.display_name ? result.display_name : null,
      encyclopedia: encyclopedia
    });
  }
  return {
    checked: true,
    provider: "OpenStreetMap Nominatim + Wikipedia API",
    checked_at: new Date().toISOString(),
    scope: "Consulta de Internet para ubicación aproximada y contexto enciclopédico. Wikipedia es secundaria; no verifica horarios, precios, apertura, entradas, disponibilidad, vuelos ni hoteles.",
    places: results
  };
}

async function auditBeforeSending(env, draft, messages, plan, verification) {
  const auditInstruction = [
    "MODO AUDITOR ESTRICTO: eres el último control de calidad de Rutea. Tu trabajo NO es embellecer ni resumir: debes detectar errores concretos, corregirlos y evitar que se envíe información engañosa.",
    "Devuelve únicamente el itinerario final corregido, en el idioma del usuario. No afirmes que has verificado algo que no aparece respaldado por la evidencia adjunta. No describas una auditoría como completada si quedan datos relevantes sin comprobar.",
    "JERARQUÍA DE EVIDENCIA: los resultados cartográficos adjuntos solo indican coincidencias aproximadas de nombre/ubicación. Compara siempre requested con matched_location y detecta ciudad, barrio o país incompatibles. 'found' NO prueba que sea el lugar exacto, que esté abierto, que se pueda visitar ni que el horario/precio sea correcto. 'not_found' significa ÚNICAMENTE que esta búsqueda concreta no devolvió coincidencia; NO prueba inexistencia, no confirma que la ubicación indicada sea incorrecta y NO autoriza a sustituir el lugar. 'not_checked' significa que no hay comprobación. Nunca conviertas un resultado not_found en una afirmación de inexistencia.",
"REGLA ANTI-SUSTITUCIONES INVENTADAS: no reemplaces un lugar por otro diciendo que está en la misma ubicación, barrio o recinto salvo que esa relación esté demostrada por la evidencia. No inventes nombres alternativos ni atribuyas a un parque, museo o mercado una localización común solo porque la búsqueda falló. Si no hay evidencia suficiente, conserva el lugar con etiqueta 'ubicación pendiente de confirmar' o retíralo sin proponer una sustitución no verificada.",
"REGLA DE PRESUPUESTO: nunca afirmes que un plan cumple el presupuesto si la suma de las partidas máximas supera el límite. No basta con decir que los precios pueden variar. Muestra el total mínimo y máximo calculado y declara claramente 'NO CUMPLE' si el máximo excede el presupuesto. No inventes que has reducido costes si no has recalculado todas las partidas." ,
    "FUENTES DE INTERNET DISPONIBLES: recibes resultados consultados en tiempo real de OpenStreetMap Nominatim y de la API de búsqueda de Wikipedia. Úsalos como evidencia limitada: OpenStreetMap para coincidencias aproximadas de ubicación; Wikipedia solo como contexto enciclopédico secundario. Compara los nombres y ubicaciones; una coincidencia no demuestra horarios, precios, apertura ni disponibilidad. Wikipedia no es fuente oficial. No digas que has consultado webs oficiales si no aparecen en la evidencia. Para precios, horarios, cierres, reservas, vuelos, hoteles y transporte, indica 'por confirmar en fuente oficial' salvo que exista evidencia específica. Nunca inventes enlaces ni resultados.",
    "AUDITORÍA GEOGRÁFICA OBLIGATORIA: para CADA lugar, comprueba que la ciudad/país y el barrio citados coinciden con la evidencia y con el destino; detecta lugares en barrios equivocados, nombres ambiguos, sitios duplicados, recintos que contienen otros museos/atracciones y visitas que en realidad son la misma entrada. No inventes una corrección de ubicación si no puedes sostenerla: elimina el barrio erróneo o indica ubicación pendiente de confirmar.",
    "AUDITORÍA DE RECINTOS Y ENTRADAS: detecta museos dentro de complejos mayores, entradas combinadas, acceso gratuito frente a servicios de pago, reservas obligatorias y tarifas por edad. Si no puedes comprobar la tarifa vigente, no des una cifra exacta: indica 'precio por confirmar en la web oficial'. No sumes dos veces una entrada combinada.",
    "AUDITORÍA DE APERTURAS: no programes una visita si la evidencia indica que está cerrada o si no se puede confirmar su apertura para las fechas del viaje. Sustitúyela por una alternativa cercana solo si puedes identificarla sin inventar; si no, deja una alternativa genérica claramente pendiente de elección. No afirmes que un sitio está abierto basándote en conocimiento antiguo.",
    "AUDITORÍA TEMPORAL Y DE TRANSPORTE: valida que el día 1 y el último día contemplen llegada/salida, check-in/check-out, equipaje y horarios de transporte. Comprueba que cada actividad quepa en su franja, añade traslados realistas, pausas y margen. No pongas dos visitas lejanas seguidas sin explicar el transporte. No programes excursiones a ciudades distintas el mismo día salvo que los tiempos estén justificados. Comprueba que el medio de transporte propuesto exista y sea viable entre origen y destino: no presentes como directo un trayecto internacional que requiera conexiones; no inventes trenes, vuelos ni horarios. Si no tienes datos actuales, deja el trayecto y su duración como pendientes y no construyas el horario del primer/último día sobre una hora de llegada inventada. Una sola salida y una sola llegada por trayecto; elimina regresos duplicados y actividades posteriores a la salida.",
"REVISIÓN DE ESTRUCTURA POR DÍAS: detecta visitas repetidas en distintos días, títulos que no coinciden con las actividades, actividades duplicadas, días con regreso a origen antes de otras visitas y bloques mañana/tarde/noche cronológicamente imposibles. El día final debe terminar con el regreso; no programes almuerzo o visitas después de una salida ya fijada. Si el usuario no ha indicado fechas ni horarios, no inventes horas de llegada/salida: usa franjas orientativas y advierte que dependen del transporte.",
    "REGLA DETERMINISTA ANTI-DUPLICADOS: una misma atracción no puede aparecer como visita programada en dos días distintos, salvo que el usuario solicite expresamente repetirla. Si el usuario ya la ha incluido en un día, no la vuelvas a añadir en otro. No confundas variantes de nombre del mismo lugar (por ejemplo, Castillo de San Ángel y Castel Sant’Angelo); conserva una sola denominación y una sola visita. Mantén exactamente los encabezados ## Día 1, ## Día 2, etc., con mañana, tarde y noche bajo el día correcto. No mezcles secciones entre días.",
"FORMATO DE PRESUPUESTO OBLIGATORIO: conserva el bloque [[PRESUPUESTO]] JSON y marca incluido:true en TODAS las partidas que formen parte del viaje; incluido:false solo para gastos expresamente excluidos. El margen también se suma. Debe contener limite_total_eur, moneda, completo y partidas con concepto, min, max y unidad='total_grupo'. Si falta una cifra, null y completo:false. No inventes precios.",
    "PROHIBICIÓN DE HORARIOS NO VERIFICADOS: no uses las palabras verificado/confirmado para horarios, aperturas, cierres o tarifas. Los datos recibidos solo permiten contrastar ubicaciones aproximadas y contexto enciclopédico. Sustituye afirmaciones horarias concretas por 'horario pendiente de consultar en la web oficial'.",
"AUDITORÍA MATEMÁTICA OBLIGATORIA: comprueba las operaciones explícitas y convierte todas las partidas a coste total del grupo antes de sumar. Multiplica alojamiento por número de noches y precio por habitación/noche; comidas por personas y días; transporte por personas e ida/vuelta; entradas por personas y número de visitas. Muestra subtotales numéricos y suma final verificable. Si solo hay rangos, suma mínimos y máximos por separado. El margen también cuenta dentro del presupuesto máximo. No declares viable un viaje si el máximo del rango supera el presupuesto. Si faltan precios, presenta un total provisional claramente incompleto, nunca un total cerrado.",
"AUDITORÍA DE TRANSPORTE INTERNACIONAL: comprueba la lógica geográfica del origen y destino. Para ciudades sin conexión terrestre directa razonable, no propongas un tren como opción simple/directa. No inventes conexiones ni duración total. Indica que hay que comparar opciones reales y sus enlaces oficiales solo cuando estén disponibles en la evidencia." ,
    "AUDITORÍA DE PRESUPUESTO: recalcula desde cero cada suma. Distingue precio por persona, por noche, por habitación y total del grupo. Para el grupo completo, calcula vuelos ida/vuelta, alojamiento × noches, tasas, equipaje, traslados aeropuerto, transporte local, comidas × días, entradas y margen. Evita sumar rangos incompatibles: suma mínimos con mínimos y máximos con máximos. Indica qué está excluido. Si el máximo supera el presupuesto del usuario, el plan NO cumple: reduce costes o dilo claramente y ofrece una versión viable.",
    "AUDITORÍA DE RESTAURANTES: no recomiendes un restaurante como opción económica sin evidencia de precios. Comprueba que no esté repetido innecesariamente, que la ubicación tenga sentido con la ruta y que el nivel de precio sea compatible con el presupuesto. Si no puedes comprobarlo, presenta la comida como sugerencia pendiente, no como reserva ni precio confirmado.",
    "AUDITORÍA DEL MAPA: valida que [[MAPA]] contenga JSON parseable, entre 4 y 12 lugares concretos, que cada lugar del bloque aparezca en el itinerario y que el día asignado coincida. No añadas al mapa sitios que no estén en el texto. Conserva exactamente los marcadores técnicos y el JSON válido. Si el bloque falta o es inválido, no afirmes que el mapa está validado.",
    "AUDITORÍA DE DUPLICADOS EN TODO EL TEXTO: revisa cada sección de Día 1, Día 2, etc. y detecta si una misma atracción, barrio o restaurante aparece como visita/comida en más de un día, incluso con traducciones o variantes de nombre. Elimina la repetición del itinerario, no basta con quitarla del mapa.",
    "AUDITORÍA DE AFIRMACIONES: elimina las etiquetas Verificado/Confirmado cuando la evidencia no confirme exactamente el dato. OSM solo puede aportar indicios de ubicación y Wikipedia contexto enciclopédico; ninguna de las dos confirma horarios, precios, reservas, entradas o apertura.",
    "REGLA DE BLOQUEO: si hay una contradicción grave, una visita cerrada conocida por la evidencia, una ubicación incompatible, un horario inviable o un presupuesto por encima del máximo, corrige el plan antes de responder. Si no puedes resolverlo con seguridad, elimina la afirmación dudosa y advierte claramente de lo que falta por confirmar. Nunca rellenes huecos con datos inventados.",
    "Antes de finalizar, haz una segunda pasada independiente: vuelve a sumar el presupuesto, revisa barrios/ciudades, repeticiones, horarios, días de cierre y coherencia del mapa. Mantén las suposiciones al principio y como máximo dos preguntas al final."
  ].join("\\n");
  const evidence = JSON.stringify(verification);
  const context = messages.map(m => m.role.toUpperCase() + ": " + m.content).join("\\n").slice(-5000);
  const auditMessages = [
    { role: "user", content: auditInstruction + "\\n\\nCONTEXTO ORIGINAL DEL VIAJE:\\n" + context + "\\n\\nRESULTADOS DE CONTRASTE:\\n" + evidence + "\\n\\nBORRADOR QUE DEBES CORREGIR:\\n" + String(draft).slice(0, 12000) }
  ];
  try {
    return await askCloudflareModel(env, PRIMARY_MODEL, auditMessages, plan);
  } catch (primaryError) {
    console.error("Auditor IA principal no disponible:", primaryError.message);
    try {
      if (env.GROQ_API_KEY) return await askGroq(env, auditMessages, plan);
    } catch (groqError) {
      console.error("Auditor Groq no disponible:", groqError.message);
    }
    return await askCloudflare(env, auditMessages, plan);
  }
}


function extractBudgetLimit(messages, fallback) {
  const text = (messages || []).filter(m => m.role === "user").map(m => m.content || "").join("\n");
  const patterns = [
    /presupuesto\s+(?:máximo|maximo|total)\s*(?:de|:)?\s*([0-9][0-9.,]*)\s*€/i,
    /máximo\s+(?:de\s+)?([0-9][0-9.,]*)\s*€/i,
    /hasta\s+([0-9][0-9.,]*)\s*€/i
  ];
  for (const re of patterns) {
    const m = text.match(re);
    if (m) {
      const n = Number(m[1].replace(/\./g, "").replace(",", "."));
      if (Number.isFinite(n) && n > 0) return n;
    }
  }
  return Number.isFinite(Number(fallback)) ? Number(fallback) : null;
}

function applyDeterministicChecks(reply, verification, messages) {
  let text = String(reply || "");
  let budgetBlock = null;

  // Extrae exclusivamente el bloque estructurado. El texto libre del modelo nunca
  // se considera una fuente fiable para certificar el total.
  const budgetMatch = text.match(/\[\[PRESUPUESTO\]\]([\s\S]*?)\[\[\/PRESUPUESTO\]\]/i);
  if (budgetMatch) {
    try { budgetBlock = JSON.parse(budgetMatch[1].trim()); } catch (e) {}
    text = text.replace(budgetMatch[0], "").trim();
  }

  // Elimina conclusiones de presupuesto y listados de fuentes escritos por el modelo.
  // Se reconstruyen abajo desde los datos realmente disponibles en el servidor.
  text = text.replace(/^\s*(?:#{1,4}\s*)?(?:presupuesto(?:\s+desglosado(?:\s+corregido)?)?|control matemático del presupuesto|resultado(?: económico)?|fuentes realmente consultadas(?: en esta solicitud)?)[\s\S]*?(?=^\s*#{1,4}\s+|^\s*\[\[MAPA\]\]|$)/gim, "");
  text = text.replace(/^[^\n]*(?:\b\d[\d.,]*\s*€|NO\s+CUMPLE|CUMPLE|NO\s+SE\s+PUEDE\s+CONFIRMAR)[^\n]*(?:presupuesto|total|resultado)[^\n]*$/gim, "");
  text = text.replace(/^\s*(?:\*\*)?(?:Fuentes realmente consultadas|Fuentes consultadas|Fuentes oficiales)[\s\S]*?(?=^\s*#{1,4}\s+|^\s*\[\[MAPA\]\]|$)/gim, "");

  // Nunca se heredan afirmaciones de verificación, reservas, entradas incluidas
  // ni horarios concretos que no tengan evidencia específica.
  text = text.replace(/\b(?:verificado|verificada|verificados|verificadas|confirmado|confirmada|confirmados|confirmadas)\b/gi, "pendiente de comprobar en fuente oficial");
  text = text.replace(/\b(?:entrada|entradas)\s+(?:incluida|incluidas|incluido|incluidos)\b/gi, "entrada pendiente de consultar en la web oficial");
  text = text.replace(/\b(?:reserva|reservado|reservada|disponibilidad)\s+(?:confirmada|confirmado|garantizada|garantizado)\b/gi, "reserva pendiente de confirmar");
  text = text.replace(/\b(?:abre|abierto|abierta|abren|cierra|cerrado|cerrada)\s+(?:a\s+las\s+)?\d{1,2}(?::\d{2})?\b/gi, "horario pendiente de consultar en la web oficial");
  text = text.replace(/(?:Skyscanner|TripAdvisor|Booking\.com|GetYourGuide|Airbnb|Google Maps|Rome2Rio)[^\n]*/gi,
    "Referencia retirada: esta plataforma no se ha consultado en esta solicitud.");

  const normalize = value => String(value || "").normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "").toLowerCase()
    .replace(/[^a-z0-9]+/g, " ").trim();
  const aliasGroups = [
    ["castel sant angelo", "castel santangelo", "castillo de sant angelo", "castillo de san angel", "mausoleo de adriano"],
    ["foro romano", "roman forum"], ["coliseo", "coliseo romano", "colosseum"],
    ["panteon", "pantheon"], ["basilica de san pedro", "san pedro del vaticano", "st peter basilica"],
    ["capilla sixtina", "sistine chapel"], ["fontana di trevi", "fuente de trevi", "trevi fountain"],
    ["plaza navona", "piazza navona"], ["trastevere", "barrio de trastevere"],
    ["monti", "barrio de monti"]
  ];
  const canonical = value => {
    const key = normalize(value);
    for (const group of aliasGroups) {
      if (group.some(alias => key === normalize(alias) || key.includes(normalize(alias)))) return group[0];
    }
    return key;
  };

  // Valida el mapa: 4–12 elementos, días válidos, sin duplicados y con presencia
  // en la sección del día correspondiente. Un mapa inválido no se presenta como válido.
  const mapMatch = text.match(/\[\[MAPA\]\]([\s\S]*?)\[\[\/MAPA\]\]/i);
  let mapPlaces = [];
  let mapValid = false;
  let mapProblems = [];
  if (mapMatch) {
    try {
      const parsed = JSON.parse(mapMatch[1].trim());
      if (!Array.isArray(parsed)) throw new Error("El contenido no es un array.");
      if (parsed.length < 4 || parsed.length > 12) mapProblems.push("el mapa debe contener entre 4 y 12 ubicaciones");
      const seen = new Set();
      for (const p of parsed) {
        const name = String(p && p.lugar || "").trim();
        const day = Number(p && p.dia);
        const key = canonical(name);
        if (!name || !Number.isInteger(day) || day < 1) {
          mapProblems.push("hay ubicaciones sin nombre o con día no válido");
          continue;
        }
        if (seen.has(key)) mapProblems.push("hay ubicaciones repetidas: " + name);
        seen.add(key);
        mapPlaces.push({ lugar: name, dia: day });
      }
      const dayMatches = [...text.matchAll(/(?:^|\n)\s*#{1,3}\s*d[ií]a\s*(\d+)[^\n]*/gim)];
      const sections = new Map();
      for (let i = 0; i < dayMatches.length; i++) {
        const from = dayMatches[i].index + dayMatches[i][0].length;
        const to = i + 1 < dayMatches.length ? dayMatches[i + 1].index : text.length;
        sections.set(Number(dayMatches[i][1]), normalize(text.slice(from, to)));
      }
      for (const p of mapPlaces) {
        const section = sections.get(p.dia);
        const shortName = normalize(p.lugar.split(",")[0]);
        if (!section || !shortName || !section.includes(shortName)) {
          mapProblems.push("la ubicación " + p.lugar + " no aparece claramente en el día indicado");
        }
      }
      mapValid = mapProblems.length === 0;
      if (!mapValid) {
        text = text.replace(mapMatch[0], "").trim();
      } else {
        text = text.replace(mapMatch[0], "[[MAPA]]\n" + JSON.stringify(mapPlaces) + "\n[[/MAPA]]");
      }
    } catch (e) {
      mapProblems.push("el JSON del mapa no es válido");
      text = text.replace(mapMatch[0], "").trim();
    }
  } else {
    mapProblems.push("falta el bloque de mapa");
  }

  // Comprueba repeticiones entre días usando todos los lugares del mapa.
  // Si hay repetición, la ruta queda explícitamente marcada como no definitiva.
  const dayMatches = [...text.matchAll(/(?:^|\n)\s*#{1,3}\s*d[ií]a\s*(\d+)[^\n]*/gim)];
  const repeated = [];
  if (dayMatches.length > 1 && mapPlaces.length) {
    const occurrences = new Map();
    for (let i = 0; i < dayMatches.length; i++) {
      const from = dayMatches[i].index + dayMatches[i][0].length;
      const to = i + 1 < dayMatches.length ? dayMatches[i + 1].index : text.length;
      const section = normalize(text.slice(from, to));
      const day = Number(dayMatches[i][1]);
      for (const p of mapPlaces) {
        const name = normalize(p.lugar.split(",")[0]);
        if (name && section.includes(name)) {
          const key = canonical(p.lugar);
          if (!occurrences.has(key)) occurrences.set(key, new Set());
          occurrences.get(key).add(day);
        }
      }
    }
    for (const [name, days] of occurrences) {
      if (days.size > 1) repeated.push(name + " (días " + [...days].sort((a,b)=>a-b).join(", ") + ")");
    }
  }

  // Datos de contraste: found solo significa coincidencia aproximada; nunca acredita
  // precio, apertura, horarios, entradas ni disponibilidad.
  const places = verification && Array.isArray(verification.places) ? verification.places : [];
  const osmAnswered = places.filter(p => p.status === "found" || p.status === "not_found").length;
  const wikiAnswered = places.filter(p => p.encyclopedia && (p.encyclopedia.title || p.encyclopedia.status === "no_match")).length;
  const osmFound = places.filter(p => p.status === "found").length;

  // Presupuesto: todas las cantidades deben estar expresadas para el grupo completo.
  // Si falta una categoría, la unidad no es total_grupo o hay una cifra inválida,
  // no se certifica el total aunque la suma parcial sea inferior al límite.
  const limit = extractBudgetLimit(messages, budgetBlock && budgetBlock.limite_total_eur);
  const requiredCategories = [
    ["vuelos/transporte internacional", /vuelo|avion|transporte internacional/],
    ["alojamiento", /alojamiento|hotel|hostal/],
    ["comidas", /comida|alimentacion|restaurante/],
    ["entradas/actividades", /entrada|actividad|monumento|museo/],
    ["transporte local", /transporte local|metro|autobus|bus urbano/],
    ["traslados", /traslado|aeropuerto/],
    ["margen para imprevistos", /margen|imprevisto/]
  ];
  let budgetLines = [];
  let budgetStatus = "NO SE PUEDE CONFIRMAR";
  let budgetMin = null, budgetMax = null;
  let budgetIssues = [];
  if (!budgetBlock || !Array.isArray(budgetBlock.partidas)) {
    budgetIssues.push("falta un bloque [[PRESUPUESTO]] estructurado válido");
  } else {
    const entries = budgetBlock.partidas.filter(Boolean);
    const concepts = entries.map(p => normalize(p.concepto));
    for (const [label, re] of requiredCategories) {
      if (!entries.some(p => re.test(String(p.concepto || "")))) budgetIssues.push("falta la partida " + label);
    }
    let min = 0, max = 0;
    for (const p of entries) {
      if (p.excluido === true) { budgetIssues.push("hay una partida excluida del coste total: " + String(p.concepto || "sin nombre")); continue; }
      if (p.unidad !== "total_grupo") budgetIssues.push("la partida " + String(p.concepto || "sin nombre") + " no está expresada como total del grupo");
      const lo = p.min === null ? NaN : Number(p.min);
      const hi = p.max === null ? NaN : Number(p.max);
      if (!Number.isFinite(lo) || !Number.isFinite(hi) || lo < 0 || hi < lo) {
        budgetIssues.push("falta un rango válido para " + String(p.concepto || "sin nombre"));
      } else {
        min += lo;
        max += hi;
      }
    }
    if (new Set(concepts).size !== concepts.length) budgetIssues.push("hay categorías presupuestarias duplicadas");
    budgetMin = min;
    budgetMax = max;
    if (budgetBlock.completo !== true) budgetIssues.push("el modelo ha marcado el presupuesto como incompleto");
    if (limit === null) budgetIssues.push("no se ha podido identificar el límite solicitado");
    if (budgetIssues.length === 0 && limit !== null) {
      budgetStatus = max > limit ? "NO CUMPLE" : "CUMPLE SEGÚN ESTIMACIONES NO VERIFICADAS";
    } else if (limit !== null && min > limit) {
      budgetStatus = "NO CUMPLE (el mínimo ya supera el límite)";
    }
  }

  // Elimina afirmaciones sueltas de duplicados/fuentes antiguas para evitar contradicciones.
  text = text.replace(/^\s*(?:\*\*)?(?:Aviso de itinerario|Control de duplicados del mapa|Fuentes realmente consultadas)[\s\S]*?(?=\n\s*---|\n\s*\[\[MAPA\]\]|$)/gim, "").trim();
  text += "\n\n---\n**Control de calidad de Rutea**\n";
  text += "- Ubicaciones: " + osmAnswered + " consultas de OpenStreetMap con respuesta; " + osmFound + " coincidencias aproximadas. Esto no confirma que el lugar sea visitable ni sus datos comerciales.\n";
  text += "- Wikipedia: " + wikiAnswered + " consultas con respuesta; es contexto enciclopédico secundario, no una fuente oficial.\n";
  text += "- No se han consultado fuentes oficiales de vuelos, alojamientos, restaurantes, entradas, transporte ni horarios. Esos datos quedan pendientes.\n";
  if (repeated.length) {
    text += "- **ITINERARIO NO DEFINITIVO:** posibles lugares repetidos entre días: " + repeated.join("; ") + ". Hay que corregirlos antes de usar la ruta.\n";
  } else if (dayMatches.length < 1) {
    text += "- No se han podido identificar secciones de días para comprobar repeticiones.\n";
  } else {
    text += "- No se han detectado repeticiones entre los lugares incluidos en el mapa; esto no garantiza que no haya otros duplicados en el texto.\n";
  }
  if (!mapValid) {
    text += "- **MAPA NO VALIDADO:** " + mapProblems.join("; ") + ". No se mostrará como mapa verificado.\n";
  } else {
    text += "- Mapa: JSON válido con " + mapPlaces.length + " ubicaciones y días asociados; la ubicación se ha contrastado solo de forma aproximada.\n";
  }
  text += "\n**Presupuesto para todo el grupo**\n";
  if (budgetMin !== null && budgetMax !== null) {
    text += "- Suma aritmética de las partidas estructuradas: " + budgetMin.toFixed(2) + "–" + budgetMax.toFixed(2) + " €.\n";
  }
  if (limit !== null) text += "- Límite indicado: " + limit.toFixed(2) + " €.\n";
  text += "- **Resultado: " + budgetStatus + ".**\n";
  if (budgetIssues.length) text += "- No se certifica el total porque: " + [...new Set(budgetIssues)].join("; ") + ".\n";
  text += "- Los importes son estimaciones generadas por IA, no precios comprobados en webs de proveedores.\n";
  return text;
}
async function handleRuta(request, env) {
  let body;
  try {
    body = await request.json();
  } catch (e) {
    return json({ error: "Petición no válida" }, 400);
  }

  const messages = (Array.isArray(body.messages) ? body.messages : [])
    .slice(-10)
    .map(function (m) {
      return {
        role: m.role === "assistant" ? "assistant" : "user",
        content: String(m.content || "").slice(0, 1500),
      };
    });

  if (messages.length === 0) {
    return json({ error: "Falta el mensaje" }, 400);
  }

  let usage;
  try {
    usage = await readUsage(request, env);
  } catch (e) {
    console.error("Error leyendo el uso:", e.message);
    return json({ error: "No se pudo consultar el contador de tokens. Inténtalo de nuevo." }, 503);
  }
  const inputTokens = estimateTokens(messages);
  if (!usage.unlimited && (inputTokens > usage.remaining || usage.remaining <= 0)) {
    return json({ error: "Has agotado los tokens gratuitos de este mes. Tu saldo se renovará el próximo mes.", usage: { used: usage.used, limit: usage.limit, remaining: usage.remaining, unlimited: !!usage.unlimited, plan: usage.plan, month: usage.month } }, 429);
  }

  try {
    let reply;
    try {
      // Primera opción: modelo rápido de baja latencia.
      reply = await askCloudflareModel(env, PRIMARY_MODEL, messages, usage.plan);
    } catch (primaryError) {
      console.error("Fallo IA principal rápida:", primaryError.message);
      try {
        // Segunda opción: Groq, si está configurado.
        if (!env.GROQ_API_KEY) throw new Error("Groq no está configurado");
        reply = await askGroq(env, messages, usage.plan);
      } catch (groqError) {
        console.error("Fallo Groq (respaldo):", groqError.message);
        // Tercera opción: modelos Cloudflare que ya utilizaba Rutea.
        reply = await askCloudflare(env, messages, usage.plan);
      }
    }
    // Comprobación obligatoria antes de mostrar la respuesta al usuario.
    const verification = await verifyRoutePlaces(reply, env);
    const auditInputTokens = estimateTokens([
      { content: String(reply) },
      { content: JSON.stringify(verification) },
      { content: messages.map(m => m.role + ": " + m.content).join("\\n") },
      { content: "Auditoría estricta: geografía, recintos y entradas, aperturas, horarios, desplazamientos, presupuesto completo, restaurantes, mapa JSON y segunda pasada." }
    ]);
    reply = await auditBeforeSending(env, reply, messages, usage.plan, verification);
    reply = applyDeterministicChecks(reply, verification, messages);
    const checkedPlaces = (verification.places || []).filter(p => p.status === "found" || p.status === "not_found");
    const hasMapEvidence = checkedPlaces.length > 0;

    const outputTokens = Math.max(1, Math.ceil(String(reply).length / 4));
    const updatedUsage = await writeUsage(env, usage, inputTokens + auditInputTokens + outputTokens);
    return json({
      reply: reply,
      usage: updatedUsage,
      token_estimate: { input: inputTokens + auditInputTokens, output: outputTokens },
      preflight: { completed: hasMapEvidence, place_checks: checkedPlaces.length, wikipedia_checks: (verification.places || []).filter(p => p.encyclopedia && (p.encyclopedia.title || p.encyclopedia.status === "no_match")).length, map_provider: verification.provider, scope: "ubicación aproximada y contexto enciclopédico; no verifica datos comerciales ni horarios" }
    });
  } catch (e) {
    console.error("Fallo IA:", e.message);
    return json({ error: "El servicio de IA no está disponible ahora mismo. Inténtalo de nuevo en unos minutos." }, 503);
  }
}

async function handleCompartir(request, env) {
  if (!env.RUTAS) {
    return json({ error: "Compartir no está disponible todavía." }, 503);
  }
  const len = parseInt(request.headers.get("Content-Length") || "0", 10);
  if (len > 60000) {
    return json({ error: "La ruta es demasiado grande." }, 413);
  }
  let body;
  try {
    body = await request.json();
  } catch (e) {
    return json({ error: "Petición no válida" }, 400);
  }
  const text = typeof body.text === "string" ? body.text.trim() : "";
  if (text.length < 20 || text.length > 20000) {
    return json({ error: "La ruta no es válida." }, 400);
  }
  const places = (Array.isArray(body.places) ? body.places : [])
    .slice(0, 12)
    .map(function (p) {
      const day = parseInt(p && p.dia, 10) || 1;
      return {
        lugar: String((p && p.lugar) || "").slice(0, 120),
        dia: Math.min(30, Math.max(1, day)),
      };
    })
    .filter(function (p) {
      return p.lugar;
    });
  const id = newId();
  try {
    await env.RUTAS.put(id, JSON.stringify({ text: text, places: places, created: Date.now() }), {
      expirationTtl: SHARE_TTL,
    });
  } catch (e) {
    console.error("Fallo KV:", e.message);
    return json({ error: "No se pudo guardar la ruta ahora mismo." }, 503);
  }
  return json({ id: id });
}

async function handleVerRuta(id, env) {
  if (!env.RUTAS) {
    return json({ error: "Compartir no está disponible." }, 503);
  }
  if (!/^[a-z0-9]{6,16}$/.test(id)) {
    return json({ error: "Enlace no válido" }, 400);
  }
  let raw;
  try {
    raw = await env.RUTAS.get(id);
  } catch (e) {
    return json({ error: "No se pudo leer la ruta ahora mismo." }, 503);
  }
  if (!raw) {
    return json({ error: "Esta ruta no existe o ha caducado." }, 404);
  }
  let data;
  try {
    data = JSON.parse(raw);
  } catch (e) {
    return json({ error: "La ruta está dañada." }, 500);
  }
  return json({ text: data.text, places: data.places });
}

function withCors(response) {
  const headers = new Headers(response.headers);
  headers.set("Access-Control-Allow-Origin", "*");
  headers.set("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  headers.set("Access-Control-Allow-Headers", "Content-Type, Authorization");
  headers.set("Vary", "Origin");
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers: headers,
  });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname.startsWith("/api/") && request.method === "OPTIONS") {
      return withCors(new Response(null, { status: 204 }));
    }

    if (request.method === "GET" && url.pathname === "/api/health") {
      return withCors(json({
        ok: true,
        service: "Rutea API",
        bindings: { ai: !!env.AI, kv: !!env.RUTAS },
        groqConfigured: !!env.GROQ_API_KEY
      }));
    }

    if (request.method === "GET" && url.pathname === "/api/usage") {
      return withCors(await handleUsage(request, env));
    }

    if (request.method === "POST" && url.pathname === "/api/ruta") {
      const requesterEmail = await verifiedAccountEmail(request);
      if (!requesterEmail) {
        return withCors(json({ error: "Inicia sesión para utilizar Rutea." }, 401));
      }
      const accountKey = requesterEmail.toLowerCase();
      if (requesterEmail !== OWNER_EMAIL && chatLimiter(accountKey)) {
        return withCors(json({ error: "Has llegado al límite de " + CHAT_LIMIT + " mensajes por hora en esta cuenta. Vuelve a intentarlo más tarde." }, 429));
      }
      return withCors(await handleRuta(request, env));
    }

    if (request.method === "POST" && url.pathname === "/api/compartir") {
      const requesterEmail = await verifiedAccountEmail(request);
      if (!requesterEmail) {
        return withCors(json({ error: "Inicia sesión para compartir rutas." }, 401));
      }
      if (shareLimiter(requesterEmail.toLowerCase())) {
        return withCors(json({ error: "Esta cuenta ha creado demasiados enlaces. Inténtalo más tarde." }, 429));
      }
      return withCors(await handleCompartir(request, env));
    }

    if (request.method === "GET" && url.pathname.indexOf("/api/r/") === 0) {
      return withCors(await handleVerRuta(url.pathname.slice(7), env));
    }

    return new Response(HTML, {
      headers: { "Content-Type": "text/html; charset=UTF-8" },
    });
  },
};

"use strict";
const $ = (id) => document.getElementById(id);
// Si falta el archivo de marca, se muestra el icono de respaldo.
const logo = $("logo");
function mostrarIcono() {
  logo.hidden = true;
  logo.nextElementSibling.removeAttribute("hidden");
}
logo.addEventListener("error", mostrarIcono);
if (logo.complete && !logo.naturalWidth) mostrarIcono();
const clave = "goldforge.costos.v2";
const peso = (n) =>
  (Math.round(n) < 0 ? "−" : "") + "$" + Math.abs(Math.round(n)).toLocaleString("es-CL");
const decimal = (n, d = 2) => n.toLocaleString("es-CL", { maximumFractionDigits: d });
const tiempo = (min) => Math.floor(min / 60) + " h " + String(min % 60).padStart(2, "0") + " min";

// id, etiqueta, ejemplo Circus, mínimo, paso, máximo
const grupos = {
  material: [
    ["precioRollo", "Rollo ($)", 12000],
    ["pesoRollo", "Peso del rollo (g)", 1000, 0.01, "any"],
    ["desperdicio", "Merma (%)", 10, 0, "any", 100],
    ["consumo", "Consumo medio (W)", 70, 0, "any"],
    ["tarifa", "Electricidad ($/kWh)", 188, 0, "any"],
  ],
  maquina: [
    ["mantenimiento", "Mantenimiento ($/h)", 100, 0, "any"],
    ["equipo", "Valor a amortizar ($)", 0],
    ["vida", "Vida útil (h)", 0, 0, "any"],
  ],
  insumos: [
    ["imanes", "Cantidad de imanes", 4],
    ["precioIman", "Precio por imán ($)", 125, 0, "any"],
    ["otros", "Pegamento y otros ($)", 100],
    ["manual", "Trabajo manual (min)", 15, 0, "any"],
    ["valorManual", "Mano de obra ($/h)", 4000],
    ["fallos", "Reserva por fallos ($)", 1000],
  ],
  diseno: [
    ["horasDiseno", "Diseño (h)", 0, 0, "any"],
    ["valorDiseno", "Diseño ($/h)", 0],
    ["unidades", "Unidades previstas", 1, 1],
    ["gramosPrueba", "Pruebas (g)", 0, 0, "any"],
    ["minPrueba", "Pruebas (min)", 0, 0, "any"],
    ["extraPrueba", "Extras de pruebas ($)", 300],
  ],
  venta: [
    ["precioVenta", "Precio de venta ($)", 18000],
    ["objetivo", "Margen meta (%)", 55, 0, 0.01, 99.99],
  ],
};
const ejemplo = [
  ["Cuerpo", 1, 148.59, 14, 59],
  ["Techo", 1, 59.57, 5, 29],
  ["Bandera", 1, 0.61, 0, 7],
];
const campos = Object.values(grupos).flat();
function entrada(padre, etiqueta, valor, min = 0, step = 1, max = 1e10, id = "") {
  const l = document.createElement("label"),
    i = document.createElement("input");
  l.textContent = etiqueta;
  i.type = "number";
  i.min = min;
  i.max = max;
  i.step = step;
  i.inputMode = step === 1 ? "numeric" : "decimal";
  i.required = true;
  i.value = valor;
  if (id) i.id = id;
  l.append(i);
  padre.append(l);
  return i;
}
for (const [id, lista] of Object.entries(grupos)) {
  for (const [key, label, v, min, step, max] of lista)
    entrada($(id), label, v, min, step, max, key);
}
function agregar(datos = ["Pieza", 1, 0, 0, 0]) {
  const r = document.createElement("div");
  r.className = "part";
  const l = document.createElement("label"),
    nombre = document.createElement("input");
  nombre.maxLength = 55;
  nombre.value = datos[0];
  nombre.required = true;
  l.textContent = "Pieza";
  l.append(nombre);
  r.append(l);
  entrada(r, "Cant.", datos[1], 1, 1, 100000);
  entrada(r, "Gramos", datos[2], 0, "any", 1e6);
  entrada(r, "Horas", datos[3], 0, 1, 100000);
  entrada(r, "Min", datos[4], 0, 1, 59);
  const quitar = document.createElement("button");
  quitar.type = "button";
  quitar.textContent = "×";
  quitar.className = "remove";
  quitar.setAttribute("aria-label", "Quitar pieza");
  quitar.onclick = () => {
    r.remove();
    calcular();
  };
  r.append(quitar);
  $("piezas").append(r);
  return nombre;
}
function leer() {
  const piezas = Array.from($("piezas").children, (r) =>
    Array.from(r.querySelectorAll("input"), (i, k) => (k ? i.valueAsNumber : i.value)),
  );
  const valores = Object.fromEntries(campos.map(([id]) => [id, $(id).valueAsNumber]));
  return { producto: $("producto").value, piezas, valores };
}
function cargar(datos) {
  $("producto").value = datos?.producto ?? "Circus Deckbox";
  $("piezas").replaceChildren();
  for (const p of datos?.piezas ?? ejemplo) agregar(p);
  for (const [id, , v] of campos) $(id).value = datos?.valores?.[id] ?? v;
  calcular();
}
// Los costos se mantienen sin redondeo hasta mostrarlos en CLP.
function estimar({ piezas, valores: v }) {
  let g = 0,
    min = 0,
    n = 0;
  for (const [, cant, gramos, horas, mins] of piezas) {
    n += cant;
    g += cant * gramos;
    min += cant * (horas * 60 + mins);
  }
  const h = min / 60,
    porGramo = v.precioRollo / v.pesoRollo;
  const porKwh = (v.consumo * v.tarifa) / 1000;
  const amort = v.equipo > 0 ? v.equipo / v.vida : 0;
  const material = g * porGramo,
    merma = (material * v.desperdicio) / 100;
  const pruebas =
    v.gramosPrueba * porGramo * (1 + v.desperdicio / 100) +
    (v.minPrueba / 60) * (porKwh + amort + v.mantenimiento) +
    v.extraPrueba;
  const desarrollo = pruebas + v.horasDiseno * v.valorDiseno;
  const costos = [
    ["Filamento", material],
    ["Merma", merma],
    ["Electricidad", h * porKwh],
    ["Mantenimiento", h * v.mantenimiento],
    ["Amortización", h * amort],
    ["Imanes", v.imanes * v.precioIman],
    ["Otros insumos", v.otros],
    ["Trabajo manual", (v.manual * v.valorManual) / 60],
    ["Reserva por fallos", v.fallos],
    ["Diseño por unidad", (v.horasDiseno * v.valorDiseno) / v.unidades],
    ["Pruebas por unidad", pruebas / v.unidades],
  ];
  const total = costos.reduce((a, c) => a + c[1], 0),
    ganancia = v.precioVenta - total;
  const margen = v.precioVenta ? (100 * ganancia) / v.precioVenta : null;
  const minimo = Math.ceil(total - 1e-8);
  const sugerido = Math.max(minimo, 100 * Math.ceil(total / (100 - v.objetivo) - 1e-9));
  return { n, g, min, h, costos, total, ganancia, margen, minimo, sugerido, desarrollo };
}
function linea(id, nombre, valor, total = false) {
  const r = document.createElement("div");
  r.className = "line" + (total ? " total" : "");
  const s = document.createElement("span"),
    b = document.createElement("b");
  s.textContent = nombre;
  b.textContent = valor;
  r.append(s, b);
  $(id).append(r);
}
function calcular() {
  const datos = leer(),
    v = datos.valores;
  for (const b of $("piezas").querySelectorAll("button")) b.disabled = datos.piezas.length === 1;
  $("vida").setCustomValidity(
    v.equipo > 0 && !v.vida ? "Indica la vida útil de la impresora." : "",
  );
  const res = estimar(datos);
  const invalido = !$("calc").checkValidity() || !Number.isSafeInteger(res.sugerido);
  for (const id of ["resumen", "desglose", "totales"]) $(id).hidden = invalido;
  $("error").hidden = !invalido;
  if (invalido) {
    $("estado").textContent = "Cambios sin guardar";
    $("error").textContent =
      $("vida").validationMessage ||
      "Revisa los campos marcados. Usa minutos de 0 a 59 y un margen inferior al 100 %.";
    return false;
  }
  const { n, g, min, h, costos, total, ganancia, margen, minimo, sugerido, desarrollo } = res;
  $("totales").replaceChildren();
  for (const t of [n + (n === 1 ? " pieza" : " piezas"), decimal(g) + " g", tiempo(min)]) {
    const s = document.createElement("span");
    s.textContent = t;
    $("totales").append(s);
  }
  $("ganancia").textContent = peso(ganancia);
  $("margen").textContent = margen === null ? "Sin venta" : decimal(margen, 1) + " %";
  const cumple = margen !== null && margen + 1e-9 >= v.objetivo;
  $("balance").className = "row " + (ganancia < 0 ? "bad" : cumple ? "ok" : "gold");
  $("mensaje").textContent =
    ganancia < 0
      ? "Faltan " + peso(minimo - v.precioVenta) + " para cubrir costos."
      : cumple
        ? "Alcanzas el margen elegido."
        : margen === null
          ? "Define un precio para calcular el margen."
          : "Por debajo del margen elegido.";
  $("precios").replaceChildren();
  linea("precios", "Ganancia / hora de máquina", h ? peso(ganancia / h) : "—");
  linea("precios", "Precio mínimo", peso(minimo));
  linea("precios", "Precio sugerido", peso(sugerido), true);
  const pendientes = [];
  if (!v.horasDiseno || !v.valorDiseno) pendientes.push("diseño");
  if (!v.equipo) pendientes.push("amortización");
  if (!v.manual || !v.valorManual) pendientes.push("trabajo manual");
  $("pendientes").textContent = pendientes.length
    ? "Sin costo asignado a " + pendientes.join(", ") + "."
    : "";
  $("usar").disabled = sugerido > Number($("precioVenta").max);
  $("usar").onclick = () => {
    $("precioVenta").value = sugerido;
    calcular();
  };
  $("costos").replaceChildren();
  for (const [nombre, costo] of costos) linea("costos", nombre, peso(costo));
  linea("costos", "Costo total", peso(total), true);
  $("detalle").textContent =
    "Desarrollo completo " +
    peso(desarrollo) +
    " · repartido entre " +
    v.unidades +
    " unid. Los importes se redondean al mostrarlos.";
  try {
    localStorage.setItem(clave, JSON.stringify(datos));
    $("estado").textContent = "Último cálculo guardado en este navegador";
  } catch {
    $("estado").textContent = "Guardado local no disponible";
  }
  return true;
}
$("agregar").onclick = () => {
  const i = agregar();
  calcular();
  i.select();
};
$("calc").oninput = calcular;
$("calc").onsubmit = (e) => {
  e.preventDefault();
  if (calcular()) $("resumen").scrollIntoView({ block: "center" });
};
$("calc").addEventListener(
  "invalid",
  (e) => {
    const d = e.target.closest("details");
    if (d) d.open = true;
  },
  true,
);
$("imprimir").onclick = () => {
  if (calcular()) {
    document.querySelectorAll("details").forEach((d) => (d.open = true));
    window.print();
  } else $("calc").reportValidity();
};
$("ejemplo").onclick = () => {
  if (confirm("¿Reemplazar el cálculo actual por el ejemplo Circus, incluidas sus tarifas?"))
    cargar();
};
$("nuevo").onclick = () => {
  if (
    !confirm(
      "¿Iniciar otro producto? Se reemplazará el cálculo actual y se conservarán las tarifas y el margen meta.",
    )
  )
    return;
  const { valores } = leer();
  for (const id of [
    "imanes",
    "otros",
    "manual",
    "fallos",
    "horasDiseno",
    "gramosPrueba",
    "minPrueba",
    "extraPrueba",
    "precioVenta",
  ])
    valores[id] = 0;
  valores.unidades = 1;
  cargar({ producto: "Nuevo producto", piezas: [["Pieza 1", 1, 0, 0, 0]], valores });
  $("producto").select();
};
try {
  const guardado = JSON.parse(localStorage.getItem(clave));
  cargar(guardado?.piezas?.length ? guardado : null);
} catch {
  cargar();
}

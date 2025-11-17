// 🎨 Colores para Chart.js
const CHART_COLORS = {
    red: 'rgb(239, 68, 68)',
    blue: 'rgb(59, 130, 246)',
    green: 'rgb(16, 185, 129)',
    yellow: 'rgb(251, 191, 36)',
    indigo: 'rgb(99, 102, 241)',
    purple: 'rgb(168, 85, 247)',
    pink: 'rgb(236, 72, 153)',
};

const transparentize = (color, opacity = 0.5) => {
    const alpha = 1 - opacity;
    return color.replace("rgb", "rgba").replace(")", `, ${alpha})`);
};

// --- LIMPIEZA ---
function cleanString(str) {
    if (!str) return "";
    return str
        .normalize("NFC")
        .replace(/\u00A0/g, "")
        .replace(/\uFFFD/g, "")
        .replace(/[\x00-\x1F\x7F]/g, "")
        .trim();
}

function cleanCorruptedString(text) {
    return text
        .replace(/Perúú/g, "Perú")
        .replace(/Mxico/g, "México")
        .replace(/Perifrico/g, "Periférico")
        .replace(/Mecnico/g, "Mecánico")
        .replace(/Rpido/g, "Rápido");
}

// --- PARSEO DEL CSV ---
let parsedData = [];

function parseAndCleanData(data) {
    const normalized = data.replace(/\r\n/g, "\n").replace(/\r/g, "\n");
    const lines = normalized.trim().split("\n");
    const headers = lines[0].split(";");

    const transactions = [];

    for (let i = 1; i < lines.length; i++) {
        const values = lines[i].split(";");

        if (values.length !== headers.length) continue;

        const t = {};

        headers.forEach((h, idx) => {
            let v = cleanString(cleanCorruptedString(values[idx]));

            if (["Cantidad", "Precio_Unitario", "Total_Venta"].includes(h)) {
                t[h] = parseFloat(v) || 0;
            } else if (h === "Fecha") {
                const parts = v.split("-");
                t[h] = (parts.length === 3)
                    ? new Date(parts[2], parts[1] - 1, parts[0])
                    : new Date("Invalid Date");
            } else {
                t[h] = v;
            }
        });

        transactions.push(t);
    }

    return transactions;
}

// --- MÉTRICAS ---
function aggregateMetrics(data) {
    const m = {
        totalSales: 0,
        totalTransactions: data.length,
        totalQuantity: 0,
        salesByMonth: new Map(),
        salesByProduct: new Map(),
        salesByPaymentMethod: new Map(),
        salesByCountry: new Map(),
        countries: new Set(),
    };

    data.forEach(t => {
        m.totalSales += t.Total_Venta;
        m.totalQuantity += t.Cantidad;

        m.countries.add(t.Pais);

        // Mensual
        if (t.Fecha instanceof Date && !isNaN(t.Fecha)) {
            const key = `${t.Fecha.getFullYear()}-${String(t.Fecha.getMonth() + 1).padStart(2, '0')}`;

            if (!m.salesByMonth.has(key)) {
                m.salesByMonth.set(key, { total: 0, dates: [] });
            }

            const obj = m.salesByMonth.get(key);
            obj.total += t.Total_Venta;
            obj.dates.push(t.Fecha);
        }

        // Productos
        const prod = m.salesByProduct.get(t.Nombre_Producto) || { revenue: 0, quantity: 0, name: t.Nombre_Producto };
        prod.revenue += t.Total_Venta;
        prod.quantity += t.Cantidad;
        m.salesByProduct.set(t.Nombre_Producto, prod);

        // Métodos de pago
        const method = t.Metodo_Pago || "Desconocido";
        m.salesByPaymentMethod.set(method, (m.salesByPaymentMethod.get(method) || 0) + t.Total_Venta);

        // País
        m.salesByCountry.set(t.Pais, (m.salesByCountry.get(t.Pais) || 0) + t.Total_Venta);
    });

    m.salesByMonth = Array.from(m.salesByMonth.entries())
        .map(([month, obj]) => ({ month, total: obj.total, firstDate: obj.dates[0] }))
        .sort((a, b) => new Date(a.firstDate) - new Date(b.firstDate));

    m.top5Products = Array.from(m.salesByProduct.values())
        .sort((a, b) => b.revenue - a.revenue)
        .slice(0, 5);

    return m;
}

// --- KPIs ---
function updateKPIs(m) {
    document.getElementById("totalSales").textContent =
        `$${m.totalSales.toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ",")}`;

    document.getElementById("totalTransactions").textContent =
        m.totalTransactions.toLocaleString();

    document.getElementById("totalQuantity").textContent =
        m.totalQuantity.toLocaleString();

    document.getElementById("totalCountries").textContent =
        m.countries.size;
}

// --- FILTROS ---
function initializeCountryFilter(data) {
    const select = document.getElementById("countryFilter");
    const countries = [...new Set(data.map(t => t.Pais))].sort();

    select.innerHTML = '<option value="all">Todos los Países</option>';

    countries.forEach(c => {
        const opt = document.createElement("option");
        opt.value = c;
        opt.textContent = c;
        select.appendChild(opt);
    });

    select.addEventListener("change", renderDashboard);

    document.getElementById("resetFilter").addEventListener("click", () => {
        select.value = "all";
        renderDashboard();
    });
}

// --- CHARTS ---
let globalCharts = {};

function destroyChart(id) {
    if (globalCharts[id]) {
        globalCharts[id].destroy();
    }
}

function renderMonthlySales(id, m) {
    destroyChart(id);

    const labels = m.salesByMonth.map(x => moment(x.firstDate).format("MMMM (YYYY)"));
    const sales = m.salesByMonth.map(x => x.total);
    const firstDates = m.salesByMonth.map(x => moment(x.firstDate).format("YYYY-MM-DD"));

    const ctx = document.getElementById(id).getContext("2d");

    globalCharts[id] = new Chart(ctx, {
        type: "line",
        data: {
            labels,
            datasets: [{
                label: "Ventas ($)",
                data: sales,
                borderColor: CHART_COLORS.indigo,
                backgroundColor: transparentize(CHART_COLORS.indigo, 0.7),
                tension: 0.3,
                fill: true,
                pointRadius: 5,
                pointBackgroundColor: CHART_COLORS.indigo
            }]
        },
        options: {
            responsive: true,
            plugins: {
                tooltip: {
                    callbacks: {
                        label: function (ctx) {
                            return `Ventas: $${ctx.raw.toFixed(2)} (Fecha inicial: ${firstDates[ctx.dataIndex]})`;
                        }
                    }
                }
            }
        }
    });
}

function renderTopProducts(id, m) {
    destroyChart(id);

    const labels = m.top5Products.map(p => p.name);
    const revenues = m.top5Products.map(p => p.revenue);

    const ctx = document.getElementById(id).getContext("2d");

    globalCharts[id] = new Chart(ctx, {
        type: "bar",
        data: {
            labels,
            datasets: [{
                label: "Ingreso Total ($)",
                data: revenues,
                backgroundColor: [
                    CHART_COLORS.blue,
                    CHART_COLORS.green,
                    CHART_COLORS.yellow,
                    CHART_COLORS.indigo,
                    CHART_COLORS.purple
                ]
            }]
        },
        options: {
            responsive: true,
            indexAxis: "y"
        }
    });
}

function renderPaymentMethod(id, m) {
    destroyChart(id);

    const labels = Array.from(m.salesByPaymentMethod.keys());
    const sales = Array.from(m.salesByPaymentMethod.values());
    const total = sales.reduce((a, b) => a + b, 0);

    const ctx = document.getElementById(id).getContext("2d");

    globalCharts[id] = new Chart(ctx, {
        type: "doughnut",
        data: {
            labels,
            datasets: [{
                data: sales,
                backgroundColor: [
                    CHART_COLORS.purple,
                    CHART_COLORS.pink,
                    CHART_COLORS.green,
                    CHART_COLORS.red
                ]
            }]
        },
        options: {
            responsive: true,
            plugins: {
                tooltip: {
                    callbacks: {
                        label: function (ctx) {
                            const value = ctx.raw;
                            const pct = ((value / total) * 100).toFixed(1);
                            return `${ctx.label}: $${value.toFixed(2)} (${pct}%)`;
                        }
                    }
                }
            }
        }
    });
}

function renderSalesByCountry(id, m) {
    destroyChart(id);

    const labels = Array.from(m.salesByCountry.keys());
    const values = Array.from(m.salesByCountry.values());

    const ctx = document.getElementById(id).getContext("2d");

    globalCharts[id] = new Chart(ctx, {
        type: "bar",
        data: {
            labels,
            datasets: [{
                label: "Ingresos ($)",
                data: values,
                backgroundColor: transparentize(CHART_COLORS.blue, 0.4),
                borderColor: CHART_COLORS.blue,
                borderWidth: 1
            }]
        },
        options: {
            responsive: true
        }
    });
}

// --- RENDER GENERAL ---
function renderDashboard() {
    if (parsedData.length === 0) return;

    const country = document.getElementById("countryFilter").value;
    const filtered = (country === "all")
        ? parsedData
        : parsedData.filter(t => t.Pais === country);

    const m = aggregateMetrics(filtered);

    updateKPIs(m);
    renderMonthlySales("monthlySalesChart", m);
    renderTopProducts("topProductsChart", m);
    renderPaymentMethod("paymentMethodChart", m);
    renderSalesByCountry("salesByCountryChart", m);
}

// --- INICIALIZACIÓN ---
async function init() {
    try {
        const response = await fetch("ventas.csv");

        if (!response.ok) {
            throw new Error(`Error cargando CSV: ${response.status}`);
        }

        const buffer = await response.arrayBuffer();
        const decoder = new TextDecoder("iso-8859-1");
        const csvText = decoder.decode(buffer);

        parsedData = parseAndCleanData(csvText);

        if (parsedData.length === 0) {
            throw new Error("CSV vacío o no válido");
        }

        initializeCountryFilter(parsedData);
        renderDashboard();

    } catch (err) {
        console.error("Error inicializando dashboard:", err);
        document.getElementById("kpi-section").innerHTML = `
        <div class="md:col-span-4 bg-red-100 border-l-4 border-red-500 text-red-700 p-4 rounded-lg">
            <p><strong>Error cargando datos:</strong> ${err.message}</p>
            <p>Verifica que <b>ventas.csv</b> exista, use ';' como separador y esté en ISO-8859-1.</p>
        </div>`;
    }
}

window.onload = init;




















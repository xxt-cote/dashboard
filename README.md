# TechTrends – Dashboard de Ventas

Dashboard interactivo en HTML/CSS/JavaScript (Chart.js + Tailwind) que visualiza datos
de ventas de un e-commerce a partir de un archivo CSV (`ventas.csv`).

## Características

- KPIs: ventas totales, transacciones, unidades vendidas y países atendidos.
- Gráficos: ventas mensuales, distribución por método de pago, top 5 productos y
  ventas por país.
- Filtro interactivo por país.

## Uso

Como el script carga `ventas.csv` mediante `fetch`, el navegador bloqueará la carga si
se abre `index.html` directamente como archivo local. Es necesario servirlo con un
servidor local, por ejemplo:

```bash
python -m http.server 8000
```

Y luego abrir `http://localhost:8000` en el navegador.

## Archivos

- `index.html`: estructura de la página.
- `styles.css`: estilos personalizados.
- `script.js`: carga y procesamiento del CSV, cálculo de métricas y renderizado de
  gráficos.
- `ventas.csv`: datos de ejemplo (separador `;`, codificación ISO-8859-1).

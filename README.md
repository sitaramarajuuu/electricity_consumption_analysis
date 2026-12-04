ELECTRICITY CONSUMPTION ANALYSIS - FRONTEND

Files:
- index.html: website structure
- style.css: responsive website design
- script.js: CSV upload, basic cleaning, dashboard calculations, charts, search and filters

HOW TO RUN
1. Extract the ZIP folder.
2. Keep all three files in the same folder.
3. Open index.html in Chrome or Edge.
4. Click "Upload CSV" and select electricity_consumption_messy_551_rows.csv.
5. Dashboard cards, charts, cleaning counts and records will update.

IMPORTANT
- Internet is required to load PapaParse and Chart.js from their CDN links.
- The app runs in the browser and does not save data to a database.
- It performs frontend cleaning for demonstration. It does not modify your original CSV.
- DBMS integration requires a backend/API and a database such as MySQL. This package is the HTML/CSS/JavaScript frontend only.
- Numeric totals ignore missing/invalid numeric values. Costs are recalculated as energy x tariff when both are valid.
- This is a basic cleaning preview, not a replacement for your full Python EDA pipeline.

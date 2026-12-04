const REQUIRED = ["Record_ID","Date","Hour","Household_ID","Season","Appliance","Usage_Duration_Hours","Energy_Consumption_kWh","Tariff_per_kWh_INR","Estimated_Cost_INR"];
let rawRows=[], cleanRows=[], page=0, pageSize=10, applianceChart=null, monthlyChart=null;
const $ = id => document.getElementById(id);
const num = value => { if(value===null || value===undefined || String(value).trim()==="") return null; const n=Number(String(value).trim().replace(/,/g,"")); return Number.isFinite(n)?n:null; };
const money = n => "₹"+Number(n||0).toLocaleString("en-IN",{maximumFractionDigits:2});
const fmt = n => Number(n||0).toLocaleString("en-IN",{maximumFractionDigits:2});
function normalizeText(v){return String(v??"").trim().replace(/\s+/g," ");}
function canonicalSeason(v){
  const s=normalizeText(v).toLowerCase().replace(/[-_]/g," ");
  if(s.includes("post") || s.includes("after monsoon")) return "Post-Monsoon";
  if(s.includes("winter")) return "Winter";
  if(s.includes("summer")) return "Summer";
  if(s.includes("monsoon") || s.includes("rain")) return "Monsoon";
  return normalizeText(v);
}
function canonicalAppliance(v){
  const s=normalizeText(v).toLowerCase().replace(/[_-]/g," ");
  const rules=[["air conditioner",/^(ac|air conditioner|air conditioning)$/],["water heater",/^(geyser|water heater)$/],["washing machine",/^(washing machine|washer)$/],["refrigerator",/^(fridge|refrigerator)$/],["lighting",/^(light|lighting|bulb)$/],["television",/^(tv|television)$/]];
  for(const [name,re] of rules) if(re.test(s)) return name.replace(/\b\w/g,c=>c.toUpperCase());
  return normalizeText(v).replace(/\b\w/g,c=>c.toUpperCase());
}
function parseDate(v){const s=normalizeText(v); if(!s)return ""; const d=new Date(s); return Number.isNaN(d.getTime())?"":d.toISOString().slice(0,10);}
function rowKey(r){return REQUIRED.map(k=>normalizeText(r[k])).join("|");}
function cleanData(rows){
  const seen=new Set(), unique=[];
  for(const original of rows){const key=rowKey(original);if(seen.has(key))continue;seen.add(key);unique.push({...original});}
  return unique.map(r=>{
    const out={...r};
    out.Record_ID=normalizeText(r.Record_ID);
    out.Date=parseDate(r.Date);
    out.Hour=num(r.Hour);
    if(out.Hour!==null && (!Number.isInteger(out.Hour)||out.Hour<0||out.Hour>23))out.Hour=null;
    out.Household_ID=normalizeText(r.Household_ID).toUpperCase();
    out.Season=canonicalSeason(r.Season);
    out.Appliance=canonicalAppliance(r.Appliance);
    out.Usage_Duration_Hours=num(r.Usage_Duration_Hours);
    out.Energy_Consumption_kWh=num(r.Energy_Consumption_kWh);
    out.Tariff_per_kWh_INR=num(r.Tariff_per_kWh_INR);
    out.Estimated_Cost_INR=num(r.Estimated_Cost_INR);
    if(out.Usage_Duration_Hours!==null && out.Usage_Duration_Hours<0)out.Usage_Duration_Hours=null;
    if(out.Energy_Consumption_kWh!==null && out.Energy_Consumption_kWh<0)out.Energy_Consumption_kWh=null;
    if(out.Tariff_per_kWh_INR!==null && out.Tariff_per_kWh_INR<0)out.Tariff_per_kWh_INR=null;
    if(out.Energy_Consumption_kWh!==null && out.Tariff_per_kWh_INR!==null)
      out.Estimated_Cost_INR=Number((out.Energy_Consumption_kWh*out.Tariff_per_kWh_INR).toFixed(2));
    else if(out.Estimated_Cost_INR!==null && out.Estimated_Cost_INR<0)out.Estimated_Cost_INR=null;
    return out;
  });
}
function sum(rows,key){return rows.reduce((a,r)=>a+(Number.isFinite(r[key])?r[key]:0),0);}
function groupSum(rows,key,valueKey){
  const result={}; rows.forEach(r=>{const k=r[key]||"Unknown";result[k]=(result[k]||0)+(Number.isFinite(r[valueKey])?r[valueKey]:0);});return result;
}
function render(){
  const energy=sum(cleanRows,"Energy_Consumption_kWh"), cost=sum(cleanRows,"Estimated_Cost_INR");
  $("totalEnergy").textContent=fmt(energy);$("totalCost").textContent=money(cost);
  $("totalRecords").textContent=cleanRows.length.toLocaleString("en-IN");
  $("households").textContent=new Set(cleanRows.map(r=>r.Household_ID).filter(Boolean)).size;
  const duplicateCount=rawRows.length-cleanRows.length;
  const missing=rawRows.reduce((total,r)=>total+REQUIRED.filter(k=>normalizeText(r[k])==="").length,0);
  const invalid=cleanRows.reduce((total,r)=>total+["Hour","Usage_Duration_Hours","Energy_Consumption_kWh","Tariff_per_kWh_INR"].filter(k=>r[k]===null).length,0);
  $("duplicates").textContent=duplicateCount;$("missing").textContent=missing;
  $("invalid").textContent=invalid;$("cleanRows").textContent=cleanRows.length;
  const appliance=groupSum(cleanRows,"Appliance","Energy_Consumption_kWh");
  const sorted=Object.entries(appliance).sort((a,b)=>b[1]-a[1]);
  if(sorted.length){$("insightTitle").textContent=sorted[0][0]+" uses the most electricity";
    $("insightText").textContent=`It accounts for ${fmt(sorted[0][1])} kWh in the cleaned records. Total consumption is ${fmt(energy)} kWh.`;}
  drawCharts(appliance);
  fillFilters();page=0;renderTable();
}
function drawCharts(appliance){
  const labels=Object.keys(appliance), values=Object.values(appliance);
  if(applianceChart)applianceChart.destroy();
  applianceChart=new Chart($("applianceChart"),{type:"bar",data:{labels,datasets:[{label:"Energy (kWh)",data:values,backgroundColor:"#168477",borderRadius:6,maxBarThickness:34}]},options:{indexAxis:"y",responsive:true,maintainAspectRatio:false,plugins:{legend:{display:false}},scales:{x:{beginAtZero:true,grid:{color:"#edf1f0"}},y:{grid:{display:false}}}}});
  const monthNames=["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"], monthly=Array(12).fill(0);
  cleanRows.forEach(r=>{if(r.Date && Number.isFinite(r.Energy_Consumption_kWh)){const m=Number(r.Date.slice(5,7));if(m>=1&&m<=12)monthly[m-1]+=r.Energy_Consumption_kWh;}});
  if(monthlyChart)monthlyChart.destroy();
  monthlyChart=new Chart($("monthlyChart"),{type:"bar",data:{labels:monthNames,datasets:[{label:"Energy (kWh)",data:monthly,backgroundColor:"#e6a52d",borderRadius:6,maxBarThickness:30}]},options:{responsive:true,maintainAspectRatio:false,plugins:{legend:{display:false}},scales:{y:{beginAtZero:true,grid:{color:"#edf1f0"}},x:{grid:{display:false}}}}});
}
function fillFilters(){
  const appliances=[...new Set(cleanRows.map(r=>r.Appliance).filter(Boolean))].sort();
  const seasons=[...new Set(cleanRows.map(r=>r.Season).filter(Boolean))].sort();
  $("applianceFilter").innerHTML='<option value="">All appliances</option>'+appliances.map(v=>`<option>${escapeHtml(v)}</option>`).join("");
  $("seasonFilter").innerHTML='<option value="">All seasons</option>'+seasons.map(v=>`<option>${escapeHtml(v)}</option>`).join("");
}
function escapeHtml(v){return String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
function filteredRows(){
  const q=$("searchInput").value.trim().toLowerCase(), a=$("applianceFilter").value,s=$("seasonFilter").value;
  return cleanRows.filter(r=>(!q||[r.Record_ID,r.Household_ID,r.Appliance,r.Season,r.Date].join(" ").toLowerCase().includes(q))&&(!a||r.Appliance===a)&&(!s||r.Season===s));
}
function renderTable(){
  const rows=filteredRows(), start=page*pageSize, visible=rows.slice(start,start+pageSize);
  $("tableBody").innerHTML=visible.length?visible.map(r=>`<tr><td>${escapeHtml(r.Record_ID)}</td><td>${escapeHtml(r.Date||"—")}</td><td>${escapeHtml(r.Household_ID||"—")}</td><td>${escapeHtml(r.Season||"—")}</td><td>${escapeHtml(r.Appliance||"—")}</td><td>${r.Usage_Duration_Hours===null?"—":fmt(r.Usage_Duration_Hours)}</td><td>${r.Energy_Consumption_kWh===null?"—":fmt(r.Energy_Consumption_kWh)}</td><td>${r.Estimated_Cost_INR===null?"—":money(r.Estimated_Cost_INR)}</td></tr>`).join(""):'<tr><td colspan="8" class="empty">No matching records found.</td></tr>';
  $("showingCount").textContent=`Showing ${visible.length} of ${rows.length} records`;
  $("prevPage").disabled=page===0;$("nextPage").disabled=start+pageSize>=rows.length;
}
$("csvFile").addEventListener("change",e=>{
  const file=e.target.files[0];if(!file)return;
  if(!window.Papa){alert("CSV parser could not load. Check your internet connection.");return;}
  Papa.parse(file,{header:true,skipEmptyLines:true,complete:results=>{
    const fields=results.meta.fields||[],missing=REQUIRED.filter(k=>!fields.includes(k));
    if(missing.length){alert("CSV is missing required columns: "+missing.join(", "));return;}
    rawRows=results.data;cleanRows=cleanData(rawRows);
    $("fileStatus").textContent=file.name+" · "+rawRows.length+" rows";render();
  },error:err=>alert("Could not read CSV: "+err.message)});
});
["searchInput","applianceFilter","seasonFilter"].forEach(id=>$(id).addEventListener(id==="searchInput"?"input":"change",()=>{page=0;renderTable();}));
$("prevPage").addEventListener("click",()=>{if(page>0){page--;renderTable();}});
$("nextPage").addEventListener("click",()=>{if((page+1)*pageSize<filteredRows().length){page++;renderTable();}});
$("downloadBtn").addEventListener("click",()=>{
  if(!cleanRows.length){alert("Upload a CSV file first.");return;}
  const csv=Papa.unparse(cleanRows.map(r=>{const o={...r};return o;}));
  const blob=new Blob([csv],{type:"text/csv;charset=utf-8;"}),url=URL.createObjectURL(blob),a=document.createElement("a");
  a.href=url;a.download="electricity_consumption_cleaned.csv";a.click();URL.revokeObjectURL(url);
});

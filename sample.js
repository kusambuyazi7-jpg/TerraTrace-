// Invented practice data. These are not observations from any organisation or real river.
const months = Array.from({ length: 12 }, (_, i) => String(i + 1).padStart(2, '0'));
const wave = (i, base, size) => (base + Math.sin(i / 2) * size).toFixed(2);
const quality = ['SiteID,SiteName,River,Latitude,Longitude,SampleDate,EC (mS/m),Nitrate (mg/L)'];
const flow = ['SiteID,SiteName,River,Latitude,Longitude,Date,Water level (m),Discharge (m3/s)'];
months.forEach((m, i) => {
  quality.push(`DEMO-Q1,Demo bridge site,Demo River A,-29.5000,30.2000,2025-${m}-10,${i === 3 ? '#N/A' : wave(i, 18, 3)},${i % 5 === 1 ? '<0.05' : wave(i, 1.4, 0.5)}`);
  quality.push(`DEMO-Q2,Demo weir site,Demo River B,-29.5600,30.3400,2025-${m}-12,${wave(i, 26, 4)},${wave(i, 2.1, 0.6)}`);
  flow.push(`DEMO-H1,Demo bridge gauge,Demo River A,-29.5012,30.2008,2025-${m}-${i % 4 === 2 ? '11' : '10'},${wave(i, 1.2, 0.3)},${wave(i, 4.1, 1.7)}`);
  flow.push(`DEMO-H2,Demo weir gauge,Demo River C,-29.5612,30.3406,2025-${m}-12,${wave(i, 2.2, 0.4)},${wave(i, 7, 2)}`);
});
quality.push(quality[1]);
export const SAMPLES = [['PRACTICE_water_quality.csv', 'water_quality', quality.join('\n')], ['PRACTICE_hydrology.csv', 'hydrology', flow.join('\n')]];

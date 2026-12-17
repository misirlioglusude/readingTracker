// Tırnaklı alanları, satır içi virgül ve yeni satırları destekleyen küçük CSV okuyucu/yazıcı.

export function parseCSV(txt) {
  txt = String(txt).replace(/^﻿/, '');
  const rows = [];
  let row = [], f = '', q = false;
  for (let i = 0; i < txt.length; i++) {
    const c = txt[i];
    if (q) {
      if (c === '"') { if (txt[i + 1] === '"') { f += '"'; i++; } else q = false; }
      else f += c;
    } else if (c === '"') q = true;
    else if (c === ',') { row.push(f); f = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && txt[i + 1] === '\n') i++;
      row.push(f); rows.push(row); row = []; f = '';
    } else f += c;
  }
  if (f || row.length) { row.push(f); rows.push(row); }
  return rows.filter((r) => r.length > 1 || (r[0] && r[0].trim()));
}

export function toCSV(header, rows) {
  const q = (v) => '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"';
  return [header.join(','), ...rows.map((r) => r.map(q).join(','))].join('\n');
}

/** Dosya tam mı: kapanmayan tırnak (yarım indirilmiş ya da elle bozulmuş dosya) yoksa true. */
export function csvComplete(txt) {
  let q = false;
  for (let i = 0; i < txt.length; i++) if (txt.charCodeAt(i) === 34) q = !q;   // "" kaçışı iki kez çevirir: durum değişmez
  return !q;
}

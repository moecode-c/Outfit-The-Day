import { date, money, tx } from '@otd/shared';

/** Names and notes are typed by customers: they must stay text, never become markup. */
export const esc = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** The paper that goes in the parcel, as a page the phone can print or save as a PDF. */
export function packingSlip(s: any, locale: string, l: { title: string; deliverTo: string; total: string }) {
  const a = s.address ?? {};
  const rows = s.items
    .map((i: any) => `<tr><td>${esc(tx(i.title, locale))}<br><small>${esc([tx(i.colorName, locale), i.size, i.sku && `SKU ${i.sku}`].filter(Boolean).join(' · '))}</small></td><td>×${esc(i.qty)}</td><td class="n">${esc(money(i.lineTotal, locale))}</td></tr>`)
    .join('');
  return `<!doctype html><html lang="${locale}" dir="${locale === 'ar' ? 'rtl' : 'ltr'}"><head><meta charset="utf-8"><style>
@page{margin:16mm}body{font:14px/1.6 sans-serif;color:#0a0a0a}h1{font:400 40px serif;margin:0}small{color:#525252}
header{display:flex;justify-content:space-between;align-items:flex-end;border-bottom:1px solid #0a0a0a;padding-bottom:16px;margin-bottom:24px}
table{width:100%;border-collapse:collapse;margin:28px 0}td{border-bottom:1px solid #ddd;padding:10px 0;vertical-align:top}.n{text-align:end;white-space:nowrap}
.t{display:flex;justify-content:space-between;font-weight:600;font-size:17px}</style></head><body>
<header><div><h1>OTD</h1><small>${esc(l.title)}</small></div><div class="n"><b>${esc(s.number)}</b><br><small>${esc(date(s.createdAt, locale))}</small></div></header>
<small>${esc(l.deliverTo)}</small><br><b>${esc(a.fullName)}</b><br>${esc([a.building, a.street, a.area, a.city, tx(a.governorateName, locale)].filter(Boolean).join(', '))}<br><span dir="ltr">${esc(a.phone)}</span>${a.notes ? `<br><small>${esc(a.notes)}</small>` : ''}
<table>${rows}</table><div class="t"><span>${esc(l.total)}</span><span>${esc(money(s.total, locale))}</span></div></body></html>`;
}

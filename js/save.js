// Отдать файл в папку загрузок
export function save(name, body, type = 'application/json') { const u = URL.createObjectURL(new Blob([body], { type })), a = document.createElement('a'); a.href = u; a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(u), 3e4); }
export const today = (d = new Date()) => { const z = n => String(n).padStart(2, '0'); return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`; };

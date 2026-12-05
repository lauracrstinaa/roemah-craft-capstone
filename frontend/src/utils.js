export const rupiah = (n) => 'Rp' + Number(n || 0).toLocaleString('id-ID');
export const today = () => new Date().toISOString().slice(0, 10);
export const fmtDate = (s) => (s ? String(s).slice(0, 10) : '');
export const monthStart = () => today().slice(0, 8) + '01';
export const weekStart = () => {
  const d = new Date(); const day = (d.getDay() + 6) % 7; d.setDate(d.getDate() - day);
  return d.toISOString().slice(0, 10);
};

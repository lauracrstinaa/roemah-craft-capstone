// Rumus keuangan (PRD bagian 7). Dihitung di backend memakai SQL.
async function summary(conn, from, to) {
  const [[period]] = await conn.query(
    `SELECT
       COALESCE(SUM(CASE WHEN type='income'  THEN amount ELSE 0 END),0) AS total_pemasukan,
       COALESCE(SUM(CASE WHEN type='expense' THEN amount ELSE 0 END),0) AS total_pengeluaran
     FROM finance_transactions
     WHERE deleted_at IS NULL AND transaction_date BETWEEN ? AND ?`,
    [from, to]
  );
  const [[cum]] = await conn.query(
    `SELECT COALESCE(SUM(CASE WHEN type='income' THEN amount ELSE -amount END),0) AS net
     FROM finance_transactions WHERE deleted_at IS NULL AND transaction_date <= ?`,
    [to]
  );
  const [[cap]] = await conn.query('SELECT COALESCE(SUM(amount),0) AS modal FROM capital');
  const [byCategory] = await conn.query(
    `SELECT c.id AS category_id, c.name, t.type, SUM(t.amount) AS total
     FROM finance_transactions t JOIN finance_categories c ON c.id = t.category_id
     WHERE t.deleted_at IS NULL AND t.transaction_date BETWEEN ? AND ?
     GROUP BY c.id, c.name, t.type ORDER BY total DESC`,
    [from, to]
  );
  const pemasukan = Number(period.total_pemasukan);
  const pengeluaran = Number(period.total_pengeluaran);
  return {
    from, to,
    total_pemasukan: pemasukan,
    total_pengeluaran: pengeluaran,
    estimasi_laba_rugi: pemasukan - pengeluaran,
    modal_awal: Number(cap.modal),
    saldo_dana: Number(cap.modal) + Number(cum.net),
    by_category: byCategory.map((r) => ({ ...r, total: Number(r.total) })),
  };
}

module.exports = { summary };

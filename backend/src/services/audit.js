// Catat perubahan data penting. Pass `conn` agar ikut transaksi yang sedang berjalan.
async function writeAudit(conn, { userId, entity, entityId, action, oldValue = null, newValue = null }) {
  await conn.query(
    'INSERT INTO audit_logs (user_id, entity, entity_id, action, old_value, new_value) VALUES (?,?,?,?,?,?)',
    [
      userId, entity, entityId, action,
      oldValue === null ? null : JSON.stringify(oldValue),
      newValue === null ? null : JSON.stringify(newValue),
    ]
  );
}

module.exports = { writeAudit };

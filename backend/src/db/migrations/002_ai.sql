-- 002 tabel AI dan knowledge base
CREATE TABLE IF NOT EXISTS ai_conversations (
  id                BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  channel           ENUM('telegram','whatsapp','web') NOT NULL,
  customer_ref      CHAR(64) NULL,
  message           TEXT NOT NULL,
  intent            VARCHAR(40) NULL,
  intent_confidence DECIMAL(5,4) NULL,
  sentiment         ENUM('positif','negatif') NULL,
  response          TEXT NULL,
  latency_ms        INT UNSIGNED NULL,
  status            ENUM('success','fallback','error') NOT NULL DEFAULT 'success',
  created_at        DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_conv_created (created_at),
  INDEX idx_conv_intent (intent)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS complaints (
  id              INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  conversation_id BIGINT UNSIGNED NOT NULL UNIQUE,
  status          ENUM('baru','diproses','selesai') NOT NULL DEFAULT 'baru',
  owner_note      TEXT NULL,
  handled_by      INT UNSIGNED NULL,
  resolved_at     DATETIME NULL,
  created_at      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_complaint_conv FOREIGN KEY (conversation_id) REFERENCES ai_conversations(id) ON DELETE CASCADE,
  CONSTRAINT fk_complaint_user FOREIGN KEY (handled_by)      REFERENCES users(id) ON DELETE SET NULL,
  INDEX idx_complaint_status (status)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS kb_documents (
  id          INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  title       VARCHAR(150) NOT NULL,
  content     TEXT NOT NULL,
  approved    TINYINT(1) NOT NULL DEFAULT 0,
  approved_by INT UNSIGNED NULL,
  updated_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_kb_user FOREIGN KEY (approved_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB;

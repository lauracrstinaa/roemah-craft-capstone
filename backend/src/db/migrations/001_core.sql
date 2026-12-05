-- 001 core tables (ERD bagian 7)
CREATE TABLE IF NOT EXISTS users (
  id            INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name          VARCHAR(100) NOT NULL,
  username      VARCHAR(50)  NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  role          ENUM('owner','admin') NOT NULL DEFAULT 'admin',
  is_active     TINYINT(1) NOT NULL DEFAULT 1,
  created_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS items (
  id                INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  sku               VARCHAR(30)  NOT NULL UNIQUE,
  product           VARCHAR(100) NOT NULL,
  variant           VARCHAR(100) NULL,
  item_group        ENUM('Buket','Bloombox','Bunga Satuan','Jasa Dekorasi','Sewa Perlengkapan Acara','Bahan Pendukung') NOT NULL,
  unit              ENUM('pcs','tangkai','lembar','pak','ikat','meter','paket') NOT NULL,
  track_inventory   TINYINT(1) NOT NULL DEFAULT 1,
  opening_stock     INT NOT NULL DEFAULT 0,
  current_stock     INT NOT NULL DEFAULT 0,
  minimum_stock     INT NOT NULL DEFAULT 0,
  sell_price_pos    BIGINT UNSIGNED NULL,
  sell_price_online BIGINT UNSIGNED NULL,
  status            ENUM('active','inactive') NOT NULL DEFAULT 'active',
  created_at        DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at        DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT chk_items_stock   CHECK (current_stock >= 0),
  CONSTRAINT chk_items_minimum CHECK (minimum_stock >= 0),
  INDEX idx_items_product (product),
  INDEX idx_items_group_status (item_group, status)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS inventory_movements (
  id            BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  item_id       INT UNSIGNED NOT NULL,
  movement_date DATE NOT NULL,
  movement_type ENUM('in','out','adjustment') NOT NULL,
  source        ENUM('Stok Awal','Pembelian Supplier','Pemakaian Produksi','Penjualan','Susut/Rusak','Stok Opname') NOT NULL,
  quantity      INT NOT NULL,
  stock_before  INT NOT NULL,
  stock_after   INT NOT NULL,
  notes         VARCHAR(255) NULL,
  reference_id  VARCHAR(50)  NULL,
  created_by    INT UNSIGNED NOT NULL,
  created_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT chk_mov_qty_nonzero CHECK (quantity <> 0),
  CONSTRAINT chk_mov_after       CHECK (stock_after >= 0),
  CONSTRAINT chk_mov_math        CHECK (stock_after = stock_before + quantity),
  CONSTRAINT fk_mov_item FOREIGN KEY (item_id)    REFERENCES items(id) ON DELETE RESTRICT,
  CONSTRAINT fk_mov_user FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE RESTRICT,
  INDEX idx_mov_item_date (item_id, movement_date)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS finance_categories (
  id        INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name      VARCHAR(60) NOT NULL,
  type      ENUM('income','expense') NOT NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  UNIQUE KEY uq_category_name_type (name, type)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS capital (
  id           INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  amount       BIGINT UNSIGNED NOT NULL,
  capital_date DATE NOT NULL,
  notes        VARCHAR(255) NULL,
  created_by   INT UNSIGNED NOT NULL,
  created_at   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT chk_capital_amount CHECK (amount > 0),
  CONSTRAINT fk_capital_user FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE RESTRICT
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS finance_transactions (
  id               BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  transaction_date DATE NOT NULL,
  type             ENUM('income','expense') NOT NULL,
  category_id      INT UNSIGNED NOT NULL,
  amount           BIGINT UNSIGNED NOT NULL,
  description      VARCHAR(255) NULL,
  payment_method   ENUM('Cash','Transfer Bank','QRIS','E-Wallet') NULL,
  reference_id     VARCHAR(50) NULL,
  created_by       INT UNSIGNED NOT NULL,
  created_at       DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at       DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  deleted_at       DATETIME NULL,
  CONSTRAINT chk_fin_amount CHECK (amount > 0),
  CONSTRAINT fk_fin_category FOREIGN KEY (category_id) REFERENCES finance_categories(id) ON DELETE RESTRICT,
  CONSTRAINT fk_fin_user     FOREIGN KEY (created_by)  REFERENCES users(id) ON DELETE RESTRICT,
  INDEX idx_fin_date_type (transaction_date, type),
  INDEX idx_fin_category (category_id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS audit_logs (
  id         BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id    INT UNSIGNED NOT NULL,
  entity     VARCHAR(50) NOT NULL,
  entity_id  BIGINT UNSIGNED NOT NULL,
  action     ENUM('create','update','delete') NOT NULL,
  old_value  JSON NULL,
  new_value  JSON NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_audit_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE RESTRICT,
  INDEX idx_audit_entity (entity, entity_id)
) ENGINE=InnoDB;

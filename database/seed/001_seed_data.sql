-- =====================================================================
-- Seed Data
-- All seeded user passwords are: Password123!
-- Hash below was generated with bcrypt (10 rounds).
-- =====================================================================

-- ---------------------------------------------------------------------
-- Stores (Delhi NCR area, spread out so distance actually differentiates)
-- ---------------------------------------------------------------------
INSERT INTO stores (name, address, latitude, longitude) VALUES
    ('Connaught Place Store',  'Connaught Place, New Delhi, DL 110001',  28.6315, 77.2167),
    ('Gurugram Cyber Hub Store','Cyber Hub, DLF Phase 2, Gurugram, HR 122002', 28.4950, 77.0890),
    ('Noida Sector 18 Store',  'Sector 18, Noida, UP 201301',            28.5708, 77.3260)
ON CONFLICT DO NOTHING;

-- ---------------------------------------------------------------------
-- Users
-- password_hash corresponds to plaintext: Password123!
-- ---------------------------------------------------------------------
INSERT INTO users (name, email, password_hash, role, store_id) VALUES
    ('Ada Admin',      'admin@example.com',        '$2b$10$bnLQwWQYivdqSxPrsE1MNe3Tzfn7M301atq1imlzk4fd6xPaDbmZq', 'admin', NULL),
    ('Manoj Manager',  'manager.cp@example.com',   '$2b$10$bnLQwWQYivdqSxPrsE1MNe3Tzfn7M301atq1imlzk4fd6xPaDbmZq', 'store_manager', 1),
    ('Gita Gupta',     'manager.ggn@example.com',  '$2b$10$bnLQwWQYivdqSxPrsE1MNe3Tzfn7M301atq1imlzk4fd6xPaDbmZq', 'store_manager', 2),
    ('Naveen Noida',   'manager.noida@example.com','$2b$10$bnLQwWQYivdqSxPrsE1MNe3Tzfn7M301atq1imlzk4fd6xPaDbmZq', 'store_manager', 3),
    ('Cara Customer',  'customer@example.com',     '$2b$10$bnLQwWQYivdqSxPrsE1MNe3Tzfn7M301atq1imlzk4fd6xPaDbmZq', 'customer', NULL)
ON CONFLICT DO NOTHING;

-- ---------------------------------------------------------------------
-- Products
-- ---------------------------------------------------------------------
INSERT INTO products (name, description, sku, price, image_url) VALUES
    ('Wireless Mechanical Keyboard', 'Hot-swappable mechanical keyboard with wireless connectivity.', 'SKU-KEYB-001', 4999.00, 'https://picsum.photos/seed/keyboard/400/300'),
    ('Noise-Cancelling Headphones',  'Over-ear headphones with active noise cancellation.',          'SKU-HEAD-002', 8999.00, 'https://picsum.photos/seed/headphones/400/300'),
    ('4K Ultra-Wide Monitor',        '34-inch curved 4K monitor for productivity and gaming.',        'SKU-MON-003',  32999.00, 'https://picsum.photos/seed/monitor/400/300'),
    ('Ergonomic Office Chair',      'Adjustable lumbar-support office chair.',                        'SKU-CHAIR-004',14999.00, 'https://picsum.photos/seed/chair/400/300'),
    ('USB-C Docking Station',       '10-in-1 USB-C hub with HDMI, Ethernet, and PD charging.',        'SKU-DOCK-005', 3499.00, 'https://picsum.photos/seed/dock/400/300')
ON CONFLICT DO NOTHING;

-- ---------------------------------------------------------------------
-- Inventory — intentionally uneven across stores to exercise
-- nearest-store allocation and low-stock / oversell test scenarios.
-- ---------------------------------------------------------------------

-- Product 1: Wireless Mechanical Keyboard
INSERT INTO inventory (store_id, product_id, quantity, reserved_quantity) VALUES
    (1, 1, 25, 0),  -- Connaught Place: plenty
    (2, 1, 3,  0),  -- Gurugram: low stock
    (3, 1, 0,  0)   -- Noida: out of stock
ON CONFLICT (store_id, product_id) DO NOTHING;

-- Product 2: Noise-Cancelling Headphones
INSERT INTO inventory (store_id, product_id, quantity, reserved_quantity) VALUES
    (1, 2, 0,  0),
    (2, 2, 12, 0),
    (3, 2, 8,  0)
ON CONFLICT (store_id, product_id) DO NOTHING;

-- Product 3: 4K Ultra-Wide Monitor
INSERT INTO inventory (store_id, product_id, quantity, reserved_quantity) VALUES
    (1, 3, 5,  0),
    (2, 3, 0,  0),
    (3, 3, 2,  0)
ON CONFLICT (store_id, product_id) DO NOTHING;

-- Product 4: Ergonomic Office Chair
INSERT INTO inventory (store_id, product_id, quantity, reserved_quantity) VALUES
    (1, 4, 10, 0),
    (2, 4, 10, 0),
    (3, 4, 10, 0)
ON CONFLICT (store_id, product_id) DO NOTHING;

-- Product 5: USB-C Docking Station — deliberately scarce, good for the
-- concurrency / oversell test (10 units total at store 1 only).
INSERT INTO inventory (store_id, product_id, quantity, reserved_quantity) VALUES
    (1, 5, 10, 0),
    (2, 5, 0,  0),
    (3, 5, 0,  0)
ON CONFLICT (store_id, product_id) DO NOTHING;

INSERT INTO units (unit_number, specifications, status) VALUES
('PC-01', 'Ryzen 5, 16GB RAM, GTX 1650, 144Hz monitor', 'Available'),
('PC-02', 'Core i5, 16GB RAM, RTX 3050, 144Hz monitor', 'Available'),
('PC-03', 'Core i3, 8GB RAM, integrated graphics', 'Maintenance');

INSERT INTO customers (full_name, contact_number, email, account_number) VALUES
('Juan Dela Cruz', '09171234567', 'juan@example.com', 'C-0001'),
('Maria Santos', '09181234567', 'maria@example.com', 'C-0002');

INSERT INTO rates (name, hourly_rate) VALUES ('Regular', 30.00);
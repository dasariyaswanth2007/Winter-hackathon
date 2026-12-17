-- Blanket Run PostgreSQL Schema (RDS / Local PostgreSQL / Flyway V1)
-- Enforces positive stock invariants and relational integrity

CREATE TABLE users (
    id VARCHAR(64) PRIMARY KEY,
    name VARCHAR(150) NOT NULL,
    email VARCHAR(180) NOT NULL UNIQUE,
    role VARCHAR(40) NOT NULL CHECK (role IN ('ADMIN', 'CENTRE_STAFF', 'SHELTER_COORDINATOR', 'VOLUNTEER')),
    status VARCHAR(30) NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'PENDING', 'SUSPENDED')),
    organisation_id VARCHAR(64),
    cognito_sub VARCHAR(128) UNIQUE,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

CREATE TABLE organisations (
    id VARCHAR(64) PRIMARY KEY,
    name VARCHAR(200) NOT NULL,
    type VARCHAR(40) NOT NULL CHECK (type IN ('COLLECTION_CENTRE', 'SHELTER')),
    address VARCHAR(300) NOT NULL,
    public_area_label VARCHAR(120) NOT NULL,
    city VARCHAR(100) NOT NULL,
    latitude DOUBLE PRECISION NOT NULL,
    longitude DOUBLE PRECISION NOT NULL,
    contact_name VARCHAR(150) NOT NULL,
    contact_email VARCHAR(180) NOT NULL,
    contact_phone VARCHAR(50),
    capacity_or_stock_target INTEGER NOT NULL DEFAULT 100 CHECK (capacity_or_stock_target >= 0),
    current_shelter_stock INTEGER DEFAULT 0 CHECK (current_shelter_stock >= 0),
    verified_beneficiaries_assisted INTEGER DEFAULT 0 CHECK (verified_beneficiaries_assisted >= 0),
    is_private_address BOOLEAN NOT NULL DEFAULT FALSE,
    approval_status VARCHAR(30) NOT NULL DEFAULT 'PENDING' CHECK (approval_status IN ('APPROVED', 'PENDING', 'REJECTED')),
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

CREATE TABLE donations (
    id VARCHAR(64) PRIMARY KEY,
    batch_code VARCHAR(64) NOT NULL UNIQUE,
    item_type VARCHAR(40) NOT NULL CHECK (item_type IN ('BLANKET', 'JACKET', 'SWEATER', 'WINTER_CLOTHING', 'THERMAL_KIT')),
    condition VARCHAR(30) NOT NULL CHECK (condition IN ('NEW', 'GOOD', 'FAIR', 'DAMAGED')),
    size_spec VARCHAR(80),
    quantity_received INTEGER NOT NULL CHECK (quantity_received > 0),
    quantity_available INTEGER NOT NULL CHECK (quantity_available >= 0),
    quantity_allocated INTEGER NOT NULL DEFAULT 0 CHECK (quantity_allocated >= 0),
    quantity_dispatched INTEGER NOT NULL DEFAULT 0 CHECK (quantity_dispatched >= 0),
    quantity_delivered INTEGER NOT NULL DEFAULT 0 CHECK (quantity_delivered >= 0),
    centre_id VARCHAR(64) NOT NULL REFERENCES organisations(id),
    received_date DATE NOT NULL,
    s3_photo_key VARCHAR(300),
    qr_code_value VARCHAR(180) NOT NULL UNIQUE,
    inspection_outcome VARCHAR(50),
    notes TEXT,
    created_by VARCHAR(64) NOT NULL REFERENCES users(id),
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_donation_balance CHECK (
        quantity_received = quantity_available + quantity_allocated + quantity_dispatched + quantity_delivered
    )
);

CREATE TABLE shelter_requests (
    id VARCHAR(64) PRIMARY KEY,
    shelter_id VARCHAR(64) NOT NULL REFERENCES organisations(id),
    item_type VARCHAR(40) NOT NULL CHECK (item_type IN ('BLANKET', 'JACKET', 'SWEATER', 'WINTER_CLOTHING', 'THERMAL_KIT')),
    quantity_requested INTEGER NOT NULL CHECK (quantity_requested > 0),
    quantity_allocated INTEGER NOT NULL DEFAULT 0 CHECK (quantity_allocated >= 0),
    quantity_dispatched INTEGER NOT NULL DEFAULT 0 CHECK (quantity_dispatched >= 0),
    quantity_received INTEGER NOT NULL DEFAULT 0 CHECK (quantity_received >= 0),
    priority VARCHAR(30) NOT NULL CHECK (priority IN ('LOW', 'MEDIUM', 'HIGH', 'CRITICAL')),
    required_by_date DATE NOT NULL,
    status VARCHAR(40) NOT NULL CHECK (status IN ('OPEN', 'PARTIALLY_ALLOCATED', 'ALLOCATED', 'IN_TRANSIT', 'FULFILLED', 'CANCELLED')),
    notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

CREATE TABLE allocations (
    id VARCHAR(64) PRIMARY KEY,
    request_id VARCHAR(64) NOT NULL REFERENCES shelter_requests(id),
    donation_id VARCHAR(64) NOT NULL REFERENCES donations(id),
    quantity_allocated INTEGER NOT NULL CHECK (quantity_allocated > 0),
    status VARCHAR(30) NOT NULL CHECK (status IN ('ACTIVE', 'DISPATCHED', 'COMPLETED', 'CANCELLED')),
    reason TEXT,
    allocated_by VARCHAR(64) NOT NULL REFERENCES users(id),
    allocated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

CREATE TABLE tasks (
    id VARCHAR(64) PRIMARY KEY,
    task_code VARCHAR(64) NOT NULL UNIQUE,
    allocation_id VARCHAR(64) NOT NULL UNIQUE REFERENCES allocations(id),
    pickup_location VARCHAR(250) NOT NULL,
    destination VARCHAR(250) NOT NULL,
    volunteer_id VARCHAR(64) REFERENCES users(id),
    status VARCHAR(40) NOT NULL CHECK (status IN ('AVAILABLE', 'CLAIMED', 'PICKED_UP', 'IN_TRANSIT', 'DELIVERED', 'RECEIPT_CONFIRMED')),
    qr_code_value VARCHAR(180) NOT NULL UNIQUE,
    pickup_proof_key VARCHAR(300),
    delivery_proof_key VARCHAR(300),
    claimed_at TIMESTAMP WITH TIME ZONE,
    picked_up_at TIMESTAMP WITH TIME ZONE,
    delivered_at TIMESTAMP WITH TIME ZONE,
    confirmed_at TIMESTAMP WITH TIME ZONE,
    version BIGINT NOT NULL DEFAULT 1,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

CREATE TABLE stock_movements (
    id VARCHAR(64) PRIMARY KEY,
    donation_id VARCHAR(64) NOT NULL REFERENCES donations(id),
    movement_type VARCHAR(40) NOT NULL,
    quantity_delta INTEGER NOT NULL,
    balance_after INTEGER NOT NULL CHECK (balance_after >= 0),
    reference_id VARCHAR(64) NOT NULL,
    actor_id VARCHAR(64) NOT NULL REFERENCES users(id),
    note TEXT,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

CREATE TABLE audit_logs (
    id VARCHAR(64) PRIMARY KEY,
    actor_id VARCHAR(64) NOT NULL,
    actor_role VARCHAR(40) NOT NULL,
    action VARCHAR(80) NOT NULL,
    entity_type VARCHAR(60) NOT NULL,
    entity_id VARCHAR(64) NOT NULL,
    details TEXT,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

CREATE TABLE notifications (
    id VARCHAR(64) PRIMARY KEY,
    recipient_role VARCHAR(40) NOT NULL,
    recipient_user_id VARCHAR(64),
    type VARCHAR(50) NOT NULL,
    title VARCHAR(200) NOT NULL,
    message TEXT NOT NULL,
    delivery_state VARCHAR(40) NOT NULL,
    is_read BOOLEAN NOT NULL DEFAULT FALSE,
    reference_id VARCHAR(64),
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

CREATE TABLE qr_handover_records (
    id VARCHAR(64) PRIMARY KEY,
    qr_code_value VARCHAR(180) NOT NULL,
    donation_id VARCHAR(64) NOT NULL REFERENCES donations(id),
    task_id VARCHAR(64) REFERENCES tasks(id),
    stage VARCHAR(40) NOT NULL,
    scanned_by_id VARCHAR(64) NOT NULL REFERENCES users(id),
    notes TEXT,
    scanned_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

CREATE TABLE volunteer_availability (
    user_id VARCHAR(64) PRIMARY KEY REFERENCES users(id),
    is_available BOOLEAN NOT NULL DEFAULT TRUE,
    preferred_areas TEXT,
    active_task_count INTEGER NOT NULL DEFAULT 0 CHECK (active_task_count >= 0),
    completed_deliveries INTEGER NOT NULL DEFAULT 0 CHECK (completed_deliveries >= 0),
    vehicle_type VARCHAR(20) NOT NULL DEFAULT 'CAR'
);

CREATE INDEX idx_donations_item_avail ON donations(item_type, quantity_available);
CREATE INDEX idx_requests_status_priority ON shelter_requests(status, priority);
CREATE INDEX idx_tasks_status ON tasks(status);
CREATE INDEX idx_stock_movements_donation ON stock_movements(donation_id);


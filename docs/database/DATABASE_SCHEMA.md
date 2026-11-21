# Nagarik360 – Database Schema & Entity Design

## 1. Primary Tables

### `visitor_register` (14-Column Official Digital Ledger)
- `id` (UUID, Primary Key)
- `sn` (INTEGER, S.N.)
- `arrival_date_bs` (VARCHAR(32), e.g., २०८१।०५।२८)
- `arrival_time` (VARCHAR(32), e.g., 1:10 pm)
- `departure_time` (VARCHAR(32), e.g., 2:40 pm)
- `visitor_name` (VARCHAR(255), Citizen Full Name)
- `address` (VARCHAR(255), Citizen Address)
- `mobile_number` (VARCHAR(32), Phone Number)
- `vehicle_used` (VARCHAR(128), Vehicle Number or Mode)
- `work_description` (TEXT, Work Purpose / Statement)
- `concerned_department` (VARCHAR(255), Police Section)
- `concerned_officer` (VARCHAR(255), Officer Assigned)
- `work_status` (VARCHAR(64), काम भएको / काम नभएको / प्रक्रियामा)
- `delay_reason` (TEXT, Cause for Delay / Pending)
- `follow_up_date_bs` (VARCHAR(32), Scheduled Follow-up Date)
- `follow_up_progress` (TEXT, Follow-up Actions & Resolution)
- `remarks` (TEXT, Official Remarks)
- `embedding` (vector(384), Multilingual Semantic Vector)
- `created_at`, `updated_at` (TIMESTAMPTZ)

### `departments` (Police Branches)
- `id` (UUID, Primary Key)
- `code` (VARCHAR(32), Unique Code e.g. ADMIN, ACCOUNTS, CRIME_INVESTIGATION)
- `name_en`, `name_ne` (Section Names)
- `description_ne` (Department Mission)
- `head_officer_id` (UUID, References users.id)
- `is_active` (BOOLEAN)

### `users` (Officers & Personnel)
- `id` (UUID, Primary Key)
- `username` (VARCHAR(128), Unique)
- `badge_number` (VARCHAR(64), Police Badge Number)
- `password_hash` (Argon2id Hashed)
- `full_name_en`, `full_name_ne`
- `rank_designation` (Police Rank)
- `phone_number` (VARCHAR(32))
- `role` (user_role enum)
- `department_id` (UUID, References departments.id)

### `requests` (Formal Case Applications)
- `id` (UUID, Primary Key)
- `case_id` (VARCHAR(64), Unique ID e.g. POL-2081-1001)
- `citizen_name`, `citizen_phone`
- `title`, `description`, `category`, `priority`, `status`
- `department_id`, `assigned_officer_id`
- `registration_date_bs`, `expected_completion_date`

### `audit_logs` (Cryptographic Append-Only Audit Trail)
- `id` (UUID, Primary Key)
- `user_id`, `username`, `user_role`
- `action`, `entity_type`, `entity_id`
- `details` (JSONB)
- `ip_address`, `workstation_name`
- `created_at` (TIMESTAMPTZ)

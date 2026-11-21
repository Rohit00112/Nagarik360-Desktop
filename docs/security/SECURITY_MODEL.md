# Nagarik360 – Security & Role-Based Access Control (RBAC)

## 1. User Roles

1. **Super Admin (प्रमुख प्रशासकीय अधिकृत)**: Complete administrative control, manages departments, user accounts, system configuration, and audit logs.
2. **Reception Staff (नागरिक सहायता कक्ष)**: Registers visitors in the 14-column ledger, records arrivals and departures, prints registration slips, and reviews real-time AI suggestions.
3. **Department Head (शाखा प्रमुख)**: Oversees department cases, assigns complaints to investigating officers, reviews delayed requests, and monitors branch resolution efficiency.
4. **Department Officer (अनुसन्धान अधिकृत)**: Updates case milestones, logs delay justifications, records citizen follow-ups, and submits cases for closure.
5. **Auditor (निरीक्षण तथा लेखापरीक्षक)**: Read-only access to immutable cryptographic audit logs and administrative reports.

## 2. Desktop Security Principles

- **Zero Direct Database Exposure**: The desktop client never connects directly to the PostgreSQL database or stores credentials. All transactions route through authenticated REST APIs.
- **Air-Gapped & LAN-First Deployment**: The system operates completely within the police department's internal local area network without requiring third-party cloud services.
- **Privacy-Preserving AI**: Vector embeddings and semantic searches execute on-premise without sending sensitive citizen data to external LLMs.
- **Append-Only Audit Logs**: Every creation, checkout, role switch, and case update is recorded with actor ID, workstation hostname, timestamp, and metadata.

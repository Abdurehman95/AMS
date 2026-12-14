# Asset-ERP — Requirements Specification

> **Document purpose:** Consolidate the requirements for the Integrated Fixed Asset and Workshop Management System into an organized, implementation-oriented Markdown reference.
>
> **Primary source:** Project Software Requirements Specification (SRS), especially the project scope, actors, development tools, Functional Requirements (FR-1–FR-30), and Non-Functional Requirements (NF-REQ-1–NF-REQ-12).
>
> **Evidence rule:** Requirements explicitly stated in the SRS are identified as such. Business rules below are expressed as rules directly supported by, or necessary to implement, those requirements; items that require stakeholder confirmation are marked **Open / To Confirm**. This document does not treat assumptions as approved requirements.

---

## 1. System Overview

The Integrated Fixed Asset and Workshop Management System (Asset-ERP) is a centralized, role-based system for managing organizational fixed assets throughout their lifecycle: receiving and qualification, registration, classification, assignment, transfer, condition tracking, maintenance, disposal, reporting, and audit review.

The system is intended to replace fragmented paper records, spreadsheets, and disconnected documentation methods with a shared source of asset information. It must preserve relevant lifecycle history rather than treating an asset as a record that can simply be overwritten or deleted.

### 1.1 Project Scope

**In scope**
- Receiving and recording purchased or donated items.
- Verifying received items and determining whether they qualify as fixed assets.
- Fixed asset registration, categorization, and supporting documentation.
- Department and custodian assignment.
- Asset viewing, search, filtering, transfer requests, approvals, and transfer processing.
- Asset condition tracking.
- Asset-related maintenance requests, technician assignment, inspection, diagnosis, repair, parts/materials usage, cost recording, and maintenance history.
- Disposal requests, approval, completion recording, and asset status updates.
- Reports, audit review, and audit logs.
- Role-based access control and supporting document management.

**Out of scope according to the SRS**
- A complete accounting ERP.
- A procurement ERP.
- Payroll.
- A full standalone Workshop Management System.
- Automated depreciation accounting, RFID/IoT tracking, external financial-system integration, and large-scale predictive maintenance as core MVP requirements. These may be considered future enhancements.

**Scope clarification:** Maintenance is limited to maintenance associated with organizational assets. The project does not include outsourced maintenance workflows; the SRS describes internal Workshop/Maintenance Officer (Technician) activities.

---

## 2. Functional Requirements

The following requirements retain the SRS identifiers and meaning. They are grouped by business capability for easier implementation and traceability.

### 2.1 Authentication, Users, and Access Control

| ID | Functional requirement |
|---|---|
| FR-1 | The system shall provide secure user authentication and logout functionality. |
| FR-2 | The system shall support role-based access control for System Administrators, Store Officers, Asset Officers, Department Custodians, Workshop Technicians, Authorized Managers, and Auditors. |
| FR-3 | The system shall allow System Administrators to create, manage, and assign roles to user accounts. |

### 2.2 Receiving, Qualification, and Asset Registration

| ID | Functional requirement |
|---|---|
| FR-4 | The system shall allow Store Officers to record received assets from purchases and donations. |
| FR-5 | The system shall allow Store Officers to verify received items and identify whether they qualify as fixed assets. |
| FR-6 | The system shall allow Asset Officers to register qualified assets with details such as asset name, tag number, category, purchase date, cost, and condition. |
| FR-7 | The system shall prevent duplicate asset tag numbers during asset registration. |
| FR-8 | The system shall allow Asset Officers to categorize and maintain asset records. |
| FR-30 | The system shall allow authorized users to upload and manage supporting documents related to asset registration, maintenance, transfer, and disposal. |

### 2.3 Assignment, Asset Visibility, and Transfer

| ID | Functional requirement |
|---|---|
| FR-9 | The system shall allow Asset Officers to assign registered assets to departments and custodians. |
| FR-10 | The system shall allow Department Custodians to view and confirm their assigned assets. |
| FR-11 | The system shall allow authorized users to view asset details, locations, assignments, and current conditions. |
| FR-12 | The system shall allow Department Custodians to submit asset transfer requests. |
| FR-13 | The system shall allow Authorized Managers to review, approve, or reject asset transfer requests. |
| FR-14 | The system shall allow Asset Officers to process approved asset transfers and update assignment and location records. |
| FR-29 | The system shall allow authorized users to search and filter asset records using asset tag, name, category, department, location, and status. |

### 2.4 Maintenance Management

| ID | Functional requirement |
|---|---|
| FR-15 | The system shall allow Department Custodians to report damaged or malfunctioning assets. |
| FR-16 | The system shall allow Asset Officers to review maintenance requests and assign them to Workshop Technicians. |
| FR-17 | The system shall allow Workshop Technicians to inspect assets and record fault diagnoses. |
| FR-18 | The system shall allow Authorized Managers to review and approve major maintenance activities when approval is required. |
| FR-19 | The system shall allow Workshop Technicians to record repair activities, spare parts, materials used, and maintenance costs. |
| FR-20 | The system shall allow Workshop Technicians to update maintenance requests as they progress and mark completed maintenance work. |
| FR-21 | The system shall maintain maintenance histories for each asset. |
| FR-22 | The system shall allow authorized users to update and track asset conditions throughout their lifecycle. |

### 2.5 Disposal Management

| ID | Functional requirement |
|---|---|
| FR-23 | The system shall allow Asset Officers to initiate asset disposal requests for damaged, obsolete, or unusable assets. |
| FR-24 | The system shall allow Authorized Managers to review, approve, or reject asset disposal requests. |
| FR-25 | The system shall allow Asset Officers to record completed asset disposals and update the asset status. |

### 2.6 Reporting and Auditability

| ID | Functional requirement |
|---|---|
| FR-26 | The system shall generate reports on asset registration, allocation, transfers, conditions, maintenance, and disposal. |
| FR-27 | The system shall allow Auditors and Management to review asset records, maintenance histories, and relevant reports. |
| FR-28 | The system shall maintain audit logs of important user activities, including asset registration, assignment, transfer, maintenance, and disposal. |

---

## 3. Non-Functional Requirements

The following table preserves the SRS identifiers, descriptions, sources, and priorities.

| ID | Quality attribute | Requirement | Source in SRS | Priority |
|---|---|---|---|---|
| NF-REQ-1 | Usability | The system shall provide an intuitive and user-friendly interface that allows users to perform tasks easily with minimal technical knowledge. | Stakeholder | High |
| NF-REQ-2 | Security | The system shall provide secure authentication, role-based access control, and HTTPS/TLS encryption to protect sensitive information. | Developer | High |
| NF-REQ-3 | Performance | The system shall load commonly accessed pages within 3 seconds under normal operating conditions. | Developer | High |
| NF-REQ-4 | Availability | The system shall remain available during normal organizational working hours, with minimal service interruptions. | Stakeholder | High |
| NF-REQ-5 | Reliability | The system shall recover gracefully from unexpected errors or temporary network interruptions without losing saved data. | Developer | High |
| NF-REQ-6 | Maintainability | The system shall use a modular architecture and well-documented source code to simplify future updates and maintenance. | Developer | High |
| NF-REQ-7 | Scalability | The system shall support an increasing number of users, assets, and maintenance records without significant performance degradation. | Developer | Medium |
| NF-REQ-8 | Data Integrity | The system shall ensure the accuracy, consistency, and completeness of asset records and prevent unauthorized modifications. | Stakeholder | High |
| NF-REQ-9 | Auditability | The system shall maintain audit logs containing the user ID, timestamp, action performed, and relevant record details for important system activities. | Stakeholder | High |
| NF-REQ-10 | Compatibility | The system shall operate on modern web browsers and adapt to desktop, tablet, and mobile screen sizes. | Developer | Medium |
| NF-REQ-11 | Data Backup and Recovery | The system shall support regular database backups and data restoration to minimize the risk of permanent data loss. | Developer | High |
| NF-REQ-12 | Data Privacy | The system shall restrict access to confidential organizational and asset information according to assigned user roles and permissions. | Stakeholder | High |

### 3.1 Verification Notes

The SRS provides measurable criteria only for some qualities. In particular:
- NF-REQ-3 defines a 3-second page-load target under normal operating conditions, but does not define the test environment, dataset size, concurrency, or percentile.
- NF-REQ-4 does not specify an uptime percentage or maintenance window.
- NF-REQ-7 does not define a target number of users, assets, or transactions.
- NF-REQ-11 requires backup and restoration support but does not define backup frequency, retention period, or recovery objectives.

These missing measurements should be agreed with stakeholders before they are used as strict release gates.

---

## 4. User Roles and Responsibilities

The following seven actors are identified by the SRS. Permissions must be enforced by the backend, not only by hiding frontend controls.

| Role | Main responsibilities supported by the SRS |
|---|---|
| System Administrator | Manages user accounts, roles, permissions, and system configuration. |
| Store Officer | Receives and verifies purchased or donated items, records store receiving information, and identifies items that qualify as fixed assets. |
| Asset Officer | Registers and categorizes qualified assets; assigns assets; reviews maintenance requests and assigns technicians; processes approved transfers; initiates disposal requests and records completed disposals. |
| Department / Asset Custodian | Views and confirms assigned assets; reports damaged or malfunctioning assets; submits asset transfer requests. |
| Workshop / Maintenance Officer (Technician) | Inspects assets, records diagnoses, performs and records repair activities, records spare parts/materials and costs, updates maintenance progress, and marks work completed. |
| Authorized Manager | Reviews and approves or rejects asset transfer requests and disposal requests; reviews and approves major maintenance activities when approval is required. |
| Auditor / Management | Reviews asset records, maintenance histories, relevant reports, and accountability information. |

### 4.1 Role Boundaries

- The SRS assigns user and role administration to the System Administrator.
- The Store Officer handles receiving and qualification; the Asset Officer handles fixed asset registration.
- The Department Custodian is responsible for assigned assets and can initiate problem and transfer reporting.
- The Workshop Technician records technical inspection and repair work.
- The Authorized Manager performs the approval responsibilities explicitly identified in the SRS.
- Auditor/Management access is described as review-oriented. The SRS does not authorize this role to modify operational asset records.

**To confirm:** Whether one person may hold multiple roles, and whether a manager may approve a request that they initiated. The SRS does not define these account-level or separation-of-duty details.

---

## 5. Business Rules

The SRS describes workflows and controls but does not provide a separately numbered business-rules catalogue. The rules below are therefore organized as **SRS-derived implementation rules**, not as additional approved policy.

| ID | Business rule | Basis / status |
|---|---|---|
| BR-01 | An item must be received and verified before it is treated as a qualified fixed asset for registration. | Derived from FR-4, FR-5, FR-6. |
| BR-02 | Fixed asset registration is performed by an Asset Officer for items identified as qualifying fixed assets. | FR-5, FR-6. |
| BR-03 | Each registered asset must have an asset tag number that is not duplicated by another registered asset. | FR-6, FR-7. |
| BR-04 | Asset records must support classification and the recording of acquisition information, including purchase date and cost where applicable. | FR-6, FR-8. |
| BR-05 | Assignment of a registered asset to a department or custodian is performed by an Asset Officer. | FR-9. |
| BR-06 | A Department Custodian must be able to view and confirm assets assigned to them. | FR-10. |
| BR-07 | A transfer request submitted by a Department Custodian must be reviewed by an Authorized Manager before the Asset Officer processes the approved transfer. | FR-12, FR-13, FR-14. |
| BR-08 | Processing an approved transfer must update the current assignment and location records. | FR-14. |
| BR-09 | A Department Custodian may report an asset that is damaged or malfunctioning; the Asset Officer reviews the request and assigns it to a Workshop Technician. | FR-15, FR-16. |
| BR-10 | Workshop Technicians record inspection findings and fault diagnoses before or as part of carrying out repair work. | FR-17, FR-19. |
| BR-11 | Major maintenance activities require Authorized Manager review and approval when the approval condition applies. | FR-18. The SRS does not define the threshold for “major.” |
| BR-12 | Repair records must include repair activities, spare parts, materials used, and maintenance costs. | FR-19. |
| BR-13 | Maintenance requests must be updated as work progresses and marked completed when the work is finished. | FR-20. |
| BR-14 | Maintenance history must be retained against the related asset. | FR-21. |
| BR-15 | Asset condition must be trackable throughout the asset lifecycle. | FR-22. |
| BR-16 | Disposal requests may be initiated by an Asset Officer for damaged, obsolete, or unusable assets. | FR-23. |
| BR-17 | A disposal request must be reviewed by an Authorized Manager before completion is recorded. | FR-24, FR-25. |
| BR-18 | Completed disposal must be recorded and the asset status updated; the historical asset record must remain available for traceability. | FR-25 and the SRS lifecycle/history description. |
| BR-19 | Important activities, including registration, assignment, transfer, maintenance, and disposal, must be recorded in audit logs. | FR-28, NF-REQ-9. |
| BR-20 | Supporting documents may be associated with asset registration, maintenance, transfer, and disposal records. | FR-30. |
| BR-21 | Asset search and filtering must support asset tag, name, category, department, location, and status. | FR-29. |

### 5.1 Business Rules Requiring Stakeholder Decisions

The following details are not defined by the SRS and must not be hard-coded as policy without confirmation:

1. The financial or operational criteria used to determine whether a received item qualifies as a fixed asset.
2. Whether asset tag numbers are unique across the whole organization or only within a particular organization/tenant.
3. The exact conditions under which a transfer requires approval, if any exceptions exist.
4. The threshold or criteria that classify maintenance as “major.”
5. Whether disposal requires one approval or multiple approval levels.
6. Whether a disposed asset can ever be reactivated or whether disposal is terminal.
7. Whether a custodian must confirm the return of an asset after maintenance or transfer.
8. Whether maintenance costs require a currency, cost-centre, or budget reference.
9. Which document formats and maximum upload sizes are allowed.
10. Whether a record may be corrected after approval, and what reversal/correction workflow is required.

---

## 6. System Constraints

### 6.1 Technology Stack Defined by the Project SRS

| System area | Technology / tool |
|---|---|
| Backend API | Java 24, Spring Boot |
| Microservices | Spring Cloud, Eureka |
| API Gateway | Spring Cloud Gateway |
| Web Frontend | Next.js 16, React |
| Database | PostgreSQL 16 |
| Authentication | Keycloak, Spring Security |
| Containerization | Docker, Docker Compose |
| Continuous Integration | GitHub Actions |
| Testing | JUnit, Mockito, Jest |
| Version Control | Git, GitHub |
| Code Editor | Visual Studio Code |
| Project Management | Linear |

### 6.2 Architectural and Scope Constraints

- Backend APIs must support the web frontend and enforce authorization independently of frontend behavior.
- Service-to-service architecture uses the Spring Cloud/Eureka approach identified in the SRS.
- External client requests are intended to enter through the Spring Cloud Gateway.
- PostgreSQL 16 is the selected relational database.
- Authentication and authorization use Keycloak and Spring Security.
- The project scope is asset lifecycle management, not a full accounting, procurement, payroll, or standalone workshop ERP.
- Maintenance is asset-related and performed by the system's internal Workshop/Maintenance Officer (Technician) role.
- The system must preserve relevant historical and audit information for accountability.
- The SRS identifies GitHub Actions for CI; it does not establish an automated production deployment requirement.

### 6.3 Constraints Versus Design Decisions

The stack above is specified by the project SRS. Exact microservice boundaries, database-per-service deployment topology, inter-service communication patterns, API versioning conventions, file-storage provider, and CI quality gates are not fully specified by the requirements listed here. They require architecture decisions and should be documented separately rather than presented as SRS facts.

---

## 7. Assumptions

The following are working assumptions for planning and design. They are not confirmed SRS requirements and should be validated.

| ID | Assumption | Why it is needed | Validation required |
|---|---|---|---|
| AS-01 | The system serves one organization in the initial release. | Determines whether organization/tenant identifiers are required throughout the data model. | Confirm whether multi-organization support is required. |
| AS-02 | Keycloak is the identity provider and the application stores only the user information needed for business records and authorization mapping. | Clarifies identity ownership and avoids duplicating credentials. | Confirm identity and role synchronization design. |
| AS-03 | Asset records are retained after disposal to preserve lifecycle and audit history. | Supports the SRS requirement for history and accountability. | Confirm retention and archival policy. |
| AS-04 | Uploaded documents are stored as files outside relational database rows, while PostgreSQL stores their metadata and references. | Provides a practical document-management design. | Confirm storage technology, access controls, and retention policy. |
| AS-05 | All important business mutations are performed through authenticated backend APIs. | Ensures backend authorization and audit coverage. | Confirm API security design. |
| AS-06 | The initial system uses the seven roles listed in the SRS without adding external-provider or outsourced-maintenance roles. | Keeps implementation aligned with the defined actor model and scope. | Confirm whether any additional internal roles are required. |
| AS-07 | The system records timestamps for important lifecycle and audit events. | Supports history and the audit fields required by NF-REQ-9. | Confirm timezone and date-display conventions. |

---

## 8. Open Questions

These questions should be resolved with stakeholders before the related behavior is finalized.

### 8.1 Asset Receiving and Registration
- What exact organizational policy determines whether an item qualifies as a fixed asset?
- Are asset tags generated by the system, entered by the Asset Officer, or both?
- Must asset tags be unique organization-wide?
- Which acquisition fields are mandatory for donated assets when purchase date or cost is unavailable?
- Are there required document types for purchase and donation records?

### 8.2 Assignment and Transfer
- Does every transfer require manager approval, or only transfers that meet defined conditions?
- Must the receiving custodian explicitly confirm every transferred asset?
- Can an asset be assigned to a department without an individual custodian?
- How should a rejected or cancelled transfer request be handled?

### 8.3 Maintenance
- What defines major maintenance, and what approval threshold applies?
- Can a technician be assigned to multiple active maintenance requests?
- Does the custodian need to confirm that the asset has been returned after maintenance?
- Are maintenance costs recorded in Ethiopian Birr only, or should multiple currencies be supported?
- Are spare parts maintained in a stock catalogue, or are only consumed-part details recorded? The SRS requires recording parts/materials used but does not define inventory management.

### 8.4 Disposal
- What disposal methods and evidence documents must be recorded?
- Is there one manager approval or a multi-level approval process?
- Is disposal terminal, or can a disposed record be corrected or reversed?
- What retention period applies to disposed asset records and their supporting documents?

### 8.5 Security, Audit, and Data Management
- What exact permissions are assigned to each role beyond the responsibilities listed in the SRS?
- Can users hold multiple roles?
- What separation-of-duty rules prevent a requester from approving their own request?
- Which fields must be captured in each audit event, beyond user ID, timestamp, action, and relevant record details?
- What are the backup frequency, retention period, recovery time objective (RTO), and recovery point objective (RPO)?
- What file formats, file-size limits, and malware-scanning controls are required for uploads?

### 8.6 Performance and Operations
- What workload should be used to verify the 3-second page-load target?
- What are the expected maximum users, assets, and maintenance records?
- What availability target applies during organizational working hours?
- Which modern browsers and minimum browser versions must be supported?
- What deployment environment, monitoring, and log-retention requirements apply?

---

## 9. Requirements Traceability Summary

| Capability | Related functional requirements | Related non-functional requirements |
|---|---|---|
| Authentication and user administration | FR-1–FR-3 | NF-REQ-2, NF-REQ-12 |
| Receiving and qualification | FR-4–FR-5 | NF-REQ-8 |
| Asset registration and classification | FR-6–FR-8, FR-30 | NF-REQ-8, NF-REQ-9, NF-REQ-12 |
| Assignment and asset visibility | FR-9–FR-11, FR-29 | NF-REQ-1, NF-REQ-3, NF-REQ-8, NF-REQ-10 |
| Transfer workflow | FR-12–FR-14, FR-30 | NF-REQ-8, NF-REQ-9, NF-REQ-12 |
| Maintenance | FR-15–FR-22, FR-30 | NF-REQ-5, NF-REQ-8, NF-REQ-9 |
| Disposal | FR-23–FR-25, FR-30 | NF-REQ-8, NF-REQ-9, NF-REQ-12 |
| Reporting and audit | FR-26–FR-28 | NF-REQ-3, NF-REQ-8, NF-REQ-9, NF-REQ-12 |
| System-wide quality | All applicable requirements | NF-REQ-1–NF-REQ-12 |

---

## 10. Definition of Done / Acceptance Checklist

### Functional completeness
- [ ] FR-1 through FR-3 are implemented and verified for authentication, logout, user management, and role assignment.
- [ ] FR-4 through FR-8 are implemented and verified for receiving, qualification, asset registration, duplicate tag prevention, and categorization.
- [ ] FR-9 through FR-14 are implemented and verified for assignment, custodian confirmation, asset visibility, transfer requests, approvals, and transfer processing.
- [ ] FR-15 through FR-22 are implemented and verified for maintenance reporting, assignment, inspection, diagnosis, approval where required, repair records, progress, completion, history, and condition tracking.
- [ ] FR-23 through FR-25 are implemented and verified for disposal requests, approval, completion records, and status updates.
- [ ] FR-26 and FR-27 are implemented and verified for reports and auditor/management review.
- [ ] FR-28 is implemented and verified for audit logging of important activities.
- [ ] FR-29 is implemented and verified for the required search and filter fields.
- [ ] FR-30 is implemented and verified for supporting document management.

### Quality and security
- [ ] Backend endpoints enforce role-based authorization; frontend visibility is not the sole access control.
- [ ] Authentication and protected transport meet the security requirements.
- [ ] Duplicate asset tags and invalid lifecycle transitions are rejected.
- [ ] Important changes preserve the required audit information.
- [ ] Commonly accessed pages meet the 3-second target under an agreed test workload.
- [ ] Error handling and temporary network interruption behavior do not cause loss of successfully saved data.
- [ ] Backup and restoration procedures are documented and tested.
- [ ] Browser and responsive-layout compatibility is verified.

### Testing and documentation
- [ ] Unit tests cover business rules and validation.
- [ ] Integration tests cover persistence, database constraints, and service interactions.
- [ ] Security tests verify permitted and forbidden role actions.
- [ ] End-to-end tests cover the principal asset lifecycle workflows.
- [ ] API documentation matches the implemented endpoints and authorization rules.
- [ ] Requirements-to-test traceability is maintained.
- [ ] Open questions affecting implementation have been resolved or explicitly accepted as deferred decisions.

---

## 11. Source and Change Control

This document is based on the project SRS supplied for the Integrated Fixed Asset and Workshop Management System. Functional requirement identifiers FR-1–FR-30 and non-functional requirement identifiers NF-REQ-1–NF-REQ-12 are retained from that source.

When the SRS changes:
1. Update the requirement text and identifier references here.
2. Review affected business rules, role responsibilities, and traceability entries.
3. Record any new assumptions and open questions.
4. Update related architecture, database, API, implementation, and test documentation.
5. Do not silently convert an assumption or proposed design into an approved requirement.

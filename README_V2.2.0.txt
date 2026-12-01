SK Magic Smart Quotation V2.2.0 (2026-12-01)

- PC sidebar and mobile header logo now reload the current page without deleting saved quotes.
- PC sidebar bottom and mobile footer display developer credit: 개발자 김건일 팀장.
- Settings/backup menu is hidden by default and can be unlocked via the developer credit and an owner-only access code.
- Unlocked status lives in sessionStorage and can be locked again from settings.
- Quote-history JSON export is also hidden unless the access code has been entered.
- The public repository contains only a SHA-256 hash, not the plaintext access code.

IMPORTANT SECURITY LIMITATION: This access code controls public-site UI only; because GitHub Pages is static, it is not server-side authorization and must NOT be treated as protection for customer data. Real private admin access requires server-side identity and permission checks (e.g., an authenticated backend).

Never share the access code with the public. The access code is NOT in this distributed ZIP.
Keep backups of private customer data in company-approved secure storage, not in a public GitHub repository.

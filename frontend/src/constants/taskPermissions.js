export const TASK_DEFINITIONS = [
  // Sites & Parties
  { key: 'SITES_VIEW', label: 'View Sites', group: 'Sites & Parties', description: 'View active/closed sites and pending stock summary' },
  { key: 'SITES_ADD', label: 'Add Sites', group: 'Sites & Parties', description: 'Create new site accounts' },
  { key: 'SITES_EDIT', label: 'Edit Sites', group: 'Sites & Parties', description: 'Edit or close/reopen site accounts' },
  { key: 'SITES_DELETE', label: 'Delete Sites', group: 'Sites & Parties', description: 'Delete site accounts' },
  { key: 'SITES_MANAGE', label: 'Sites (Full Manage)', group: 'Sites & Parties', description: 'Legacy combined add/edit/delete sites toggle', legacyParent: true },

  { key: 'PARTIES_VIEW', label: 'View Parties', group: 'Sites & Parties', description: 'View customer party directory' },
  { key: 'PARTIES_ADD', label: 'Add Parties', group: 'Sites & Parties', description: 'Create new customer parties' },
  { key: 'PARTIES_EDIT', label: 'Edit Parties', group: 'Sites & Parties', description: 'Edit party details and active status' },
  { key: 'PARTIES_DELETE', label: 'Delete Parties', group: 'Sites & Parties', description: 'Delete customer parties' },
  { key: 'PARTIES_MANAGE', label: 'Parties (Full Manage)', group: 'Sites & Parties', description: 'Legacy combined add/edit/delete parties toggle', legacyParent: true },

  { key: 'PARTY_BALANCE_VIEW', label: 'View Party Balance Sheet', group: 'Sites & Parties', description: 'Access live party-wise dispatch, return & balance sheet' },
  { key: 'QUOTATIONS_VIEW', label: 'View Quotations & Agreements', group: 'Sites & Parties', description: 'View quotations, table configs, and agreements' },
  { key: 'QUOTATIONS_ADD', label: 'Add Quotations & Agreements', group: 'Sites & Parties', description: 'Create or clone quotations and agreements' },
  { key: 'QUOTATIONS_EDIT', label: 'Edit Quotations & Agreements', group: 'Sites & Parties', description: 'Edit or convert quotations to agreements' },
  { key: 'QUOTATIONS_DELETE', label: 'Delete Quotations & Agreements', group: 'Sites & Parties', description: 'Delete quotations and agreements' },
  { key: 'QUOTATIONS_MANAGE', label: 'Quotations (Full Manage)', group: 'Sites & Parties', description: 'Legacy combined manage quotations toggle', legacyParent: true },

  // Challans & Transfers
  { key: 'CHALLANS_VIEW', label: 'View Challans', group: 'Challans & Transfers', description: 'View delivery and receiving challan registers' },
  { key: 'CHALLANS_ISSUE_ADD', label: 'Fill / Add Issue Challans', group: 'Challans & Transfers', description: 'Create new delivery (IH) challans' },
  { key: 'CHALLANS_ISSUE_EDIT', label: 'Edit Issue Challans', group: 'Challans & Transfers', description: 'Edit or transfer delivery challans' },
  { key: 'CHALLANS_ISSUE_DELETE', label: 'Delete Issue Challans', group: 'Challans & Transfers', description: 'Delete delivery challan rows or full challans' },
  { key: 'CHALLANS_ISSUE', label: 'Issue Items (F4)', group: 'Challans & Transfers', description: 'Legacy combined add/edit/delete issue challans', legacyParent: true },

  { key: 'CHALLANS_RECEIVE_ADD', label: 'Fill / Add Receive Challans', group: 'Challans & Transfers', description: 'Create new receiving (RH) / excess challans' },
  { key: 'CHALLANS_RECEIVE_EDIT', label: 'Edit Receive Challans', group: 'Challans & Transfers', description: 'Edit or transfer receiving challans' },
  { key: 'CHALLANS_RECEIVE_DELETE', label: 'Delete Receive Challans', group: 'Challans & Transfers', description: 'Delete receiving challan rows or full challans' },
  { key: 'CHALLANS_RECEIVE', label: 'Receive / Excess Items (F5)', group: 'Challans & Transfers', description: 'Legacy combined add/edit/delete receive challans', legacyParent: true },

  { key: 'CHALLANS_LOST', label: 'Lost / Damaged Items (F6)', group: 'Challans & Transfers', description: 'Record lost or damaged items at sites' },
  { key: 'SITE_TRANSFER', label: 'Site-to-Site Transfer', group: 'Challans & Transfers', description: 'Transfer rented stock between sites' },

  { key: 'KACHA_CHALLAN_VIEW', label: 'View Kacha Challan Tab', group: 'Challans & Transfers', description: 'View isolated Issue & Receive Kacha Challans' },
  { key: 'KACHA_CHALLAN_ADD', label: 'Fill / Add Kacha Challans', group: 'Challans & Transfers', description: 'Create new isolated Kacha Challans' },
  { key: 'KACHA_CHALLAN_EDIT', label: 'Edit Kacha Challans', group: 'Challans & Transfers', description: 'Edit existing isolated Kacha Challans' },
  { key: 'KACHA_CHALLAN_DELETE', label: 'Delete Kacha Challans', group: 'Challans & Transfers', description: 'Delete isolated Kacha Challans' },
  { key: 'KACHA_CHALLAN_MANAGE', label: 'Kacha Challans (Full Manage)', group: 'Challans & Transfers', description: 'Legacy combined manage Kacha Challans', legacyParent: true },

  { key: 'SUPERVISOR_PARCHA_VIEW', label: 'View Supervisor Parcha Tab', group: 'Challans & Transfers', description: 'View isolated Supervisor Parcha loading/unloading slips' },
  { key: 'SUPERVISOR_PARCHA_ADD', label: 'Fill / Add Supervisor Parcha', group: 'Challans & Transfers', description: 'Fill and submit new Supervisor Parcha slips' },
  { key: 'SUPERVISOR_PARCHA_EDIT', label: 'Edit Supervisor Parcha', group: 'Challans & Transfers', description: 'Edit saved Supervisor Parcha slips' },
  { key: 'SUPERVISOR_PARCHA_DELETE', label: 'Delete Supervisor Parcha', group: 'Challans & Transfers', description: 'Delete saved Supervisor Parcha slips' },
  { key: 'SUPERVISOR_PARCHA_MANAGE', label: 'Supervisor Parcha (Full Manage)', group: 'Challans & Transfers', description: 'Legacy combined manage Supervisor Parcha', legacyParent: true },
  { key: 'SUPERVISOR_PARCHA_SUPERVISORS', label: 'Manage Supervisor Names (Owner Default)', group: 'Challans & Transfers', description: 'Add or remove supervisor names in dropdown' },
  { key: 'SUPERVISOR_PARCHA_DOWNLOAD_IMAGE', label: 'Download Damage/Short Images (Owner Default)', group: 'Challans & Transfers', description: 'Download uploaded damage/short photos and detail cards' },
  { key: 'SUPERVISOR_PARCHA_ALL_ACCESS', label: "Edit/Delete All Supervisors' Parchas & Switch Name (Owner Default)", group: 'Challans & Transfers', description: "Allow editing/deleting other supervisors' records and changing Supervisor Name" },

  { key: 'SECURITY_GATE_VIEW', label: 'View Security Gate Register Tab', group: 'Challans & Transfers', description: 'View isolated Godown Security Gate Register' },
  { key: 'SECURITY_GATE_ADD', label: 'Fill / Add Security Gate Entries', group: 'Challans & Transfers', description: 'Record vehicle entry (IN) and upload/capture photo' },
  { key: 'SECURITY_GATE_EDIT', label: 'Edit / Mark Exit (OUT) Security Gate Entries', group: 'Challans & Transfers', description: 'Edit entry details, mark vehicle OUT, and upload exit photo' },
  { key: 'SECURITY_GATE_DELETE', label: 'Delete Security Gate Entries', group: 'Challans & Transfers', description: 'Delete entries from Security Gate Register' },
  { key: 'SECURITY_GATE_MANAGE', label: 'Security Gate Register (Full Manage)', group: 'Challans & Transfers', description: 'Legacy combined manage Security Gate Register', legacyParent: true },
  { key: 'SECURITY_GATE_DOWNLOAD_IMAGE', label: 'Download Security Gate Vehicle Images (Owner Default)', group: 'Challans & Transfers', description: 'Download IN/OUT vehicle photos and detail cards' },

  // Inventory & Vendors
  { key: 'INVENTORY_VIEW', label: 'View Godown Stock & History', group: 'Inventory & Vendors', description: 'View godown items, daily stock sheet, and transactions' },
  { key: 'INVENTORY_ADD', label: 'Add Godown Items / Categories', group: 'Inventory & Vendors', description: 'Add new items and categories manually' },
  { key: 'INVENTORY_EDIT', label: 'Edit Godown Items / Categories', group: 'Inventory & Vendors', description: 'Edit item details, weights, and daily rates' },
  { key: 'INVENTORY_MANAGE', label: 'Godown Items (Full Manage)', group: 'Inventory & Vendors', description: 'Legacy combined add/edit items', legacyParent: true },
  { key: 'DAILY_STOCK_EDIT', label: 'Edit Daily Godown Sheet', group: 'Inventory & Vendors', description: 'Edit opening, received, and issued values on daily Excel sheet' },
  { key: 'GODOWN_QTY_DELETE', label: 'Delete / Reset Godown Quantities (Qty Only)', group: 'Inventory & Vendors', description: 'Delete all quantities or specific qty without deleting items' },
  { key: 'GODOWN_ITEM_DELETE', label: 'Delete Godown Items & Categories', group: 'Inventory & Vendors', description: 'Delete individual or all items and categories' },

  { key: 'PRODUCTION_ADD', label: 'Fill / Add Production Entries', group: 'Inventory & Vendors', description: 'Add daily workshop production entries' },
  { key: 'PRODUCTION_EDIT', label: 'Edit Production Entries', group: 'Inventory & Vendors', description: 'Edit workshop production entries' },
  { key: 'PRODUCTION_DELETE', label: 'Delete Production Entries', group: 'Inventory & Vendors', description: 'Delete workshop production entries' },
  { key: 'PRODUCTION_MANAGE', label: 'Production (Full Manage)', group: 'Inventory & Vendors', description: 'Legacy combined manage production', legacyParent: true },

  { key: 'VENDORS_ADD', label: 'Add Vendors', group: 'Inventory & Vendors', description: 'Add new material vendors' },
  { key: 'VENDORS_EDIT', label: 'Edit Vendors', group: 'Inventory & Vendors', description: 'Edit vendor details and active status' },
  { key: 'VENDORS_DELETE', label: 'Delete Vendors', group: 'Inventory & Vendors', description: 'Delete material vendors' },
  { key: 'VENDORS_MANAGE', label: 'Vendors (Full Manage)', group: 'Inventory & Vendors', description: 'Legacy combined manage vendors', legacyParent: true },

  { key: 'VENDOR_CHALLANS_VIEW', label: 'View Vendor Challans', group: 'Inventory & Vendors', description: 'View purchase, rental & issue-to-vendor challans' },
  { key: 'VENDOR_CHALLANS_ADD', label: 'Fill / Add Vendor Challans', group: 'Inventory & Vendors', description: 'Create purchase, rental & issue-to-vendor challans' },
  { key: 'VENDOR_CHALLANS_EDIT', label: 'Edit Vendor Challans', group: 'Inventory & Vendors', description: 'Edit existing vendor challans' },
  { key: 'VENDOR_CHALLANS_DELETE', label: 'Delete Vendor Challans', group: 'Inventory & Vendors', description: 'Delete vendor challans' },
  { key: 'VENDOR_CHALLANS_MANAGE', label: 'Vendor Challans (Full Manage)', group: 'Inventory & Vendors', description: 'Legacy combined manage vendor challans', legacyParent: true },

  // Master Data & Reports
  { key: 'MASTER_DATA_VIEW', label: 'View Master Data Sheet', group: 'Master Data & Reports', description: 'View monthly master sheet & production tracker' },
  { key: 'MASTER_DATA_ADD', label: 'Fill / Add Master Data Rows', group: 'Master Data & Reports', description: 'Add or import monthly master sheet rows' },
  { key: 'MASTER_DATA_EDIT', label: 'Edit Master Data Rows', group: 'Master Data & Reports', description: 'Edit existing monthly master sheet rows' },
  { key: 'MASTER_DATA_DELETE', label: 'Delete Master Data Rows', group: 'Master Data & Reports', description: 'Delete or clear monthly master sheet rows' },
  { key: 'MASTER_DATA_MANAGE', label: 'Master Data (Full Manage)', group: 'Master Data & Reports', description: 'Legacy combined manage master data', legacyParent: true },
  { key: 'REPORTS_VIEW', label: 'View Reports & Registers', group: 'Master Data & Reports', description: 'View daily register, monthly billing, and rent charts' },
  { key: 'GST_REPORTS', label: 'View GSTR-1 & GSTR-3B Reports', group: 'Master Data & Reports', description: 'Access GST filing reports' },

  // Billing & Payments
  { key: 'INVOICES_VIEW', label: 'View Rental Invoices', group: 'Billing & Payments', description: 'View rental invoice register and usage bills' },
  { key: 'INVOICES_CREATE', label: 'Create Rental & Bulk Invoices (F10)', group: 'Billing & Payments', description: 'Generate single or bulk rental invoices' },
  { key: 'PAYMENTS_VIEW', label: 'View Payments & Ledger', group: 'Billing & Payments', description: 'View payment register and party-wise ledger' },
  { key: 'PAYMENTS_RECEIVE', label: 'Receive Payments (F8)', group: 'Billing & Payments', description: 'Record payments and mark invoices paid' },
  { key: 'OTHER_CHARGES', label: 'Add Other Charges (F9)', group: 'Billing & Payments', description: 'Add loading, transport, or security charges' },
  { key: 'SALE_INVOICES_ADD', label: 'Fill / Add Sale Invoices', group: 'Billing & Payments', description: 'Create new sale invoices' },
  { key: 'SALE_INVOICES_EDIT', label: 'Edit / Mark Paid Sale Invoices', group: 'Billing & Payments', description: 'Edit or mark sale invoices paid' },
  { key: 'SALE_INVOICES_DELETE', label: 'Delete Sale Invoices', group: 'Billing & Payments', description: 'Delete sale invoices' },
  { key: 'SALE_INVOICES', label: 'Sale Invoices (Full Manage)', group: 'Billing & Payments', description: 'Legacy combined manage sale invoices', legacyParent: true },

  // Settings & Users
  { key: 'SETTINGS_MANAGE', label: 'Business Profile & Settings', group: 'Settings & Users', description: 'Update company profile, logo/signature, and settings' },
  { key: 'IMPORT_DATA', label: 'Import / Clear Data', group: 'Settings & Users', description: 'Bulk CSV import or clear workspace records' },
  { key: 'OWNER_FORCE_DELETE', label: 'Force Delete Linked Items / Sites', group: 'Settings & Users', description: 'Delete any item or site even if linked to challans or bills' },
  { key: 'USERS_MANAGE', label: 'Staff Users Management', group: 'Settings & Users', description: 'Owner only: create sub-users and toggle access' },
];

/**
 * Clean matrix rows for the User Management tab so Owner gets separate
 * View, Fill/Add, Edit, and Delete toggles for every module.
 */
export const PERMISSION_MATRIX_ROWS = [
  { label: 'Sites', group: 'Sites & Parties', view: 'SITES_VIEW', add: 'SITES_ADD', edit: 'SITES_EDIT', del: 'SITES_DELETE', parent: 'SITES_MANAGE' },
  { label: 'Parties', group: 'Sites & Parties', view: 'PARTIES_VIEW', add: 'PARTIES_ADD', edit: 'PARTIES_EDIT', del: 'PARTIES_DELETE', parent: 'PARTIES_MANAGE' },
  { label: 'Quotations & Agreements', group: 'Sites & Parties', view: 'QUOTATIONS_VIEW', add: 'QUOTATIONS_ADD', edit: 'QUOTATIONS_EDIT', del: 'QUOTATIONS_DELETE', parent: 'QUOTATIONS_MANAGE' },

  { label: 'Issue Challans (F4)', group: 'Challans & Transfers', view: 'CHALLANS_VIEW', add: 'CHALLANS_ISSUE_ADD', edit: 'CHALLANS_ISSUE_EDIT', del: 'CHALLANS_ISSUE_DELETE', parent: 'CHALLANS_ISSUE' },
  { label: 'Receive Challans (F5)', group: 'Challans & Transfers', view: 'CHALLANS_VIEW', add: 'CHALLANS_RECEIVE_ADD', edit: 'CHALLANS_RECEIVE_EDIT', del: 'CHALLANS_RECEIVE_DELETE', parent: 'CHALLANS_RECEIVE' },
  { label: 'Kacha Challans', group: 'Challans & Transfers', view: 'KACHA_CHALLAN_VIEW', add: 'KACHA_CHALLAN_ADD', edit: 'KACHA_CHALLAN_EDIT', del: 'KACHA_CHALLAN_DELETE', parent: 'KACHA_CHALLAN_MANAGE' },
  { label: 'Supervisor Parcha', group: 'Challans & Transfers', view: 'SUPERVISOR_PARCHA_VIEW', add: 'SUPERVISOR_PARCHA_ADD', edit: 'SUPERVISOR_PARCHA_EDIT', del: 'SUPERVISOR_PARCHA_DELETE', parent: 'SUPERVISOR_PARCHA_MANAGE' },
  { label: 'Security Gate Register', group: 'Challans & Transfers', view: 'SECURITY_GATE_VIEW', add: 'SECURITY_GATE_ADD', edit: 'SECURITY_GATE_EDIT', del: 'SECURITY_GATE_DELETE', parent: 'SECURITY_GATE_MANAGE' },

  { label: 'Godown Items & Categories', group: 'Inventory & Vendors', view: 'INVENTORY_VIEW', add: 'INVENTORY_ADD', edit: 'INVENTORY_EDIT', del: 'GODOWN_ITEM_DELETE', parent: 'INVENTORY_MANAGE' },
  { label: 'Production Entries', group: 'Inventory & Vendors', view: null, add: 'PRODUCTION_ADD', edit: 'PRODUCTION_EDIT', del: 'PRODUCTION_DELETE', parent: 'PRODUCTION_MANAGE' },
  { label: 'Vendors', group: 'Inventory & Vendors', view: null, add: 'VENDORS_ADD', edit: 'VENDORS_EDIT', del: 'VENDORS_DELETE', parent: 'VENDORS_MANAGE' },
  { label: 'Vendor Challans', group: 'Inventory & Vendors', view: 'VENDOR_CHALLANS_VIEW', add: 'VENDOR_CHALLANS_ADD', edit: 'VENDOR_CHALLANS_EDIT', del: 'VENDOR_CHALLANS_DELETE', parent: 'VENDOR_CHALLANS_MANAGE' },

  { label: 'Master Data Sheet', group: 'Master Data & Reports', view: 'MASTER_DATA_VIEW', add: 'MASTER_DATA_ADD', edit: 'MASTER_DATA_EDIT', del: 'MASTER_DATA_DELETE', parent: 'MASTER_DATA_MANAGE' },
  { label: 'Sale Invoices', group: 'Billing & Payments', view: null, add: 'SALE_INVOICES_ADD', edit: 'SALE_INVOICES_EDIT', del: 'SALE_INVOICES_DELETE', parent: 'SALE_INVOICES' },
];

/** Maps each new granular key to its legacy parent key for backwards compatibility. */
export const GRANULAR_PARENT_MAP = {};
for (const row of PERMISSION_MATRIX_ROWS) {
  if (!row.parent) continue;
  if (row.add) GRANULAR_PARENT_MAP[row.add] = row.parent;
  if (row.edit) GRANULAR_PARENT_MAP[row.edit] = row.parent;
  if (row.del && row.del !== 'GODOWN_ITEM_DELETE') GRANULAR_PARENT_MAP[row.del] = row.parent;
}

/** Keeps legacy parent keys synchronized whenever saving granular Add/Edit/Delete toggles. */
export function syncLegacyParents(permArray = []) {
  const set = new Set(permArray);
  for (const row of PERMISSION_MATRIX_ROWS) {
    if (!row.parent) continue;
    const childKeys = [row.add, row.edit, row.del && row.del !== 'GODOWN_ITEM_DELETE' ? row.del : null].filter(Boolean);
    if (childKeys.some((k) => set.has(k))) {
      set.add(row.parent);
    } else {
      set.delete(row.parent);
    }
  }
  return Array.from(set);
}

/** Expands legacy parent keys into granular Add/Edit/Delete keys when opening an older sub-user. */
export function expandLegacyPermissions(permArray = []) {
  const set = new Set(permArray);
  for (const row of PERMISSION_MATRIX_ROWS) {
    if (!row.parent) continue;
    const childKeys = [row.add, row.edit, row.del && row.del !== 'GODOWN_ITEM_DELETE' ? row.del : null].filter(Boolean);
    const hasAnyChildExplicit = childKeys.some((k) => set.has(k));
    if (set.has(row.parent) && !hasAnyChildExplicit) {
      childKeys.forEach((k) => set.add(k));
    }
  }
  return Array.from(set);
}

export const MATRIX_CONTROLLED_KEYS = new Set(
  PERMISSION_MATRIX_ROWS.flatMap((r) => [r.add, r.edit, r.del, r.parent].filter(Boolean))
);

export const VIEW_TASK_KEYS = new Set([
  'SITES_VIEW',
  'PARTIES_VIEW',
  'PARTY_BALANCE_VIEW',
  'QUOTATIONS_VIEW',
  'CHALLANS_VIEW',
  'KACHA_CHALLAN_VIEW',
  'SUPERVISOR_PARCHA_VIEW',
  'SECURITY_GATE_VIEW',
  'INVENTORY_VIEW',
  'VENDOR_CHALLANS_VIEW',
  'MASTER_DATA_VIEW',
  'INVOICES_VIEW',
  'PAYMENTS_VIEW',
  'REPORTS_VIEW',
  'GST_REPORTS',
]);

export const SIDEBAR_TASK_MAP = {
  'master-data': 'MASTER_DATA_VIEW',
  'party-balance-sheet': 'PARTY_BALANCE_VIEW',
  'vendor-balance-sheet': 'VENDOR_CHALLANS_VIEW',
  sites: 'SITES_VIEW',
  parties: 'PARTIES_VIEW',
  quotations: 'QUOTATIONS_VIEW',
  agreements: 'QUOTATIONS_VIEW',
  'action-new-quotation': 'QUOTATIONS_ADD',
  'action-add-site': 'SITES_ADD',
  'action-add-party': 'PARTIES_ADD',
  'action-issue': 'CHALLANS_ISSUE_ADD',
  'action-receive': 'CHALLANS_RECEIVE_ADD',
  'action-receive-excess': 'CHALLANS_RECEIVE_ADD',
  'action-lost': 'CHALLANS_LOST',
  'action-payment': 'PAYMENTS_RECEIVE',
  'action-other-charge': 'OTHER_CHARGES',
  'action-invoice': 'INVOICES_CREATE',
  'action-bulk-invoice': 'INVOICES_CREATE',
  'action-transfer': 'SITE_TRANSFER',
  vendors: 'VENDORS_MANAGE',
  'action-add-stock': 'INVENTORY_ADD',
  'stock-transactions': 'INVENTORY_VIEW',
  'godown-stock': 'INVENTORY_VIEW',
  'daily-godown-stock': 'INVENTORY_VIEW',
  'production-log': 'INVENTORY_VIEW',
  'party-pending-inv': 'SITES_VIEW',
  'action-sale-invoice': 'SALE_INVOICES_ADD',
  'sale-invoices': 'SALE_INVOICES',
  'daily-register': 'REPORTS_VIEW',
  'delivery-challans': 'CHALLANS_VIEW',
  'receiving-challans': 'CHALLANS_VIEW',
  'kacha-challan': 'KACHA_CHALLAN_VIEW',
  'supervisor-parcha': 'SUPERVISOR_PARCHA_VIEW',
  'security-gate-register': 'SECURITY_GATE_VIEW',
  'invoice-register': 'INVOICES_VIEW',
  'payment-register': 'PAYMENTS_VIEW',
  'party-ledger': 'PAYMENTS_VIEW',
  'party-pending': 'SITES_VIEW',
  'month-billing': 'REPORTS_VIEW',
  'month-bills-payment': 'REPORTS_VIEW',
  'estimated-rent': 'REPORTS_VIEW',
  gstr1: 'GST_REPORTS',
  gstr3b: 'GST_REPORTS',
  'business-profile': 'SETTINGS_MANAGE',
  'invoice-settings': 'SETTINGS_MANAGE',
  'import-data': 'IMPORT_DATA',
  'software-settings': 'SETTINGS_MANAGE',
  'users-management': 'USERS_MANAGE',
  'usage-bills': 'SETTINGS_MANAGE',
};

const OWNER_DEFAULT_KEYS = new Set([
  'OWNER_FORCE_DELETE',
  'SUPERVISOR_PARCHA_SUPERVISORS',
  'SUPERVISOR_PARCHA_DOWNLOAD_IMAGE',
  'SUPERVISOR_PARCHA_ALL_ACCESS',
  'SECURITY_GATE_DOWNLOAD_IMAGE',
]);

export function hasTaskPermission(user, taskKey) {
  if (!taskKey) return true;
  if (!user) return false;
  if (user.role === 'ADMIN') return true;
  // Sub-users can NEVER access USERS_MANAGE (owner-only).
  if (taskKey === 'USERS_MANAGE' && user.isStaffAccount) return false;
  // Owner-default permissions (Owner always allowed; sub-users only if explicitly toggled ON)
  if (OWNER_DEFAULT_KEYS.has(taskKey) && user.isStaffAccount) {
    return Boolean(user.allowedTasks?.[taskKey]);
  }
  if (!user.allowedTasks || typeof user.allowedTasks !== 'object') return true;
  if (Object.prototype.hasOwnProperty.call(user.allowedTasks, taskKey)) {
    return Boolean(user.allowedTasks[taskKey]);
  }
  // Backwards compatibility: if a new granular key (_ADD/_EDIT/_DELETE) isn't saved yet, fall back to its parent key
  const parentKey = GRANULAR_PARENT_MAP[taskKey];
  if (parentKey && Object.prototype.hasOwnProperty.call(user.allowedTasks, parentKey)) {
    return Boolean(user.allowedTasks[parentKey]);
  }
  return true;
}

export function buildAllTasksMap(value = true) {
  const out = {};
  for (const t of TASK_DEFINITIONS) {
    out[t.key] = value;
  }
  return out;
}

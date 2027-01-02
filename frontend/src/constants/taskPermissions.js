export const TASK_DEFINITIONS = [
  { key: 'SITES_VIEW', label: 'View Sites', group: 'Sites & Parties', description: 'View active/closed sites and pending stock summary' },
  { key: 'SITES_MANAGE', label: 'Add / Edit / Delete Sites', group: 'Sites & Parties', description: 'Create, edit, delete, and close/reopen site accounts' },
  { key: 'PARTIES_VIEW', label: 'View Parties', group: 'Sites & Parties', description: 'View customer party directory' },
  { key: 'PARTIES_MANAGE', label: 'Add / Edit / Delete Parties', group: 'Sites & Parties', description: 'Create, update, or delete parties' },
  { key: 'PARTY_BALANCE_VIEW', label: 'View Party Balance Sheet', group: 'Sites & Parties', description: 'Access live party-wise dispatch, return & balance sheet' },
  { key: 'QUOTATIONS_VIEW', label: 'View Quotations & Agreements', group: 'Sites & Parties', description: 'View quotations, table configs, and agreements' },
  { key: 'QUOTATIONS_MANAGE', label: 'Manage Quotations & Agreements', group: 'Sites & Parties', description: 'Create, clone, convert, or delete quotations & agreements' },

  { key: 'CHALLANS_VIEW', label: 'View Challans', group: 'Challans & Transfers', description: 'View delivery and receiving challan registers' },
  { key: 'CHALLANS_ISSUE', label: 'Issue Items (F4)', group: 'Challans & Transfers', description: 'Create, edit, or delete delivery challans' },
  { key: 'CHALLANS_RECEIVE', label: 'Receive / Excess Items (F5)', group: 'Challans & Transfers', description: 'Create, edit, or delete material returns' },
  { key: 'CHALLANS_LOST', label: 'Lost / Damaged Items (F6)', group: 'Challans & Transfers', description: 'Record lost or damaged items at sites' },
  { key: 'KACHA_CHALLAN_VIEW', label: 'View Kacha Challan Tab', group: 'Challans & Transfers', description: 'View isolated Issue & Receive Kacha Challans (excluded from stock)' },
  { key: 'KACHA_CHALLAN_MANAGE', label: 'Manage Kacha Challans', group: 'Challans & Transfers', description: 'Create, edit, or delete isolated Kacha Challans' },
  { key: 'SUPERVISOR_PARCHA_VIEW', label: 'View Supervisor Parcha Tab', group: 'Challans & Transfers', description: 'View isolated Supervisor Parcha loading/unloading slips' },
  { key: 'SUPERVISOR_PARCHA_MANAGE', label: 'Fill / Edit / Delete Supervisor Parcha', group: 'Challans & Transfers', description: 'Create, edit, or delete Supervisor Parcha entries' },
  { key: 'SUPERVISOR_PARCHA_SUPERVISORS', label: 'Manage Supervisor Names (Owner Default)', group: 'Challans & Transfers', description: 'Add or remove supervisor names in Supervisor Parcha dropdown' },
  { key: 'SUPERVISOR_PARCHA_DOWNLOAD_IMAGE', label: 'Download Damage/Short Images (Owner Default)', group: 'Challans & Transfers', description: 'Download uploaded damage/short photos and detail cards' },
  { key: 'SITE_TRANSFER', label: 'Site-to-Site Transfer', group: 'Challans & Transfers', description: 'Transfer rented stock between sites' },

  { key: 'INVENTORY_VIEW', label: 'View Godown Stock & History', group: 'Inventory & Vendors', description: 'View godown items, daily stock sheet, and stock transactions' },
  { key: 'INVENTORY_MANAGE', label: 'Add & Edit Godown Items / Categories', group: 'Inventory & Vendors', description: 'Add categories, add items manually, and edit item details/rates' },
  { key: 'DAILY_STOCK_EDIT', label: 'Edit Daily Godown Sheet', group: 'Inventory & Vendors', description: 'Edit opening, received, and issued values on daily Excel sheet' },
  { key: 'GODOWN_QTY_DELETE', label: 'Delete / Reset Godown Quantities (Qty Only)', group: 'Inventory & Vendors', description: 'Delete all quantities or specific qty from items without deleting items' },
  { key: 'GODOWN_ITEM_DELETE', label: 'Delete Godown Items & Categories', group: 'Inventory & Vendors', description: 'Delete individual or all items and categories from Godown & Stock Sheet' },
  { key: 'PRODUCTION_MANAGE', label: 'Manage Production Entries', group: 'Inventory & Vendors', description: 'Record and delete daily workshop production items' },
  { key: 'VENDORS_MANAGE', label: 'Manage Vendors', group: 'Inventory & Vendors', description: 'View, add, edit, and delete material vendors' },
  { key: 'VENDOR_CHALLANS_VIEW', label: 'View Vendor Challans', group: 'Inventory & Vendors', description: 'View purchase, rental material & return-to-vendor challans' },
  { key: 'VENDOR_CHALLANS_MANAGE', label: 'Manage Vendor Challans', group: 'Inventory & Vendors', description: 'Create, edit, delete purchase, rental & return-to-vendor challans' },

  { key: 'MASTER_DATA_VIEW', label: 'View Master Data Sheet', group: 'Master Data & Reports', description: 'View monthly master sheet & production tracker' },
  { key: 'MASTER_DATA_MANAGE', label: 'Manage Master Data Sheet', group: 'Master Data & Reports', description: 'Add, edit, delete, import, or clear monthly master data rows' },
  { key: 'REPORTS_VIEW', label: 'View Reports & Registers', group: 'Master Data & Reports', description: 'View daily register, monthly billing, and rent charts' },
  { key: 'GST_REPORTS', label: 'View GSTR-1 & GSTR-3B Reports', group: 'Master Data & Reports', description: 'Access GST filing reports' },

  { key: 'INVOICES_VIEW', label: 'View Rental Invoices', group: 'Billing & Payments', description: 'View rental invoice register and usage bills' },
  { key: 'INVOICES_CREATE', label: 'Create Rental & Bulk Invoices (F10)', group: 'Billing & Payments', description: 'Generate single or bulk rental invoices' },
  { key: 'PAYMENTS_VIEW', label: 'View Payments & Ledger', group: 'Billing & Payments', description: 'View payment register and party-wise ledger' },
  { key: 'PAYMENTS_RECEIVE', label: 'Receive Payments (F8)', group: 'Billing & Payments', description: 'Record payments and mark invoices paid' },
  { key: 'OTHER_CHARGES', label: 'Add Other Charges (F9)', group: 'Billing & Payments', description: 'Add loading, transport, or security charges' },
  { key: 'SALE_INVOICES', label: 'Manage Sale Invoices', group: 'Billing & Payments', description: 'View, create, mark paid, and delete sale invoices' },

  { key: 'SETTINGS_MANAGE', label: 'Business Profile & Settings', group: 'Settings & Users', description: 'Update company profile, logo/signature, and settings' },
  { key: 'IMPORT_DATA', label: 'Import / Clear Data', group: 'Settings & Users', description: 'Bulk CSV import or clear workspace records' },
  { key: 'OWNER_FORCE_DELETE', label: 'Force Delete Linked Items / Sites', group: 'Settings & Users', description: 'Delete any item or site even if linked to challans or bills' },
  { key: 'USERS_MANAGE', label: 'Staff Users Management', group: 'Settings & Users', description: 'Owner only: create sub-users and toggle access' },
];

export const SIDEBAR_TASK_MAP = {
  'master-data': 'MASTER_DATA_VIEW',
  'party-balance-sheet': 'PARTY_BALANCE_VIEW',
  'vendor-balance-sheet': 'VENDOR_CHALLANS_VIEW',
  sites: 'SITES_VIEW',
  parties: 'PARTIES_VIEW',
  quotations: 'QUOTATIONS_VIEW',
  agreements: 'QUOTATIONS_VIEW',
  'action-new-quotation': 'QUOTATIONS_MANAGE',
  'action-add-site': 'SITES_MANAGE',
  'action-add-party': 'PARTIES_MANAGE',
  'action-issue': 'CHALLANS_ISSUE',
  'action-receive': 'CHALLANS_RECEIVE',
  'action-receive-excess': 'CHALLANS_RECEIVE',
  'action-lost': 'CHALLANS_LOST',
  'action-payment': 'PAYMENTS_RECEIVE',
  'action-other-charge': 'OTHER_CHARGES',
  'action-invoice': 'INVOICES_CREATE',
  'action-bulk-invoice': 'INVOICES_CREATE',
  'action-transfer': 'SITE_TRANSFER',
  vendors: 'VENDORS_MANAGE',
  'action-add-stock': 'INVENTORY_MANAGE',
  'stock-transactions': 'INVENTORY_VIEW',
  'godown-stock': 'INVENTORY_VIEW',
  'daily-godown-stock': 'INVENTORY_VIEW',
  'production-log': 'INVENTORY_VIEW',
  'party-pending-inv': 'SITES_VIEW',
  'action-sale-invoice': 'SALE_INVOICES',
  'sale-invoices': 'SALE_INVOICES',
  'daily-register': 'REPORTS_VIEW',
  'delivery-challans': 'CHALLANS_VIEW',
  'receiving-challans': 'CHALLANS_VIEW',
  'kacha-challan': 'KACHA_CHALLAN_VIEW',
  'supervisor-parcha': 'SUPERVISOR_PARCHA_VIEW',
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

export function hasTaskPermission(user, taskKey) {
  if (!taskKey) return true;
  if (!user) return false;
  if (user.role === 'ADMIN') return true;
  // Sub-users can NEVER access USERS_MANAGE (owner-only).
  if (taskKey === 'USERS_MANAGE' && user.isStaffAccount) return false;
  // Owner-default permissions (Owner always allowed; sub-users only if explicitly toggled ON)
  if (
    (taskKey === 'OWNER_FORCE_DELETE' ||
      taskKey === 'SUPERVISOR_PARCHA_SUPERVISORS' ||
      taskKey === 'SUPERVISOR_PARCHA_DOWNLOAD_IMAGE') &&
    user.isStaffAccount
  ) {
    return Boolean(user.allowedTasks?.[taskKey]);
  }
  if (!user.allowedTasks || typeof user.allowedTasks !== 'object') return true;
  if (Object.prototype.hasOwnProperty.call(user.allowedTasks, taskKey)) {
    return Boolean(user.allowedTasks[taskKey]);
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

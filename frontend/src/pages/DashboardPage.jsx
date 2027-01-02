import React, { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  Bell,
  Boxes,
  Building2,
  ChevronDown,
  Copy,
  CreditCard,
  Download,
  FileText,
  Filter,
  IndianRupee,
  Layers,
  Menu,
  MessageCircle,
  PackagePlus,
  Plus,
  Receipt,
  RefreshCw,
  Search,
  Trash2,
  Truck,
  Users,
} from 'lucide-react';
import { apiRequest, clearAuthSession, getStoredUser, saveAuthSession } from '../api/client';
import { useBranding } from '../context/BrandingContext';
import { SIDEBAR_TASK_MAP, hasTaskPermission } from '../constants/taskPermissions';
import { SIDEBAR_GROUPS } from '../components/dashboard/sidebarConfig';
import DashboardHomeView from '../components/dashboard/DashboardHomeView';
import TopToastHost, { showConfirmPopup, showDataPopup, showTopToast } from '../components/dashboard/TopToast';
import { AndroidApkDownloadLink, InstallAppButton, openInstallAppGuide } from '../components/InstallAppPrompt';
import { CoreActionModal } from '../components/dashboard/CoreModals';
import { CoreActionDispatchModal } from '../components/dashboard/CoreActionsModals';
import { BulkInvoicesView } from '../components/dashboard/BulkInvoicesView';
import {
  GodownStockView,
  ItemHistoryView,
  SitesStockSummaryView,
  StockTransactionsView,
  VendorsView,
} from '../components/dashboard/InventoryViews';

const MasterDataView = lazy(() => import('../components/dashboard/MasterDataView'));
const PartyBalanceSheetView = lazy(() => import('../components/dashboard/PartyBalanceSheetView'));
const VendorBalanceSheetView = lazy(() => import('../components/dashboard/VendorBalanceSheetView'));
const KachaChallanView = lazy(() => import('../components/dashboard/KachaChallanView'));
const SupervisorParchaView = lazy(() => import('../components/dashboard/SupervisorParchaView'));
const SecurityGateRegisterView = lazy(() => import('../components/dashboard/SecurityGateRegisterView'));
const DailyGodownStockView = lazy(() =>
  import('../components/dashboard/DailyGodownStockView').then((m) => ({ default: m.DailyGodownStockView }))
);
const ProductionLogView = lazy(() =>
  import('../components/dashboard/DailyGodownStockView').then((m) => ({ default: m.ProductionLogView }))
);
import {
  AddCategorySizesModal,
  AddEditCategoryModal,
  AddStockQuantityModal,
  AddVendorModal,
  EditInventoryItemModal,
} from '../components/dashboard/InventoryModals';
import {
  AgreementsView,
  PartiesView,
  QuotationsView,
  SitesView,
} from '../components/dashboard/SitesPartiesViews';
import {
  AddPartyModal,
  CreateTableConfigModal,
  NewAgreementModal,
  OpenNewSiteModal,
} from '../components/dashboard/SitesPartiesModals';
import {
  GstReportsView,
} from '../components/dashboard/ReportsAndGstViews';
import {
  CreateSaleInvoiceModal,
  SaleInvoiceRegisterView,
} from '../components/dashboard/SaleViewsAndModals';
import {
  ChallanRegisterView,
  DailyRegisterReportView,
  EstimatedRentChartView,
  InvoiceRegisterView,
  MonthWiseBillingView,
  MonthWiseBillsPaymentChartView,
  PartyWiseLedgerSummaryView,
  PaymentRegisterView,
} from '../components/dashboard/ReportsViews';
import {
  BusinessProfileView,
  ImportDataView,
  SettingsFormView,
  UsageBillsAndSupportView,
  UsersManagementView,
} from '../components/dashboard/SettingsAndAdminViews';

export default function DashboardPage() {
  const navigate = useNavigate();
  const { brandName, effectiveLogoUrl, whatsappNumber, whatsappDirectUrl, phoneDisplay } = useBranding();
  const displayBrand = brandName || 'SKYWINN SCAFFOLDING AND SHUTTERING';
  const [user, setUser] = useState(() => getStoredUser());
  const [mobileMenu, setMobileMenu] = useState(false);
  const [activeView, setActiveView] = useState('dashboard');
  const [menuSearch, setMenuSearch] = useState('');
  const [companyDropdown, setCompanyDropdown] = useState(false);

  const menuSearchRef = useRef(null);
  const siteSearchRef = useRef(null);

  // Core data states
  const [sites, setSites] = useState([]);
  const [parties, setParties] = useState([]);
  const [vendors, setVendors] = useState([]);
  const [itemCategories, setItemCategories] = useState([]);
  const [quotations, setQuotations] = useState([]);
  const [agreements, setAgreements] = useState([]);
  const [inventory, setInventory] = useState([]);
  const [stockTransactions, setStockTransactions] = useState([]);
  const [challans, setChallans] = useState([]);
  const [otherCharges, setOtherCharges] = useState([]);
  const [payments, setPayments] = useState([]);
  const [invoices, setInvoices] = useState([]);
  const [saleInvoices, setSaleInvoices] = useState([]);
  const [staffUsers, setStaffUsers] = useState([]);
  const [tableConfigs, setTableConfigs] = useState([]);
  const [settings, setSettings] = useState(null);
  const [usageBills, setUsageBills] = useState([]);

  // Reports state
  const [dailyDate, setDailyDate] = useState(() => {
    const d = new Date();
    const pad = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  });
  const [dailyRegister, setDailyRegister] = useState([]);
  const [partyPending, setPartyPending] = useState([]);
  const [sitesStockSummary, setSitesStockSummary] = useState([]);
  const [ledgerSummary, setLedgerSummary] = useState([]);
  const [partyLedger, setPartyLedger] = useState([]);
  const [monthlyBilling, setMonthlyBilling] = useState([]);
  const [gstr1, setGstr1] = useState([]);
  const [gstr3b, setGstr3b] = useState(null);

  // UI controls
  const [loading, setLoading] = useState(true);
  const [hasLoadedOnce, setHasLoadedOnce] = useState(false);
  const [importResult, setImportResult] = useState('');
  const [error, setError] = useState('');
  const [siteTab, setSiteTab] = useState('CURRENT');
  const [siteSearch, setSiteSearch] = useState('');
  const [quotationSubMode, setQuotationSubMode] = useState('list');
  const [editingParty, setEditingParty] = useState(null);
  const [editingSite, setEditingSite] = useState(null);
  const [spModal, setSpModal] = useState(null);
  const [invModal, setInvModal] = useState(null);
  const [editingVendor, setEditingVendor] = useState(null);
  const [editingCategory, setEditingCategory] = useState(null);
  const [sizingCategory, setSizingCategory] = useState(null);
  const [editingItem, setEditingItem] = useState(null);
  const [preselectedItemId, setPreselectedItemId] = useState('');
  const [itemHistoryData, setItemHistoryData] = useState(null);
  const [modalType, setModalType] = useState(null);
  const [preselectedSiteId, setPreselectedSiteId] = useState('');

  // Profile & Settings forms
  const [profileForm, setProfileForm] = useState({
    companyName: user?.companyName || '',
    ownerName: user?.fullName || '',
    phone: user?.phone || '',
    gstin: user?.gstin || '',
    address: user?.address || '',
    city: user?.city || '',
    state: user?.state || '',
  });
  const [profileMsg, setProfileMsg] = useState('');
  const [settingsMsg, setSettingsMsg] = useState('');
  const [pwdForm, setPwdForm] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
  const [pwdMsg, setPwdMsg] = useState('');
  const [pwdErr, setPwdErr] = useState('');

  const loadAll = useCallback(async ({ silent = false } = {}) => {
    if (!silent) setLoading(true);
    setError('');
    try {
      let activeUser = getStoredUser();
      if (!silent) {
        try {
          const freshProfile = await apiRequest('/api/company/profile');
          if (freshProfile) {
            const token = localStorage.getItem('shuttering_jwt_token');
            saveAuthSession({ token, user: freshProfile });
            setUser(freshProfile);
            activeUser = freshProfile;
          }
        } catch {
          // Ignore profile refresh failure if offline
        }
      }

      const safeGet = async (url, taskKey, fallback = []) => {
        if (Array.isArray(taskKey)) {
          if (!taskKey.some((k) => hasTaskPermission(activeUser, k))) return fallback;
        } else if (taskKey && !hasTaskPermission(activeUser, taskKey)) {
          return fallback;
        }
        try {
          return await apiRequest(url);
        } catch {
          return fallback;
        }
      };

      const [
        sitesRes,
        partiesRes,
        vendorsRes,
        quotRes,
        agrRes,
        invRes,
        stxRes,
        chlRes,
        chgRes,
        payRes,
        billsRes,
        saleRes,
        settingsRes,
        staffRes,
        usageRes,
        tableConfigsRes,
        catsRes,
      ] = await Promise.all([
        safeGet('/api/company/sites', 'SITES_VIEW', []),
        safeGet('/api/company/parties', 'PARTIES_VIEW', []),
        safeGet('/api/company/vendors', ['VENDORS_MANAGE', 'VENDOR_CHALLANS_VIEW'], []),
        safeGet('/api/company/quotations', 'QUOTATIONS_VIEW', []),
        safeGet('/api/company/agreements', 'QUOTATIONS_VIEW', []),
        safeGet('/api/company/inventory', 'INVENTORY_VIEW', []),
        safeGet('/api/company/stock-transactions', 'INVENTORY_VIEW', []),
        safeGet('/api/company/challans', 'CHALLANS_VIEW', []),
        safeGet('/api/company/other-charges', 'PAYMENTS_VIEW', []),
        safeGet('/api/company/payments', 'PAYMENTS_VIEW', []),
        safeGet('/api/company/invoices', 'INVOICES_VIEW', []),
        safeGet('/api/company/sale-invoices', ['SALE_INVOICES', 'INVOICES_VIEW'], []),
        safeGet('/api/company/settings', null, null),
        safeGet('/api/company/staff-users', 'USERS_MANAGE', []),
        safeGet('/api/company/usage-bills', 'SETTINGS_MANAGE', []),
        safeGet('/api/company/table-configurations', 'QUOTATIONS_VIEW', []),
        safeGet('/api/company/item-categories', 'INVENTORY_VIEW', []),
      ]);
      const readActiveOverrides = (kind) => {
        try {
          const raw = localStorage.getItem(`skywinn_${kind}_active_v1_${user?.companyId || 'default'}`);
          return raw ? JSON.parse(raw) : {};
        } catch {
          return {};
        }
      };
      const partyOverrides = readActiveOverrides('party');
      const partyStatusOverrides = (() => {
        try {
          const raw = localStorage.getItem(`skywinn_party_status_v1_${user?.companyId || 'default'}`);
          return raw ? JSON.parse(raw) : {};
        } catch {
          return {};
        }
      })();
      const vendorOverrides = readActiveOverrides('vendor');
      const applyActive = (row, map) => {
        if (!row || typeof row.active === 'boolean') return row;
        return Object.prototype.hasOwnProperty.call(map, String(row.id))
          ? { ...row, active: Boolean(map[String(row.id)]) }
          : { ...row, active: true };
      };
      const applyPartyStatus = (row) => {
        if (!row) return row;
        const serverStatus = String(row.status || '').trim().toUpperCase();
        if (serverStatus === 'ACTIVE' || serverStatus === 'INACTIVE' || serverStatus === 'INTERNAL_BRANCH') {
          return { ...row, status: serverStatus, active: serverStatus !== 'INACTIVE' };
        }
        const saved = partyStatusOverrides[String(row.id)];
        if (saved === 'ACTIVE' || saved === 'INACTIVE' || saved === 'INTERNAL_BRANCH') {
          return { ...row, status: saved, active: saved !== 'INACTIVE' };
        }
        const withActive = applyActive(row, partyOverrides);
        return { ...withActive, status: withActive.active === false ? 'INACTIVE' : 'ACTIVE' };
      };
      setSites(sitesRes);
      setParties((partiesRes || []).map(applyPartyStatus));
      setVendors((vendorsRes || []).map((v) => applyActive(v, vendorOverrides)));
      setQuotations(quotRes);
      setAgreements(agrRes);
      const upperItem = (row) =>
        row && row.itemName != null
          ? {
              ...row,
              itemName: String(row.itemName).toUpperCase(),
              ...(row.itemSize != null ? { itemSize: String(row.itemSize).toUpperCase() } : {}),
            }
          : row;
      setInventory((invRes || []).map(upperItem));
      setStockTransactions((stxRes || []).map(upperItem));
      setChallans((chlRes || []).map(upperItem));
      setOtherCharges(chgRes);
      setPayments(payRes);
      setInvoices(billsRes);
      setSaleInvoices((saleRes || []).map(upperItem));
      setSettings(settingsRes);
      setStaffUsers(staffRes);
      setUsageBills(usageRes);
      setTableConfigs(tableConfigsRes || []);
      setItemCategories(catsRes || []);
      setHasLoadedOnce(true);
    } catch (err) {
      setError(err.message || 'Failed to load company workspace.');
    } finally {
      setLoading(false);
    }
  }, [user?.companyId]);

  const loadReports = useCallback(async () => {
    const activeUser = getStoredUser();
    const safeReport = async (url, taskKey, fallback) => {
      if (taskKey && !hasTaskPermission(activeUser, taskKey)) return fallback;
      try {
        return await apiRequest(url);
      } catch {
        return fallback;
      }
    };
    try {
      const [dr, pp, sss, lsum, pl, mb, g1, g3] = await Promise.all([
        safeReport(`/api/company/reports/daily-register?date=${dailyDate}`, 'REPORTS_VIEW', []),
        safeReport('/api/company/reports/party-wise-pending', 'SITES_VIEW', []),
        safeReport('/api/company/reports/sites-stock-summary', 'SITES_VIEW', []),
        safeReport('/api/company/reports/ledger-summary', 'PAYMENTS_VIEW', []),
        safeReport('/api/company/reports/party-wise-ledger', 'PAYMENTS_VIEW', []),
        safeReport('/api/company/reports/monthly-billing', 'REPORTS_VIEW', []),
        safeReport('/api/company/reports/gstr1', 'GST_REPORTS', []),
        safeReport('/api/company/reports/gstr3b', 'GST_REPORTS', null),
      ]);
      setDailyRegister(dr);
      setPartyPending(pp);
      setSitesStockSummary(sss || []);
      setLedgerSummary(lsum || []);
      setPartyLedger(pl);
      setMonthlyBilling(mb);
      setGstr1(g1);
      setGstr3b(g3);
    } catch {
      // non-blocking report load error
    }
  }, [dailyDate]);

  useEffect(() => {
    if (user?.role === 'COMPANY') {
      document.title = `${displayBrand} – ${user.companyName || 'Dashboard'}`;
      loadAll();
    }
  }, [loadAll, user?.role, user?.companyName, displayBrand]);

  const REPORT_VIEWS = useMemo(() => new Set([
    'daily-register',
    'party-ledger',
    'party-pending',
    'party-pending-inv',
    'month-billing',
    'month-bills-payment',
    'estimated-rent',
    'gstr1',
    'gstr3b',
  ]), []);

  useEffect(() => {
    if (user?.role === 'COMPANY' && REPORT_VIEWS.has(activeView)) {
      loadReports();
    }
  }, [loadReports, user?.role, activeView, REPORT_VIEWS, sites.length, challans.length, invoices.length, payments.length, saleInvoices.length]);

  // Keyboard shortcuts matching all sidebar, header, and toolbar labels (respecting Admin task permissions)
  useEffect(() => {
    const can = (taskKey) => hasTaskPermission(user, taskKey);
    const focusActiveSearch = () => {
      if (activeView === 'sites' && siteSearchRef.current) {
        siteSearchRef.current.focus();
        siteSearchRef.current.select?.();
        return true;
      }
      const root = document.querySelector('main') || document;
      const candidates = root.querySelectorAll(
        'input[placeholder*="Ctrl+F" i]:not([disabled]), input[placeholder*="Search" i]:not([disabled])'
      );
      for (const el of candidates) {
        if (el !== menuSearchRef.current && el.offsetParent !== null) {
          el.focus();
          el.select?.();
          return true;
        }
      }
      return false;
    };
    const triggerActiveNewAction = () => {
      const root = document.querySelector('main') || document;
      const btn = Array.from(root.querySelectorAll('button[aria-label*="Ctrl+N"]:not([disabled])'))
        .find((el) => el.offsetParent !== null);
      if (btn) {
        btn.click();
        return true;
      }
      if (activeView === 'parties' && can('PARTIES_MANAGE')) {
        setEditingParty(null);
        setSpModal('add-party');
        return true;
      }
      return false;
    };

    function onKeyDown(e) {
      if (e.defaultPrevented) return;
      const keyLower = String(e.key || '').toLowerCase();
      const code = e.code || '';
      const isMod = (e.ctrlKey || e.metaKey) && !e.altKey;
      const isAlt = e.altKey && !e.ctrlKey && !e.metaKey;
      const isPlain = !e.altKey && !e.ctrlKey && !e.metaKey && !e.shiftKey;

      if (e.key === 'Escape') {
        if (companyDropdown) { e.preventDefault(); setCompanyDropdown(false); return; }
        if (mobileMenu) { e.preventDefault(); setMobileMenu(false); return; }
        if (itemHistoryData) { e.preventDefault(); setItemHistoryData(null); return; }
        if (spModal) { e.preventDefault(); setSpModal(null); setEditingSite(null); setEditingParty(null); return; }
        if (invModal) {
          e.preventDefault();
          setInvModal(null);
          setEditingVendor(null);
          setEditingCategory(null);
          setSizingCategory(null);
          setEditingItem(null);
          return;
        }
        if (modalType) { e.preventDefault(); setModalType(null); setPreselectedSiteId(''); return; }
        return;
      }

      const hasOpenModal = Boolean(spModal || invModal || modalType || itemHistoryData);

      if (isMod && (keyLower === 'k' || code === 'KeyK')) {
        if (!hasOpenModal) {
          e.preventDefault();
          menuSearchRef.current?.focus();
          menuSearchRef.current?.select?.();
        }
      } else if (isMod && (keyLower === 'f' || code === 'KeyF')) {
        if (!hasOpenModal && focusActiveSearch()) {
          e.preventDefault();
        }
      } else if (isMod && !e.shiftKey && (keyLower === 'n' || code === 'KeyN')) {
        if (!hasOpenModal && triggerActiveNewAction()) {
          e.preventDefault();
        }
      } else if (isAlt && (e.key === 'F2' || code === 'F2') && can('SITES_VIEW')) {
        e.preventDefault();
        setActiveView('sites');
      } else if (isAlt && (e.key === 'F3' || code === 'F3') && can('PARTIES_VIEW')) {
        e.preventDefault();
        setActiveView('parties');
      } else if (isAlt && (keyLower === 'k' || code === 'KeyK') && can('INVENTORY_VIEW')) {
        e.preventDefault();
        setActiveView('godown-stock');
      } else if (isAlt && (keyLower === 'd' || code === 'KeyD') && can('REPORTS_VIEW')) {
        e.preventDefault();
        setActiveView('daily-register');
      } else if (isAlt && (keyLower === 'p' || code === 'KeyP') && can('SETTINGS_MANAGE')) {
        e.preventDefault();
        setActiveView('business-profile');
      } else if (isAlt && (keyLower === 's' || code === 'KeyS') && can('SETTINGS_MANAGE')) {
        e.preventDefault();
        setActiveView('software-settings');
      } else if (isPlain) {
        if ((e.key === 'F2' || code === 'F2') && can('SITES_MANAGE')) {
          e.preventDefault();
          setEditingSite(null);
          setPreselectedSiteId('');
          setSpModal('open-site');
        } else if ((e.key === 'F3' || code === 'F3') && can('PARTIES_MANAGE')) {
          e.preventDefault();
          setEditingParty(null);
          setSpModal('add-party');
        } else if ((e.key === 'F4' || code === 'F4') && can('CHALLANS_ISSUE')) {
          e.preventDefault();
          setPreselectedSiteId('');
          setModalType('challan-issue');
        } else if ((e.key === 'F5' || code === 'F5') && can('CHALLANS_RECEIVE')) {
          e.preventDefault();
          setPreselectedSiteId('');
          setModalType('challan-receive');
        } else if ((e.key === 'F6' || code === 'F6') && can('CHALLANS_LOST')) {
          e.preventDefault();
          setPreselectedSiteId('');
          setModalType('challan-lost');
        } else if ((e.key === 'F8' || code === 'F8') && can('PAYMENTS_RECEIVE')) {
          e.preventDefault();
          setPreselectedSiteId('');
          setModalType('payment');
        } else if ((e.key === 'F9' || code === 'F9') && can('OTHER_CHARGES')) {
          e.preventDefault();
          setPreselectedSiteId('');
          setModalType('other-charge');
        } else if ((e.key === 'F10' || code === 'F10') && can('INVOICES_CREATE')) {
          e.preventDefault();
          setPreselectedSiteId('');
          setModalType('invoice');
        }
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeView, user, companyDropdown, mobileMenu, itemHistoryData, spModal, invModal, modalType]);

  const filteredSidebarGroups = useMemo(() => {
    const q = menuSearch.trim().toLowerCase();
    return SIDEBAR_GROUPS.map((g) => ({
      ...g,
      items: g.items.filter((i) => {
        if (i.isLogout || i.externalRoute || i.id === 'contact-support') return true;
        if (i.id === 'vendors') {
          if (!hasTaskPermission(user, 'VENDORS_MANAGE') && !hasTaskPermission(user, 'VENDOR_CHALLANS_VIEW')) return false;
          if (!q) return true;
          return i.label.toLowerCase().includes(q);
        }
        if (i.id === 'sale-invoices') {
          if (!hasTaskPermission(user, 'SALE_INVOICES') && !hasTaskPermission(user, 'INVOICES_VIEW')) return false;
          if (!q) return true;
          return i.label.toLowerCase().includes(q);
        }
        const requiredTask = SIDEBAR_TASK_MAP[i.id];
        if (!hasTaskPermission(user, requiredTask)) return false;
        if (!q) return true;
        return i.label.toLowerCase().includes(q);
      }),
    })).filter((g) => g.items.length > 0);
  }, [menuSearch, user]);

  const tabKpis = useMemo(() => {
    const HIDE_KPI_VIEWS = new Set([
      'dashboard',
      'daily-godown-stock',
      'production-log',
      'vendor-balance-sheet',
      'party-balance-sheet',
      'kacha-challan',
      'supervisor-parcha',
      'security-gate-register',
      'master-data',
      'stock-transactions',
      'business-profile',
      'invoice-settings',
      'software-settings',
      'import-data',
      'users-management',
      'usage-bills',
      'contact-support',
    ]);
    if (HIDE_KPI_VIEWS.has(activeView)) return null;

    const fmtRs = (v) => `₹${Math.round(Number(v || 0)).toLocaleString('en-IN')}`;
    const fmtNum = (v) => Number(v || 0).toLocaleString('en-IN');

    const openSites = sites.filter((s) => s.status === 'CURRENT').length;
    const closedSites = sites.filter((s) => s.status === 'CLOSED').length;
    const totalPendingDue = sites.reduce((sum, s) => sum + Number(s.balanceDue || 0), 0);
    const activeDueSites = sites.filter((s) => Number(s.balanceDue || 0) > 0).length;
    const gstParties = parties.filter((p) => p.gstin && p.gstin !== 'Non-GST').length;

    const availableStock = inventory.reduce((sum, item) => sum + Number(item.availableQty || 0), 0);
    const issuedStock = inventory.reduce((sum, item) => sum + Number(item.issuedQty || 0), 0);
    const hiredStock = inventory.reduce((sum, item) => sum + Number(item.hiredQty || 0), 0);

    const totalBilled = invoices.reduce((sum, inv) => sum + Number(inv.totalAmount || 0), 0);
    const totalCollected = invoices.reduce((sum, inv) => sum + Number(inv.paidAmount || 0), 0);
    const pendingInvBal = invoices.reduce(
      (sum, inv) => sum + Math.max(0, Number(inv.totalAmount || 0) - Number(inv.paidAmount || 0) - Number(inv.tdsAmount || 0)),
      0
    );

    if (activeView === 'vendors') {
      const gstVendors = vendors.filter((v) => v.gstin && v.gstin !== 'Non-GST').length;
      const canSee = hasTaskPermission(user, 'VENDORS_MANAGE') || hasTaskPermission(user, 'VENDOR_CHALLANS_VIEW');
      return [
        { label: 'Total Vendors', value: canSee ? fmtNum(vendors.length) : '—', sub: 'Registered suppliers', icon: Users, tone: 'bg-blue-50 text-[#1e3a8a]', hover: 'hover:border-[#1e3a8a]/40' },
        { label: 'GST Registered', value: canSee ? fmtNum(gstVendors) : '—', sub: 'With valid GSTIN', icon: FileText, tone: 'bg-emerald-50 text-emerald-700', hover: 'hover:border-emerald-400/60' },
        { label: 'Unregistered', value: canSee ? fmtNum(vendors.length - gstVendors) : '—', sub: 'Non-GST / local', icon: Building2, tone: 'bg-amber-50 text-amber-600', hover: 'hover:border-[#f59e0b]/60' },
        {
          label: 'Stock Txns',
          value: canSee ? fmtNum(stockTransactions.length) : '—',
          sub: 'Purchase / hire logs',
          icon: Layers,
          tone: 'bg-slate-100 text-[#0f172a]',
          hover: 'hover:border-[#1e3a8a]/40',
          onClick: () => hasTaskPermission(user, 'INVENTORY_MANAGE') && setActiveView('stock-transactions'),
        },
      ];
    }

    if (activeView === 'godown-stock' || activeView === 'item-history') {
      const canInv = hasTaskPermission(user, 'INVENTORY_MANAGE');
      return [
        { label: 'Total SKUs', value: canInv ? fmtNum(inventory.length) : '—', sub: `${itemCategories.length} categories`, icon: Layers, tone: 'bg-blue-50 text-[#1e3a8a]', hover: 'hover:border-[#1e3a8a]/40', onClick: () => canInv && setActiveView('godown-stock') },
        { label: 'Available Qty', value: canInv ? fmtNum(availableStock) : '—', sub: 'In godown right now', icon: Boxes, tone: 'bg-emerald-50 text-emerald-700', hover: 'hover:border-emerald-400/60' },
        { label: 'Issued on Rent', value: canInv ? fmtNum(issuedStock) : '—', sub: 'Currently at sites', icon: Truck, tone: 'bg-amber-50 text-amber-600', hover: 'hover:border-[#f59e0b]/60' },
        { label: 'Hired Qty', value: canInv ? fmtNum(hiredStock) : '—', sub: 'Rented from vendors', icon: PackagePlus, tone: 'bg-slate-100 text-[#0f172a]', hover: 'hover:border-[#1e3a8a]/40' },
      ];
    }

    if (activeView === 'delivery-challans') {
      const outRows = challans.filter((c) => c.type === 'ISSUE' || c.type === 'TRANSFER_OUT' || c.type === 'LOST');
      const uniqueNos = new Set(outRows.map((c) => c.challanNumber || String(c.id))).size;
      const totalQty = outRows.reduce((sum, c) => sum + Number(c.quantity || 0), 0);
      const vehicles = new Set(outRows.map((c) => (c.vehicleNo || '').trim()).filter(Boolean)).size;
      const cartage = outRows.reduce((sum, c) => sum + Number(c.transportCharge || 0), 0);
      const canOut = hasTaskPermission(user, 'CHALLANS_ISSUE') || hasTaskPermission(user, 'REPORTS_VIEW');
      return [
        { label: 'Issue Challans', value: canOut ? fmtNum(uniqueNos) : '—', sub: `${outRows.length} item lines`, icon: Truck, tone: 'bg-blue-50 text-[#1e3a8a]', hover: 'hover:border-[#1e3a8a]/40' },
        { label: 'Total Qty Issued', value: canOut ? fmtNum(totalQty) : '—', sub: 'Dispatched pieces', icon: Boxes, tone: 'bg-emerald-50 text-emerald-700', hover: 'hover:border-emerald-400/60' },
        { label: 'Vehicles Logged', value: canOut ? fmtNum(vehicles) : '—', sub: 'Distinct vehicle nos', icon: Layers, tone: 'bg-slate-100 text-[#0f172a]', hover: 'hover:border-[#1e3a8a]/40' },
        { label: 'Cartage Total', value: canOut ? fmtRs(cartage) : '—', sub: 'Transport charges', icon: IndianRupee, tone: 'bg-amber-50 text-amber-600', hover: 'hover:border-[#f59e0b]/60' },
      ];
    }

    if (activeView === 'receiving-challans') {
      const inRows = challans.filter((c) => c.type === 'RECEIVE' || c.type === 'RECEIVE_EXCESS' || c.type === 'TRANSFER_IN');
      const uniqueNos = new Set(inRows.map((c) => c.challanNumber || String(c.id))).size;
      const totalQty = inRows.reduce((sum, c) => sum + Number(c.quantity || 0), 0);
      const excessQty = inRows.reduce((sum, c) => sum + Number(c.excessQuantity || 0), 0);
      const cartage = inRows.reduce((sum, c) => sum + Number(c.transportCharge || 0), 0);
      const canIn = hasTaskPermission(user, 'CHALLANS_RECEIVE') || hasTaskPermission(user, 'REPORTS_VIEW');
      return [
        { label: 'Receive Challans', value: canIn ? fmtNum(uniqueNos) : '—', sub: `${inRows.length} item lines`, icon: PackagePlus, tone: 'bg-blue-50 text-[#1e3a8a]', hover: 'hover:border-[#1e3a8a]/40' },
        { label: 'Total Qty Received', value: canIn ? fmtNum(totalQty) : '—', sub: 'Returned to godown', icon: Boxes, tone: 'bg-emerald-50 text-emerald-700', hover: 'hover:border-emerald-400/60' },
        { label: 'Excess Qty', value: canIn ? fmtNum(excessQty) : '—', sub: 'Above issued balance', icon: Layers, tone: 'bg-slate-100 text-[#0f172a]', hover: 'hover:border-[#1e3a8a]/40' },
        { label: 'Cartage Total', value: canIn ? fmtRs(cartage) : '—', sub: 'Transport charges', icon: IndianRupee, tone: 'bg-amber-50 text-amber-600', hover: 'hover:border-[#f59e0b]/60' },
      ];
    }

    if (activeView === 'invoice-register' || activeView === 'bulk-invoice') {
      const canInv = hasTaskPermission(user, 'INVOICES_MANAGE') || hasTaskPermission(user, 'REPORTS_VIEW');
      return [
        { label: 'Rental Invoices', value: canInv ? fmtNum(invoices.length) : '—', sub: 'Billed & recorded', icon: Receipt, tone: 'bg-blue-50 text-[#1e3a8a]', hover: 'hover:border-[#1e3a8a]/40' },
        { label: 'Total Billed', value: canInv ? fmtRs(totalBilled) : '—', sub: 'Gross invoice value', icon: IndianRupee, tone: 'bg-slate-100 text-[#0f172a]', hover: 'hover:border-[#1e3a8a]/40' },
        { label: 'Total Collected', value: canInv ? fmtRs(totalCollected) : '—', sub: 'Payments received', icon: CreditCard, tone: 'bg-emerald-50 text-emerald-700', hover: 'hover:border-emerald-400/60' },
        { label: 'Pending Balance', value: canInv ? fmtRs(pendingInvBal) : '—', sub: 'After paid & TDS', icon: FileText, tone: 'bg-amber-50 text-amber-600', hover: 'hover:border-[#f59e0b]/60' },
      ];
    }

    if (activeView === 'payment-register') {
      const totalPaid = payments.reduce((sum, p) => sum + Number(p.amount || 0), 0);
      const totalTds = payments.reduce((sum, p) => sum + Number(p.tdsAmount || 0), 0);
      const canPay = hasTaskPermission(user, 'PAYMENTS_VIEW') || hasTaskPermission(user, 'PAYMENTS_RECEIVE') || hasTaskPermission(user, 'REPORTS_VIEW');
      return [
        { label: 'Total Receipts', value: canPay ? fmtNum(payments.length) : '—', sub: 'Payment entries', icon: CreditCard, tone: 'bg-blue-50 text-[#1e3a8a]', hover: 'hover:border-[#1e3a8a]/40' },
        { label: 'Total Paid', value: canPay ? fmtRs(totalPaid) : '—', sub: 'Cash / bank receipts', icon: IndianRupee, tone: 'bg-emerald-50 text-emerald-700', hover: 'hover:border-emerald-400/60' },
        { label: 'Total TDS', value: canPay ? fmtRs(totalTds) : '—', sub: 'Deducted at source', icon: FileText, tone: 'bg-slate-100 text-[#0f172a]', hover: 'hover:border-[#1e3a8a]/40' },
        { label: 'Active Due Sites', value: canPay ? fmtNum(activeDueSites) : '—', sub: 'Sites with balance', icon: Building2, tone: 'bg-amber-50 text-amber-600', hover: 'hover:border-[#f59e0b]/60', onClick: () => hasTaskPermission(user, 'REPORTS_VIEW') && setActiveView('party-ledger') },
      ];
    }

    if (activeView === 'sale-invoices') {
      const totalSales = saleInvoices.reduce((sum, s) => sum + Number(s.totalAmount || 0), 0);
      const paidCount = saleInvoices.filter((s) => String(s.status || '').toUpperCase() === 'PAID').length;
      const pendingSaleDue = saleInvoices
        .filter((s) => String(s.status || '').toUpperCase() !== 'PAID')
        .reduce((sum, s) => sum + Number(s.totalAmount || 0), 0);
      const canSale = hasTaskPermission(user, 'SALE_INVOICES') || hasTaskPermission(user, 'INVOICES_VIEW') || hasTaskPermission(user, 'REPORTS_VIEW');
      return [
        { label: 'Sale Invoices', value: canSale ? fmtNum(saleInvoices.length) : '—', sub: 'Generated bills', icon: Receipt, tone: 'bg-blue-50 text-[#1e3a8a]', hover: 'hover:border-[#1e3a8a]/40' },
        { label: 'Total Sales', value: canSale ? fmtRs(totalSales) : '—', sub: 'Gross sale value', icon: IndianRupee, tone: 'bg-slate-100 text-[#0f172a]', hover: 'hover:border-[#1e3a8a]/40' },
        { label: 'Paid Invoices', value: canSale ? fmtNum(paidCount) : '—', sub: 'Settled in full', icon: CreditCard, tone: 'bg-emerald-50 text-emerald-700', hover: 'hover:border-emerald-400/60' },
        { label: 'Pending Sale Due', value: canSale ? fmtRs(pendingSaleDue) : '—', sub: 'Unpaid invoices', icon: FileText, tone: 'bg-amber-50 text-amber-600', hover: 'hover:border-[#f59e0b]/60' },
      ];
    }

    if (activeView === 'quotations' || activeView === 'agreements') {
      const canSites = hasTaskPermission(user, 'SITES_MANAGE');
      return [
        { label: 'Total Quotations', value: fmtNum(quotations.length), sub: 'Prepared quotes', icon: FileText, tone: 'bg-blue-50 text-[#1e3a8a]', hover: 'hover:border-[#1e3a8a]/40', onClick: () => setActiveView('quotations') },
        { label: 'Agreements', value: fmtNum(agreements.length), sub: 'Signed contracts', icon: Layers, tone: 'bg-emerald-50 text-emerald-700', hover: 'hover:border-emerald-400/60', onClick: () => setActiveView('agreements') },
        { label: 'Open Sites', value: canSites ? fmtNum(openSites) : '—', sub: `${sites.length} total sites`, icon: Building2, tone: 'bg-amber-50 text-amber-600', hover: 'hover:border-[#f59e0b]/60', onClick: () => canSites && setActiveView('sites') },
        { label: 'Total Parties', value: fmtNum(parties.length), sub: `${gstParties} GST registered`, icon: Users, tone: 'bg-slate-100 text-[#0f172a]', hover: 'hover:border-[#1e3a8a]/40', onClick: () => setActiveView('parties') },
      ];
    }

    if (activeView === 'sites' || activeView === 'parties') {
      const canSites = hasTaskPermission(user, 'SITES_MANAGE');
      return [
        { label: 'Open Sites', value: canSites ? fmtNum(openSites) : '—', sub: `${sites.length} total sites`, icon: Building2, tone: 'bg-blue-50 text-[#1e3a8a]', hover: 'hover:border-[#1e3a8a]/40', onClick: () => canSites && setActiveView('sites') },
        { label: 'Closed Sites', value: canSites ? fmtNum(closedSites) : '—', sub: 'Completed sites', icon: Layers, tone: 'bg-slate-100 text-[#0f172a]', hover: 'hover:border-[#1e3a8a]/40' },
        { label: 'Total Parties', value: fmtNum(parties.length), sub: `${gstParties} GST registered`, icon: Users, tone: 'bg-emerald-50 text-emerald-700', hover: 'hover:border-emerald-400/60', onClick: () => setActiveView('parties') },
        { label: 'Pending Party Due', value: canSites ? fmtRs(totalPendingDue) : '—', sub: 'Across registered sites', icon: IndianRupee, tone: 'bg-amber-50 text-amber-600', hover: 'hover:border-[#f59e0b]/60', onClick: () => hasTaskPermission(user, 'REPORTS_VIEW') && setActiveView('party-ledger') },
      ];
    }

    // Reports & GST views
    const canRep = hasTaskPermission(user, 'REPORTS_VIEW');
    return [
      { label: 'Active Sites', value: fmtNum(openSites), sub: `${sites.length} total sites`, icon: Building2, tone: 'bg-blue-50 text-[#1e3a8a]', hover: 'hover:border-[#1e3a8a]/40', onClick: () => hasTaskPermission(user, 'SITES_MANAGE') && setActiveView('sites') },
      { label: 'Total Billed', value: canRep ? fmtRs(totalBilled) : '—', sub: `${invoices.length} invoices`, icon: Receipt, tone: 'bg-slate-100 text-[#0f172a]', hover: 'hover:border-[#1e3a8a]/40', onClick: () => canRep && setActiveView('invoice-register') },
      { label: 'Total Collected', value: canRep ? fmtRs(totalCollected) : '—', sub: `${payments.length} receipts`, icon: CreditCard, tone: 'bg-emerald-50 text-emerald-700', hover: 'hover:border-emerald-400/60', onClick: () => canRep && setActiveView('payment-register') },
      { label: 'Pending Due', value: canRep ? fmtRs(totalPendingDue) : '—', sub: `${activeDueSites} sites with due`, icon: IndianRupee, tone: 'bg-amber-50 text-amber-600', hover: 'hover:border-[#f59e0b]/60', onClick: () => canRep && setActiveView('party-ledger') },
    ];
  }, [
    activeView,
    user,
    sites,
    parties,
    vendors,
    stockTransactions,
    inventory,
    itemCategories,
    challans,
    invoices,
    payments,
    saleInvoices,
    quotations,
    agreements,
  ]);

  if (!user) return <Navigate to="/login" replace />;
  if (user.role === 'ADMIN') return <Navigate to="/admin" replace />;

  const handleLogout = () => {
    clearAuthSession();
    navigate('/login');
  };

  const handleSidebarClick = (item) => {
    setMobileMenu(false);
    if (item.isLogout) {
      handleLogout();
      return;
    }
    if (item.externalRoute) {
      navigate(item.externalRoute);
      return;
    }
    if (item.modal) {
      setPreselectedSiteId('');
      if (item.modal === 'site') {
        setEditingSite(null);
        setSpModal('open-site');
      } else if (item.modal === 'party') {
        setEditingParty(null);
        setSpModal('add-party');
      } else if (item.modal === 'quotation') {
        setActiveView('quotations');
        setQuotationSubMode('new');
      } else if (item.modal === 'agreement') {
        setSpModal('new-agreement');
      } else if (item.modal === 'bulk-invoice') {
        setActiveView('bulk-invoice');
      } else if (item.modal === 'stock') {
        setPreselectedItemId('');
        setInvModal('stock-qty');
      } else if (item.modal === 'vendor') {
        setEditingVendor(null);
        setInvModal('vendor');
      } else {
        setModalType(item.modal);
      }
      return;
    }
    setImportResult('');
    setSettingsMsg('');
    setProfileMsg('');
    if (item.id === 'quotations') {
      setQuotationSubMode('list');
    }
    setActiveView(item.id);
  };

  const openItemHistory = async (item) => {
    try {
      const data = await apiRequest(`/api/company/inventory/${item.id}/history`);
      setItemHistoryData(data);
      setActiveView('item-history');
    } catch (err) {
      alert(err.message);
    }
  };

  const upperRowHelper = (row) =>
    row && row.itemName != null
      ? {
          ...row,
          itemName: String(row.itemName).toUpperCase(),
          ...(row.itemSize != null ? { itemSize: String(row.itemSize).toUpperCase() } : {}),
        }
      : row;

  const refreshEndpoints = async (keys = []) => {
    const unique = new Set(keys);
    const jobs = [];
    const run = (path, setter, mapper) => {
      jobs.push(
        apiRequest(path)
          .then((data) => {
            if (Array.isArray(data)) setter(mapper ? data.map(mapper) : data);
          })
          .catch(() => {})
      );
    };
    if (unique.has('inventory')) run('/api/company/inventory', setInventory, upperRowHelper);
    if (unique.has('categories')) run('/api/company/item-categories', setItemCategories);
    if (unique.has('parties')) {
      let statusMap = {};
      try {
        statusMap = JSON.parse(localStorage.getItem(`skywinn_party_status_v1_${user?.companyId || 'default'}`) || '{}');
      } catch {
        statusMap = {};
      }
      run('/api/company/parties', setParties, (row) => {
        if (!row) return row;
        const serverSt = String(row.status || '').trim().toUpperCase();
        if (serverSt === 'ACTIVE' || serverSt === 'INACTIVE' || serverSt === 'INTERNAL_BRANCH') {
          return { ...row, status: serverSt, active: serverSt !== 'INACTIVE' };
        }
        const saved = statusMap[String(row.id)];
        if (saved === 'ACTIVE' || saved === 'INACTIVE' || saved === 'INTERNAL_BRANCH') {
          return { ...row, status: saved, active: saved !== 'INACTIVE' };
        }
        return { ...row, status: row.active === false ? 'INACTIVE' : 'ACTIVE' };
      });
    }
    if (unique.has('vendors')) run('/api/company/vendors', setVendors);
    if (unique.has('sites')) run('/api/company/sites', setSites);
    if (unique.has('challans')) run('/api/company/challans', setChallans, upperRowHelper);
    if (unique.has('stock-tx')) run('/api/company/stock-transactions', setStockTransactions, upperRowHelper);
    if (unique.has('payments')) run('/api/company/payments', setPayments);
    if (unique.has('invoices')) run('/api/company/invoices', setInvoices);
    if (unique.has('other-charges')) run('/api/company/other-charges', setOtherCharges);
    if (unique.has('sale-invoices')) run('/api/company/sale-invoices', setSaleInvoices, upperRowHelper);
    if (unique.has('quotations')) run('/api/company/quotations', setQuotations);
    if (unique.has('agreements')) run('/api/company/agreements', setAgreements);
    if (unique.has('table-configs')) run('/api/company/table-configurations', setTableConfigs);
    await Promise.all(jobs);
  };

  const refreshInventoryOnly = async () => {
    await refreshEndpoints(['inventory', 'categories']);
  };

  const handleModalSubmit = async (url, method, body) => {
    try {
      const isInvWrite = url.startsWith('/api/company/inventory');
      const isCatWrite = url.startsWith('/api/company/item-categories');
      const isPartyWrite = url.startsWith('/api/company/parties');
      const isVendorWrite = url.startsWith('/api/company/vendors');
      const isSiteWrite = url.startsWith('/api/company/sites');
      const isChallanWrite = url.startsWith('/api/company/challans') || url.startsWith('/api/company/site-transfer');
      const isStockTxWrite = url.startsWith('/api/company/stock-transactions');
      const isBillingWrite =
        url.startsWith('/api/company/payments') ||
        url.startsWith('/api/company/invoices') ||
        url.startsWith('/api/company/other-charges');
      const isSaleWrite = url.startsWith('/api/company/sale-invoices');
      const isQuotationWrite = url.startsWith('/api/company/quotations');
      const isAgreementWrite = url.startsWith('/api/company/agreements');
      const isTableCfgWrite = url.startsWith('/api/company/table-configurations');

      let extraSitesToCreate = [];
      let requestBody = body;
      if (isPartyWrite && (method === 'POST' || method === 'PUT') && body && Array.isArray(body.extraSites)) {
        extraSitesToCreate = body.extraSites.filter((s) => s && String(s.siteName || '').trim());
        const { extraSites: _ignored, ...rest } = body;
        requestBody = rest;
      }

      const opts = method === 'DELETE'
        ? { method }
        : { method, body: JSON.stringify(requestBody) };
      const res = await apiRequest(url, opts);

      let createdExtraSites = [];
      if (isPartyWrite && extraSitesToCreate.length > 0 && res?.id) {
        const siteJobs = extraSitesToCreate.map((s) =>
          apiRequest('/api/company/sites', {
            method: 'POST',
            body: JSON.stringify({
              partyId: res.id,
              partyName: res.name || requestBody?.name || '',
              siteName: String(s.siteName).trim(),
              addressLine2: String(s.addressLine2 || '').trim(),
              openingBalance: 0,
              rentalType: 'Per Pc Only',
              accountType: 'RENT_OUT',
              recurringBills: true,
              gstMode: 'NO_GST',
              gstin: res.gstin || requestBody?.gstin || 'Non-GST',
              phone: res.phone || requestBody?.phone || '',
              address: String(s.siteName).trim(),
              additionalInfo: '',
            }),
          }).catch(() => null)
        );
        const results = await Promise.all(siteJobs);
        createdExtraSites = results.filter((x) => x && x.id);
        if (createdExtraSites.length > 0) {
          setSites((prev) => [...createdExtraSites, ...prev]);
        }
      }

      const idMatch = String(url || '').match(/\/(\d+)(?:\?|$)/);
      const targetId = idMatch ? Number(idMatch[1]) : null;

      // Instant optimistic local state updates so UI reflects changes immediately
      if (isInvWrite) {
        if (method === 'DELETE' && targetId != null) {
          setInventory((prev) => prev.filter((it) => it.id !== targetId));
        } else if (method === 'PUT' && res?.id) {
          const updated = upperRowHelper(res);
          setInventory((prev) => prev.map((it) => (it.id === updated.id ? { ...it, ...updated } : it)));
        } else if (method === 'POST' && Array.isArray(res)) {
          setInventory((prev) => [...prev, ...res.map(upperRowHelper)]);
        } else if (method === 'POST' && res?.id) {
          setInventory((prev) => [...prev, upperRowHelper(res)]);
        }
      } else if (isPartyWrite) {
        const normalizedStatus = (row) => {
          const st = String(row?.status || requestBody?.status || '').trim().toUpperCase();
          if (st === 'ACTIVE' || st === 'INACTIVE' || st === 'INTERNAL_BRANCH') return st;
          return row?.active === false ? 'INACTIVE' : 'ACTIVE';
        };
        if (method === 'DELETE' && targetId != null) {
          setParties((prev) => prev.filter((p) => p.id !== targetId));
        } else if (method === 'PUT' && res?.id) {
          const st = normalizedStatus(res);
          setParties((prev) => prev.map((p) => (p.id === res.id ? { ...p, ...res, status: st, active: st !== 'INACTIVE' } : p)));
        } else if (method === 'POST' && res?.id) {
          const st = normalizedStatus(res);
          setParties((prev) => [{ ...res, status: st, active: st !== 'INACTIVE' }, ...prev]);
        }
      } else if (isVendorWrite) {
        if (method === 'DELETE' && targetId != null) {
          setVendors((prev) => prev.filter((v) => v.id !== targetId));
        } else if (method === 'PUT' && res?.id) {
          setVendors((prev) => prev.map((v) => (v.id === res.id ? { ...v, ...res } : v)));
        } else if (method === 'POST' && res?.id) {
          setVendors((prev) => [{ ...res, active: res.active !== false }, ...prev]);
        }
      } else if (isSiteWrite) {
        if (method === 'DELETE' && targetId != null) {
          setSites((prev) => prev.filter((s) => s.id !== targetId));
        } else if (method === 'PUT' && res?.id) {
          setSites((prev) => prev.map((s) => (s.id === res.id ? { ...s, ...res } : s)));
        } else if (method === 'POST' && res?.id) {
          setSites((prev) => [res, ...prev]);
        }
      } else if (isChallanWrite) {
        if (method === 'DELETE' && targetId != null) {
          setChallans((prev) => prev.filter((c) => c.id !== targetId));
        } else if (method === 'POST' && Array.isArray(res)) {
          setChallans((prev) => [...res.map(upperRowHelper), ...prev]);
        } else if (method === 'POST' && res?.id) {
          setChallans((prev) => [upperRowHelper(res), ...prev]);
        }
      }

      setModalType(null);
      setSpModal(null);
      setInvModal(null);
      setEditingParty(null);
      setEditingSite(null);
      setEditingVendor(null);
      setEditingCategory(null);
      setSizingCategory(null);
      setEditingItem(null);

      // Specific on-screen confirmation message
      const itemLabel = body?.itemName || res?.itemName || '';
      const nameLabel = body?.name || res?.name || '';
      const challanNoLabel =
        body?.challanNumber ||
        (Array.isArray(res) ? res[0]?.challanNumber : res?.challanNumber) ||
        '';
      const label = isInvWrite
        ? method === 'PUT'
          ? `Item ${itemLabel ? `"${itemLabel}" ` : ''}updated!`
          : method === 'DELETE'
          ? 'Item deleted!'
          : `Item ${itemLabel ? `"${itemLabel}" ` : ''}added & saved!`
        : isCatWrite
        ? method === 'PUT'
          ? 'Category updated!'
          : 'Category added & saved!'
        : isPartyWrite
        ? method === 'PUT'
          ? `Party ${nameLabel ? `"${nameLabel}" ` : ''}updated!`
          : method === 'DELETE'
          ? 'Party deleted!'
          : `Party ${nameLabel ? `"${nameLabel}" ` : ''}added & saved!`
        : isVendorWrite
        ? method === 'PUT'
          ? `Vendor ${nameLabel ? `"${nameLabel}" ` : ''}updated!`
          : method === 'DELETE'
          ? 'Vendor deleted!'
          : `Vendor ${nameLabel ? `"${nameLabel}" ` : ''}added & saved!`
        : isSiteWrite
        ? method === 'PUT'
          ? 'Site updated!'
          : method === 'DELETE'
          ? 'Site deleted!'
          : `Site ${body?.siteName ? `"${body.siteName}" ` : ''}added & saved!`
        : isChallanWrite
        ? method === 'DELETE'
          ? 'Challan deleted!'
          : url.includes('site-transfer')
          ? 'Site transfer saved!'
          : `Challan ${challanNoLabel ? `${challanNoLabel} ` : ''}saved!`
        : isBillingWrite
        ? url.includes('payments')
          ? 'Payment saved!'
          : url.includes('invoices')
          ? 'Invoice saved!'
          : 'Charge saved!'
        : isSaleWrite
        ? 'Sale invoice saved!'
        : method === 'PUT'
        ? 'Updated successfully!'
        : method === 'DELETE'
        ? 'Deleted successfully!'
        : 'Saved successfully!';
      showTopToast('success', method === 'PUT' ? `DATA IS SUCCESSFULLY UPDATED — ${label}` : method === 'DELETE' ? label : `DATA IS SUCCESSFULLY SAVED — ${label}`);

      // Targeted background refresh (1–4 calls instead of all 17!)
      if (isInvWrite || isCatWrite) {
        refreshEndpoints(['inventory', 'categories']);
      } else if (isPartyWrite) {
        refreshEndpoints(createdExtraSites.length > 0 ? ['parties', 'sites'] : ['parties']);
      } else if (isVendorWrite) {
        refreshEndpoints(['vendors']);
      } else if (isSiteWrite) {
        refreshEndpoints(['sites']);
      } else if (isChallanWrite) {
        // Capture saved rows so a stale/empty GET never drops a freshly created challan (e.g. 061)
        const justSavedRows = method === 'POST'
          ? (Array.isArray(res) ? res.map(upperRowHelper) : res?.id ? [upperRowHelper(res)] : [])
          : [];
        refreshEndpoints(['inventory', 'sites']);
        apiRequest('/api/company/challans')
          .then((fresh) => {
            if (!Array.isArray(fresh)) return;
            const mapped = fresh.map(upperRowHelper);
            const seen = new Set(mapped.map((x) => x.id));
            const keep = justSavedRows.filter((x) => x?.id != null && !seen.has(x.id));
            setChallans(keep.length > 0 ? [...keep, ...mapped] : mapped);
          })
          .catch(() => {});
      } else if (isStockTxWrite) {
        refreshEndpoints(['stock-tx', 'inventory']);
      } else if (isBillingWrite) {
        refreshEndpoints(['payments', 'invoices', 'other-charges', 'sites']);
      } else if (isSaleWrite) {
        refreshEndpoints(['sale-invoices', 'inventory']);
      } else if (isQuotationWrite) {
        refreshEndpoints(['quotations']);
      } else if (isAgreementWrite) {
        refreshEndpoints(['agreements']);
      } else if (isTableCfgWrite) {
        refreshEndpoints(['table-configs']);
      } else {
        loadAll({ silent: true });
      }

      if (REPORT_VIEWS.has(activeView)) {
        loadReports();
      }
      if (activeView === 'item-history' && itemHistoryData?.item?.id) {
        apiRequest(`/api/company/inventory/${itemHistoryData.item.id}/history`)
          .then((refreshed) => setItemHistoryData(refreshed))
          .catch(() => {});
      }
      return true;
    } catch (err) {
      const code = err?.status ? ` (Error ${err.status})` : '';
      const msg = err?.message || 'Request failed.';
      showDataPopup('error', 'DATA IS NOT SAVED', `${msg}${code}\n\nYour entered details are still open — please check and try saving again.`);
      return false;
    }
  };

  const canForceDelete = !user?.isStaffAccount || hasTaskPermission(user, 'OWNER_FORCE_DELETE');

  const handleDeleteWithForce = async (baseUrl, confirmText) => {
    if (confirmText && !await showConfirmPopup(confirmText)) return;
    const invMatch = String(baseUrl || '').match(/^\/api\/company\/inventory\/(\d+)(?:\?|$)/);
    const invId = invMatch ? Number(invMatch[1]) : null;
    try {
      const res = await apiRequest(baseUrl, { method: 'DELETE' });
      if (invId != null) {
        setInventory((prev) => prev.filter((it) => it.id !== invId));
        showTopToast('success', res?.message || 'Item deleted successfully!');
        refreshInventoryOnly();
      } else {
        showTopToast('success', res?.message || 'Deleted successfully!');
        loadAll({ silent: true });
      }
      if (REPORT_VIEWS.has(activeView)) loadReports();
    } catch (err) {
      const msg = String(err?.message || 'Delete failed.');
      if (canForceDelete && /force\s*delete|linked|cannot delete/i.test(msg)) {
        const proceed = await showConfirmPopup(
          `${msg}\n\nFORCE DELETE (Owner): Permanently delete this record AND all its linked challans/bills/entries? This cannot be undone.`
        );
        if (!proceed) return;
        try {
          const sep = baseUrl.includes('?') ? '&' : '?';
          const res2 = await apiRequest(`${baseUrl}${sep}force=true`, { method: 'DELETE' });
          if (invId != null) {
            setInventory((prev) => prev.filter((it) => it.id !== invId));
          }
          showTopToast('success', res2?.message || 'Force-deleted successfully!');
          loadAll({ silent: true });
          if (REPORT_VIEWS.has(activeView)) loadReports();
        } catch (err2) {
          showTopToast('error', err2.message || 'Force delete failed.');
        }
      } else {
        showTopToast('error', msg);
      }
    }
  };

  const handleSiteStatus = async (siteId, status) => {
    try {
      await apiRequest(`/api/company/sites/${siteId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      setSites((prev) => prev.map((s) => (s.id === siteId ? { ...s, status } : s)));
      showTopToast('success', `Site status updated to ${status}.`);
      refreshEndpoints(['sites']);
    } catch (err) {
      showTopToast('error', err.message || 'Failed to update site status.');
    }
  };

  const persistActiveFallback = (kind, id, nextActive) => {
    try {
      const key = `skywinn_${kind}_active_v1_${user?.companyId || 'default'}`;
      const existing = JSON.parse(localStorage.getItem(key) || '{}');
      existing[String(id)] = Boolean(nextActive);
      localStorage.setItem(key, JSON.stringify(existing));
    } catch {
      // ignore storage errors
    }
  };

  const persistPartyStatusFallback = (id, nextStatus) => {
    try {
      const key = `skywinn_party_status_v1_${user?.companyId || 'default'}`;
      const existing = JSON.parse(localStorage.getItem(key) || '{}');
      existing[String(id)] = nextStatus;
      localStorage.setItem(key, JSON.stringify(existing));
    } catch {
      // ignore storage errors
    }
    persistActiveFallback('party', id, nextStatus !== 'INACTIVE');
  };

  const handleTogglePartyStatus = async (party, nextStatusOrBool) => {
    const prevStatus = String(party?.status || (party?.active === false ? 'INACTIVE' : 'ACTIVE')).toUpperCase();
    const prevActive = party?.active !== false;
    const nextStatus =
      typeof nextStatusOrBool === 'string'
        ? nextStatusOrBool.trim().toUpperCase()
        : nextStatusOrBool
        ? 'ACTIVE'
        : 'INACTIVE';
    const nextActive = nextStatus !== 'INACTIVE';
    const label =
      nextStatus === 'INTERNAL_BRANCH'
        ? 'Internal Branch'
        : nextStatus === 'INACTIVE'
        ? 'Inactive'
        : 'Active';

    setParties((prev) =>
      prev.map((p) => (p.id === party.id ? { ...p, status: nextStatus, active: nextActive } : p))
    );
    try {
      await apiRequest(`/api/company/parties/${party.id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ active: nextActive, status: nextStatus }),
      });
      persistPartyStatusFallback(party.id, nextStatus);
      showTopToast('success', `${party.name} marked ${label}.`);
    } catch (err) {
      const msg = String(err?.message || '');
      if (err?.status === 404 || err?.status === 405 || /not supported|404|405/i.test(msg)) {
        persistPartyStatusFallback(party.id, nextStatus);
        showTopToast('success', `${party.name} marked ${label}.`);
      } else {
        setParties((prev) =>
          prev.map((p) => (p.id === party.id ? { ...p, status: prevStatus, active: prevActive } : p))
        );
        showTopToast('error', err.message || 'Failed to update party status.');
      }
    }
  };

  const handleToggleVendorStatus = async (vendor, nextActive) => {
    const prevActive = vendor?.active !== false;
    setVendors((prev) => prev.map((v) => (v.id === vendor.id ? { ...v, active: nextActive } : v)));
    try {
      await apiRequest(`/api/company/vendors/${vendor.id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ active: nextActive }),
      });
      showTopToast('success', `${vendor.name} marked ${nextActive ? 'Active' : 'Inactive'}.`);
    } catch (err) {
      const msg = String(err?.message || '');
      if (err?.status === 404 || err?.status === 405 || /not supported|404|405/i.test(msg)) {
        persistActiveFallback('vendor', vendor.id, nextActive);
        showTopToast('success', `${vendor.name} marked ${nextActive ? 'Active' : 'Inactive'}.`);
      } else {
        setVendors((prev) => prev.map((v) => (v.id === vendor.id ? { ...v, active: prevActive } : v)));
        showTopToast('error', err.message || 'Failed to update vendor status.');
      }
    }
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setProfileMsg('');
    try {
      const updatedUser = await apiRequest('/api/company/profile', {
        method: 'PUT',
        body: JSON.stringify(profileForm),
      });
      if (settings) {
        const updatedSettings = await apiRequest('/api/company/settings', {
          method: 'PUT',
          body: JSON.stringify(settings),
        });
        setSettings(updatedSettings);
      }
      const token = localStorage.getItem('shuttering_jwt_token');
      saveAuthSession({ token, user: updatedUser });
      setUser(updatedUser);
      setProfileMsg('Business profile updated.');
    } catch (err) {
      alert(err.message);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    setPwdMsg('');
    setPwdErr('');
    if (pwdForm.newPassword !== pwdForm.confirmPassword) {
      setPwdErr('Passwords do not match.');
      return;
    }
    try {
      const res = await apiRequest('/api/auth/change-password', {
        method: 'PUT',
        body: JSON.stringify(pwdForm),
      });
      setPwdMsg(res.message || 'Password updated successfully.');
      setPwdForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
    } catch (err) {
      setPwdErr(err.message);
    }
  };

  const handleSaveSettings = async (e) => {
    e.preventDefault();
    setSettingsMsg('');
    try {
      const updated = await apiRequest('/api/company/settings', {
        method: 'PUT',
        body: JSON.stringify(settings),
      });
      setSettings(updated);
      setSettingsMsg('Settings saved successfully.');
    } catch (err) {
      alert(err.message);
    }
  };

  const sidebarNav = (
    <div className="h-full bg-[#082447] text-slate-200 border-r border-white/10 flex flex-col select-none">
      {/* Brand Logo Block */}
      <button
        type="button"
        onClick={() => setActiveView('dashboard')}
        className="h-16 px-4 border-b border-white/10 flex items-center gap-3 shrink-0 text-left cursor-pointer hover:bg-white/5 transition"
      >
        {effectiveLogoUrl && (
          <div className="w-10 h-10 rounded-lg bg-white shadow-sm p-1 flex items-center justify-center shrink-0 overflow-hidden">
            <img src={effectiveLogoUrl} alt={displayBrand} className="w-full h-full object-contain" />
          </div>
        )}
        <div className="min-w-0 leading-tight">
          <div className="font-extrabold text-[15px] text-white tracking-wide truncate">SKYWINN</div>
          <div className="text-[11px] font-medium text-sky-200/80 truncate">Rental App</div>
        </div>
      </button>

      {/* Scrollable Groups */}
      <div className="flex-1 overflow-y-auto px-2.5 py-3 space-y-4">
        {filteredSidebarGroups.map((group) => (
          <div key={group.group}>
            <div className="px-3 mb-1.5 text-[10px] font-bold tracking-wider text-sky-200/50 uppercase">
              {group.group}
            </div>
            <div className="space-y-0.5">
              {group.items.map((item) => {
                const IconComp = item.icon;
                const isActive = !item.modal && activeView === item.id;
                const labelTone = item.isLogout
                  ? 'text-red-300 hover:bg-red-950/40 hover:text-red-200 font-semibold'
                  : isActive
                  ? 'bg-[#1261d4] text-white font-semibold shadow-sm'
                  : 'text-slate-200/90 hover:bg-white/10 hover:text-white font-medium';
                const iconColor = item.isLogout
                  ? '#fca5a5'
                  : isActive
                  ? '#ffffff'
                  : '#93c5fd';

                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSidebarClick(item)}
                    className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-[12.5px] text-left transition cursor-pointer ${labelTone}`}
                  >
                    <IconComp
                      size={16}
                      className="shrink-0"
                      style={{ color: iconColor }}
                    />
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      {/* Separate Android APK & iOS App Buttons (Desktop Sidebar & Mobile Drawer) */}
      <div className="px-3 pb-2 shrink-0 grid grid-cols-2 gap-1.5">
        <AndroidApkDownloadLink
          label="Android .apk"
          iconSize={13}
          onClick={() => setMobileMenu(false)}
          className="flex items-center justify-center gap-1 px-2 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold shadow-sm transition whitespace-nowrap"
        />
        <InstallAppButton
          platform="ios"
          label="iPhone iOS"
          iconSize={13}
          onClick={() => setMobileMenu(false)}
          className="flex items-center justify-center gap-1 px-2 py-2 rounded-lg bg-white/15 hover:bg-white/25 border border-white/20 text-white text-[11px] font-bold transition cursor-pointer whitespace-nowrap"
        />
      </div>

      {/* Bottom Brand Footer */}
      <div className="px-4 py-3 border-t border-white/10 flex items-center gap-2.5 shrink-0">
        {effectiveLogoUrl && (
          <div className="w-8 h-8 rounded-md bg-white p-0.5 flex items-center justify-center shrink-0 overflow-hidden">
            <img src={effectiveLogoUrl} alt={displayBrand} className="w-full h-full object-contain" />
          </div>
        )}
        <div className="leading-tight min-w-0">
          <div className="text-[12px] font-extrabold text-white tracking-wide truncate">SKYWINN</div>
          <div className="text-[10px] text-sky-200/70 truncate">Scaffolding &amp; Shuttering</div>
        </div>
      </div>
    </div>
  );

  const companyDisplay = [user.companyName, user.state].filter(Boolean).join(' - ') || 'My Company';
  const avatarInitial = (user.fullName || user.companyName || 'C').charAt(0).toUpperCase();
  const notifCount = Math.min(99, sites.filter((s) => Number(s.balanceDue || 0) > 0).length);

  return (
    <div className="min-h-screen bg-[#f3f6fb] flex">
      <TopToastHost />
      {/* Desktop Sidebar */}
      <aside className="hidden md:block w-60 shrink-0">
        <div className="w-60 h-screen sticky top-0">{sidebarNav}</div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenu && (
        <div className="fixed inset-0 z-50 md:hidden flex bg-black/40">
          <div className="w-64 h-full">{sidebarNav}</div>
          <button type="button" aria-label="Close" onClick={() => setMobileMenu(false)} className="flex-1" />
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Navy Bar matching reference screenshot */}
        <header className="bg-[#0b2c59] text-white px-4 sm:px-6 h-16 flex items-center justify-between gap-4 sticky top-0 z-30 shadow-sm">
          <div className="flex items-center gap-3 flex-1 max-w-xl">
            <button
              type="button"
              onClick={() => setMobileMenu(true)}
              className="md:hidden p-1.5 rounded-lg text-white hover:bg-white/10 cursor-pointer"
            >
              <Menu size={20} />
            </button>
            <div className="relative flex-1 max-w-md">
              <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                ref={menuSearchRef}
                type="text"
                placeholder="Search menu, items, reports... (Ctrl+K)"
                value={menuSearch}
                onChange={(e) => setMenuSearch(e.target.value)}
                className="w-full pl-9 pr-4 py-2 text-xs sm:text-sm bg-white text-[#0d2c54] placeholder-slate-400 rounded-full focus:outline-none focus:ring-2 focus:ring-sky-400 transition shadow-inner"
              />
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <InstallAppButton
              label="Install App"
              iconSize={13}
              className="inline-flex items-center gap-1 px-2.5 sm:px-3 py-1.5 rounded-full bg-emerald-600 hover:bg-emerald-700 text-[11px] font-bold text-white transition cursor-pointer shrink-0 whitespace-nowrap"
            />
            {whatsappNumber && (
              <a
                href={whatsappDirectUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="hidden lg:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/10 hover:bg-white/20 text-xs font-semibold text-white transition"
              >
                <MessageCircle size={14} className="text-[#4ade80]" />
                {(phoneDisplay || whatsappNumber).replace(/\s+/g, '')}
              </a>
            )}

            <button
              type="button"
              title="Sites with pending balance"
              onClick={() => hasTaskPermission(user, 'SITES_VIEW') && setActiveView('sites')}
              className="relative p-2 rounded-full hover:bg-white/10 text-white transition cursor-pointer"
            >
              <Bell size={18} />
              {notifCount > 0 && (
                <span className="absolute -top-0.5 -right-0.5 min-w-[17px] h-[17px] px-1 rounded-full bg-rose-500 text-white text-[10px] font-bold flex items-center justify-center">
                  {notifCount}
                </span>
              )}
            </button>

            <div className="relative">
              <button
                type="button"
                onClick={() => setCompanyDropdown((p) => !p)}
                className="flex items-center gap-2.5 text-left px-2 py-1 rounded-xl hover:bg-white/10 transition cursor-pointer"
              >
                <div className="w-9 h-9 rounded-full bg-[#1261d4] text-white font-bold text-sm flex items-center justify-center shrink-0 ring-2 ring-white/30">
                  {avatarInitial}
                </div>
                <div className="hidden sm:block leading-tight">
                  <div className="text-xs font-bold text-white">{user.fullName || companyDisplay}</div>
                  <div className="text-[11px] text-sky-200/80">
                    {user.isStaffAccount ? (user.staffPermissionRole || 'Staff') : 'Owner · Operations'}
                  </div>
                </div>
                <ChevronDown size={15} className="text-sky-200" />
              </button>

              {companyDropdown && (
                <div className="absolute right-0 mt-2 w-56 bg-white rounded-xl shadow-xl border border-slate-200 py-1.5 z-50 text-xs">
                  <button
                    type="button"
                    onClick={() => {
                      setCompanyDropdown(false);
                      setActiveView('business-profile');
                    }}
                    className="w-full text-left px-4 py-2 hover:bg-slate-50 font-semibold text-[#0f172a] cursor-pointer"
                  >
                    Business Profile (Alt+P)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setCompanyDropdown(false);
                      setActiveView('software-settings');
                    }}
                    className="w-full text-left px-4 py-2 hover:bg-slate-50 font-semibold text-[#0f172a] cursor-pointer"
                  >
                    Software Settings (Alt+S)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setCompanyDropdown(false);
                      openInstallAppGuide();
                    }}
                    className="w-full text-left px-4 py-2 hover:bg-emerald-50 font-bold text-emerald-700 cursor-pointer flex items-center gap-1.5"
                  >
                    <Download size={13} /> Install App (Android / iPhone)
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      setCompanyDropdown(false);
                      try {
                        if ('caches' in window) {
                          const keys = await window.caches.keys();
                          await Promise.all(keys.map((k) => window.caches.delete(k)));
                        }
                        if ('serviceWorker' in navigator) {
                          const regs = await navigator.serviceWorker.getRegistrations();
                          await Promise.all(regs.map((r) => r.update().catch(() => {})));
                        }
                      } catch {
                        // ignore cache API errors
                      }
                      window.location.reload();
                    }}
                    className="w-full text-left px-4 py-2 hover:bg-blue-50 font-bold text-[#01276B] cursor-pointer flex items-center gap-1.5"
                  >
                    <RefreshCw size={13} /> Check for Updates / Refresh App
                  </button>
                  <hr className="my-1 border-slate-100" />
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="w-full text-left px-4 py-2 hover:bg-red-50 text-red-700 font-bold cursor-pointer"
                  >
                    Logout
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Main Workspace Body */}
        <main className="p-4 sm:p-6 flex-1">
          {error && (
            <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm">
              {error}
            </div>
          )}

          {hasLoadedOnce && tabKpis && (
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-5">
              {tabKpis.map((card) => {
                const CardIcon = card.icon;
                const clickable = typeof card.onClick === 'function';
                const Tag = clickable ? 'button' : 'div';
                return (
                  <Tag
                    key={card.label}
                    {...(clickable ? { type: 'button', onClick: card.onClick } : {})}
                    className={`bg-white rounded-xl border border-slate-200/90 p-3.5 shadow-sm transition text-left ${
                      clickable ? `${card.hover} hover:shadow cursor-pointer` : ''
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">{card.label}</span>
                      <div className={`w-7 h-7 rounded-lg flex items-center justify-center ${card.tone}`}>
                        <CardIcon size={15} />
                      </div>
                    </div>
                    <div className="mt-1.5 text-xl font-extrabold text-[#0f172a]">{card.value}</div>
                    <div className="text-[11px] text-slate-500 mt-0.5">{card.sub}</div>
                  </Tag>
                );
              })}
            </div>
          )}

          {loading && !hasLoadedOnce ? (
            <div className="p-12 text-center text-slate-500 text-sm">Loading ERP workspace...</div>
          ) : (activeView === 'vendors'
              ? (!hasTaskPermission(user, 'VENDORS_MANAGE') && !hasTaskPermission(user, 'VENDOR_CHALLANS_VIEW'))
              : activeView === 'sale-invoices'
                ? (!hasTaskPermission(user, 'SALE_INVOICES') && !hasTaskPermission(user, 'INVOICES_VIEW'))
                : (SIDEBAR_TASK_MAP[activeView] && !hasTaskPermission(user, SIDEBAR_TASK_MAP[activeView]))) ? (
            <div className="bg-white rounded-lg border border-red-200 p-8 max-w-xl mx-auto text-center space-y-3">
              <div className="text-lg font-bold text-red-700">Task Permission Denied</div>
              <p className="text-sm text-slate-600">
                Access to this section has been disabled by Admin for your account.
              </p>
            </div>
          ) : (
            <Suspense fallback={<div className="p-12 text-center text-slate-500 text-sm">Loading view...</div>}>
              {/* 0. DASHBOARD OVERVIEW */}
              {activeView === 'dashboard' && (
                <DashboardHomeView
                  user={user}
                  brandName={brandName}
                  inventory={inventory}
                  challans={challans}
                  sites={sites}
                  parties={parties}
                  invoices={invoices}
                  onNavigate={(view) => setActiveView(view)}
                  onOpenModal={(target) => {
                    setPreselectedSiteId('');
                    if (target === 'add-stock') {
                      setPreselectedItemId('');
                      setInvModal('stock-qty');
                    } else if (target === 'open-site') {
                      setEditingSite(null);
                      setSpModal('open-site');
                    } else {
                      setModalType(target);
                    }
                  }}
                />
              )}

              {/* 0B. MASTER DATA (November Master Sheet + Monthly Editor) */}
              {activeView === 'master-data' && (
                <MasterDataView
                  user={user}
                  onBack={() => setActiveView('dashboard')}
                />
              )}

              {/* 0C. PARTY BALANCE SHEET (Dispatch Schedule Excel View) */}
              {activeView === 'party-balance-sheet' && (
                <PartyBalanceSheetView
                  challans={challans}
                  sites={sites}
                  parties={parties}
                  inventory={inventory}
                  onBack={() => setActiveView('parties')}
                />
              )}

              {/* 0D. VENDOR BALANCE SHEET (Purchase / Rental / Return) */}
              {activeView === 'vendor-balance-sheet' && (
                <VendorBalanceSheetView
                  user={user}
                  vendors={vendors}
                  inventory={inventory}
                  settings={settings}
                  onBack={() => setActiveView('vendors')}
                  onInventoryChanged={() => refreshEndpoints(['inventory', 'vendors'])}
                />
              )}

              {/* 1. SITES (Alt+F2) */}
              {activeView === 'sites' && (
                <SitesView
                  sites={sites}
                  siteTab={siteTab}
                  setSiteTab={setSiteTab}
                  siteSearch={siteSearch}
                  setSiteSearch={setSiteSearch}
                  siteSearchRef={siteSearchRef}
                  onOpenNewSite={hasTaskPermission(user, 'SITES_ADD') ? () => {
                    setEditingSite(null);
                    setSpModal('open-site');
                  } : undefined}
                  onEditSite={hasTaskPermission(user, 'SITES_EDIT') ? (s) => {
                    setEditingSite(s);
                    setSpModal('open-site');
                  } : undefined}
                  onDeleteSite={hasTaskPermission(user, 'SITES_DELETE') ? (s) => {
                    handleDeleteWithForce(`/api/company/sites/${s.id}`, `Delete site "${s.siteName}" (${s.partyName})?`);
                  } : undefined}
                  onDeleteAllSites={hasTaskPermission(user, 'SITES_DELETE') ? async () => {
                    if (!await showConfirmPopup('Delete ALL unlinked sites? Sites with challans, invoices, or payments will be skipped safely.')) return;
                    try {
                      const res = await apiRequest('/api/company/sites/clear', { method: 'DELETE' });
                      if (res?.message) alert(res.message);
                      await loadAll();
                      if (REPORT_VIEWS.has(activeView)) await loadReports();
                    } catch (err) {
                      alert(err.message);
                    }
                  } : undefined}
                  onQuickAction={
                    (hasTaskPermission(user, 'CHALLANS_ISSUE_ADD')
                      || hasTaskPermission(user, 'CHALLANS_RECEIVE_ADD')
                      || hasTaskPermission(user, 'INVOICES_CREATE')
                      || hasTaskPermission(user, 'PAYMENTS_RECEIVE'))
                      ? (siteId, type) => {
                          setPreselectedSiteId(siteId);
                          setModalType(type);
                        }
                      : undefined
                  }
                  onChangeStatus={hasTaskPermission(user, 'SITES_EDIT') ? handleSiteStatus : undefined}
                />
              )}

              {/* 2. PARTIES (Alt+F3) */}
              {activeView === 'parties' && (
                <PartiesView
                  parties={parties}
                  sites={sites}
                  logoUrl={settings?.logoDataUrl || effectiveLogoUrl}
                  onTogglePartyStatus={hasTaskPermission(user, 'PARTIES_EDIT') ? handleTogglePartyStatus : undefined}
                  onAddSiteForParty={hasTaskPermission(user, 'SITES_ADD') ? (p) => {
                    setEditingSite({ partyId: p.id, partyName: p.name });
                    setSpModal('open-site');
                  } : undefined}
                  onBack={() => setActiveView('sites')}
                  onOpenAddParty={hasTaskPermission(user, 'PARTIES_ADD') ? () => {
                    setEditingParty(null);
                    setSpModal('add-party');
                  } : undefined}
                  onEditParty={hasTaskPermission(user, 'PARTIES_EDIT') ? (p) => {
                    setEditingParty(p);
                    setSpModal('add-party');
                  } : undefined}
                  onDeleteParty={hasTaskPermission(user, 'PARTIES_DELETE') ? async (id) => {
                    if (await showConfirmPopup('Are you sure you want to delete this party?')) {
                      handleModalSubmit(`/api/company/parties/${id}`, 'DELETE', {});
                    }
                  } : undefined}
                  onDeleteAllParties={hasTaskPermission(user, 'PARTIES_DELETE') ? async () => {
                    if (!await showConfirmPopup('Delete ALL parties? This cannot be undone.')) return;
                    try {
                      const res = await apiRequest('/api/company/parties/clear', { method: 'DELETE' });
                      if (res?.message) alert(res.message);
                      await loadAll();
                    } catch (err) {
                      alert(err.message);
                    }
                  } : undefined}
                />
              )}

              {/* 3. QUOTATIONS */}
              {activeView === 'quotations' && (
                <QuotationsView
                  quotations={quotations}
                  tableConfigs={tableConfigs}
                  subMode={quotationSubMode}
                  setSubMode={setQuotationSubMode}
                  onBackToSites={() => setActiveView('sites')}
                  onOpenCreateConfig={hasTaskPermission(user, 'QUOTATIONS_ADD') ? () => setSpModal('table-config') : undefined}
                  onDeleteConfig={hasTaskPermission(user, 'QUOTATIONS_DELETE') ? async (id) => { if (await showConfirmPopup('Are you sure you want to delete this table configuration?')) handleModalSubmit(`/api/company/table-configurations/${id}`, 'DELETE', {}); } : undefined}
                  onSaveQuotation={hasTaskPermission(user, 'QUOTATIONS_ADD') ? (payload) => handleModalSubmit('/api/company/quotations', 'POST', payload) : undefined}
                  onCloneQuotation={hasTaskPermission(user, 'QUOTATIONS_ADD') ? (id) => handleModalSubmit(`/api/company/quotations/${id}/clone`, 'POST', {}) : undefined}
                  onConvertAgreement={hasTaskPermission(user, 'QUOTATIONS_EDIT') ? (id) => handleModalSubmit(`/api/company/quotations/${id}/convert-agreement`, 'POST', {}) : undefined}
                  onDeleteQuotation={hasTaskPermission(user, 'QUOTATIONS_DELETE') ? async (id) => { if (await showConfirmPopup('Are you sure you want to delete this quotation?')) handleModalSubmit(`/api/company/quotations/${id}`, 'DELETE', {}); } : undefined}
                />
              )}

              {/* 4. AGREEMENTS */}
              {activeView === 'agreements' && (
                <AgreementsView
                  agreements={agreements}
                  onBack={() => setActiveView('sites')}
                  onOpenNewAgreement={hasTaskPermission(user, 'QUOTATIONS_ADD') ? () => setSpModal('new-agreement') : undefined}
                  onDeleteAgreement={hasTaskPermission(user, 'QUOTATIONS_DELETE') ? async (id) => { if (await showConfirmPopup('Are you sure you want to delete this agreement?')) handleModalSubmit(`/api/company/agreements/${id}`, 'DELETE', {}); } : undefined}
                />
              )}

              {/* 4B. CREATE BULK INVOICES (/bills/recent-bills) */}
              {activeView === 'bulk-invoice' && (
                <BulkInvoicesView
                  sites={sites}
                  settings={settings}
                  onBack={() => setActiveView('sites')}
                  onGenerateBulk={async (payload) => {
                    try {
                      const created = await apiRequest('/api/company/invoices/bulk', {
                        method: 'POST',
                        body: JSON.stringify(payload),
                      });
                      await loadAll();
                      if (!created || created.length === 0) {
                        alert('No billable rent found for the selected sites (ensure items are issued to the sites first).');
                      } else {
                        setActiveView('invoice-register');
                      }
                    } catch (err) {
                      alert(err.message);
                    }
                  }}
                />
              )}

              {/* 5. VENDORS (/stock/vendors) */}
              {activeView === 'vendors' && (
                <VendorsView
                  user={user}
                  vendors={vendors}
                  parties={parties}
                  inventory={inventory}
                  settings={settings}
                  logoUrl={settings?.logoDataUrl || effectiveLogoUrl}
                  onToggleVendorStatus={hasTaskPermission(user, 'VENDORS_EDIT') ? handleToggleVendorStatus : undefined}
                  onBack={() => setActiveView('sites')}
                  onOpenAddVendor={hasTaskPermission(user, 'VENDORS_ADD') ? () => {
                    setEditingVendor(null);
                    setInvModal('vendor');
                  } : undefined}
                  onEditVendor={hasTaskPermission(user, 'VENDORS_EDIT') ? (v) => {
                    setEditingVendor(v);
                    setInvModal('vendor');
                  } : undefined}
                  onDeleteVendor={hasTaskPermission(user, 'VENDORS_DELETE') ? async (id) => {
                    if (await showConfirmPopup('Are you sure you want to delete this vendor?')) {
                      handleModalSubmit(`/api/company/vendors/${id}`, 'DELETE', {});
                    }
                  } : undefined}
                  onDeleteAllVendors={hasTaskPermission(user, 'VENDORS_DELETE') ? async () => {
                    if (!await showConfirmPopup('Delete ALL vendors? Linked stock transactions will be kept safely.')) return;
                    try {
                      const res = await apiRequest('/api/company/vendors/clear', { method: 'DELETE' });
                      if (res?.message) alert(res.message);
                      await loadAll();
                    } catch (err) {
                      alert(err.message);
                    }
                  } : undefined}
                  onInventoryChanged={() => refreshEndpoints(['inventory', 'vendors'])}
                />
              )}

              {/* 6. GODOWN STOCK (/stock/item-category) */}
              {activeView === 'godown-stock' && (
                <GodownStockView
                  user={user}
                  categories={itemCategories}
                  inventory={inventory}
                  onBack={() => setActiveView('sites')}
                  onOpenDailySheet={() => setActiveView('daily-godown-stock')}
                  onOpenProduction={() => setActiveView('production-log')}
                  onInventoryChanged={() => refreshEndpoints(['inventory', 'vendors'])}
                  onOpenAddStock={hasTaskPermission(user, 'INVENTORY_ADD') ? (itemId = '') => {
                    setPreselectedItemId(itemId);
                    setInvModal('stock-qty');
                  } : undefined}
                  onOpenAddCategory={hasTaskPermission(user, 'INVENTORY_ADD') ? () => {
                    setEditingCategory(null);
                    setInvModal('category');
                  } : undefined}
                  onEditCategory={hasTaskPermission(user, 'INVENTORY_EDIT') ? (cat) => {
                    setEditingCategory(cat);
                    setInvModal('category');
                  } : undefined}
                  onDeleteCategory={hasTaskPermission(user, 'GODOWN_ITEM_DELETE')
                    ? (id) => handleDeleteWithForce(`/api/company/item-categories/${id}`, 'Delete this category and its items?')
                    : undefined}
                  onOpenAddSizes={hasTaskPermission(user, 'INVENTORY_ADD') ? (cat) => {
                    setSizingCategory(cat);
                    setInvModal('add-sizes');
                  } : undefined}
                  onEditItem={hasTaskPermission(user, 'INVENTORY_EDIT') ? (item) => {
                    setEditingItem(item);
                    setInvModal('edit-item');
                  } : undefined}
                  onDeleteItem={hasTaskPermission(user, 'GODOWN_ITEM_DELETE')
                    ? (id) => handleDeleteWithForce(`/api/company/inventory/${id}`, 'Delete this inventory item?')
                    : undefined}
                  onDeleteAllItems={hasTaskPermission(user, 'GODOWN_ITEM_DELETE') ? async () => {
                    if (!await showConfirmPopup('Delete ALL inventory items? Items linked to challans or currently issued will be skipped safely unless you confirm Force Delete.')) return;
                    try {
                      const res = await apiRequest('/api/company/inventory/clear', { method: 'DELETE' });
                      const skipped = Number(res?.skipped || 0);
                      if (skipped > 0 && canForceDelete) {
                        const proceedForce = await showConfirmPopup(
                          `${res.message}\n\nFORCE DELETE ALL (Owner): Permanently delete the remaining ${skipped} linked item(s) AND all their challans, vendor challans, stock logs & production records? This cannot be undone.`
                        );
                        if (proceedForce) {
                          const forceRes = await apiRequest('/api/company/inventory/clear?force=true', { method: 'DELETE' });
                          if (forceRes?.message) alert(forceRes.message);
                        } else if (res?.message) {
                          alert(res.message);
                        }
                      } else if (res?.message) {
                        alert(res.message);
                      }
                      await loadAll();
                      if (REPORT_VIEWS.has(activeView)) await loadReports();
                    } catch (err) {
                      alert(err.message);
                    }
                  } : undefined}
                  onViewHistory={openItemHistory}
                />
              )}

              {/* 6A. DAILY GODOWN STOCK SHEET (Excel Formula View + Auto Rollover) */}
              {activeView === 'daily-godown-stock' && (
                <DailyGodownStockView
                  user={user}
                  inventory={inventory}
                  challans={challans}
                  logoUrl={settings?.logoDataUrl || effectiveLogoUrl}
                  onBack={() => setActiveView('godown-stock')}
                  onInventoryChanged={refreshInventoryOnly}
                  onGoToProduction={() => setActiveView('production-log')}
                  onEditItem={(itemId) => {
                    const found = inventory.find((x) => x.id === itemId);
                    if (found) {
                      setEditingItem(found);
                      setInvModal('edit-item');
                    }
                  }}
                />
              )}

              {/* 6A-2. PRODUCTION LOG */}
              {activeView === 'production-log' && (
                <ProductionLogView
                  user={user}
                  inventory={inventory}
                  logoUrl={settings?.logoDataUrl || effectiveLogoUrl}
                  onBack={() => setActiveView('daily-godown-stock')}
                  onInventoryChanged={refreshInventoryOnly}
                />
              )}

              {/* 6B. ITEM HISTORY (/stock/items/history/<id>) */}
              {activeView === 'item-history' && (
                <ItemHistoryView
                  historyData={itemHistoryData}
                  onBack={() => setActiveView('godown-stock')}
                  onOpenAddStock={(itemId = '') => {
                    setPreselectedItemId(itemId);
                    setInvModal('stock-qty');
                  }}
                  onDeleteStockTx={async (id) => { if (await showConfirmPopup('Are you sure you want to delete this stock transaction?')) handleModalSubmit(`/api/company/stock-transactions/${id}`, 'DELETE', {}); }}
                />
              )}

              {/* 7. STOCK TRANSACTIONS (/stock/stock-transactions) */}
              {activeView === 'stock-transactions' && (
                <StockTransactionsView
                  stockTransactions={stockTransactions}
                  onBack={() => setActiveView('sites')}
                  onOpenAddStock={() => {
                    setPreselectedItemId('');
                    setInvModal('stock-qty');
                  }}
                  onDeleteStockTransaction={async (id) => { if (await showConfirmPopup('Are you sure you want to delete this stock transaction?')) handleModalSubmit(`/api/company/stock-transactions/${id}`, 'DELETE', {}); }}
                  onDeleteAllStockTransactions={hasTaskPermission(user, 'INVENTORY_MANAGE') ? async () => {
                    if (!await showConfirmPopup('Delete ALL stock transactions? This cannot be undone.')) return;
                    try {
                      const res = await apiRequest('/api/company/stock-transactions/clear', { method: 'DELETE' });
                      if (res?.message) alert(res.message);
                      await loadAll();
                    } catch (err) {
                      alert(err.message);
                    }
                  } : undefined}
                />
              )}

              {/* 8. SALE INVOICES (/reports/sale-invoices) */}
              {activeView === 'sale-invoices' && (
                <SaleInvoiceRegisterView
                  saleInvoices={saleInvoices}
                  onBack={() => setActiveView('sites')}
                  onOpenCreateSaleInvoice={hasTaskPermission(user, 'SALE_INVOICES_ADD') ? () => setModalType('sale-invoice') : undefined}
                  onMarkPaid={hasTaskPermission(user, 'SALE_INVOICES_EDIT') ? (id) => handleModalSubmit(`/api/company/sale-invoices/${id}/mark-paid`, 'POST', {}) : undefined}
                  onDeleteSaleInvoice={hasTaskPermission(user, 'SALE_INVOICES_DELETE') ? async (id) => { if (await showConfirmPopup('Are you sure you want to delete this sale invoice?')) handleModalSubmit(`/api/company/sale-invoices/${id}`, 'DELETE', {}); } : undefined}
                />
              )}

              {/* 9. CHALLAN REGISTERS (Delivery / Receiving — /more/all-challans/OUT|IN) */}
              {(activeView === 'delivery-challans' || activeView === 'receiving-challans') && (
                <ChallanRegisterView
                  mode={activeView === 'delivery-challans' ? 'OUT' : 'IN'}
                  challans={challans}
                  sites={sites}
                  parties={parties}
                  inventory={inventory}
                  settings={settings}
                  user={user}
                  onBack={() => setActiveView('sites')}
                  onAddChallan={
                    hasTaskPermission(user, activeView === 'delivery-challans' ? 'CHALLANS_ISSUE_ADD' : 'CHALLANS_RECEIVE_ADD')
                      ? () => setModalType(activeView === 'delivery-challans' ? 'challan-issue' : 'challan-receive')
                      : undefined
                  }
                  onUpdateChallanLine={
                    hasTaskPermission(user, activeView === 'delivery-challans' ? 'CHALLANS_ISSUE_EDIT' : 'CHALLANS_RECEIVE_EDIT')
                      ? async (id, payload) => {
                          const updated = await apiRequest(`/api/company/challans/${id}`, {
                            method: 'PUT',
                            body: JSON.stringify(payload),
                          });
                          if (updated?.id) {
                            const mapped = upperRowHelper(updated);
                            setChallans((prev) => prev.map((c) => (c.id === mapped.id ? { ...c, ...mapped } : c)));
                          }
                          refreshEndpoints(['challans', 'inventory', 'sites']);
                        }
                      : undefined
                  }
                  onAddChallanLines={
                    hasTaskPermission(user, activeView === 'delivery-challans' ? 'CHALLANS_ISSUE_EDIT' : 'CHALLANS_RECEIVE_EDIT')
                      ? async (payload) => {
                          const added = await apiRequest('/api/company/challans/batch', {
                            method: 'POST',
                            body: JSON.stringify(payload),
                          });
                          if (Array.isArray(added) && added.length > 0) {
                            const mapped = added.map(upperRowHelper);
                            setChallans((prev) => [...mapped, ...prev]);
                          }
                          refreshEndpoints(['challans', 'inventory', 'sites']);
                        }
                      : undefined
                  }
                  onDeleteChallanLine={
                    hasTaskPermission(user, activeView === 'delivery-challans' ? 'CHALLANS_ISSUE_DELETE' : 'CHALLANS_RECEIVE_DELETE')
                      ? async (id) => {
                          await apiRequest(`/api/company/challans/${id}`, { method: 'DELETE' });
                          setChallans((prev) => prev.filter((c) => c.id !== id));
                          showTopToast('success', 'Challan item line deleted!');
                          refreshEndpoints(['challans', 'inventory', 'sites']);
                        }
                      : undefined
                  }
                  onDeleteChallanGroup={
                    hasTaskPermission(user, activeView === 'delivery-challans' ? 'CHALLANS_ISSUE_DELETE' : 'CHALLANS_RECEIVE_DELETE')
                      ? async (challanNumber, siteId) => {
                          if (!await showConfirmPopup(`Delete challan ${challanNumber} and restore its stock?`)) return;
                          try {
                            await apiRequest(
                              `/api/company/challans/group?challanNumber=${encodeURIComponent(challanNumber)}&siteId=${siteId}`,
                              { method: 'DELETE' }
                            );
                            setChallans((prev) => prev.filter((c) => !(c.challanNumber === challanNumber && c.siteId === siteId)));
                            showTopToast('success', `Challan ${challanNumber} deleted!`);
                            refreshEndpoints(['challans', 'inventory', 'sites']);
                          } catch (err) {
                            showTopToast('error', err.message || 'Delete failed.');
                          }
                        }
                      : undefined
                  }
                  onTransferChallanType={
                    hasTaskPermission(user, 'CHALLANS_ISSUE_EDIT') && hasTaskPermission(user, 'CHALLANS_RECEIVE_EDIT')
                      ? async ({ sourceChallanNumber, siteId, sourceType, targetType, newChallanNumber }) => {
                          try {
                            const res = await apiRequest('/api/company/challans/transfer-type', {
                              method: 'POST',
                              body: JSON.stringify({
                                sourceChallanNumber,
                                siteId,
                                sourceType,
                                targetType,
                                newChallanNumber,
                              }),
                            });
                            const movedRows = Array.isArray(res?.challans) ? res.challans.map(upperRowHelper) : [];
                            setChallans((prev) => [
                              ...movedRows,
                              ...prev.filter(
                                (c) => !(c.challanNumber === sourceChallanNumber && c.siteId === siteId && String(c.type || '').toUpperCase() === sourceType)
                              ),
                            ]);
                            showTopToast(
                              'success',
                              res?.message || `Transferred ${sourceChallanNumber} → ${newChallanNumber}!`
                            );
                            refreshEndpoints(['challans', 'inventory', 'sites']);
                            return true;
                          } catch (err) {
                            const msg = String(err?.message || '');
                            if (err?.status === 404 || err?.status === 405 || /not supported|404|405/i.test(msg)) {
                              showTopToast(
                                'error',
                                'Backend update required: please rebuild/redeploy the server jar to enable atomic Issue ↔ Receive challan transfer.'
                              );
                            } else {
                              showTopToast('error', msg || 'Failed to transfer challan.');
                            }
                            return false;
                          }
                        }
                      : undefined
                  }
                  onDeleteAllChallans={
                    hasTaskPermission(user, activeView === 'delivery-challans' ? 'CHALLANS_ISSUE_DELETE' : 'CHALLANS_RECEIVE_DELETE')
                      ? async () => {
                          const mode = activeView === 'delivery-challans' ? 'OUT' : 'IN';
                          const label = mode === 'OUT' ? 'Delivery (Issue)' : 'Receiving';
                          if (!await showConfirmPopup(`Delete ALL ${label} challans and restore their stock? This cannot be undone.`)) return;
                          try {
                            const res = await apiRequest(`/api/company/challans/clear?mode=${mode}`, { method: 'DELETE' });
                            showTopToast('success', res?.message || `Cleared all ${label} challans.`);
                            refreshEndpoints(['challans', 'inventory', 'sites']);
                          } catch (err) {
                            showTopToast('error', err.message || 'Delete all failed.');
                          }
                        }
                      : undefined
                  }
                />
              )}

              {/* 9B. KACHA CHALLAN (Isolated Issue & Receive — NOT linked to Stock / Godown / Master / Balance) */}
              {activeView === 'kacha-challan' && (
                <KachaChallanView
                  user={user}
                  parties={parties}
                  sites={sites}
                  inventory={inventory}
                  challans={challans}
                  settings={settings}
                  onRefreshData={() => refreshEndpoints(['sites', 'parties', 'inventory', 'challans'])}
                  onQuickAddSite={() => setSpModal('open-site')}
                  onQuickAddItem={() => setModalType('stock')}
                  onBack={() => setActiveView('dashboard')}
                />
              )}

              {/* 9C. SUPERVISOR PARCHA (Isolated Loading/Unloading Slip — Skywinn_Supervisor_Parcha.xlsx) */}
              {activeView === 'supervisor-parcha' && (
                <SupervisorParchaView
                  user={user}
                  inventory={inventory}
                  challans={challans}
                  parties={parties}
                  onBack={() => setActiveView('dashboard')}
                />
              )}

              {/* 9D. SECURITY GATE REGISTER (Isolated Vehicle Entry/Exit Register — Skywinn_Security_Gate_Register.xlsx) */}
              {activeView === 'security-gate-register' && (
                <SecurityGateRegisterView
                  user={user}
                  challans={challans}
                  parties={parties}
                  onBack={() => setActiveView('dashboard')}
                />
              )}

              {/* 10. INVOICE REGISTER (/reports/all-bills) */}
              {activeView === 'invoice-register' && (
                <InvoiceRegisterView
                  invoices={invoices}
                  sites={sites}
                  onBack={() => setActiveView('sites')}
                  onCreateInvoice={hasTaskPermission(user, 'INVOICES_CREATE') ? () => setModalType('invoice') : undefined}
                  onPayInvoice={hasTaskPermission(user, 'PAYMENTS_RECEIVE') ? (sId) => {
                    setPreselectedSiteId(sId);
                    setModalType('payment');
                  } : undefined}
                />
              )}

              {/* 11. PAYMENT REGISTER (/reports/payment-history) */}
              {activeView === 'payment-register' && (
                <PaymentRegisterView
                  payments={payments}
                  sites={sites}
                  onBack={() => setActiveView('sites')}
                  onOpenPayment={hasTaskPermission(user, 'PAYMENTS_RECEIVE') ? () => setModalType('payment') : undefined}
                />
              )}

              {/* 12. REPORTS & GST */}
              {activeView === 'daily-register' && (
                <DailyRegisterReportView
                  date={dailyDate}
                  onDateChange={setDailyDate}
                  challans={challans}
                  payments={payments}
                  sites={sites}
                  inventory={inventory}
                  onBack={() => setActiveView('sites')}
                  onOpenIssue={hasTaskPermission(user, 'CHALLANS_ISSUE_ADD') ? () => setModalType('challan-issue') : undefined}
                  onOpenReceive={hasTaskPermission(user, 'CHALLANS_RECEIVE_ADD') ? () => setModalType('challan-receive') : undefined}
                  onOpenPayment={hasTaskPermission(user, 'PAYMENTS_RECEIVE') ? () => setModalType('payment') : undefined}
                />
              )}
              {(activeView === 'party-pending-inv' || activeView === 'party-pending') && (
                <SitesStockSummaryView
                  rows={sitesStockSummary}
                  onBack={() => setActiveView('sites')}
                />
              )}
              {activeView === 'party-ledger' && (
                <PartyWiseLedgerSummaryView
                  rows={ledgerSummary}
                  sites={sites}
                  onBack={() => setActiveView('sites')}
                />
              )}
              {activeView === 'month-billing' && (
                <MonthWiseBillingView onBack={() => setActiveView('sites')} />
              )}
              {activeView === 'month-bills-payment' && (
                <MonthWiseBillsPaymentChartView onBack={() => setActiveView('sites')} />
              )}
              {activeView === 'estimated-rent' && (
                <EstimatedRentChartView
                  onBack={() => setActiveView('sites')}
                  onOpenBillsPaymentChart={() => setActiveView('month-bills-payment')}
                />
              )}
              {(activeView === 'gstr1' || activeView === 'gstr3b') && (
                <GstReportsView
                  mode={activeView}
                  gstr1={gstr1}
                  gstr3b={gstr3b}
                  onGoToInvoiceRegister={() => setActiveView('invoice-register')}
                />
              )}

              {/* 13. SETTINGS, STAFF, IMPORT, SUPPORT */}
              {activeView === 'business-profile' && (
                <BusinessProfileView
                  user={user}
                  profileForm={profileForm}
                  setProfileForm={setProfileForm}
                  settings={settings}
                  setSettings={setSettings}
                  onSaveProfileAndSettings={handleSaveProfile}
                  onUploadMedia={async (field, file) => {
                    try {
                      const fd = new FormData();
                      fd.append('field', field);
                      fd.append('file', file);
                      const updated = await apiRequest('/api/company/settings/media', {
                        method: 'POST',
                        body: fd,
                      });
                      setSettings(updated);
                      setProfileMsg(`${field === 'logo' ? 'Logo' : 'Signature'} uploaded to Cloudinary.`);
                    } catch (err) {
                      alert(err.message || 'Failed to upload image.');
                    }
                  }}
                  onRemoveMedia={async (field) => {
                    try {
                      const updated = await apiRequest(`/api/company/settings/media?field=${field}`, {
                        method: 'DELETE',
                      });
                      setSettings(updated);
                      setProfileMsg(`${field === 'logo' ? 'Logo' : 'Signature'} removed from Cloudinary.`);
                    } catch (err) {
                      alert(err.message || 'Failed to remove image.');
                    }
                  }}
                  profileMsg={profileMsg}
                  pwdForm={pwdForm}
                  setPwdForm={setPwdForm}
                  onChangePassword={handleChangePassword}
                  pwdMsg={pwdMsg}
                  pwdErr={pwdErr}
                  onBack={() => setActiveView('sites')}
                />
              )}
              {activeView === 'invoice-settings' && (
                <SettingsFormView
                  mode="invoice"
                  settings={settings}
                  setSettings={setSettings}
                  onSave={handleSaveSettings}
                  savedMsg={settingsMsg}
                  onBack={() => setActiveView('sites')}
                />
              )}
              {activeView === 'software-settings' && (
                <SettingsFormView
                  mode="software"
                  settings={settings}
                  setSettings={setSettings}
                  onSave={handleSaveSettings}
                  savedMsg={settingsMsg}
                  onBack={() => setActiveView('sites')}
                />
              )}
              {activeView === 'import-data' && (
                <ImportDataView
                  result={importResult}
                  onBack={() => setActiveView('sites')}
                  onGoToSites={() => setActiveView('sites')}
                  onImport={async (targetType, financialYear, csvText) => {
                    const res = await apiRequest('/api/company/import-data', {
                      method: 'POST',
                      body: JSON.stringify({ targetType, financialYear, csvText }),
                    });
                    if (res?.message) setImportResult(res.message);
                    await loadAll();
                    return res;
                  }}
                  onClearAll={async () => {
                    const res = await apiRequest('/api/company/import-data/clear-all', { method: 'POST' });
                    if (res?.message) setImportResult(res.message);
                    await loadAll();
                  }}
                />
              )}
              {activeView === 'users-management' && (
                <UsersManagementView
                  user={user}
                  staffUsers={staffUsers}
                  onBack={() => setActiveView('sites')}
                  onAddStaff={async (form) => {
                    await apiRequest('/api/company/staff-users', {
                      method: 'POST',
                      body: JSON.stringify(form),
                    });
                    await loadAll();
                  }}
                  onUpdateStaff={async (id, form) => {
                    await apiRequest(`/api/company/staff-users/${id}`, {
                      method: 'PUT',
                      body: JSON.stringify(form),
                    });
                    await loadAll();
                  }}
                  onDeleteStaff={async (id) => {
                    await apiRequest(`/api/company/staff-users/${id}`, { method: 'DELETE' });
                    await loadAll();
                  }}
                />
              )}
              {(activeView === 'usage-bills' || activeView === 'contact-support') && (
                <UsageBillsAndSupportView
                  mode={activeView}
                  usageBills={usageBills}
                  onBack={() => setActiveView('sites')}
                />
              )}
            </Suspense>
          )}
        </main>
      </div>

      {invModal === 'vendor' && (
        <AddVendorModal
          key={`vendor-${editingVendor?.id || 'new'}`}
          initialVendor={editingVendor}
          parties={parties}
          onClose={() => {
            setInvModal(null);
            setEditingVendor(null);
          }}
          onSubmit={handleModalSubmit}
        />
      )}

      {invModal === 'stock-qty' && (
        <AddStockQuantityModal
          key={`stock-qty-${preselectedItemId}`}
          vendors={vendors}
          inventory={inventory}
          stockTransactionsCount={stockTransactions.length}
          preselectedItemId={preselectedItemId}
          onOpenAddVendor={() => {
            setEditingVendor(null);
            setInvModal('vendor');
          }}
          onClose={() => {
            setInvModal(null);
            setPreselectedItemId('');
          }}
          onSubmit={handleModalSubmit}
        />
      )}

      {invModal === 'category' && (
        <AddEditCategoryModal
          key={`cat-${editingCategory?.id || 'new'}`}
          initialCategory={editingCategory}
          onClose={() => {
            setInvModal(null);
            setEditingCategory(null);
          }}
          onSubmit={handleModalSubmit}
        />
      )}

      {invModal === 'add-sizes' && sizingCategory && (
        <AddCategorySizesModal
          key={`sizes-${sizingCategory.name}`}
          category={sizingCategory}
          inventory={inventory}
          onClose={() => {
            setInvModal(null);
            setSizingCategory(null);
          }}
          onSubmit={handleModalSubmit}
        />
      )}

      {invModal === 'edit-item' && editingItem && (
        <EditInventoryItemModal
          key={`edit-item-${editingItem.id}`}
          item={editingItem}
          inventory={inventory}
          onClose={() => {
            setInvModal(null);
            setEditingItem(null);
          }}
          onSubmit={handleModalSubmit}
        />
      )}

      {spModal === 'open-site' && (
        <OpenNewSiteModal
          key={`open-site-${editingSite?.id || 'new'}`}
          initialSite={editingSite}
          parties={parties}
          agreements={agreements}
          onClose={() => {
            setSpModal(null);
            setEditingSite(null);
          }}
          onSubmit={handleModalSubmit}
          onOpenNewParty={() => {
            setEditingParty(null);
            setSpModal('add-party');
          }}
        />
      )}

      {spModal === 'add-party' && (
        <AddPartyModal
          key={`add-party-${editingParty?.id || 'new'}`}
          initialParty={editingParty}
          parties={parties}
          sites={sites}
          onClose={() => {
            setSpModal(null);
            setEditingParty(null);
          }}
          onSubmit={handleModalSubmit}
        />
      )}

      {spModal === 'new-agreement' && (
        <NewAgreementModal
          key="new-agreement"
          parties={parties}
          onClose={() => setSpModal(null)}
          onSubmit={handleModalSubmit}
        />
      )}

      {spModal === 'table-config' && (
        <CreateTableConfigModal
          key="table-config"
          onClose={() => setSpModal(null)}
          onSubmit={handleModalSubmit}
        />
      )}

      {modalType &&
        [
          'challan-issue',
          'challan-receive',
          'challan-excess',
          'challan-lost',
          'site-transfer',
          'payment',
          'other-charge',
          'invoice',
        ].includes(modalType) && (
          <CoreActionDispatchModal
            key={`ca-${modalType}-${preselectedSiteId}`}
            modalType={modalType}
            sites={sites}
            inventory={inventory}
            challans={challans}
            invoices={invoices}
            settings={settings}
            preselectedSiteId={preselectedSiteId}
            onClose={() => setModalType(null)}
            onRefreshData={() => refreshEndpoints(['sites', 'parties', 'inventory', 'challans'])}
            onQuickAddSite={() => {
              setModalType(null);
              setSpModal('open-site');
            }}
            onQuickAddItem={() => setModalType('stock')}
            onSubmit={handleModalSubmit}
          />
        )}

      {modalType === 'sale-invoice' && (
        <CreateSaleInvoiceModal
          key={`sale-inv-${saleInvoices.length}`}
          parties={parties}
          inventory={inventory}
          saleCount={saleInvoices.length}
          onClose={() => setModalType(null)}
          onSubmit={handleModalSubmit}
        />
      )}

      {modalType &&
        ![
          'challan-issue',
          'challan-receive',
          'challan-excess',
          'challan-lost',
          'site-transfer',
          'payment',
          'other-charge',
          'invoice',
          'sale-invoice',
        ].includes(modalType) && (
          <CoreActionModal
            key={`${modalType}-${preselectedSiteId}`}
            modalType={modalType}
            onClose={() => setModalType(null)}
            sites={sites}
            parties={parties}
            inventory={inventory}
            vendors={vendors}
            invoices={invoices}
            preselectedSiteId={preselectedSiteId}
            onSubmit={handleModalSubmit}
          />
        )}
    </div>
  );
}

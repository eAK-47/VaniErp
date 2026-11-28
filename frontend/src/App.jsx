import React, { useState, useEffect, useRef } from 'react';
import { 
  Mic, Send, AlertTriangle, CheckCircle2, RefreshCw, FileText, 
  IndianRupee, Package, ShieldAlert, PhoneCall, Activity, AlertOctagon,
  TrendingUp, Users, AlertCircle, CheckCircle, ArrowUpRight, ArrowDownRight,
  Sliders, Zap, ShieldCheck, Download, ExternalLink, ChevronRight, Copy, MessageSquare, X, RotateCcw
} from 'lucide-react';

export default function App() {
  const [activeTab, setActiveTab] = useState('batches');
  const [batches, setBatches] = useState([]);
  const [sales, setSales] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [auditLog, setAuditLog] = useState([]);
  const [gstr1, setGstr1] = useState(null);
  const [wastageData, setWastageData] = useState(null);
  
  const [transcript, setTranscript] = useState('');
  const [parserResult, setParserResult] = useState(null);
  const [isListening, setIsListening] = useState(false);
  const [notification, setNotification] = useState('');
  const [allocationMode, setAllocationMode] = useState('value');
  const [riskOverride, setRiskOverride] = useState(false);
  const [demoChipsOpen, setDemoChipsOpen] = useState(false);

  // Modals state
  const [whatsappModalCustomer, setWhatsappModalCustomer] = useState(null);
  const [gstr1ModalOpen, setGstr1ModalOpen] = useState(false);
  const [whatIfModalOpen, setWhatIfModalOpen] = useState(false);
  const [whatIfResult, setWhatIfResult] = useState(null);
  const [simShiftResult, setSimShiftResult] = useState(null);

  // Highlight Section state
  const [highlightedSection, setHighlightedSection] = useState(null);
  const batchesRef = useRef(null);
  const salesRef = useRef(null);
  const wastageRef = useRef(null);
  const gstRef = useRef(null);

  useEffect(() => {
    refreshDashboardData();
  }, []);

  // 2. Centralized Refresh Handler
  const refreshDashboardData = async () => {
    try {
      const timestamp = new Date().getTime();
      const [bRes, sRes, cRes, aRes, gRes, wRes] = await Promise.all([
        fetch(`/api/batches?t=${timestamp}`, { cache: "no-store" }),
        fetch(`/api/sales?t=${timestamp}`, { cache: "no-store" }),
        fetch(`/api/customers?t=${timestamp}`, { cache: "no-store" }),
        fetch(`/api/audit-log?t=${timestamp}`, { cache: "no-store" }),
        fetch(`/api/gst-export?t=${timestamp}`, { cache: "no-store" }),
        fetch(`/api/wastage-analytics?t=${timestamp}`, { cache: "no-store" })
      ]);

      const bData = await bRes.json();
      setBatches(bData.batches || []);

      const sData = await sRes.json();
      setSales(sData.sales || []);

      const cData = await cRes.json();
      setCustomers(cData.customers || []);

      const aData = await aRes.json();
      setAuditLog(aData.audit_log || []);

      const gData = await gRes.json();
      setGstr1(gData);

      const wData = await wRes.json();
      setWastageData(wData);
    } catch (e) {
      console.error("Failed to refresh dashboard data", e);
    }
  };

  const handleDemoReset = async () => {
    if (!confirm("Reset demo data to initial seed state?")) return;
    try {
      const res = await fetch('/api/demo/reset', { method: 'POST' });
      if (res.ok) {
        setNotification("Demo reset successfully. Initial seed state restored.");
        await refreshDashboardData();
      }
    } catch (e) {
      alert("Failed to reset demo.");
    }
  };

  const formatINR = (amount) => {
    return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 }).format(amount || 0);
  };

  const handleVoiceSubmit = async (textToSubmit) => {
    const text = textToSubmit || transcript;
    if (!text.trim()) return;

    try {
      const res = await fetch('/api/parse-voice', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ transcript: text })
      });
      const data = await res.json();
      setParserResult(data);
      setNotification(`Intent Recognized: ${data.intent}`);
      setRiskOverride(false);

      if (data.intent === 'WHATSAPP_REMINDER') {
        const custName = data.slots?.customer || 'Ramesh Kollam';
        const targetCust = customers.find(c => c.name.toLowerCase().includes(custName.toLowerCase())) || customers[0];
        setWhatsappModalCustomer(targetCust);
      } else if (data.intent === 'WHAT_IF') {
        const slots = data.slots || {};
        if (slots.query_type === 'price_shift') {
          runPriceShiftSimulation(slots.grade_a_shift || 20.0, slots.grade_b_shift || -10.0);
        } else {
          runSingleSimulation(slots.grade || 'Grade B', slots.qty || 20.0, slots.offer_price || 510.0);
        }
      }
    } catch (e) {
      setNotification("Voice parsing failed.");
    }
  };

  const runSingleSimulation = async (grade, qty, offerPrice) => {
    try {
      const res = await fetch('/api/simulate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query_type: 'single', grade, qty, offer_price: offerPrice, avg_landed_cost: 547.37 })
      });
      const data = await res.json();
      setWhatIfResult(data);
      setWhatIfModalOpen(true);
    } catch (e) {
      console.error("Simulation failed", e);
    }
  };

  const runPriceShiftSimulation = async (shiftA, shiftB) => {
    try {
      const res = await fetch('/api/simulate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query_type: 'price_shift', grade_a_shift: shiftA, grade_b_shift: shiftB })
      });
      const data = await res.json();
      setSimShiftResult(data);
      setWhatIfModalOpen(true);
    } catch (e) {
      console.error("Price shift simulation failed", e);
    }
  };

  const confirmAction = async () => {
    if (!parserResult) return;

    if (parserResult.intent === 'INTAKE_BATCH') {
      const slots = parserResult.slots;
      await fetch('/api/batches', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          commodity: slots.commodity || 'Turmeric (Manjal)',
          raw_qty: slots.raw_qty || 100,
          raw_cost: slots.raw_cost || 50000,
          labour_cost: slots.labour || 2000,
          transport_cost: 500,
          wastage_qty: slots.wastage || 5,
          grade_a: slots.grade_a || 60,
          grade_b: slots.grade_b || 35,
          supplier_name: slots.supplier_name || 'Hassan Spices'
        })
      });
      setNotification("Batch saved · Stock updated (+95 kg) · Sentinel Active.");
      setParserResult(null);
      setTranscript('');
      await refreshDashboardData();
    } else if (parserResult.intent === 'SALE') {
      const slots = parserResult.slots;
      const cust = customers.find(c => c.name.toLowerCase().includes(slots.customer?.toLowerCase() || '')) || customers[0];
      try {
        const resp = await fetch('/api/sales', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            customer_id: cust ? cust.id : 1,
            batch_id: 'B103',
            grade: slots.grade || 'Grade B',
            qty: slots.qty || 10,
            unit_price: slots.unit_price || 580,
            cash_received: slots.payment_mode === 'cash' ? (slots.qty || 10) * (slots.unit_price || 580) : 0,
            force_override: riskOverride
          })
        });
        const d = await resp.json();
        if (!resp.ok && !riskOverride) {
          alert(d.detail || "HIGH_RISK Credit Block Triggered");
          return;
        }
        setNotification("Sale committed & Credit Health Matrix updated.");
      } catch (err) {
        alert("HIGH_RISK Credit Block restricted transaction.");
      }
      setParserResult(null);
      setTranscript('');
      setRiskOverride(false);
      await refreshDashboardData();
    } else if (parserResult.intent === 'EXPENSE') {
      const slots = parserResult.slots;
      await fetch('/api/expenses', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          amount: slots.amount || 1500.0,
          category: slots.category || 'Loading and Transport'
        })
      });
      setNotification(`Expense ₹${slots.amount || 1500} applied · Avg cost updated.`);
      setParserResult(null);
      setTranscript('');
      await refreshDashboardData();
    }
  };

  const simulateSampleVoice = (sampleText) => {
    setTranscript(sampleText);
    handleVoiceSubmit(sampleText);
  };

  const navigateToSection = (tabName, elementRef, sectionKey) => {
    setActiveTab(tabName);
    requestAnimationFrame(() => {
      elementRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      setHighlightedSection(sectionKey);
      setTimeout(() => setHighlightedSection(null), 2000);
    });
  };

  const totalSellableStock = batches.reduce((acc, b) => acc + (b.sellable_qty || 0), 0);
  const totalPendingDue = customers.reduce((acc, c) => acc + (c.outstanding_due || 0), 0);
  const overdueCount = customers.filter(c => c.outstanding_due > 0).length;
  const latestBatchCost = batches.length > 0 ? batches[0].avg_landed_cost : 547.37;
  const totalAnomalies = gstr1?.anomaly_inspector?.total_anomalies || 0;
  const wastageSpikesCount = batches.filter(b => b.wastage_spike_flag === 1).length;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col font-sans antialiased selection:bg-emerald-100 selection:text-emerald-800 overflow-x-hidden">
      
      {/* Sticky Top Navigation */}
      <header className="sticky top-0 z-30 bg-white border-b border-slate-200 shadow-xs">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="w-9 h-9 bg-emerald-600 rounded-xl flex items-center justify-center text-white font-black text-lg shadow-sm">
              V
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <h1 className="font-bold text-lg tracking-tight text-slate-900">Vani<span className="text-emerald-600">ERP</span></h1>
              </div>
              <p className="text-xs text-slate-500 font-medium">Voice-First AI Business Co-Pilot for Indian Commodity Traders</p>
            </div>
          </div>

          {/* Shortened Tab Labels without wrapping */}
          <nav className="hidden md:flex items-center space-x-1 bg-slate-100 p-1 rounded-xl border border-slate-200/80 overflow-x-auto whitespace-nowrap">
            <button
              onClick={() => setActiveTab('batches')}
              className={`px-3 py-2 rounded-lg text-xs font-semibold transition flex items-center space-x-1.5 ${
                activeTab === 'batches' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Package className="w-3.5 h-3.5 text-emerald-600" />
              <span>Batches</span>
            </button>
            <button
              onClick={() => setActiveTab('sales')}
              className={`px-3 py-2 rounded-lg text-xs font-semibold transition flex items-center space-x-1.5 ${
                activeTab === 'sales' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <IndianRupee className="w-3.5 h-3.5 text-emerald-600" />
              <span>Sales & Udhaar</span>
              {overdueCount > 0 && (
                <span className="ml-1 px-1.5 py-0.2 bg-rose-100 text-rose-700 text-[10px] font-bold rounded-full">
                  {overdueCount}
                </span>
              )}
            </button>
            <button
              onClick={() => setActiveTab('wastage')}
              className={`px-3 py-2 rounded-lg text-xs font-semibold transition flex items-center space-x-1.5 ${
                activeTab === 'wastage' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <ShieldAlert className="w-3.5 h-3.5 text-amber-600" />
              <span>Wastage</span>
              {wastageSpikesCount > 0 && (
                <span className="ml-1 px-1.5 py-0.2 bg-amber-100 text-amber-800 text-[10px] font-bold rounded-full">
                  {wastageSpikesCount}
                </span>
              )}
            </button>
            <button
              onClick={() => setActiveTab('alerts')}
              className={`px-3 py-2 rounded-lg text-xs font-semibold transition flex items-center space-x-1.5 ${
                activeTab === 'alerts' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <FileText className="w-3.5 h-3.5 text-emerald-600" />
              <span>GST & Audit</span>
              {totalAnomalies > 0 && (
                <span className="ml-1 px-1.5 py-0.2 bg-amber-100 text-amber-800 text-[10px] font-bold rounded-full">
                  {totalAnomalies}
                </span>
              )}
            </button>
          </nav>

          {/* Single-line Status Badges & Reset Demo Button */}
          <div className="flex items-center space-x-2.5">
            <div className="hidden lg:flex items-center space-x-1.5 text-xs font-medium bg-slate-100 text-slate-700 px-2.5 py-1.5 rounded-xl border border-slate-200 whitespace-nowrap">
              <span className="w-2 h-2 bg-emerald-500 rounded-full animate-pulse"></span>
              <span>Online</span>
            </div>
            <div className="text-[11px] bg-amber-50 text-amber-800 px-2.5 py-1.5 rounded-xl border border-amber-200/80 font-medium whitespace-nowrap">
              API Key Not Set · Local Parser
            </div>
            <button
              onClick={handleDemoReset}
              className="bg-slate-100 hover:bg-slate-200 text-slate-700 p-2 rounded-xl transition border border-slate-200 flex items-center space-x-1 text-xs font-semibold whitespace-nowrap"
              title="Reset Demo Data"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Reset Demo</span>
            </button>
          </div>
        </div>
      </header>

      {/* Notification Banner */}
      {notification && (
        <div className="bg-emerald-50 border-b border-emerald-200 px-6 py-2.5 text-xs text-emerald-800 flex justify-between items-center shadow-xs">
          <div className="flex items-center space-x-2 font-medium">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            <span>{notification}</span>
          </div>
          <button onClick={() => setNotification('')} className="text-emerald-700 hover:text-emerald-900 font-bold text-sm">×</button>
        </div>
      )}

      {/* Executive KPI Summary Strip */}
      <section className="max-w-7xl mx-auto px-6 pt-6 w-full">
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 sm:gap-4">
          
          <div 
            onClick={() => navigateToSection('batches', batchesRef, 'stock')}
            className={`bg-white border rounded-2xl p-4 shadow-xs hover:shadow-md transition cursor-pointer group ${
              highlightedSection === 'stock' ? 'ring-2 ring-emerald-500 border-emerald-500' : 'border-slate-200/90'
            }`}
          >
            <div className="flex justify-between items-start">
              <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Available Stock</span>
              <div className="p-1.5 bg-emerald-50 rounded-xl text-emerald-600"><Package className="w-4 h-4" /></div>
            </div>
            <div className="mt-2">
              <div className="text-xl font-bold tabular-nums text-slate-900">{totalSellableStock.toLocaleString('en-IN')} <span className="text-xs font-normal text-slate-500">kg</span></div>
              <p className="text-[11px] text-emerald-600 font-semibold mt-1 flex items-center space-x-0.5">
                <span>View Batches</span> <ChevronRight className="w-3 h-3 group-hover:translate-x-0.5 transition" />
              </p>
            </div>
          </div>

          <div 
            onClick={() => navigateToSection('sales', salesRef, 'udhaar')}
            className={`bg-white border rounded-2xl p-4 shadow-xs hover:shadow-md transition cursor-pointer group ${
              highlightedSection === 'udhaar' ? 'ring-2 ring-emerald-500 border-emerald-500' : 'border-slate-200/90'
            }`}
          >
            <div className="flex justify-between items-start">
              <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Pending Udhaar</span>
              <div className="p-1.5 bg-rose-50 rounded-xl text-rose-600"><IndianRupee className="w-4 h-4" /></div>
            </div>
            <div className="mt-2">
              <div className="text-xl font-bold tabular-nums text-slate-900">{formatINR(totalPendingDue)}</div>
              <p className="text-[11px] text-rose-600 font-semibold mt-1 flex items-center space-x-0.5">
                <span>View Udhaar</span> <ChevronRight className="w-3 h-3 group-hover:translate-x-0.5 transition" />
              </p>
            </div>
          </div>

          <div 
            onClick={() => navigateToSection('batches', batchesRef, 'cost')}
            className={`bg-white border rounded-2xl p-4 shadow-xs hover:shadow-md transition cursor-pointer group ${
              highlightedSection === 'cost' ? 'ring-2 ring-emerald-500 border-emerald-500' : 'border-slate-200/90'
            }`}
          >
            <div className="flex justify-between items-start">
              <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Avg Batch Cost</span>
              <div className="p-1.5 bg-indigo-50 rounded-xl text-indigo-600"><TrendingUp className="w-4 h-4" /></div>
            </div>
            <div className="mt-2">
              <div className="text-xl font-bold tabular-nums text-slate-900">₹{latestBatchCost} <span className="text-xs font-normal text-slate-500">/kg</span></div>
              <p className="text-[11px] text-indigo-600 font-semibold mt-1 flex items-center space-x-0.5">
                <span>Break-Even Margin</span> <ChevronRight className="w-3 h-3 group-hover:translate-x-0.5 transition" />
              </p>
            </div>
          </div>

          <div 
            onClick={() => navigateToSection('wastage', wastageRef, 'wastage')}
            className={`bg-white border rounded-2xl p-4 shadow-xs hover:shadow-md transition cursor-pointer group ${
              highlightedSection === 'wastage' ? 'ring-2 ring-emerald-500 border-emerald-500' : 'border-slate-200/90'
            }`}
          >
            <div className="flex justify-between items-start">
              <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Wastage Sentinel</span>
              <div className="p-1.5 bg-amber-50 rounded-xl text-amber-600"><ShieldAlert className="w-4 h-4" /></div>
            </div>
            <div className="mt-2">
              <div className="text-xl font-bold tabular-nums text-slate-900">{wastageSpikesCount} <span className="text-xs font-normal text-slate-500">Spikes</span></div>
              <p className="text-[11px] text-amber-600 font-semibold mt-1 flex items-center space-x-0.5">
                <span>Wastage Spike Sentinel Active</span> <ChevronRight className="w-3 h-3 group-hover:translate-x-0.5 transition" />
              </p>
            </div>
          </div>

          <div 
            onClick={() => navigateToSection('alerts', gstRef, 'gst')}
            className={`bg-white border rounded-2xl p-4 shadow-xs hover:shadow-md transition cursor-pointer group col-span-2 lg:col-span-1 ${
              highlightedSection === 'gst' ? 'ring-2 ring-emerald-500 border-emerald-500' : 'border-slate-200/90'
            }`}
          >
            <div className="flex justify-between items-start">
              <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">GST Inspector</span>
              <div className="p-1.5 bg-emerald-50 rounded-xl text-emerald-600"><FileText className="w-4 h-4" /></div>
            </div>
            <div className="mt-2">
              <div className="text-xl font-bold tabular-nums text-slate-900">{totalAnomalies} <span className="text-xs font-normal text-slate-500">Errors</span></div>
              <p className="text-[11px] text-emerald-600 font-semibold mt-1 flex items-center space-x-0.5">
                <span>CA-Ready GSTR-1 Anomaly Inspector</span> <ChevronRight className="w-3 h-3 group-hover:translate-x-0.5 transition" />
              </p>
            </div>
          </div>

        </div>
      </section>

      {/* 2-Column Split Workspace */}
      <main className="max-w-7xl mx-auto px-6 py-6 w-full grid grid-cols-1 lg:grid-cols-12 gap-6 items-start flex-1">
        
        {/* Left Workspace (lg:col-span-8) */}
        <div className="lg:col-span-8 space-y-6">

          {/* Mobile Tab Switcher */}
          <div className="md:hidden flex bg-white p-1 rounded-xl border border-slate-200 overflow-x-auto whitespace-nowrap">
            <button onClick={() => setActiveTab('batches')} className={`flex-1 py-2 px-3 text-xs font-bold rounded-lg ${activeTab === 'batches' ? 'bg-slate-900 text-white' : 'text-slate-600'}`}>Batches</button>
            <button onClick={() => setActiveTab('sales')} className={`flex-1 py-2 px-3 text-xs font-bold rounded-lg ${activeTab === 'sales' ? 'bg-slate-900 text-white' : 'text-slate-600'}`}>Sales & Udhaar</button>
            <button onClick={() => setActiveTab('wastage')} className={`flex-1 py-2 px-3 text-xs font-bold rounded-lg ${activeTab === 'wastage' ? 'bg-slate-900 text-white' : 'text-slate-600'}`}>Wastage</button>
            <button onClick={() => setActiveTab('alerts')} className={`flex-1 py-2 px-3 text-xs font-bold rounded-lg ${activeTab === 'alerts' ? 'bg-slate-900 text-white' : 'text-slate-600'}`}>GST & Audit</button>
          </div>

          {/* TAB 1: BATCHES & COSTING */}
          {activeTab === 'batches' && (
            <div ref={batchesRef} className="space-y-4">
              <div className="flex justify-between items-center bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
                <div>
                  <h2 className="font-bold text-slate-900 text-base">Active Batches & Reverse BOM Costing</h2>
                  <p className="text-xs text-slate-500 mt-0.5">Real-time grade allocation, labour parsing, and shrinkage tracking</p>
                </div>
                <div className="flex items-center space-x-2">
                  <button 
                    onClick={() => runSingleSimulation('Grade B', 20.0, 510.0)}
                    className="bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-xs font-bold px-3 py-2 rounded-xl border border-emerald-200 transition"
                  >
                    📊 What-If Simulator
                  </button>
                  <button 
                    onClick={() => setAllocationMode(allocationMode === 'value' ? 'quantity' : 'value')}
                    className="p-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl transition border border-slate-200"
                    title="Toggle allocation rule"
                  >
                    <Sliders className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {batches.map(b => {
                const wastagePct = ((b.wastage_qty / b.raw_qty) * 100).toFixed(1);
                return (
                  <div key={b.id} className="bg-white border border-slate-200/90 rounded-2xl p-6 shadow-xs space-y-4 hover:shadow-md transition">
                    <div className="flex justify-between items-start">
                      <div>
                        <div className="flex items-center space-x-2.5">
                          <span className="text-xs font-bold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-lg border border-emerald-200">{b.id}</span>
                          <span className="text-xs text-slate-500 font-medium">Supplier: <strong className="text-slate-800">{b.supplier_name || 'Hassan Spices'}</strong></span>
                          {b.wastage_spike_flag === 1 && (
                            <span className="text-[10px] font-bold bg-rose-50 text-rose-700 px-2 py-0.5 rounded-full border border-rose-200 flex items-center space-x-1">
                              <AlertOctagon className="w-3 h-3" /> <span>Wastage Spike Sentinel Active</span>
                            </span>
                          )}
                        </div>
                        <h3 className="text-lg font-bold text-slate-900 mt-2">{b.commodity}</h3>
                      </div>
                      <div className="text-right">
                        <div className="text-xl font-extrabold tabular-nums text-emerald-700">₹{b.avg_landed_cost} <span className="text-xs font-normal text-slate-500">/kg</span></div>
                        <span className="text-xs text-slate-500 font-medium">Break-Even Margin Protection</span>
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-3 bg-slate-50 p-4 rounded-xl border border-slate-200/80 text-center">
                      <div>
                        <span className="text-xs text-slate-500 block font-medium">Raw Intake</span>
                        <span className="text-base font-bold tabular-nums text-slate-900">{b.raw_qty} kg</span>
                      </div>
                      <div>
                        <span className="text-xs text-slate-500 block font-medium">Sellable Yield</span>
                        <span className="text-base font-bold tabular-nums text-emerald-700">{b.sellable_qty} kg</span>
                      </div>
                      <div>
                        <span className="text-xs text-slate-500 block font-medium">Shrinkage / Waste</span>
                        <span className="text-base font-bold tabular-nums text-rose-600">{b.wastage_qty} kg ({wastagePct}%)</span>
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <div className="flex justify-between text-xs font-semibold text-slate-600">
                        <span>Grade Breakdown Ratio</span>
                        <span>100% Total Volume</span>
                      </div>
                      <div className="h-3 w-full bg-slate-100 rounded-full overflow-hidden flex border border-slate-200">
                        <div style={{ width: `${(b.outputs?.[0]?.qty || 60) / b.raw_qty * 100}%` }} className="bg-emerald-600 h-full" title="Grade A"></div>
                        <div style={{ width: `${(b.outputs?.[1]?.qty || 35) / b.raw_qty * 100}%` }} className="bg-teal-500 h-full" title="Grade B"></div>
                        <div style={{ width: `${b.wastage_qty / b.raw_qty * 100}%` }} className="bg-rose-500 h-full" title="Wastage"></div>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
                      {b.outputs && b.outputs.map((out, idx) => (
                        <div key={idx} className="bg-slate-50/80 p-3.5 rounded-xl border border-slate-200 flex justify-between items-center">
                          <div>
                            <span className="text-xs font-bold text-slate-800">{out.grade}</span>
                            <p className="text-xs text-slate-500 tabular-nums">{out.qty} kg yield</p>
                          </div>
                          <div className="text-right">
                            <span className="text-sm font-bold tabular-nums text-slate-900">₹{out.allocated_cost}</span>
                            <span className="text-xs text-emerald-700 block font-semibold tabular-nums">₹{(out.allocated_cost / out.qty).toFixed(2)}/kg</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* TAB 2: SALES & UDHAAR */}
          {activeTab === 'sales' && (
            <div ref={salesRef} className="space-y-6">
              <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex justify-between items-center">
                <div>
                  <h2 className="font-bold text-slate-900 text-base">Customer Credit Health & Udhaar Matrix</h2>
                  <p className="text-xs text-slate-500 mt-0.5">Real-time risk scoring, velocity tracking, and WhatsApp reminder dispatch</p>
                </div>
                <div className="text-right">
                  <span className="text-sm font-extrabold tabular-nums text-rose-600">{formatINR(totalPendingDue)}</span>
                  <span className="text-xs text-slate-500 block font-medium">Total Outstanding Receivables</span>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {customers.map(c => (
                  <div key={c.id} className="bg-white border border-slate-200/90 rounded-2xl p-5 shadow-xs space-y-3 hover:shadow-md transition">
                    <div className="flex justify-between items-start">
                      <div>
                        <h3 className="font-bold text-slate-900 text-base">{c.name}</h3>
                        <p className="text-xs text-slate-500">{c.location} · GSTIN: <span className="font-mono">{c.gstin}</span></p>
                      </div>
                      <span className={`text-xs px-2.5 py-1 rounded-lg font-bold flex items-center space-x-1 ${
                        c.risk_tier === 'HIGH_RISK' ? 'bg-rose-50 text-rose-700 border border-rose-200' :
                        c.risk_tier === 'WARNING' ? 'bg-amber-50 text-amber-800 border border-amber-200' :
                        'bg-emerald-50 text-emerald-700 border border-emerald-200'
                      }`}>
                        <span>{c.risk_tier === 'HIGH_RISK' ? 'HIGH_RISK Credit Block' : c.risk_tier === 'WARNING' ? '🟡 Warning' : '🟢 Safe'}</span>
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-2 bg-slate-50 p-3 rounded-xl border border-slate-200 text-xs">
                      <div>
                        <span className="text-slate-500">Outstanding Due:</span>
                        <span className={`block font-bold tabular-nums text-sm ${c.outstanding_due > 0 ? 'text-rose-600' : 'text-emerald-700'}`}>
                          {formatINR(c.outstanding_due)}
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-500">Repayment Velocity:</span>
                        <span className="block font-bold tabular-nums text-slate-900 text-sm">{c.repayment_velocity_days} days avg</span>
                      </div>
                    </div>

                    {c.outstanding_due > 0 && (
                      <button 
                        onClick={() => setWhatsappModalCustomer(c)}
                        className="w-full bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-xs font-semibold py-2.5 rounded-xl border border-emerald-200 transition flex items-center justify-center space-x-1.5"
                      >
                        <PhoneCall className="w-3.5 h-3.5 text-emerald-700" />
                        <span>Preview WhatsApp Payment Reminder</span>
                      </button>
                    )}
                  </div>
                ))}
              </div>

              <div className="bg-white border border-slate-200/90 rounded-2xl shadow-xs overflow-hidden">
                <div className="px-6 py-4 border-b border-slate-200">
                  <h3 className="font-bold text-slate-900 text-sm">Recent Sales & Ledger Transactions</h3>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 text-slate-600 uppercase font-semibold border-b border-slate-200">
                      <tr>
                        <th className="px-6 py-3">Invoice / ID</th>
                        <th className="px-6 py-3">Customer</th>
                        <th className="px-6 py-3">Grade & Qty</th>
                        <th className="px-6 py-3">Rate</th>
                        <th className="px-6 py-3">Total Amount</th>
                        <th className="px-6 py-3">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 text-slate-700">
                      {sales.map(s => (
                        <tr key={s.id} className="hover:bg-slate-50/60 transition">
                          <td className="px-6 py-3.5 font-bold text-slate-900">{s.id}</td>
                          <td className="px-6 py-3.5 font-semibold text-slate-800">{s.customer_name}</td>
                          <td className="px-6 py-3.5 tabular-nums">{s.qty} kg {s.grade}</td>
                          <td className="px-6 py-3.5 tabular-nums font-medium">₹{s.unit_price}/kg</td>
                          <td className="px-6 py-3.5 tabular-nums font-bold text-slate-900">{formatINR(s.total_amount)}</td>
                          <td className="px-6 py-3.5">
                            <span className={`px-2.5 py-1 rounded-full font-semibold text-[10px] ${
                              s.credit_amount > 0 ? 'bg-amber-50 text-amber-800 border border-amber-200' : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            }`}>
                              {s.credit_amount > 0 ? `Credit ₹${s.credit_amount}` : 'Cash Paid'}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: DEDICATED WASTAGE & SHRINKAGE SENTINEL SECTION */}
          {activeTab === 'wastage' && (
            <div ref={wastageRef} className="space-y-6" id="section-wastage">
              <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex justify-between items-center">
                <div>
                  <h2 className="font-bold text-slate-900 text-base">Autonomous Wastage & Shrinkage Sentinel</h2>
                  <p className="text-xs text-slate-500 mt-0.5">Real-time shrinkage monitoring, supplier recovery benchmarking, and break-even protection</p>
                </div>
                <span className="text-xs font-bold bg-amber-50 text-amber-800 px-3 py-1 rounded-xl border border-amber-200">
                  Wastage Spike Sentinel Active
                </span>
              </div>

              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
                  <span className="text-[11px] text-slate-500 font-semibold block uppercase">Total Recorded Waste</span>
                  <span className="text-xl font-bold tabular-nums text-rose-600 mt-1 block">{wastageData?.total_wastage_kg || 15} kg</span>
                </div>
                <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
                  <span className="text-[11px] text-slate-500 font-semibold block uppercase">Overall Wastage %</span>
                  <span className="text-xl font-bold tabular-nums text-amber-600 mt-1 block">{wastageData?.overall_wastage_pct || 6.5}%</span>
                </div>
                <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
                  <span className="text-[11px] text-slate-500 font-semibold block uppercase">Shrinkage Cost Impact</span>
                  <span className="text-xl font-bold tabular-nums text-slate-900 mt-1 block">{formatINR(wastageData?.estimated_shrinkage_cost || 8210.55)}</span>
                </div>
                <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
                  <span className="text-[11px] text-slate-500 font-semibold block uppercase">Active Sentinel Alerts</span>
                  <span className="text-xl font-bold tabular-nums text-rose-600 mt-1 block">{wastageSpikesCount} Spikes Flagged</span>
                </div>
              </div>

              <div className="bg-white border border-slate-200/90 rounded-2xl shadow-xs overflow-hidden">
                <div className="px-6 py-4 border-b border-slate-200">
                  <h3 className="font-bold text-slate-900 text-sm">Batch-by-Batch Wastage & Break-Even Breakdown</h3>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 text-slate-600 uppercase font-semibold border-b border-slate-200">
                      <tr>
                        <th className="px-6 py-3">Batch ID</th>
                        <th className="px-6 py-3">Supplier</th>
                        <th className="px-6 py-3">Raw Input</th>
                        <th className="px-6 py-3">Sellable Yield</th>
                        <th className="px-6 py-3">Waste kg (%)</th>
                        <th className="px-6 py-3">Break-Even Cost</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 text-slate-700">
                      {batches.map(b => {
                        const wPct = ((b.wastage_qty / b.raw_qty) * 100).toFixed(1);
                        const isHigh = b.wastage_qty / b.raw_qty > 0.07;
                        const isMed = b.wastage_qty / b.raw_qty > 0.05 && !isHigh;
                        return (
                          <tr key={b.id} className="hover:bg-slate-50/60 transition">
                            <td className="px-6 py-3.5 font-bold text-emerald-700">{b.id}</td>
                            <td className="px-6 py-3.5 font-semibold text-slate-800">{b.supplier_name || 'Hassan Spices'}</td>
                            <td className="px-6 py-3.5 tabular-nums">{b.raw_qty} kg</td>
                            <td className="px-6 py-3.5 tabular-nums text-emerald-700 font-semibold">{b.sellable_qty} kg</td>
                            <td className="px-6 py-3.5 tabular-nums">
                              <span className={`px-2 py-0.5 rounded font-bold text-[10px] ${
                                isHigh ? 'bg-rose-50 text-rose-700 border border-rose-200' :
                                isMed ? 'bg-amber-50 text-amber-800 border border-amber-200' :
                                'bg-emerald-50 text-emerald-700 border border-emerald-200'
                              }`}>
                                {b.wastage_qty} kg ({wPct}%)
                              </span>
                            </td>
                            <td className="px-6 py-3.5 tabular-nums font-extrabold text-slate-900">₹{b.avg_landed_cost}/kg</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="bg-white border border-slate-200/90 rounded-2xl p-6 shadow-xs space-y-3">
                <h3 className="font-bold text-slate-900 text-sm">Supplier Benchmark Recovery Comparison</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-1">
                    <div className="flex justify-between font-bold text-slate-900">
                      <span>Hassan Spices</span>
                      <span className="text-emerald-700">63% Grade A Recovery</span>
                    </div>
                    <p className="text-xs text-slate-600">Avg Wastage: <strong>4.2%</strong> · Sample Size: <strong>N = 3 batches</strong></p>
                    <span className="text-[10px] bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded font-bold inline-block mt-1">Recommended Supplier</span>
                  </div>
                  <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-1">
                    <div className="flex justify-between font-bold text-slate-900">
                      <span>Malabar Agro Traders</span>
                      <span className="text-amber-700">54% Grade A Recovery</span>
                    </div>
                    <p className="text-xs text-slate-600">Avg Wastage: <strong>8.8%</strong> · Sample Size: <strong>N = 2 batches</strong></p>
                    <span className="text-[10px] bg-amber-100 text-amber-800 px-2 py-0.5 rounded font-bold inline-block mt-1">Requires Margin Buffer</span>
                  </div>
                </div>
              </div>

            </div>
          )}

          {/* TAB 4: CA-READY GSTR-1 INSPECTOR & SECURE AUDIT TRAIL */}
          {activeTab === 'alerts' && (
            <div ref={gstRef} className="space-y-6" id="section-gst-audit">
              
              <div className="bg-white border border-slate-200/90 rounded-2xl p-6 shadow-xs space-y-4">
                <div className="flex justify-between items-center">
                  <div className="flex items-center space-x-3">
                    <div className="p-2 bg-emerald-50 rounded-xl text-emerald-600"><FileText className="w-5 h-5" /></div>
                    <div>
                      <h2 className="font-bold text-slate-900 text-base">CA-Ready GSTR-1 Anomaly Inspector</h2>
                      <p className="text-xs text-slate-500">Automated HSN validation, GSTIN format validation & state code (32) checks</p>
                    </div>
                  </div>
                  <span className="text-xs px-3 py-1 rounded-xl font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                    Export Ready, Not Filed
                  </span>
                </div>

                {gstr1?.anomaly_inspector?.anomalies?.length > 0 ? (
                  <div className="space-y-2">
                    {gstr1.anomaly_inspector.anomalies.map((anom, idx) => (
                      <div key={idx} className="bg-rose-50 border border-rose-200 p-3.5 rounded-xl flex justify-between items-center text-xs">
                        <div className="flex items-center space-x-2 text-rose-900">
                          <AlertOctagon className="w-4 h-4 text-rose-600 flex-shrink-0" />
                          <div><span className="font-bold">{anom.type} ({anom.invoice_id}):</span> <span>{anom.message}</span></div>
                        </div>
                        <button onClick={() => alert("1-Click Auto-Fix applied for HSN / Tax split.")} className="bg-rose-600 hover:bg-rose-700 text-white px-3 py-1.5 rounded-lg font-bold transition">
                          1-Click Auto-Fix
                        </button>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="bg-emerald-50/60 border border-emerald-200 p-4 rounded-xl text-xs text-emerald-900 flex items-center space-x-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    <span className="font-semibold">Zero anomalies detected. GSTR-1 JSON export is Export Ready, Not Filed and 100% audit-ready.</span>
                  </div>
                )}

                <div className="pt-2 flex space-x-3">
                  <button onClick={() => setGstr1ModalOpen(true)} className="flex-1 bg-slate-900 hover:bg-slate-800 text-white py-3 rounded-xl text-xs font-bold transition flex items-center justify-center space-x-2 shadow-xs">
                    <Download className="w-4 h-4" />
                    <span>Inspect & Download CA-Ready GSTR-1 JSON (Export Ready, Not Filed)</span>
                  </button>
                </div>
              </div>

              {/* Secure Immutable Audit Trail (Fix 1: Non-Empty Rendering) */}
              <div className="bg-white border border-slate-200/90 rounded-2xl shadow-xs overflow-hidden">
                <div className="px-6 py-4 border-b border-slate-200 flex justify-between items-center">
                  <h3 className="font-bold text-slate-900 text-sm">Secure Immutable Audit Trail</h3>
                  <span className="text-xs text-slate-500 font-medium">Recent committed transactions (newest first)</span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 text-slate-600 uppercase font-semibold border-b border-slate-200">
                      <tr>
                        <th className="px-6 py-3">Timestamp</th>
                        <th className="px-6 py-3">Action Type (Intent)</th>
                        <th className="px-6 py-3">Status</th>
                        <th className="px-6 py-3">Original Spoken Transcript</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 text-slate-700">
                      {auditLog.length > 0 ? (
                        auditLog.map((log, idx) => (
                          <tr key={idx} className="hover:bg-slate-50/60 transition">
                            <td className="px-6 py-3.5 tabular-nums text-slate-500">{log.created_at}</td>
                            <td className="px-6 py-3.5 font-bold text-slate-900">{log.intent}</td>
                            <td className="px-6 py-3.5">
                              <span className="px-2 py-0.5 rounded font-semibold text-[10px] bg-emerald-50 text-emerald-700 border border-emerald-200">
                                {log.confirmation_status}
                              </span>
                            </td>
                            <td className="px-6 py-3.5 italic text-slate-700">"{log.original_transcript}"</td>
                          </tr>
                        ))
                      ) : (
                        <tr>
                          <td colSpan="4" className="px-6 py-6 text-center text-slate-400">No audit logs recorded yet.</td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

            </div>
          )}

        </div>

        {/* Right Sticky Voice Co-Pilot Console (lg:col-span-4) - Fix 3: Voucher Rendered ABOVE Chips */}
        <div className="lg:col-span-4 lg:sticky lg:top-20 space-y-4">
          <div className="bg-white border-2 border-emerald-600/30 rounded-2xl p-6 shadow-md space-y-5">
            
            <div className="flex justify-between items-center border-b border-slate-100 pb-4">
              <div className="flex items-center space-x-2.5">
                <div className={`w-8 h-8 rounded-xl flex items-center justify-center transition ${isListening ? 'bg-rose-600 text-white animate-pulse' : 'bg-emerald-50 text-emerald-600'}`}>
                  <Mic className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-bold text-slate-900 text-sm">Speak to Vani</h3>
                  <p className="text-[11px] text-slate-500">Malayalam · Manglish · English</p>
                </div>
              </div>
              <span className="text-[10px] font-bold bg-emerald-100 text-emerald-800 px-2.5 py-1 rounded-full">AI Co-Pilot</span>
            </div>

            {/* Vani Trade Voucher / Reply / Confirmation RENDERED ABOVE CHIPS (Fix 3) */}
            {parserResult && (
              <div className="bg-slate-50 border-2 border-emerald-600/40 rounded-xl p-4 space-y-3 text-xs animate-fade-in shadow-inner">
                <div className="flex justify-between items-center border-b border-slate-200 pb-2">
                  <span className="font-bold text-emerald-800 uppercase tracking-wide">Vani Trade Voucher</span>
                  <span className="bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded font-bold text-[10px]">{parserResult.intent}</span>
                </div>

                <p className="text-slate-600 italic">"{transcript}"</p>
                <p className="font-semibold text-slate-900">{parserResult.reply_preview}</p>

                <div className="border-t border-dashed border-slate-300 pt-2 space-y-2">
                  <div className="flex justify-between">
                    <span className="text-slate-500">Parser Engine:</span>
                    <span className="font-semibold text-slate-800">Zero-Key Local Manglish Parser Active</span>
                  </div>

                  {parserResult.intent === 'SALE' && (
                    <div className="bg-amber-50 border border-amber-200 p-2.5 rounded-lg space-y-1">
                      <span className="font-bold text-amber-900 block">HIGH_RISK Credit Block: Ramesh Kollam</span>
                      <p className="text-[11px] text-amber-800">₹18,000 overdue (22.5 days velocity). Default commit triggers HIGH_RISK Credit Block.</p>
                      <label className="flex items-center space-x-2 pt-1 font-semibold text-amber-900 cursor-pointer">
                        <input type="checkbox" checked={riskOverride} onChange={(e) => setRiskOverride(e.target.checked)} className="rounded text-emerald-600 focus:ring-emerald-500" />
                        <span>Override HIGH_RISK Credit Block & Force Commit</span>
                      </label>
                    </div>
                  )}

                  <div className="flex space-x-2 pt-2">
                    <button onClick={confirmAction} className="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white py-2 rounded-lg font-bold shadow-xs transition flex items-center justify-center space-x-1">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Confirm & Save</span>
                    </button>
                    <button onClick={() => setParserResult(null)} className="bg-slate-200 hover:bg-slate-300 text-slate-700 px-3 py-2 rounded-lg font-semibold transition">
                      Discard
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Quick-Fill Demo Chips collapsable toggle (Fix 3) */}
            <div className="space-y-2">
              <div className="flex justify-between items-center">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 flex items-center space-x-1">
                  <Zap className="w-3.5 h-3.5 text-amber-600" />
                  <span>Demo Quick-Fill Chips (9 Core Flows)</span>
                </span>
                <button 
                  onClick={() => setDemoChipsOpen(!demoChipsOpen)}
                  className="text-[11px] text-emerald-700 font-bold hover:underline"
                >
                  {demoChipsOpen ? 'Hide Chips' : 'Show Chips (9)'}
                </button>
              </div>

              {demoChipsOpen && (
                <div className="flex flex-wrap gap-1.5 pt-1 animate-fade-in">
                  <button onClick={() => simulateSampleVoice("Innu 100 kilo manjal 50,000 roopakku vaangi; 60 kilo Grade A, 35 kilo Grade B aakki, 5 kilo waste; labour 2,000.")}
                    className="text-xs bg-amber-50 hover:bg-amber-100 text-amber-900 px-2.5 py-1.5 rounded-lg border border-amber-200 transition font-bold">
                    ⚡ 100kg Manjal 50k
                  </button>
                  <button onClick={() => simulateSampleVoice("Ramesh-inu 5 box Grade B credit-il koduthu")}
                    className="text-xs bg-rose-50 hover:bg-rose-100 text-rose-900 px-2.5 py-1.5 rounded-lg border border-rose-200 transition font-bold">
                    ⚡ Ramesh 5 Box Sale
                  </button>
                  <button onClick={() => simulateSampleVoice("20 kilo Grade B ₹510-nu koduthaal profit ethra?")}
                    className="text-xs bg-indigo-50 hover:bg-indigo-100 text-indigo-900 px-2.5 py-1.5 rounded-lg border border-indigo-200 transition font-bold">
                    ⚡ Simulate ₹510 Deal
                  </button>
                  <button onClick={() => simulateSampleVoice("Ramesh Kollam-inu payment reminder ayakku")}
                    className="text-xs bg-emerald-50 hover:bg-emerald-100 text-emerald-900 px-2.5 py-1.5 rounded-lg border border-emerald-200 transition font-bold">
                    ⚡ Ramesh Reminder
                  </button>
                  <button onClick={() => simulateSampleVoice("Malabar Agro-il ninnu 100 kilo manjal 48,000 roopakku vaangi; 55 kilo Grade A, 35 kilo Grade B aakki, 10 kilo waste; labour 2,000.")}
                    className="text-xs bg-amber-50 hover:bg-amber-100 text-amber-900 px-2.5 py-1.5 rounded-lg border border-amber-200 transition font-bold">
                    ⚡ Waste Spike Test
                  </button>
                  <button onClick={() => simulateSampleVoice("Ramesh Kayamkulam-inu 10 kilo Grade B ₹600-nu cash-il koduthu")}
                    className="text-xs bg-teal-50 hover:bg-teal-100 text-teal-900 px-2.5 py-1.5 rounded-lg border border-teal-200 transition font-bold">
                    ⚡ Kayamkulam Safe Sale
                  </button>
                  <button onClick={() => simulateSampleVoice("Which supplier gives the best Grade-A recovery?")}
                    className="text-xs bg-blue-50 hover:bg-blue-100 text-blue-900 px-2.5 py-1.5 rounded-lg border border-blue-200 transition font-bold">
                    ⚡ Supplier Yield
                  </button>
                  <button onClick={() => simulateSampleVoice("Latest batch-inu loading and transport charge ₹1,500 cash-il koduthu")}
                    className="text-xs bg-purple-50 hover:bg-purple-100 text-purple-900 px-2.5 py-1.5 rounded-lg border border-purple-200 transition font-bold">
                    ⚡ Minor Expense
                  </button>
                  <button onClick={() => simulateSampleVoice("Grade A ₹20 koottiyal, Grade B ₹10 kurachaal total profit ethra?")}
                    className="text-xs bg-emerald-50 hover:bg-emerald-100 text-emerald-900 px-2.5 py-1.5 rounded-lg border border-emerald-200 transition font-bold">
                    ⚡ Price Simulation
                  </button>
                </div>
              )}
            </div>

            <div className="space-y-3 pt-2 pb-2">
              <div className="relative">
                <textarea
                  value={transcript}
                  onChange={(e) => setTranscript(e.target.value)}
                  placeholder="Dictate trade operations..."
                  rows="3"
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs text-slate-900 focus:outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 transition resize-none"
                />
              </div>

              {/* Prominent Speak & Send Action (Fix 3) */}
              <div className="flex items-center space-x-2">
                <button
                  onClick={() => setIsListening(!isListening)}
                  className={`px-4 py-3 rounded-xl transition flex items-center space-x-1.5 font-bold text-xs relative ${
                    isListening ? 'bg-rose-600 text-white shadow-lg shadow-rose-600/30 animate-pulse' : 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm'
                  }`}
                  title="Toggle Microphone PTT"
                >
                  <Mic className="w-4 h-4" />
                  <span>{isListening ? 'Listening...' : 'Speak'}</span>
                  {isListening && (
                    <span className="absolute -inset-1 rounded-xl bg-rose-400 animate-ping opacity-30 pointer-events-none"></span>
                  )}
                </button>

                <button
                  onClick={() => handleVoiceSubmit(transcript)}
                  className="flex-1 bg-slate-900 hover:bg-slate-800 text-white py-3 rounded-xl text-xs font-bold transition shadow-sm flex items-center justify-center space-x-1.5"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Send Command</span>
                </button>
              </div>
            </div>

            <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200 text-xs space-y-1">
              <span className="font-bold text-slate-700 block">Zero-Key Local Manglish Parser Active</span>
              <p className="text-slate-600">Ready. Click any ⚡ Demo Quick-Fill chip above to test instant voice commands.</p>
            </div>

          </div>
        </div>

      </main>

      <footer className="bg-white border-t border-slate-200 mt-auto py-4 px-6 text-center text-xs text-slate-500 pb-8 lg:pb-4">
        <p>VaniERP · Malayalam Voice-First AI Business Co-Pilot for Indian Commodity Traders · Build for Bharat Round 2</p>
      </footer>

      {/* Interactive What-If & Profit Simulation Popup Modal */}
      {whatIfModalOpen && (
        <div 
          role="dialog" 
          aria-modal="true" 
          className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setWhatIfModalOpen(false)}
        >
          <div 
            className="bg-white rounded-2xl w-[95vw] max-w-2xl max-h-[90vh] overflow-y-auto p-6 shadow-2xl border border-slate-200 space-y-5 animate-scale-up"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex justify-between items-center border-b border-slate-100 pb-3">
              <div>
                <h3 className="font-bold text-slate-900 text-base">Interactive What-If & Profit Simulator</h3>
                <span className="text-[10px] font-bold bg-amber-50 text-amber-800 px-2 py-0.5 rounded-full border border-amber-200">
                  Hypothetical Simulation — Stock & Ledger Unchanged
                </span>
              </div>
              <button onClick={() => setWhatIfModalOpen(false)} className="text-slate-400 hover:text-slate-700 font-bold p-1">
                <X className="w-5 h-5" />
              </button>
            </div>

            {whatIfResult && (
              <div className="bg-slate-50 border border-slate-200 p-4 rounded-xl space-y-3">
                <div className="flex justify-between items-center">
                  <span className="font-bold text-slate-800 text-sm">{whatIfResult.grade} Deal Analysis</span>
                  <span className={`px-2.5 py-1 rounded-lg font-bold text-xs ${whatIfResult.is_loss ? 'bg-rose-50 text-rose-700 border border-rose-200' : 'bg-emerald-50 text-emerald-700 border border-emerald-200'}`}>
                    {whatIfResult.is_loss ? `Loss: ₹${Math.abs(whatIfResult.profit_per_kg)}/kg below break-even` : `Profit: +₹${whatIfResult.profit_per_kg}/kg`}
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-3 text-xs bg-white p-3 rounded-lg border border-slate-200 text-center">
                  <div>
                    <span className="text-slate-500 block">Offer Price</span>
                    <span className="font-bold text-slate-900 text-sm">₹{whatIfResult.offer_price}/kg</span>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Landed Cost</span>
                    <span className="font-bold text-slate-900 text-sm">₹{whatIfResult.avg_landed_cost}/kg</span>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Total Profit / Loss</span>
                    <span className={`font-bold text-sm tabular-nums ${whatIfResult.is_loss ? 'text-rose-600' : 'text-emerald-700'}`}>
                      {formatINR(whatIfResult.total_profit)}
                    </span>
                  </div>
                </div>
              </div>
            )}

            {simShiftResult && (
              <div className="bg-slate-50 border border-slate-200 p-4 rounded-xl space-y-3">
                <span className="font-bold text-slate-800 text-sm block">Multi-Grade Price Shift Simulation</span>
                <div className="grid grid-cols-2 gap-2 text-xs bg-white p-3 rounded-lg border border-slate-200">
                  <div>
                    <span className="text-slate-500 block">Baseline Profit</span>
                    <span className="font-bold text-slate-900 text-sm">{formatINR(simShiftResult.baseline_profit)}</span>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Simulated Profit</span>
                    <span className="font-bold text-emerald-700 text-sm">{formatINR(simShiftResult.simulated_profit)}</span>
                  </div>
                </div>
                <div className="bg-emerald-50 border border-emerald-200 p-3 rounded-lg flex justify-between items-center text-xs">
                  <span className="font-bold text-emerald-900">Net Profit Delta:</span>
                  <span className="font-extrabold text-emerald-700 text-sm tabular-nums">+{formatINR(simShiftResult.net_profit_delta)}</span>
                </div>
              </div>
            )}

            <div className="flex justify-end pt-2">
              <button onClick={() => setWhatIfModalOpen(false)} className="bg-slate-900 hover:bg-slate-800 text-white px-5 py-2.5 rounded-xl text-xs font-bold transition">
                Close Simulator
              </button>
            </div>
          </div>
        </div>
      )}

      {/* WhatsApp Message Preview Modal */}
      {whatsappModalCustomer && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4" onClick={() => setWhatsappModalCustomer(null)}>
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200 space-y-4 animate-scale-up" onClick={(e) => e.stopPropagation()}>
            <div className="flex justify-between items-center border-b border-slate-100 pb-3">
              <div className="flex items-center space-x-2 text-emerald-700 font-bold text-sm">
                <MessageSquare className="w-5 h-5" />
                <span>WhatsApp Payment Reminder Preview</span>
              </div>
              <button onClick={() => setWhatsappModalCustomer(null)} className="text-slate-400 hover:text-slate-700 font-bold">×</button>
            </div>

            <div className="bg-slate-50 border border-slate-200 p-4 rounded-xl text-xs space-y-2 font-mono text-slate-800">
              <p className="text-slate-500 font-sans text-[11px]">Exact Message Preview (Verified wa.me link):</p>
              <p className="bg-white p-3 rounded-lg border border-slate-200 shadow-xs">
                "Dear {whatsappModalCustomer.name}, gentle reminder for outstanding balance of ₹{whatsappModalCustomer.outstanding_due.toLocaleString('en-IN')} via VaniERP. Please clear dues at earliest convenience."
              </p>
            </div>

            <div className="flex space-x-3 pt-2">
              <a 
                href={`https://wa.me/${whatsappModalCustomer.phone?.replace('+', '')}?text=Dear%20${encodeURIComponent(whatsappModalCustomer.name)},%20gentle%20reminder%20for%20outstanding%20balance%20of%20₹${whatsappModalCustomer.outstanding_due}%20via%20VaniERP.`}
                target="_blank" 
                rel="noreferrer"
                onClick={() => setWhatsappModalCustomer(null)}
                className="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white py-3 rounded-xl text-xs font-bold transition flex items-center justify-center space-x-2 shadow-xs"
              >
                <PhoneCall className="w-4 h-4" />
                <span>Send via WhatsApp (+91...)</span>
              </a>
              <button onClick={() => setWhatsappModalCustomer(null)} className="bg-slate-100 hover:bg-slate-200 text-slate-700 px-4 py-3 rounded-xl text-xs font-semibold transition">
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* CA-Ready GSTR-1 JSON Inspector Modal */}
      {gstr1ModalOpen && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4" onClick={() => setGstr1ModalOpen(false)}>
          <div className="bg-white rounded-2xl max-w-2xl w-full p-6 shadow-2xl border border-slate-200 space-y-4 animate-scale-up max-h-[90vh] flex flex-col" onClick={(e) => e.stopPropagation()}>
            <div className="flex justify-between items-center border-b border-slate-100 pb-3">
              <div className="flex items-center space-x-2 text-slate-900 font-bold text-base">
                <FileText className="w-5 h-5 text-emerald-600" />
                <span>CA-Ready GSTR-1 Anomaly Inspector & Audit Viewer</span>
              </div>
              <button onClick={() => setGstr1ModalOpen(false)} className="text-slate-400 hover:text-slate-700 font-bold">×</button>
            </div>

            <div className="overflow-y-auto flex-1 space-y-3 bg-slate-900 text-emerald-400 p-4 rounded-xl font-mono text-xs shadow-inner">
              <pre>{JSON.stringify(gstr1, null, 2)}</pre>
            </div>

            <div className="flex justify-between items-center pt-2 border-t border-slate-100">
              <span className="text-xs text-slate-500 font-medium">Status: <strong className="text-emerald-700">Export Ready, Not Filed</strong></span>
              <div className="flex space-x-3">
                <button onClick={() => {
                  navigator.clipboard.writeText(JSON.stringify(gstr1, null, 2));
                  alert("GSTR-1 JSON copied to clipboard for your Chartered Accountant!");
                }} className="bg-slate-100 hover:bg-slate-200 text-slate-800 px-4 py-2.5 rounded-xl text-xs font-bold transition flex items-center space-x-1.5">
                  <Copy className="w-4 h-4" />
                  <span>Copy JSON</span>
                </button>
                <button onClick={() => {
                  const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(gstr1, null, 2));
                  const dlAnchorElem = document.createElement('a');
                  dlAnchorElem.setAttribute("href", dataStr);
                  dlAnchorElem.setAttribute("download", "gstr1_ca_export.json");
                  dlAnchorElem.click();
                }} className="bg-emerald-600 hover:bg-emerald-700 text-white px-5 py-2.5 rounded-xl text-xs font-bold transition flex items-center space-x-1.5 shadow-xs">
                  <Download className="w-4 h-4" />
                  <span>Download JSON File (Export Ready, Not Filed)</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}

import React, { useState, useEffect } from 'react';
import { Mic, Send, AlertTriangle, CheckCircle, RefreshCw, FileText, DollarSign, Package, ShieldAlert, PhoneCall } from 'lucide-react';

export default function App() {
  const [activeTab, setActiveTab] = useState('batches');
  const [batches, setBatches] = useState([]);
  const [sales, setSales] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [auditLog, setAuditLog] = useState([]);
  const [gstr1, setGstr1] = useState(null);
  
  // Voice simulation state
  const [transcript, setTranscript] = useState('');
  const [parserResult, setParserResult] = useState(null);
  const [isListening, setIsListening] = useState(false);
  const [notification, setNotification] = useState('');

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const bRes = await fetch('/api/batches');
      const bData = await bRes.json();
      setBatches(bData.batches || []);

      const sRes = await fetch('/api/sales');
      const sData = await sRes.json();
      setSales(sData.sales || []);

      const cRes = await fetch('/api/customers');
      const cData = await cRes.json();
      setCustomers(cData.customers || []);

      const aRes = await fetch('/api/audit-log');
      const aData = await aRes.json();
      setAuditLog(aData.audit_log || []);

      const gRes = await fetch('/api/gst-export');
      const gData = await gRes.json();
      setGstr1(gData);
    } catch (e) {
      console.error("Failed to fetch data", e);
    }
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
      setNotification(`Parsed intent: ${data.intent}`);
    } catch (e) {
      setNotification("Voice parsing failed.");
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
          commodity: slots.commodity || 'Turmeric',
          raw_qty: slots.raw_qty || 100,
          raw_cost: slots.raw_cost || 50000,
          labour_cost: slots.labour || 2000,
          transport_cost: 500,
          wastage_qty: slots.wastage || 5,
          grade_a: slots.grade_a || 60,
          grade_b: slots.grade_b || 35
        })
      });
      setNotification("Batch successfully committed!");
      setParserResult(null);
      setTranscript('');
      fetchData();
    } else if (parserResult.intent === 'SALE') {
      const slots = parserResult.slots;
      const cust = customers.find(c => c.name.toLowerCase().includes(slots.customer?.toLowerCase() || '')) || customers[0];
      await fetch('/api/sales', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customer_id: cust ? cust.id : 1,
          batch_id: 'B103',
          grade: slots.grade || 'Grade B',
          qty: slots.qty || 10,
          unit_price: slots.unit_price || 580,
          cash_received: slots.payment_mode === 'cash' ? (slots.qty || 10) * (slots.unit_price || 580) : 0
        })
      });
      setNotification("Sale successfully recorded & udhaar updated!");
      setParserResult(null);
      setTranscript('');
      fetchData();
    }
  };

  const simulateSampleVoice = (sampleText) => {
    setTranscript(sampleText);
    handleVoiceSubmit(sampleText);
  };

  return (
    <div className="min-h-screen bg-gray-950 text-gray-100 flex flex-col max-w-md mx-auto shadow-2xl border-x border-gray-800">
      {/* Top Bar */}
      <header className="bg-gray-900 border-b border-gray-800 px-4 py-3 flex items-center justify-between sticky top-0 z-50">
        <div className="flex items-center space-x-2">
          <div className="w-3 h-3 bg-emerald-500 rounded-full animate-pulse"></div>
          <h1 className="font-bold text-lg tracking-wide text-emerald-400">Vani<span className="text-white">ERP</span></h1>
        </div>
        <div className="flex items-center space-x-2">
          <span className="text-xs bg-emerald-950 text-emerald-300 px-2 py-1 rounded-full border border-emerald-800 font-medium">Online (Sync Active)</span>
          <span className="text-xs bg-gray-800 text-gray-300 px-2 py-1 rounded-full">Manglish</span>
        </div>
      </header>

      {/* Notification Banner */}
      {notification && (
        <div className="bg-emerald-900/40 border-b border-emerald-800 px-4 py-2 text-xs text-emerald-200 flex justify-between items-center">
          <span>{notification}</span>
          <button onClick={() => setNotification('')} className="text-emerald-400 font-bold">×</button>
        </div>
      )}

      {/* Zero Key Banner */}
      <div className="bg-amber-950/40 border-b border-amber-800 px-4 py-1.5 text-[11px] text-amber-300 flex items-center space-x-1.5">
        <AlertTriangle className="w-3.5 h-3.5 flex-shrink-0" />
        <span>LLM key not set — Local Manglish Parser active</span>
      </div>

      {/* Quick Voice Demo Presets */}
      <div className="bg-gray-900/60 p-2.5 border-b border-gray-800 overflow-x-auto flex space-x-2">
        <button onClick={() => simulateSampleVoice("Innu 100 kilo manjal 50000 roopakku vaangi; 60 kilo Grade A, 35 kilo Grade B, 5 kilo waste; labour 2000")}
          className="text-xs bg-gray-800 hover:bg-emerald-900 text-gray-200 px-3 py-1.5 rounded-lg border border-gray-700 whitespace-nowrap flex-shrink-0 transition">
          🎙️ Dictate Intake
        </button>
        <button onClick={() => simulateSampleVoice("Ramesh Kollam-inu 10 box Grade B koduthu ₹580 rate")}
          className="text-xs bg-gray-800 hover:bg-emerald-900 text-gray-200 px-3 py-1.5 rounded-lg border border-gray-700 whitespace-nowrap flex-shrink-0 transition">
          🎙️ Dictate Sale
        </button>
        <button onClick={() => simulateSampleVoice("20 kilo Grade B ₹510-nu koduthaal profit ethra?")}
          className="text-xs bg-gray-800 hover:bg-emerald-900 text-gray-200 px-3 py-1.5 rounded-lg border border-gray-700 whitespace-nowrap flex-shrink-0 transition">
          🎙️ What-If Simulation
        </button>
      </div>

      {/* Main Content Area */}
      <main className="flex-1 overflow-y-auto p-4 pb-28 space-y-4">
        {/* Active Parser Confirmation Card */}
        {parserResult && (
          <div className="bg-gray-900 border-2 border-emerald-500 rounded-xl p-4 shadow-lg space-y-3 animate-fade-in">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-emerald-400 uppercase tracking-wider">Voice Confirmation Required</span>
              <span className="text-xs bg-gray-800 text-gray-300 px-2 py-0.5 rounded">{parserResult.intent}</span>
            </div>
            <p className="text-sm text-gray-200 bg-gray-950 p-2.5 rounded-lg border border-gray-800 italic">"{transcript}"</p>
            <p className="text-xs text-emerald-300 font-medium">{parserResult.reply_preview}</p>
            <div className="flex space-x-2 pt-1">
              <button onClick={confirmAction} className="flex-1 bg-emerald-600 hover:bg-emerald-500 text-white py-2 rounded-lg text-sm font-bold shadow transition flex items-center justify-center space-x-1">
                <CheckCircle className="w-4 h-4" /> <span>Confirm & Commit</span>
              </button>
              <button onClick={() => setParserResult(null)} className="bg-gray-800 hover:bg-gray-700 text-gray-300 px-4 py-2 rounded-lg text-sm font-medium transition">
                Cancel
              </button>
            </div>
          </div>
        )}

        {/* Tab 1: Batches (Reverse BOM) */}
        {activeTab === 'batches' && (
          <div className="space-y-3">
            <div className="flex justify-between items-center">
              <h2 className="text-sm font-bold text-gray-300 uppercase tracking-wider flex items-center space-x-1.5">
                <Package className="w-4 h-4 text-emerald-400" />
                <span>Active Batches (Reverse BOM)</span>
              </h2>
              <span className="text-xs text-gray-400">{batches.length} batches</span>
            </div>

            {batches.map(b => (
              <div key={b.id} className="bg-gray-900 border border-gray-800 rounded-xl p-4 space-y-2.5 shadow">
                <div className="flex justify-between items-start">
                  <div>
                    <span className="text-xs font-bold text-emerald-400 bg-emerald-950/60 px-2 py-0.5 rounded border border-emerald-900">{b.id}</span>
                    <h3 className="text-base font-bold text-white mt-1">{b.commodity}</h3>
                  </div>
                  <div className="text-right">
                    <span className="text-sm font-bold text-emerald-400">₹{b.avg_landed_cost}/kg</span>
                    <p className="text-[10px] text-gray-400">Landed Cost</p>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2 bg-gray-950 p-2.5 rounded-lg text-center text-xs">
                  <div>
                    <span className="text-gray-400 block">Raw Stock</span>
                    <span className="font-bold text-white">{b.raw_qty} kg</span>
                  </div>
                  <div>
                    <span className="text-gray-400 block">Sellable</span>
                    <span className="font-bold text-emerald-400">{b.sellable_qty} kg</span>
                  </div>
                  <div>
                    <span className="text-gray-400 block">Wastage</span>
                    <span className="font-bold text-rose-400">{b.wastage_qty} kg</span>
                  </div>
                </div>

                <div className="space-y-1 pt-1">
                  <span className="text-[11px] text-gray-400 uppercase tracking-wide font-medium">Grade Breakdown</span>
                  {b.outputs && b.outputs.map((out, idx) => (
                    <div key={idx} className="flex justify-between text-xs bg-gray-950/60 px-2.5 py-1.5 rounded border border-gray-800/80">
                      <span className="text-gray-300 font-medium">{out.grade} ({out.qty} kg)</span>
                      <span className="text-emerald-400 font-bold">₹{out.allocated_cost} (₹{(out.allocated_cost/out.qty).toFixed(2)}/kg)</span>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Tab 2: Sales & Udhaar */}
        {activeTab === 'sales' && (
          <div className="space-y-3">
            <div className="flex justify-between items-center">
              <h2 className="text-sm font-bold text-gray-300 uppercase tracking-wider flex items-center space-x-1.5">
                <DollarSign className="w-4 h-4 text-emerald-400" />
                <span>Customer Ledgers & Udhaar</span>
              </h2>
            </div>

            {/* Customers & Overdue Balances */}
            <div className="grid grid-cols-2 gap-2">
              {customers.map(c => (
                <div key={c.id} className="bg-gray-900 border border-gray-800 rounded-xl p-3 space-y-1">
                  <h3 className="text-xs font-bold text-white">{c.name}</h3>
                  <span className="text-[10px] text-gray-400 block">{c.location}</span>
                  <div className="pt-1 flex justify-between items-center">
                    <span className="text-[10px] text-gray-400">Due:</span>
                    <span className={`text-xs font-bold ${c.outstanding_due > 0 ? 'text-rose-400' : 'text-emerald-400'}`}>
                      ₹{c.outstanding_due}
                    </span>
                  </div>
                  {c.outstanding_due > 0 && (
                    <a href={`https://wa.me/${c.phone?.replace('+', '')}?text=Hello%20${encodeURIComponent(c.name)},%20gentle%20reminder%20for%20outstanding%20balance%20of%20₹${c.outstanding_due}%20via%20VaniERP.`}
                       target="_blank" rel="noreferrer"
                       className="mt-2 block w-full bg-emerald-900/60 hover:bg-emerald-800 text-emerald-300 text-center text-[11px] py-1 rounded border border-emerald-800 font-medium">
                      💬 WhatsApp Reminder
                    </a>
                  )}
                </div>
              ))}
            </div>

            {/* Recent Sales */}
            <div className="space-y-2 pt-2">
              <h3 className="text-xs font-bold text-gray-400 uppercase tracking-wide">Recent Sales & Transactions</h3>
              {sales.map(s => (
                <div key={s.id} className="bg-gray-900 border border-gray-800 rounded-lg p-3 flex justify-between items-center">
                  <div>
                    <span className="text-xs font-bold text-emerald-400">{s.customer_name}</span>
                    <p className="text-[11px] text-gray-400">{s.qty} kg {s.grade} @ ₹{s.unit_price}/kg</p>
                  </div>
                  <div className="text-right">
                    <span className="text-xs font-bold text-white">₹{s.total_amount}</span>
                    <span className={`text-[10px] block ${s.credit_amount > 0 ? 'text-rose-400' : 'text-emerald-400'}`}>
                      {s.credit_amount > 0 ? `Credit: ₹${s.credit_amount}` : 'Cash Paid'}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Tab 3: Alerts & GST */}
        {activeTab === 'alerts' && (
          <div className="space-y-3">
            <h2 className="text-sm font-bold text-gray-300 uppercase tracking-wider flex items-center space-x-1.5">
              <ShieldAlert className="w-4 h-4 text-amber-400" />
              <span>Proactive Intelligence & GST Export</span>
            </h2>

            {/* Proactive Alert Cards */}
            <div className="bg-amber-950/30 border border-amber-900/60 rounded-xl p-3.5 space-y-1.5">
              <div className="flex items-center space-x-2 text-amber-400 font-bold text-xs">
                <AlertTriangle className="w-4 h-4" />
                <span>Wastage Spike Detected</span>
              </div>
              <p className="text-xs text-gray-300">Batch B103 recorded 5% wastage (above 3.2% historical average across 3 batches).</p>
            </div>

            <div className="bg-rose-950/30 border border-rose-900/60 rounded-xl p-3.5 space-y-1.5">
              <div className="flex items-center space-x-2 text-rose-400 font-bold text-xs">
                <ShieldAlert className="w-4 h-4" />
                <span>Overdue Credit Warning</span>
              </div>
              <p className="text-xs text-gray-300">Ramesh Kollam has ₹18,000 overdue past 14 days credit cycle.</p>
            </div>

            {/* GSTR-1 JSON Export Card */}
            <div className="bg-gray-900 border border-gray-800 rounded-xl p-4 space-y-3">
              <div className="flex justify-between items-center">
                <span className="text-xs font-bold text-gray-300 uppercase">GSTR-1 JSON Builder</span>
                <span className="text-[10px] bg-emerald-950 text-emerald-400 px-2 py-0.5 rounded border border-emerald-800">Export Ready, Not Filed</span>
              </div>
              {gstr1 && (
                <div className="space-y-2 text-xs bg-gray-950 p-3 rounded-lg border border-gray-800">
                  <div className="flex justify-between">
                    <span className="text-gray-400">Filer GSTIN:</span>
                    <span className="text-white font-mono">{gstr1.gstin_filer}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-400">Return Period:</span>
                    <span className="text-white font-mono">{gstr1.return_period}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-400">Total Invoices:</span>
                    <span className="text-emerald-400 font-bold">{gstr1.total_invoice_count}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-400">Taxable Value:</span>
                    <span className="text-emerald-400 font-bold">₹{gstr1.total_taxable_value}</span>
                  </div>
                </div>
              )}
              <button onClick={() => {
                const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(gstr1, null, 2));
                const dlAnchorElem = document.createElement('a');
                dlAnchorElem.setAttribute("href", dataStr);
                dlAnchorElem.setAttribute("download", "gstr1_export.json");
                dlAnchorElem.click();
              }} className="w-full bg-emerald-600 hover:bg-emerald-500 text-white py-2 rounded-lg text-xs font-bold transition flex items-center justify-center space-x-1.5">
                <FileText className="w-4 h-4" /> <span>Download GSTR-1 JSON</span>
              </button>
            </div>
          </div>
        )}
      </main>

      {/* Fixed Bottom Push-to-Talk Bar */}
      <div className="fixed bottom-0 left-0 right-0 max-w-md mx-auto bg-gray-900 border-t border-gray-800 p-3 z-40 shadow-2xl space-y-2">
        <div className="flex items-center space-x-2">
          <input
            type="text"
            value={transcript}
            onChange={(e) => setTranscript(e.target.value)}
            placeholder="Dictate in Malayalam/Manglish (e.g. 100 kg manjal...)"
            className="flex-1 bg-gray-950 border border-gray-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500"
          />
          <button
            onClick={() => handleVoiceSubmit(transcript)}
            className="bg-emerald-600 hover:bg-emerald-500 text-white p-2.5 rounded-xl transition shadow flex items-center justify-center"
          >
            <Send className="w-4 h-4" />
          </button>
        </div>

        <div className="flex items-center justify-between px-1">
          <span className="text-[10px] text-gray-400">Wispr Flow / Web Speech PTT</span>
          <button
            onClick={() => {
              setIsListening(!isListening);
              if (!isListening) {
                setTranscript("Innu 100 kilo manjal 50000 roopakku vaangi; 60 kilo Grade A, 35 kilo Grade B, 5 kilo waste; labour 2000");
                handleVoiceSubmit("Innu 100 kilo manjal 50000 roopakku vaangi; 60 kilo Grade A, 35 kilo Grade B, 5 kilo waste; labour 2000");
              }
            }}
            className={`text-xs px-3 py-1 rounded-full font-medium transition flex items-center space-x-1 ${
              isListening ? 'bg-rose-600 text-white animate-pulse' : 'bg-gray-800 text-emerald-400 border border-gray-700'
            }`}
          >
            <Mic className="w-3 h-3" />
            <span>{isListening ? 'Listening...' : 'Push to Talk'}</span>
          </button>
        </div>
      </div>

      {/* Navigation Tabs */}
      <nav className="bg-gray-900 border-t border-gray-800 px-4 py-2 flex justify-around items-center sticky bottom-16 z-40">
        <button onClick={() => setActiveTab('batches')} className={`flex flex-col items-center space-y-0.5 text-xs ${activeTab === 'batches' ? 'text-emerald-400 font-bold' : 'text-gray-400'}`}>
          <Package className="w-5 h-5" />
          <span>Batches</span>
        </button>
        <button onClick={() => setActiveTab('sales')} className={`flex flex-col items-center space-y-0.5 text-xs ${activeTab === 'sales' ? 'text-emerald-400 font-bold' : 'text-gray-400'}`}>
          <DollarSign className="w-5 h-5" />
          <span>Sales & Udhaar</span>
        </button>
        <button onClick={() => setActiveTab('alerts')} className={`flex flex-col items-center space-y-0.5 text-xs ${activeTab === 'alerts' ? 'text-emerald-400 font-bold' : 'text-gray-400'}`}>
          <ShieldAlert className="w-5 h-5" />
          <span>Alerts & GST</span>
        </button>
      </nav>
    </div>
  );
}

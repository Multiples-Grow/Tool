import React, { useState, useMemo } from 'react';
import { Plus, Trash2, Users, DollarSign, PieChart, TrendingUp, ArrowRight, X, Download, Sliders, HelpCircle, Info, BookOpen, AlertCircle, CheckCircle } from 'lucide-react';

// --- UTILITY COMPONENTS ---

const Card = ({ children, className = "" }) => (
  <div className={`bg-white rounded-xl shadow-sm border border-gray-200 ${className}`}>
    {children}
  </div>
);

const Button = ({ onClick, children, variant = "primary", className = "", size = "md", disabled = false }) => {
  const baseStyle = "inline-flex items-center justify-center font-medium transition-colors rounded-lg focus:outline-none focus:ring-2 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed";
  const variants = {
    primary: "bg-blue-600 text-white hover:bg-blue-700 focus:ring-blue-500",
    secondary: "bg-white text-gray-700 border border-gray-300 hover:bg-gray-50 focus:ring-gray-500",
    danger: "text-red-600 hover:bg-red-50 hover:text-red-700",
    ghost: "text-gray-600 hover:bg-gray-100",
    outline: "border-2 border-dashed border-gray-300 text-gray-500 hover:border-blue-500 hover:text-blue-600 bg-transparent"
  };
  const sizes = {
    sm: "px-3 py-1.5 text-sm",
    md: "px-4 py-2 text-sm",
    icon: "p-2"
  };

  return (
    <button onClick={onClick} disabled={disabled} className={`${baseStyle} ${variants[variant]} ${sizes[size]} ${className}`}>
      {children}
    </button>
  );
};

const Input = ({ label, value, onChange, type = "text", prefix, suffix, placeholder, className="", tooltip }) => (
  <div className={`flex flex-col gap-1.5 ${className}`}>
    {label && (
      <div className="flex items-center gap-1.5">
        <label className="text-xs font-semibold text-gray-500 uppercase tracking-wider">{label}</label>
        {tooltip && <Tooltip content={tooltip} />}
      </div>
    )}
    <div className="relative flex items-center">
      {prefix && <span className="absolute left-3 text-gray-400 text-sm">{prefix}</span>}
      <input
        type={type}
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        className={`w-full border-gray-300 rounded-lg focus:ring-blue-500 focus:border-blue-500 text-sm 
          ${prefix ? 'pl-8' : 'pl-3'} ${suffix ? 'pr-8' : 'pr-3'} py-2 border shadow-sm`}
      />
      {suffix && <span className="absolute right-3 text-gray-400 text-sm">{suffix}</span>}
    </div>
  </div>
);

// Updated Tooltip to use named group 'group/tooltip' to prevent interference with parent groups
const Tooltip = ({ content }) => (
  <span className="group/tooltip relative flex items-center cursor-help">
    <Info className="w-3.5 h-3.5 text-gray-400 hover:text-blue-500" />
    <span className="absolute bottom-full mb-2 left-1/2 -translate-x-1/2 hidden group-hover/tooltip:block w-64 p-3 bg-gray-900 text-white text-xs rounded-lg shadow-xl z-50 pointer-events-none leading-relaxed">
      {content}
      <span className="absolute top-full left-1/2 -translate-x-1/2 border-4 border-transparent border-t-gray-900 block"></span>
    </span>
  </span>
);

const Modal = ({ isOpen, onClose, title, children }) => {
  if (!isOpen) return null;
  return (
    <div className="fixed inset-0 bg-black/50 z-[100] flex items-center justify-center p-4 backdrop-blur-sm">
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-2xl max-h-[85vh] overflow-y-auto">
        <div className="sticky top-0 bg-white border-b border-gray-100 p-4 flex justify-between items-center">
          <h3 className="text-lg font-bold text-gray-900">{title}</h3>
          <button onClick={onClose} className="p-1 hover:bg-gray-100 rounded-full transition-colors">
            <X className="w-5 h-5 text-gray-500" />
          </button>
        </div>
        <div className="p-6">
          {children}
        </div>
      </div>
    </div>
  );
};

// --- HELPER FUNCTIONS ---

const formatCurrency = (val) => {
  if (val === undefined || val === null) return "$0";
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(val);
};

const formatNumber = (val) => {
  if (val === undefined || val === null) return "0";
  return new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 }).format(val);
};

// --- MAIN SIMULATOR LOGIC ---

const calculateTimeline = (rounds, authorizedShares) => {
  // This function iterates through history and builds snapshots
  let snapshots = [];
  
  // Master list of all shareholders ever created (to track rows across rounds)
  // Map<Id, { name, role, shares, totalInvested }>
  let masterLedger = new Map();
  let pendingSafes = []; // Store SAFEs that haven't converted yet

  rounds.forEach((round, roundIndex) => {
    let roundSnapshot = {
      roundName: round.name,
      roundType: round.type,
      valuation: 0,
      pricePerShare: 0,
      rows: [],
      totalShares: 0,
      totalInvested: 0
    };

    // 1. FOUNDING ROUND
    if (round.type === 'founding') {
      round.investors.forEach(inv => {
        masterLedger.set(inv.id, {
          id: inv.id,
          name: inv.name,
          role: 'Founder',
          shares: Number(inv.shares),
          invested: 0,
          entryRound: round.name
        });
      });
      roundSnapshot.valuation = 0; // Nominal
    }
    
    // 2. SAFE ROUND
    else if (round.type === 'safe') {
      // Just accumulate SAFEs in the pending queue
      round.investors.forEach(inv => {
        pendingSafes.push({
          id: inv.id,
          name: inv.name,
          amount: Number(inv.amount),
          cap: Number(inv.cap),
          roundName: round.name
        });
        // Add to ledger so they show up visually (even if 0 shares for now)
        if (!masterLedger.has(inv.id)) {
           masterLedger.set(inv.id, {
             id: inv.id, name: inv.name, role: 'SAFE Holder', shares: 0, invested: Number(inv.amount), entryRound: round.name
           });
        }
      });
      // In a SAFE round, shares don't change, just liabilities
    }
    
    // 3. PRICED ROUND (Series A, B, etc.)
    else if (round.type === 'priced') {
      const preMoneyVal = Number(round.preMoney);
      const newInvestedCapital = round.investors.reduce((acc, i) => acc + Number(i.amount), 0);
      
      // A. Calculate Pre-Money Fully Diluted Shares (Existing Stock)
      let currentTotalShares = 0;
      masterLedger.forEach(holder => currentTotalShares += holder.shares);
      
      // B. Trigger SAFE Conversions (If any exist)
      let sharesFromSafes = 0;
      let convertedSafeUpdates = [];

      if (pendingSafes.length > 0) {
        pendingSafes.forEach(safe => {
           // Cap Price per share
           const capPrice = safe.cap > 0 ? safe.cap / currentTotalShares : Infinity;
           // Round Price (Estimated using PreMoney / CurrentShares)
           const estRoundPrice = preMoneyVal / currentTotalShares;
           
           const conversionPrice = Math.min(capPrice, estRoundPrice);
           const safeShares = safe.amount / conversionPrice;
           
           sharesFromSafes += safeShares;
           convertedSafeUpdates.push({ id: safe.id, addShares: safeShares, price: conversionPrice });
        });
      }

      // C. Option Pool & Pricing
      const effectivePreShares = currentTotalShares + sharesFromSafes;
      
      // FIX: Calculate Post-Money and Effective Pre-Money to handle Option Pool correctly
      const postMoneyVal = preMoneyVal + newInvestedCapital;
      const poolPercent = Number(round.pool) / 100;
      
      // "Investor Friendly" Shuffle: The option pool comes out of the pre-money valuation.
      // We calculate the effective pre-money by subtracting the value of the target pool.
      const effectivePreMoneyVal = preMoneyVal - (postMoneyVal * poolPercent);
      
      // Protect against negative pricing if pool is too large
      const finalEffectivePreMoney = Math.max(0, effectivePreMoneyVal);
      const pricePerShare = finalEffectivePreMoney / effectivePreShares;
      
      // 3a. Convert SAFEs formally
      convertedSafeUpdates.forEach(update => {
        const holder = masterLedger.get(update.id);
        if (holder) {
          holder.shares += update.addShares;
          holder.role = `Investor (Conv. SAFE)`;
        }
      });
      pendingSafes = []; // Clear queue

      // 3b. New Investors
      round.investors.forEach(inv => {
        const newShares = Number(inv.amount) / pricePerShare;
        masterLedger.set(inv.id, {
          id: inv.id,
          name: inv.name,
          role: round.name + ' Investor',
          shares: newShares,
          invested: Number(inv.amount),
          entryRound: round.name
        });
      });
      
      // 3c. Option Pool
      // postMoneyVal was calculated above
      const finalTotalShares = postMoneyVal / pricePerShare;
      
      const targetPoolShares = finalTotalShares * (Number(round.pool) / 100);
      
      let poolId = 'option_pool';
      if (!masterLedger.has(poolId)) {
        masterLedger.set(poolId, { id: poolId, name: 'Option Pool', role: 'Reserved', shares: 0, invested: 0, entryRound: round.name });
      }
      const currentPool = masterLedger.get(poolId);
      const addedPoolShares = Math.max(0, targetPoolShares - currentPool.shares);
      currentPool.shares += addedPoolShares;

      roundSnapshot.valuation = postMoneyVal;
      roundSnapshot.pricePerShare = pricePerShare;
    }

    // GENERATE SNAPSHOT ROW DATA
    let totalSharesInSnapshot = 0;
    masterLedger.forEach(h => totalSharesInSnapshot += h.shares);
    roundSnapshot.totalShares = totalSharesInSnapshot;
    
    // Convert Map to Array for the snapshot
    masterLedger.forEach((holder) => {
      roundSnapshot.rows.push({
        ...holder,
        percent: totalSharesInSnapshot > 0 ? (holder.shares / totalSharesInSnapshot) * 100 : 0,
        value: holder.shares * (roundSnapshot.pricePerShare || 0)
      });
    });
    
    // Sort rows (Founders first, then by entry round)
    roundSnapshot.rows.sort((a,b) => {
        if (a.role.includes('Founder')) return -1;
        if (b.role.includes('Founder')) return 1;
        return 0;
    });

    snapshots.push(roundSnapshot);
  });

  return snapshots;
};

// --- APP COMPONENT ---

export default function CapTableSimulator() {
  
  // INITIAL STATE
  const [authorizedShares, setAuthorizedShares] = useState(20000000);
  const [issuedSharesTarget, setIssuedSharesTarget] = useState(10000000); // Manual input for comparison
  const [showHelp, setShowHelp] = useState(false);
  
  const [rounds, setRounds] = useState([
    {
      id: 'r1',
      name: 'Founding Allocation',
      type: 'founding',
      investors: [
        { id: 'f1', name: 'Founder 1', shares: 4000000 },
        { id: 'f2', name: 'Founder 2', shares: 4000000 },
        { id: 'f3', name: 'Founder 3', shares: 2000000 },
      ]
    }
  ]);

  const [activeTab, setActiveTab] = useState(0);

  // --- ACTIONS ---

  const addRound = (type) => {
    let newRound = {
      id: `r${Date.now()}`,
      investors: []
    };

    if (type === 'safe') {
      newRound = { ...newRound, name: `Pre-Seed / Seed (SAFE)`, type: 'safe' };
    } else {
      newRound = { ...newRound, name: `Series ${String.fromCharCode(64 + (rounds.filter(r => r.type === 'priced').length + 1))}`, type: 'priced', preMoney: 10000000, pool: 10 };
    }
    
    const newRounds = [...rounds, newRound];
    setRounds(newRounds);
    setActiveTab(newRounds.length - 1); // Switch to new tab
  };

  const removeRound = (index) => {
    if (index === 0) return; // Can't delete founding
    const newRounds = rounds.filter((_, i) => i !== index);
    setRounds(newRounds);
    setActiveTab(Math.max(0, activeTab - 1));
  };

  const updateRound = (index, field, value) => {
    const newRounds = [...rounds];
    newRounds[index][field] = value;
    setRounds(newRounds);
  };

  const addInvestorToRound = (roundIndex) => {
    const newRounds = [...rounds];
    const round = newRounds[roundIndex];
    const newId = `inv-${Date.now()}`;
    
    if (round.type === 'founding') {
      round.investors.push({ id: newId, name: 'New Founder', shares: 1000000 });
    } else if (round.type === 'safe') {
      round.investors.push({ id: newId, name: 'Angel Investor', amount: 100000, cap: 5000000 });
    } else {
      round.investors.push({ id: newId, name: 'VC Fund', amount: 2000000 });
    }
    setRounds(newRounds);
  };

  const updateInvestor = (roundIndex, investorIndex, field, value) => {
    const newRounds = [...rounds];
    newRounds[roundIndex].investors[investorIndex][field] = value;
    setRounds(newRounds);
  };

  const removeInvestor = (roundIndex, investorIndex) => {
    const newRounds = [...rounds];
    newRounds[roundIndex].investors.splice(investorIndex, 1);
    setRounds(newRounds);
  };

  // --- COMPUTED STATE ---
  const snapshots = useMemo(() => calculateTimeline(rounds, authorizedShares), [rounds, authorizedShares]);
  const currentSnapshot = snapshots[activeTab] || snapshots[0];
  
  // Calculate differences for Corporate Structure display
  const issuedDiff = issuedSharesTarget - currentSnapshot.totalShares;

  // --- PREPARE EVOLUTION TABLE DATA ---
  const evolutionTable = useMemo(() => {
    const allInvestorIds = new Set();
    snapshots.forEach(s => s.rows.forEach(r => allInvestorIds.add(r.id)));

    const rows = Array.from(allInvestorIds).map(id => {
      let meta = { name: 'Unknown', role: 'Unknown' };
      for (const snap of snapshots) {
        const rec = snap.rows.find(r => r.id === id);
        if (rec) {
          meta = { name: rec.name, role: rec.role };
          break;
        }
      }

      const history = snapshots.map((snap, i) => {
        const record = snap.rows.find(r => r.id === id);
        const prevSnap = i > 0 ? snapshots[i-1] : null;
        const prevRecord = prevSnap ? prevSnap.rows.find(r => r.id === id) : null;
        
        const shares = record ? record.shares : 0;
        const percent = record ? record.percent : 0;
        const prevPercent = prevRecord ? prevRecord.percent : 0;
        const delta = i === 0 ? 0 : percent - prevPercent;
        const value = record ? record.value : 0;
        
        return {
          shares,
          percent,
          delta,
          value,
          exists: !!record
        };
      });

      return { id, ...meta, history };
    });

    return rows.sort((a, b) => {
      const isFounderA = a.role.includes('Founder');
      const isFounderB = b.role.includes('Founder');
      if (isFounderA && !isFounderB) return -1;
      if (!isFounderA && isFounderB) return 1;
      
      const isPoolA = a.role.includes('Option Pool');
      const isPoolB = b.role.includes('Option Pool');
      if (isPoolA && !isPoolB) return 1;
      if (!isPoolA && isPoolB) return -1;
      
      return 0;
    });
  }, [snapshots]);

  // --- CSV EXPORT ---
  const exportToCSV = () => {
    let headers = ['Shareholder', 'Role'];
    snapshots.forEach(snap => {
      headers.push(`${snap.roundName} (Shares)`);
      headers.push(`${snap.roundName} (%)`);
      headers.push(`${snap.roundName} (Value)`);
    });

    const rows = evolutionTable.map(row => {
      let rowData = [`"${row.name}"`, `"${row.role}"`];
      row.history.forEach(cell => {
        if (cell.exists) {
            rowData.push(cell.shares);
            rowData.push(`${cell.percent.toFixed(4)}%`);
            rowData.push(cell.value.toFixed(2));
        } else {
            rowData.push(0, "0%", 0);
        }
      });
      return rowData.join(',');
    });

    const csvContent = "data:text/csv;charset=utf-8," + [headers.join(','), ...rows].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", "cap_table_simulation.csv");
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="min-h-screen bg-gray-50 text-gray-800 font-sans p-4 lg:p-8">
      <div className="max-w-[1600px] mx-auto">
        
        {/* HEADER */}
        <div className="mb-8 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold text-gray-900 flex items-center gap-2">
              <PieChart className="w-8 h-8 text-blue-600" />
              Cap Table Simulator
            </h1>
            <p className="text-gray-500 mt-2">Build your round history step-by-step. Use sliders to stress-test valuations.</p>
          </div>
          <Button variant="ghost" onClick={() => setShowHelp(true)} className="gap-2 text-blue-600 bg-blue-50 hover:bg-blue-100">
            <BookOpen className="w-4 h-4" /> User Guide & Definitions
          </Button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          
          {/* LEFT COLUMN: TIMELINE EDITOR */}
          <div className="lg:col-span-4 space-y-6">
            
            {/* CORPORATE STRUCTURE BLOCK */}
            <Card className="p-5 border-l-4 border-gray-800 bg-gray-50">
              <h2 className="text-sm font-bold text-gray-800 uppercase tracking-wide mb-4 flex items-center gap-2">
                <Users className="w-4 h-4" /> Corporate Settings
              </h2>
              <div className="space-y-4">
                <Input 
                  label="Authorized Shares" 
                  type="number" 
                  value={authorizedShares}
                  onChange={(e) => setAuthorizedShares(Number(e.target.value))}
                  className="bg-white"
                  tooltip="The maximum number of shares the company's charter allows it to issue. You cannot issue more shares than are authorized without a shareholder vote."
                />

                <Input 
                  label="Issued Stock (Manual)" 
                  type="number" 
                  value={issuedSharesTarget}
                  onChange={(e) => setIssuedSharesTarget(Number(e.target.value))}
                  className="bg-white"
                  tooltip="Input your target for 'Outstanding Shares' to see if the sum of Founder/Investor allocations below matches your records."
                />
                
                {/* Stats Display */}
                <div className="space-y-3 pt-2">
                  <div className="grid grid-cols-2 gap-3">
                    {/* Calculated */}
                    <div className="bg-white p-2 rounded border border-gray-200">
                      <div className="text-[10px] text-gray-500 uppercase font-bold flex items-center gap-1">
                        Calculated Sum
                        <Tooltip content="Sum of all shares allocated in the rounds below." />
                      </div>
                      <p className="text-sm font-mono font-medium">{formatNumber(currentSnapshot.totalShares)}</p>
                    </div>

                    {/* Difference */}
                    <div className={`bg-white p-2 rounded border border-gray-200 ${issuedDiff !== 0 ? 'bg-yellow-50 border-yellow-200' : 'bg-green-50 border-green-200'}`}>
                      <div className="text-[10px] text-gray-500 uppercase font-bold flex items-center gap-1">
                        Difference
                        <Tooltip content="Difference between Manual Issued Target and Calculated Sum." />
                      </div>
                      <div className="flex items-center gap-1">
                        {issuedDiff === 0 ? <CheckCircle className="w-3 h-3 text-green-600"/> : <AlertCircle className="w-3 h-3 text-yellow-600"/>}
                        <p className={`text-sm font-mono font-medium ${issuedDiff !== 0 ? 'text-yellow-700' : 'text-green-700'}`}>
                          {issuedDiff > 0 ? `+${formatNumber(issuedDiff)}` : formatNumber(issuedDiff)}
                        </p>
                      </div>
                    </div>
                  </div>

                   {/* Authorized Check */}
                   <div className={`bg-white p-2 rounded border border-gray-200 ${currentSnapshot.totalShares > authorizedShares ? 'border-red-300 bg-red-50' : ''}`}>
                       <div className="text-[10px] text-gray-500 uppercase font-bold flex items-center gap-1">
                         Shares Available
                         <Tooltip content="Authorized Shares minus Calculated Outstanding Shares." />
                       </div>
                       <p className={`text-sm font-mono font-medium ${currentSnapshot.totalShares > authorizedShares ? 'text-red-600' : 'text-green-600'}`}>
                         {formatNumber(authorizedShares - currentSnapshot.totalShares)}
                       </p>
                    </div>
                </div>

                {currentSnapshot.totalShares > authorizedShares && (
                  <div className="flex items-start gap-2 text-xs text-red-600 bg-red-50 p-2 rounded border border-red-100">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>Calculated shares exceed Authorized limit.</span>
                  </div>
                )}
              </div>
            </Card>

            <div className="flex items-center justify-between pt-2">
              <h2 className="text-lg font-bold text-gray-700">Rounds History</h2>
            </div>
            
            {rounds.map((round, rIndex) => (
              <div key={round.id} className="relative">
                {rIndex < rounds.length - 1 && (
                  <div className="absolute left-6 top-full h-6 w-0.5 bg-gray-300 z-0"></div>
                )}
                
                <Card className={`relative z-10 p-5 transition-all ${activeTab === rIndex ? 'ring-2 ring-blue-500 border-blue-500 shadow-md' : 'hover:border-blue-300'}`}>
                   {/* Round Header */}
                   <div className="flex justify-between items-start mb-4">
                     <div className="flex items-center gap-3">
                       <div className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold text-white
                         ${round.type === 'founding' ? 'bg-gray-800' : round.type === 'safe' ? 'bg-purple-600' : 'bg-blue-600'}
                       `}>
                         {rIndex + 1}
                       </div>
                       <div onClick={() => setActiveTab(rIndex)} className="cursor-pointer">
                         <input 
                           value={round.name}
                           onChange={(e) => updateRound(rIndex, 'name', e.target.value)}
                           className="font-bold text-gray-900 bg-transparent border-none p-0 focus:ring-0 w-full cursor-pointer hover:underline"
                         />
                         <span className="text-xs text-gray-400 uppercase font-semibold">{round.type === 'founding' ? 'Common Stock' : round.type === 'safe' ? 'SAFE Notes' : 'Preferred Equity'}</span>
                       </div>
                     </div>
                     <div className="flex gap-2">
                       {rIndex > 0 && (
                         <button onClick={() => removeRound(rIndex)} className="text-gray-300 hover:text-red-500 p-1">
                           <X className="w-4 h-4" />
                         </button>
                       )}
                     </div>
                   </div>

                   {/* Round Config Inputs (If Priced) */}
                   {round.type === 'priced' && (
                     <div className="grid grid-cols-2 gap-3 mb-4 bg-blue-50 p-3 rounded-lg border border-blue-100">
                        <Input 
                          label="Pre-Money Val" prefix="$" type="number"
                          value={round.preMoney} 
                          onChange={(e) => updateRound(rIndex, 'preMoney', Number(e.target.value))}
                          className="bg-white"
                          tooltip="The company valuation BEFORE this new investment cash is added. Determines the share price."
                        />
                        <Input 
                          label="Post-Money Pool" suffix="%" type="number"
                          value={round.pool} 
                          onChange={(e) => updateRound(rIndex, 'pool', Number(e.target.value))}
                          className="bg-white"
                          tooltip="The size of the employee option pool (for future hires) as a percentage of the company AFTER the funding round. This usually dilutes existing shareholders."
                        />
                     </div>
                   )}

                   {/* Investors List */}
                   <div className="space-y-4">
                     {round.investors.map((inv, iIndex) => (
                       <div key={inv.id} className="relative group bg-gray-50/50 p-2 rounded-lg border border-gray-100">
                         <button onClick={() => removeInvestor(rIndex, iIndex)} className="absolute top-2 right-2 text-gray-300 hover:text-red-500 z-10">
                           <Trash2 className="w-3 h-3" />
                         </button>

                         <div className="flex gap-2 items-center mb-2">
                            <input 
                               value={inv.name}
                               onChange={(e) => updateInvestor(rIndex, iIndex, 'name', e.target.value)}
                               className="w-full bg-transparent font-medium text-sm focus:bg-white focus:ring-2 focus:ring-blue-100 rounded px-1"
                               placeholder="Investor Name"
                            />
                         </div>
                         
                         {round.type === 'founding' && (
                           <div className="flex items-center gap-2">
                              <div className="text-xs text-gray-500 w-12 flex gap-1 items-center">
                                Shares <Tooltip content="The number of shares issued to this founder at incorporation." />
                              </div>
                              <input 
                               type="number" value={inv.shares}
                               onChange={(e) => updateInvestor(rIndex, iIndex, 'shares', Number(e.target.value))}
                               className="flex-1 text-right bg-white border border-gray-200 rounded px-2 py-1 text-sm"
                             />
                           </div>
                         )}

                         {round.type !== 'founding' && (
                           <div className="space-y-2">
                              {/* Investment Amount + Slider */}
                              <div>
                                 <div className="flex items-center gap-2">
                                    <div className="text-[10px] uppercase text-gray-400 font-bold w-8 flex gap-1 items-center">
                                      Inv <Tooltip content="Cash investment amount." />
                                    </div>
                                    <div className="relative flex-1">
                                      <span className="absolute left-2 top-1 text-gray-400 text-xs">$</span>
                                      <input 
                                       type="number" value={inv.amount}
                                       onChange={(e) => updateInvestor(rIndex, iIndex, 'amount', Number(e.target.value))}
                                       className="w-full text-right pl-3 bg-white border border-gray-200 rounded px-2 py-1 text-sm"
                                      />
                                    </div>
                                 </div>
                                 <input 
                                   type="range" 
                                   min="0" 
                                   max={Math.max(10000000, inv.amount * 3)} 
                                   step="50000"
                                   value={inv.amount}
                                   onChange={(e) => updateInvestor(rIndex, iIndex, 'amount', Number(e.target.value))}
                                   className="w-full h-1 bg-gray-200 rounded-lg appearance-none cursor-pointer mt-1"
                                 />
                              </div>

                              {/* Cap Amount + Slider (SAFE Only) */}
                              {round.type === 'safe' && (
                                 <div>
                                    <div className="flex items-center gap-2">
                                       <div className="text-[10px] uppercase text-purple-400 font-bold w-8 flex gap-1 items-center">
                                         Cap <Tooltip content="Valuation Cap: The maximum effective valuation this SAFE will convert at in the next round." />
                                       </div>
                                       <div className="relative flex-1">
                                         <span className="absolute left-2 top-1 text-gray-400 text-xs">$</span>
                                         <input 
                                          type="number" value={inv.cap}
                                          onChange={(e) => updateInvestor(rIndex, iIndex, 'cap', Number(e.target.value))}
                                          className="w-full text-right pl-3 bg-white border border-purple-200 text-purple-700 font-medium rounded px-2 py-1 text-sm"
                                         />
                                       </div>
                                    </div>
                                    <input 
                                      type="range" 
                                      min="1000000" 
                                      max={Math.max(20000000, inv.cap * 2)} 
                                      step="500000"
                                      value={inv.cap}
                                      onChange={(e) => updateInvestor(rIndex, iIndex, 'cap', Number(e.target.value))}
                                      className="w-full h-1 bg-purple-100 rounded-lg appearance-none cursor-pointer mt-1 accent-purple-600"
                                    />
                                 </div>
                              )}
                           </div>
                         )}
                       </div>
                     ))}
                   </div>

                   <Button size="sm" variant="ghost" className="w-full mt-3 text-gray-500 border-dashed border border-gray-200" onClick={() => addInvestorToRound(rIndex)}>
                     <Plus className="w-3 h-3 mr-1" /> Add Investor
                   </Button>
                </Card>
              </div>
            ))}

            <div className="flex gap-3 pt-4">
              <Button variant="outline" className="flex-1 py-3" onClick={() => addRound('safe')}>
                + Add SAFE Round
              </Button>
              <Button variant="outline" className="flex-1 py-3" onClick={() => addRound('priced')}>
                + Add Priced Round
              </Button>
            </div>
          </div>


          {/* RIGHT COLUMN: EVOLUTION TABLE */}
          <div className="lg:col-span-8">
            <div className="sticky top-8 space-y-6">
              
              {/* Active Round Metrics (Contextual) */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <Card className="p-4 border-l-4 border-blue-500">
                  <p className="text-xs text-gray-500 uppercase font-bold">Selected Round</p>
                  <p className="text-lg font-bold text-gray-900 truncate">{currentSnapshot.roundName}</p>
                </Card>
                <Card className="p-4">
                  <div className="text-xs text-gray-500 uppercase font-bold flex items-center gap-1">
                    Post-Money Val
                    <Tooltip content="The company's valuation immediately after receiving the new investment." />
                  </div>
                  <p className="text-lg font-bold text-gray-900">{formatCurrency(currentSnapshot.valuation)}</p>
                </Card>
                <Card className="p-4">
                  <p className="text-xs text-gray-500 uppercase font-bold">Share Price</p>
                  <p className="text-lg font-bold text-gray-900">
                     {currentSnapshot.pricePerShare > 0 ? formatCurrency(currentSnapshot.pricePerShare).replace('$','$0.') : '-'}
                  </p>
                </Card>
                <Card className="p-4">
                  <div className="text-xs text-gray-500 uppercase font-bold flex items-center gap-1">
                    Total Shares
                    <Tooltip content="Total Outstanding Shares (Founders + Investors + Pool) after this round." />
                  </div>
                  <p className="text-lg font-bold text-gray-900">{formatNumber(currentSnapshot.totalShares)}</p>
                </Card>
              </div>

              {/* Visual Bar for Selected Round */}
              <Card className="p-6">
                <h3 className="text-sm font-bold text-gray-700 mb-4 flex items-center gap-2">
                   <TrendingUp className="w-4 h-4" />
                   Ownership @ {currentSnapshot.roundName}
                </h3>
                <div className="h-6 w-full flex rounded-full overflow-hidden bg-gray-100">
                    {currentSnapshot.rows.filter(s => s.percent > 1).map((s, idx) => {
                      const colors = ["bg-slate-700", "bg-blue-600", "bg-indigo-500", "bg-violet-500", "bg-purple-500", "bg-fuchsia-500", "bg-pink-500", "bg-rose-500"];
                      return (
                        <div 
                          key={idx}
                          className={`${colors[idx % colors.length]} hover:opacity-90 relative group transition-all duration-500 ease-in-out`}
                          style={{ width: `${s.percent}%` }}
                          title={`${s.name}: ${s.percent.toFixed(1)}%`}
                        ></div>
                      )
                    })}
                </div>
                <div className="flex flex-wrap gap-x-4 gap-y-2 mt-4 text-xs">
                    {currentSnapshot.rows.filter(s => s.percent > 1).map((s, idx) => {
                       const colors = ["bg-slate-700", "bg-blue-600", "bg-indigo-500", "bg-violet-500", "bg-purple-500", "bg-fuchsia-500", "bg-pink-500", "bg-rose-500"];
                       return (
                         <div key={idx} className="flex items-center gap-1.5">
                           <div className={`w-2 h-2 rounded-full ${colors[idx % colors.length]}`}></div>
                           <span className="text-gray-600 font-medium">{s.name} ({s.percent.toFixed(1)}%)</span>
                         </div>
                       )
                    })}
                </div>
              </Card>

              {/* EVOLUTION TABLE */}
              <Card className="overflow-hidden shadow-md border-blue-100">
                <div className="px-6 py-4 border-b border-gray-100 bg-gray-50 flex justify-between items-center">
                  <h3 className="font-bold text-gray-800">Cap Table Evolution</h3>
                  <Button size="sm" variant="secondary" onClick={exportToCSV}>
                    <Download className="w-4 h-4 mr-2" /> Export CSV
                  </Button>
                </div>
                
                <div className="overflow-x-auto">
                  <table className="w-full text-sm text-left border-collapse">
                    <thead className="bg-white text-gray-500 border-b border-gray-200">
                      <tr>
                        <th className="px-4 py-3 font-semibold sticky left-0 bg-white z-10 border-r border-gray-100 min-w-[150px]">
                          Shareholder
                        </th>
                        {snapshots.map((snap, idx) => (
                          <th key={idx} className={`px-4 py-3 font-semibold text-center min-w-[140px] border-r border-gray-50
                            ${activeTab === idx ? 'bg-blue-50 text-blue-700 border-b-2 border-b-blue-500' : ''}
                          `}>
                            <div className="flex flex-col">
                              <span>{snap.roundName}</span>
                              <span className="text-[10px] font-normal opacity-70">
                                {snap.roundType === 'safe' ? '(SAFE)' : formatCurrency(snap.valuation)}
                              </span>
                            </div>
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {evolutionTable.map((row, rIdx) => (
                        <tr key={row.id} className="hover:bg-gray-50 transition-colors">
                          <td className="px-4 py-3 font-medium text-gray-900 sticky left-0 bg-white z-10 border-r border-gray-100 shadow-[2px_0_5px_-2px_rgba(0,0,0,0.05)]">
                            <div className="truncate max-w-[180px]">{row.name}</div>
                            <div className="text-xs text-gray-400">{row.role}</div>
                          </td>
                          
                          {row.history.map((cell, cIdx) => (
                            <td key={cIdx} className={`px-4 py-3 border-r border-gray-50
                               ${activeTab === cIdx ? 'bg-blue-50/30' : ''}
                            `}>
                              {cell.exists ? (
                                <div className="flex flex-col items-end">
                                  <div className="flex items-center gap-1.5">
                                    <span className={`font-bold ${cell.percent > 0 ? 'text-gray-800' : 'text-gray-400'}`}>
                                      {cell.percent.toFixed(2)}%
                                    </span>
                                    {cell.delta !== 0 && (
                                      <span className={`text-[10px] font-medium ${cell.delta < 0 ? 'text-red-500' : 'text-green-600'}`}>
                                        ({cell.delta > 0 ? '+' : ''}{cell.delta.toFixed(1)}%)
                                      </span>
                                    )}
                                  </div>
                                  <div className="text-xs text-gray-400 font-mono mt-0.5">
                                    {formatNumber(cell.shares)}
                                  </div>
                                </div>
                              ) : (
                                <div className="text-center text-gray-300">-</div>
                              )}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Card>

            </div>
          </div>
        </div>
      </div>

      {/* HELP MODAL */}
      <Modal isOpen={showHelp} onClose={() => setShowHelp(false)} title="Cap Table User Guide & Definitions">
         <div className="space-y-6">
            <div className="bg-blue-50 p-4 rounded-lg border border-blue-100">
               <h4 className="font-bold text-blue-800 mb-2 flex items-center gap-2"><HelpCircle className="w-4 h-4"/> How to use this Simulator</h4>
               <ol className="list-decimal list-inside text-sm text-blue-900 space-y-2">
                 <li><strong>Set Corporate Structure:</strong> In the top left "Corporate Settings" card, enter your total Authorized Shares and verify your Issued Stock (Manual) matches your Founders allocation.</li>
                 <li><strong>Define Founders:</strong> The "Founding Allocation" round is your starting point. Add founders and their initial share counts here.</li>
                 <li><strong>Add Rounds:</strong> Use the buttons at the bottom left to add subsequent rounds (SAFE or Priced).</li>
                 <li><strong>Add Investors:</strong> In each round block, add investors and set their investment amounts (and Valuation Caps for SAFEs).</li>
                 <li><strong>Analyze:</strong> Look at the right-hand table. It updates instantly. You can switch tabs to see the state of the company at each specific round.</li>
               </ol>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
               <div>
                 <h4 className="font-bold text-gray-800 mb-3 border-b border-gray-200 pb-1">Key Terminology</h4>
                 <ul className="space-y-3 text-sm">
                   <li>
                     <span className="font-bold text-gray-700 block">Authorized Shares</span>
                     <span className="text-gray-500">The maximum number of shares a company is legally allowed to issue. To issue more, you must amend your charter (usually requires board/shareholder approval).</span>
                   </li>
                   <li>
                     <span className="font-bold text-gray-700 block">Outstanding Shares</span>
                     <span className="text-gray-500">The total number of shares currently held by all shareholders. (Authorized - Outstanding = Shares Available).</span>
                   </li>
                   <li>
                     <span className="font-bold text-gray-700 block">Fully Diluted Shares</span>
                     <span className="text-gray-500">Outstanding shares + all reserved options + warrants + potential shares from convertible notes.</span>
                   </li>
                   <li>
                     <span className="font-bold text-gray-700 block">Option Pool</span>
                     <span className="text-gray-500">Shares reserved for future employees. In priced rounds, this usually comes out of the "Pre-Money" valuation (diluting existing shareholders).</span>
                   </li>
                 </ul>
               </div>

               <div>
                 <h4 className="font-bold text-gray-800 mb-3 border-b border-gray-200 pb-1">Equations Used</h4>
                 <div className="space-y-3 text-sm font-mono bg-gray-50 p-3 rounded border border-gray-100">
                   <div>
                     <p className="text-xs text-gray-400 uppercase font-bold mb-1">Post-Money Valuation</p>
                     <p>Pre-Money Val + Investment</p>
                   </div>
                   <div>
                     <p className="text-xs text-gray-400 uppercase font-bold mb-1">Price Per Share</p>
                     <p>(Pre-Money - Option Pool Value) / Fully Diluted Shares</p>
                   </div>
                   <div>
                     <p className="text-xs text-gray-400 uppercase font-bold mb-1">New Investor Shares</p>
                     <p>Investment Amount / Price Per Share</p>
                   </div>
                   <div>
                     <p className="text-xs text-gray-400 uppercase font-bold mb-1">SAFE Conversion Price</p>
                     <p>Min(Valuation Cap / Fully Diluted Shares, Round Price)</p>
                   </div>
                 </div>
               </div>
            </div>
         </div>
      </Modal>
    </div>
  );
}


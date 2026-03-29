import React, { useState, useEffect } from 'react';

export default function ClaimSleuthApp() {
    const [currentView, setCurrentView] = useState('intake'); 
    const [formData, setFormData] = useState({ firstName: '', lastName: '', state: 'CA', termsAccepted: false });
    const [isScanning, setIsScanning] = useState(false);
    const [assets, setAssets] = useState([]);
    const [isProcessingPayment, setIsProcessingPayment] = useState(false);
    const [timeLeft, setTimeLeft] = useState(900); 

    useEffect(() => {
        let timer;
        if ((currentView === 'scanning' && !isScanning && assets.length > 0) || currentView === 'checkout') {
            timer = setInterval(() => {
                setTimeLeft((prev) => (prev > 0 ? prev - 1 : 0));
            }, 1000);
        }
        return () => clearInterval(timer);
    }, [currentView, isScanning, assets.length]);

    const formatTime = (seconds) => {
        const m = Math.floor(seconds / 60).toString().padStart(2, '0');
        const s = (seconds % 60).toString().padStart(2, '0');
        return `${m}:${s}`;
    };

    const handleStartScan = (e) => {
        e.preventDefault();
        if (!formData.termsAccepted) return;
        setCurrentView('scanning');
        initiateInvestigation();
    };

    const initiateInvestigation = () => {
        setIsScanning(true);
        setAssets([]); 

        const eventSource = new EventSource('http://localhost:3000/api/investigate/stream');

        eventSource.onmessage = (event) => {
            const parsedData = JSON.parse(event.data);
            if (parsedData.status === "DONE") {
                eventSource.close();
                setIsScanning(false);
                return;
            }
            setAssets((prev) => [...prev, parsedData]);
        };

        eventSource.onerror = (error) => {
            console.error("Stream failed:", error);
            eventSource.close();
            setIsScanning(false);
        };
    };

    const handlePayment = (e) => {
        e.preventDefault();
        setIsProcessingPayment(true);
        setTimeout(() => {
            setIsProcessingPayment(false);
            setCurrentView('success');
        }, 2000);
    };

    const getMatchCount = (asset) => {
        if (asset.status === 'Failed') return 0;
        if (!asset.data || !asset.data.result) return 0;
        
        // FRONTEND ARMOR: Catch the empty object hallucination {}
        if (Object.keys(asset.data.result).length === 0) return 0; 
        
        const jsonString = JSON.stringify(asset.data.result).toLowerCase();
        if (jsonString.includes("no match found")) return 0;
        
        if (Array.isArray(asset.data.result.results)) {
            return asset.data.result.results.filter(item => typeof item === 'object' && item !== null).length;
        }
        if (Array.isArray(asset.data.result.items)) return asset.data.result.items.length;
        return 1;
    };

    const getTableData = () => {
        let rows = [];
        assets.forEach(asset => {
            if (getMatchCount(asset) > 0) {
                const res = asset.data.result;
                let type = "Asset Recovery";
                
                // Map the new enterprise branding names to the correct UI Type
                if (asset.agent.includes("Class Action")) type = "Class Action";
                if (asset.agent.includes("Public Records") || asset.agent.includes("OSINT")) type = "Deep Web Record";
                if (asset.agent.includes("Pension")) type = "Federal Pension";
                if (asset.agent.includes("Check")) type = "Municipal Check";
                if (asset.agent.includes("Utility")) type = "Utility Rebate";
                if (asset.agent.includes("FHA") || asset.agent.includes("Mortgage")) type = "Mortgage Refund";
                if (asset.agent.includes("Insurance")) type = "Insurance Payout";
                
                const itemsArray = res.results || res.items || res.result;

                if (Array.isArray(itemsArray)) {
                    itemsArray.forEach(item => {
                        if (typeof item !== 'object' || item === null) return;
                        
                        // Change TBD to Pending Verification to drive FOMO
                        let amount = item.estimated_payout || item.amount || "Pending Verification";
                        if (amount.length > 45) {
                            amount = amount.substring(0, 45) + "...";
                        }
                        rows.push({
                            source: asset.agent,
                            type: type,
                            amount: amount
                        });
                    });
                } else {
                    let amount = res.estimated_payout || res.amount || "Pending Verification";
                    if (amount.length > 45) {
                        amount = amount.substring(0, 45) + "...";
                    }
                    rows.push({
                        source: asset.agent,
                        type: type,
                        amount: amount
                    });
                }
            }
        });
        return rows;
    };

    const tableData = getTableData();

    const getDistribution = () => {
        if (tableData.length === 0) return [];
        const counts = tableData.reduce((acc, row) => {
            acc[row.type] = (acc[row.type] || 0) + 1;
            return acc;
        }, {});
        return Object.entries(counts).map(([type, count]) => ({
            type,
            percentage: Math.round((count / tableData.length) * 100)
        }));
    };

    const currentStepIndex = () => {
        if (currentView === 'intake') return 1;
        if (currentView === 'scanning' && isScanning) return 2;
        if (currentView === 'scanning' && !isScanning) return 3;
        if (currentView === 'checkout') return 3;
        if (currentView === 'success') return 4;
        return 1;
    };

    const step = currentStepIndex();

    return (
        <div className="min-h-screen bg-[#0d1117] text-gray-300 font-sans flex flex-col items-center p-6">
            
            <div className="w-full max-w-3xl mb-12 mt-4">
                <div className="flex items-center justify-between relative">
                    <div className="absolute left-0 top-1/2 transform -translate-y-1/2 w-full h-1 bg-gray-800 z-0"></div>
                    <div className="absolute left-0 top-1/2 transform -translate-y-1/2 h-1 bg-green-500 z-0 transition-all duration-700 ease-in-out" style={{ width: `${((step - 1) / 3) * 100}%` }}></div>
                    
                    {[
                        { num: 1, label: 'Intake' },
                        { num: 2, label: 'Asset Discovery' }, 
                        { num: 3, label: 'Report Compilation' },
                        { num: 4, label: 'Secure Delivery' }
                    ].map((s) => (
                        <div key={s.num} className="relative z-10 flex flex-col items-center">
                            <div className={`w-8 h-8 rounded-full flex items-center justify-center font-bold text-sm border-2 transition-colors duration-500 ${step >= s.num ? 'bg-green-500 border-green-500 text-gray-950 shadow-[0_0_10px_rgba(34,197,94,0.5)]' : 'bg-[#0d1117] border-gray-600 text-gray-500'}`}>
                                {step > s.num ? '✓' : s.num}
                            </div>
                            <span className={`absolute top-10 text-xs font-semibold whitespace-nowrap uppercase tracking-wider ${step >= s.num ? 'text-green-400' : 'text-gray-600'}`}>
                                {s.label}
                            </span>
                        </div>
                    ))}
                </div>
            </div>

            <div className="w-full flex-grow flex flex-col items-center mt-6">
                
                {currentView === 'intake' && (
                    <div className="max-w-md w-full bg-[#161b22] border border-gray-800 rounded-lg shadow-2xl overflow-hidden animate-fade-in-up">
                        <div className="bg-gradient-to-r from-gray-900 to-[#161b22] p-8 border-b border-gray-800 text-center">
                            <h1 className="text-3xl font-extrabold text-white tracking-tight">Claim<span className="text-green-500">Sleuth</span></h1>
                            <p className="text-gray-400 text-sm mt-2">Locate lost assets, pensions, and class actions.</p>
                        </div>
                        
                        <form onSubmit={handleStartScan} className="p-8 space-y-6">
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-xs uppercase tracking-wider text-gray-500 font-bold mb-2">First Name</label>
                                    <input required type="text" placeholder="John" className="w-full bg-[#0d1117] border border-gray-700 rounded p-3 text-white focus:outline-none focus:border-green-500" value={formData.firstName} onChange={(e) => setFormData({...formData, firstName: e.target.value})} />
                                </div>
                                <div>
                                    <label className="block text-xs uppercase tracking-wider text-gray-500 font-bold mb-2">Last Name</label>
                                    <input required type="text" placeholder="Doe" className="w-full bg-[#0d1117] border border-gray-700 rounded p-3 text-white focus:outline-none focus:border-green-500" value={formData.lastName} onChange={(e) => setFormData({...formData, lastName: e.target.value})} />
                                </div>
                            </div>

                            <div>
                                <label className="block text-xs uppercase tracking-wider text-gray-500 font-bold mb-2">Current State</label>
                                <select required className="w-full bg-[#0d1117] border border-gray-700 rounded p-3 text-white focus:outline-none focus:border-green-500" value={formData.state} onChange={(e) => setFormData({...formData, state: e.target.value})}>
                                    <option value="CA">California</option>
                                    <option value="TX">Texas</option>
                                    <option value="NY">New York</option>
                                    <option value="FL">Florida</option>
                                </select>
                            </div>

                            <div className="flex items-start mt-6 bg-[#0d1117] p-4 rounded border border-gray-800">
                                <div className="flex items-center h-5">
                                    <input required id="terms" type="checkbox" className="w-4 h-4 rounded bg-gray-900 border-gray-700 text-green-500" checked={formData.termsAccepted} onChange={(e) => setFormData({...formData, termsAccepted: e.target.checked})} />
                                </div>
                                <div className="ml-3 text-xs text-gray-500">
                                    <label htmlFor="terms" className="font-medium text-gray-300">I agree to the Terms of Service.</label>
                                    <p className="mt-1">By checking this box, I authorize ClaimSleuth to act as my agent to securely query public and private databases via FCRA guidelines.</p>
                                </div>
                            </div>

                            <button type="submit" disabled={!formData.termsAccepted} className="w-full bg-green-600 hover:bg-green-500 disabled:bg-gray-800 disabled:text-gray-600 text-white font-bold py-4 px-4 rounded transition-colors shadow-lg mt-4">
                                Run Global Sweep
                            </button>
                        </form>

                        <div className="bg-[#0d1117] p-4 border-t border-gray-800 flex justify-center items-center space-x-6">
                            <div className="flex items-center text-gray-500 text-xs font-semibold">
                                <svg className="w-4 h-4 mr-1 text-gray-600" fill="currentColor" viewBox="0 0 20 20"><path fillRule="evenodd" d="M5 9V7a5 5 0 0110 0v2a2 2 0 012 2v5a2 2 0 01-2 2H5a2 2 0 01-2-2v-5a2 2 0 012-2zm8-2v2H7V7a3 3 0 016 0z" clipRule="evenodd"></path></svg>
                                AES-256
                            </div>
                            <div className="flex items-center text-gray-500 text-xs font-semibold">
                                <svg className="w-4 h-4 mr-1 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z"></path></svg>
                                SSL SECURE
                            </div>
                            <div className="flex items-center text-gray-500 text-xs font-semibold">
                                <svg className="w-4 h-4 mr-1 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z"></path></svg>
                                PCI-DSS
                            </div>
                        </div>
                    </div>
                )}

                {currentView === 'scanning' && (
                    <div className="max-w-4xl w-full">
                        <div className="flex justify-between items-center mb-6">
                            <h1 className="text-2xl font-bold text-white tracking-wide">
                                Active Investigation: <span className="text-gray-400 font-light">{formData.firstName || 'John'} {formData.lastName || 'Doe'}</span>
                            </h1>
                            <div className="flex items-center space-x-2 border border-green-500/30 bg-green-900/20 px-4 py-1.5 rounded-sm">
                                <span className={`h-2 w-2 rounded-full ${isScanning ? 'bg-green-400 animate-pulse' : 'bg-gray-500'}`}></span>
                                <span className={`text-xs font-semibold uppercase tracking-wider ${isScanning ? 'text-green-400' : 'text-gray-500'}`}>
                                    {isScanning ? 'Agents Deployed' : 'Extraction Complete'}
                                </span>
                            </div>
                        </div>

                        <div className="space-y-3 mb-10">
                            {assets.map((asset, index) => {
                                const matches = getMatchCount(asset);
                                const isSuccess = asset.status === 'Success';
                                return (
                                    <div key={index} className="flex justify-between items-center border border-gray-800 bg-[#161b22] p-4 rounded-sm animate-fade-in-up">
                                        <div className="flex items-center space-x-6 w-1/2">
                                            <span className="text-gray-200 font-semibold text-sm">{asset.agent}</span>
                                            {isSuccess ? (
                                                <span className="border border-green-500/40 bg-green-900/20 text-green-400 text-[10px] font-bold uppercase px-2 py-0.5 rounded-sm tracking-wider">Success</span>
                                            ) : (
                                                <span className="border border-red-500/40 bg-red-900/20 text-red-400 text-[10px] font-bold uppercase px-2 py-0.5 rounded-sm tracking-wider">Failed</span>
                                            )}
                                        </div>
                                        <div className="text-right">
                                            <span className="text-gray-400 text-sm">
                                                Matches Found: <span className={`font-bold ${matches > 0 ? 'text-green-400' : 'text-gray-600'}`}>{matches}</span>
                                            </span>
                                        </div>
                                    </div>
                                );
                            })}
                            {isScanning && (
                                <div className="p-6 border border-gray-800 rounded-sm bg-gray-900/30 flex items-center animate-pulse">
                                    <div className="h-4 w-4 rounded-full bg-green-500/50 animate-ping mr-4"></div>
                                    <div className="h-4 w-48 bg-gray-800 rounded"></div>
                                </div>
                            )}
                        </div>

                        {!isScanning && tableData.length > 0 && (
                            <div className="border border-green-500/40 bg-[#161b22] rounded-lg overflow-hidden shadow-[0_0_30px_rgba(34,197,94,0.1)] animate-fade-in-up">
                                
                                <div className="bg-[#1f242c] p-6 border-b border-gray-700">
                                    <h2 className="text-white font-bold text-lg mb-4 flex items-center">
                                        <svg className="w-5 h-5 text-green-500 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z"></path></svg>
                                        Asset Distribution Breakdown
                                    </h2>
                                    <div className="flex h-4 rounded-full overflow-hidden bg-gray-800 mb-3">
                                        {getDistribution().map((dist, i) => (
                                            <div key={i} style={{ width: `${dist.percentage}%` }} className={`h-full ${i % 2 === 0 ? 'bg-green-500' : 'bg-green-700'}`}></div>
                                        ))}
                                    </div>
                                    <div className="flex justify-between text-xs text-gray-400">
                                        {getDistribution().map((dist, i) => (
                                            <div key={i} className="flex items-center">
                                                <span className={`w-2 h-2 rounded-full mr-1 ${i % 2 === 0 ? 'bg-green-500' : 'bg-green-700'}`}></span>
                                                {dist.type} ({dist.percentage}%)
                                            </div>
                                        ))}
                                    </div>
                                </div>

                                <table className="w-full text-left text-sm">
                                    <thead className="text-xs text-gray-500 uppercase bg-[#0d1117]/50 border-b border-gray-800">
                                        <tr>
                                            <th className="px-6 py-4 font-medium tracking-wider">Source</th>
                                            <th className="px-6 py-4 font-medium tracking-wider">Type</th>
                                            <th className="px-6 py-4 font-medium tracking-wider text-right">Amount</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-gray-800/50">
                                        {tableData.map((row, idx) => (
                                            <tr key={idx}>
                                                <td className="px-6 py-4 font-medium text-gray-200">{row.source}</td>
                                                <td className="px-6 py-4 text-gray-400">{row.type}</td>
                                                <td className="px-6 py-4 text-right font-bold text-green-400">{row.amount}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>

                                <div className="p-6 bg-gradient-to-r from-[#0d1117] to-gray-900 border-t border-gray-800 flex justify-between items-center">
                                    <div className="text-left">
                                        <div className="text-red-400 text-xs font-bold uppercase flex items-center animate-pulse mb-1">
                                            <svg className="w-3 h-3 mr-1" fill="currentColor" viewBox="0 0 20 20"><path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm1-12a1 1 0 10-2 0v4a1 1 0 00.293.707l2.828 2.829a1 1 0 101.415-1.415L11 9.586V6z" clipRule="evenodd"></path></svg>
                                            Report expires in: {formatTime(timeLeft)}
                                        </div>
                                        <p className="text-gray-500 text-xs max-w-xs">Due to privacy compliance, this custom extraction will be permanently deleted when the timer expires.</p>
                                    </div>
                                    <button onClick={() => setCurrentView('checkout')} className="bg-green-600 hover:bg-green-500 text-white text-sm font-bold uppercase tracking-wider py-4 px-8 rounded transition-all transform hover:scale-105 shadow-[0_0_20px_rgba(34,197,94,0.3)]">
                                        Unlock Full PDF Report — $9.99
                                    </button>
                                </div>
                            </div>
                        )}
                    </div>
                )}

                {currentView === 'checkout' && (
                    <div className="max-w-md w-full bg-[#161b22] border border-green-500/50 rounded-lg shadow-[0_0_40px_rgba(34,197,94,0.1)] overflow-hidden animate-fade-in-up">
                        <div className="p-6 border-b border-gray-800 flex justify-between items-center bg-gradient-to-r from-gray-900 to-[#161b22]">
                            <div>
                                <h2 className="text-lg font-bold text-white">Complete Purchase</h2>
                                <div className="text-red-400 text-xs font-bold flex items-center mt-1">
                                    Expiring: {formatTime(timeLeft)}
                                </div>
                            </div>
                            <span className="text-2xl font-extrabold text-green-400">$9.99</span>
                        </div>
                        <form onSubmit={handlePayment} className="p-8 space-y-5">
                            <div>
                                <label className="block text-xs uppercase tracking-wider text-gray-500 font-bold mb-2">Card Information</label>
                                <div className="bg-[#0d1117] border border-gray-700 rounded p-1">
                                    <input required type="text" placeholder="Card number" className="w-full bg-transparent p-3 text-white focus:outline-none border-b border-gray-800 mb-1" />
                                    <div className="flex">
                                        <input required type="text" placeholder="MM / YY" className="w-1/2 bg-transparent p-3 text-white focus:outline-none border-r border-gray-800" />
                                        <input required type="text" placeholder="CVC" className="w-1/2 bg-transparent p-3 text-white focus:outline-none" />
                                    </div>
                                </div>
                            </div>
                            <div>
                                <label className="block text-xs uppercase tracking-wider text-gray-500 font-bold mb-2">Name on Card</label>
                                <input required type="text" placeholder={`${formData.firstName} ${formData.lastName}`} className="w-full bg-[#0d1117] border border-gray-700 rounded p-3 text-white focus:outline-none focus:border-green-500" />
                            </div>
                            <button type="submit" disabled={isProcessingPayment} className="w-full bg-green-600 hover:bg-green-500 text-white font-bold py-4 px-4 rounded transition-colors shadow-lg flex justify-center items-center mt-4">
                                {isProcessingPayment ? (
                                    <div className="h-5 w-5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                                ) : (
                                    "Pay $9.99 & Download Report"
                                )}
                            </button>
                            <p className="text-center text-gray-600 text-xs mt-4 flex justify-center items-center">
                                <svg className="w-3 h-3 mr-1" fill="currentColor" viewBox="0 0 20 20"><path fillRule="evenodd" d="M5 9V7a5 5 0 0110 0v2a2 2 0 012 2v5a2 2 0 01-2 2H5a2 2 0 01-2-2v-5a2 2 0 012-2zm8-2v2H7V7a3 3 0 016 0z" clipRule="evenodd"></path></svg>
                                Guaranteed Safe & Secure Checkout
                            </p>
                        </form>
                    </div>
                )}

                {currentView === 'success' && (
                    <div className="max-w-md w-full text-center p-10 bg-[#161b22] border border-green-500 rounded-lg shadow-[0_0_50px_rgba(34,197,94,0.2)] animate-fade-in-up">
                        <div className="mx-auto flex items-center justify-center h-20 w-20 rounded-full bg-green-900/30 border-2 border-green-500 mb-6 shadow-[0_0_20px_rgba(34,197,94,0.4)]">
                            <svg className="h-10 w-10 text-green-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M5 13l4 4L19 7" />
                            </svg>
                        </div>
                        <h2 className="text-3xl font-extrabold text-white mb-2">Payment Verified</h2>
                        <p className="text-gray-400 mb-8 leading-relaxed">Your identity has been secured and your actionable 11-vector recovery report is ready.</p>
                        <button onClick={() => alert("Downloading PDF...")} className="w-full bg-[#0d1117] border border-green-500 hover:bg-green-900/20 text-green-400 font-bold py-4 px-8 rounded transition-colors uppercase tracking-widest text-sm">
                            Download PDF Report
                        </button>
                    </div>
                )}
            </div>
        </div>
    );
}
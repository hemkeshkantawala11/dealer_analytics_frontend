import React, { useState } from 'react';
import axios from 'axios';
import './App.css';

function App() {
  const [step, setStep] = useState(1); 
  const [bucket, setBucket] = useState('sales'); 
  
  // Upload & Mapping State
  const [file, setFile] = useState(null);
  const [filename, setFilename] = useState('');
  const [csvHeaders, setCsvHeaders] = useState([]);
  const [dbSchema, setDbSchema] = useState([]); 
  const [mapping, setMapping] = useState({});

  // Report State
  const [reportConfig, setReportConfig] = useState({ 
    metric: 'SUM', 
    targetColumn: '', 
    groupByColumn: 'none', // New Feature
    year: '' 
  });
  const [reportData, setReportData] = useState([]); // Stores the list of results

  // --- API HELPERS ---
  const fetchSchema = async (selectedBucket) => {
    const res = await axios.get(`http://localhost:3001/api/schema/${selectedBucket}`);
    setDbSchema(res.data);
    
    // AUTO-RESET LOGIC
    // 1. Find the first numeric column for the new bucket (e.g., 'lifetime_value')
    const firstNum = res.data.find(c => c.type === 'number');
    
    // 2. FORCE RESET the report config so old columns (like 'car_model') don't stick around
    setReportConfig({
        metric: 'SUM',
        year: '',
        targetColumn: firstNum ? firstNum.dbField : '', // Set to valid column or empty
        groupByColumn: 'none' // <--- CRITICAL: Reset this to 'none'
    });
  };

  const handleUpload = async () => {
    if (!file) return alert("Select a file");
    const formData = new FormData();
    formData.append('file', file);
    try {
      const res = await axios.post('http://localhost:3001/api/upload-preview', formData);
      setCsvHeaders(res.data.headers);
      setFilename(res.data.filename);
      await fetchSchema(bucket);
      setStep(3); 
    } catch (err) { alert("Upload Error"); }
  };

  const handleSave = async () => {
    const missing = dbSchema.filter(col => col.mandatory && !mapping[col.dbField]).map(col => col.label);
    if (missing.length > 0) return alert(`Missing: ${missing.join(', ')}`);

    try {
      await axios.post('http://localhost:3001/api/save-data', { bucket, filename, mapping });
      alert("Data Saved!");
      setStep(4);
    } catch (err) { alert("Save Error"); }
  };

  const generateReport = async () => {
    try {
      const res = await axios.post('http://localhost:3001/api/report', {
        bucket,
        metric: reportConfig.metric,
        targetColumn: reportConfig.targetColumn,
        groupByColumn: reportConfig.groupByColumn,
        filterYear: reportConfig.year
      });
      setReportData(res.data);
    } catch (err) { alert("Report Error: " + err.response.data); }
  };

  // --- RENDERING ---

  // Steps 1 (Select), 2 (Upload), 3 (Mapping) are same as before...
  // I will just reprint the Step 4 since that is where the magic changes are.

  if (step === 1) {
    return (
      <div className="container">
        <h1>Step 1: Select Bucket</h1>
        <div className="card-row">
            <div className={`card ${bucket === 'sales' ? 'selected' : ''}`} onClick={() => setBucket('sales')}>
                <h3>Sales Data</h3> <p>Car sales, prices, discounts.</p>
            </div>
            <div className={`card ${bucket === 'users' ? 'selected' : ''}`} onClick={() => setBucket('users')}>
                <h3>User Data</h3> <p>Signups, LTV, Age.</p>
            </div>
        </div>
        <button className="primary-btn" onClick={() => setStep(2)}>Next</button>
      </div>
    );
  }

  if (step === 2) {
    return (
      <div className="container">
        <h1>Step 2: Upload CSV</h1>
        <input type="file" onChange={(e) => setFile(e.target.files[0])} />
        <button className="primary-btn" onClick={handleUpload} style={{marginLeft:'10px'}}>Upload</button>
      </div>
    );
  }

  if (step === 3) {
    return (
      <div className="container">
        <h1>Step 3: Map Columns</h1>
        <div className="mapping-grid">
            {dbSchema.map(col => (
                <div key={col.dbField} className="mapping-row">
                    <label>{col.label} {col.mandatory && <span style={{color:'red'}}>*</span>}</label>
                    <select onChange={(e) => setMapping({...mapping, [col.dbField]: e.target.value})}>
                        <option value="">-- Ignore --</option>
                        {csvHeaders.map(h => <option key={h} value={h}>{h}</option>)}
                    </select>
                </div>
            ))}
        </div>
        <button className="primary-btn" onClick={handleSave} style={{marginTop:'20px'}}>Save Data</button>
      </div>
    );
  }

  // --- NEW STEP 4: ADVANCED REPORTING ---
  // --- STEP 4: ADVANCED REPORTING ---
  if (step === 4) {
    return (
      <div className="container" style={{maxWidth:'900px'}}>
        <div style={{display:'flex', justifyContent:'space-between', alignItems:'center'}}>
            <h1>Step 4: {bucket.toUpperCase()} Analytics</h1>
            <button onClick={() => {setStep(1); setReportData([]);}}>New Upload</button>
        </div>
        
        {/* --- NEW: DATA MANAGEMENT SECTION --- */}
        <div style={{
            backgroundColor:'#fff3cd', border:'1px solid #ffeeba', padding:'15px', 
            borderRadius:'8px', marginBottom:'20px', display:'flex', justifyContent:'space-between', alignItems:'center'
        }}>
            <div>
                <strong>Manage Data:</strong>
                <span style={{marginLeft:'10px', fontSize:'14px', color:'#856404'}}>
                    Mistakes happen. Undo your last upload or clear everything.
                </span>
            </div>
            <div>
                <button 
                    onClick={async () => {
                        if(!window.confirm("Remove only the LAST uploaded file's data?")) return;
                        try {
                            const res = await axios.post('http://localhost:3001/api/undo-upload', { bucket });
                            alert(res.data);
                            setReportData([]); // Clear current report view
                        } catch(err) { alert("Error undoing"); }
                    }}
                    style={{backgroundColor:'#ffc107', color:'black', border:'none', marginRight:'10px', padding:'8px 12px', cursor:'pointer', borderRadius:'4px'}}
                >
                    Undo Last Upload
                </button>

                <button 
                    onClick={async () => {
                        if(!window.confirm("ARE YOU SURE? This will delete ALL data in this bucket forever.")) return;
                        try {
                            const res = await axios.delete(`http://localhost:3001/api/clear-data/${bucket}`);
                            alert(res.data);
                            setReportData([]); // Clear current report view
                        } catch(err) { alert("Error clearing data"); }
                    }}
                    style={{backgroundColor:'#dc3545', color:'white', border:'none', padding:'8px 12px', cursor:'pointer', borderRadius:'4px'}}
                >
                    Clear All Data
                </button>
            </div>
        </div>
        {/* --- END NEW SECTION --- */}

        <div className="report-controls">
            {/* ... (Keep your existing report controls here: Operation, Target, Group By, Filter) ... */}
            {/* Copy the existing controls code from previous step here */}
            
             <div className="control-group">
                <label>Operation:</label>
                <select onChange={(e) => setReportConfig({...reportConfig, metric: e.target.value})}>
                    <option value="SUM">Sum (Total)</option>
                    <option value="AVG">Average</option>
                    <option value="MAX">Maximum</option>
                    <option value="MIN">Minimum</option>
                    <option value="COUNT">Count Items</option>
                </select>
            </div>

            <div className="control-group">
                <label>Target Column:</label>
                <select onChange={(e) => setReportConfig({...reportConfig, targetColumn: e.target.value})}>
                    {dbSchema.filter(c => c.type === 'number').map(col => (
                        <option key={col.dbField} value={col.dbField}>{col.label}</option>
                    ))}
                </select>
            </div>

            <div className="control-group">
                <label>Group By:</label>
                <select onChange={(e) => setReportConfig({...reportConfig, groupByColumn: e.target.value})}>
                    <option value="none">-- No Grouping (Grand Total) --</option>
                    {dbSchema.filter(c => c.type === 'text' || c.type === 'date').map(col => (
                        <option key={col.dbField} value={col.dbField}>{col.label}</option>
                    ))}
                </select>
            </div>

            <div className="control-group">
                <label>Filter Year:</label>
                <input type="number" placeholder="All Time" 
                    onChange={(e) => setReportConfig({...reportConfig, year: e.target.value})} 
                    style={{width:'80px'}}
                />
            </div>

            <button className="primary-btn" onClick={generateReport} style={{height:'40px', marginTop:'24px'}}>
                Run Report
            </button>
        </div>

        {reportData.length > 0 && (
            <div className="results-section">
                <h2>Results</h2>
                <table className="report-table">
                    <thead>
                        <tr>
                            <th>{reportConfig.groupByColumn === 'none' ? 'Description' : 'Group Name'}</th>
                            <th>{reportConfig.metric} Value</th>
                        </tr>
                    </thead>
                    <tbody>
                        {reportData.map((row, index) => (
                            <tr key={index}>
                                <td>{row.label || "Unknown"}</td>
                                <td>{row.value ? parseFloat(row.value).toLocaleString() : 0}</td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        )}
      </div>
    );
  }
}

export default App;
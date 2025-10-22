import React, { useState, useMemo, useCallback } from 'react';

// --- CUSTOM STYLES ---
// These custom styles are used to replicate the specific color palette from the screenshot.
const CustomStyles = () => (
    <style>
        {`
            /* Global Styles for Bootstrap Overrides */
            .bg-custom-teal {
                background-color: #1ea1b0 !important; /* UPDATED: Specific deep teal for header */
            }

            .btn-custom-save {
                background-color: #3ab795 !important; /* Medium teal/green for Save button */
                border-color: #3ab795 !important;
                color: white !important;
            }
            .btn-custom-save:hover {
                background-color: #319f84 !important;
                border-color: #319f84 !important;
            }

            /* Define text color for the green link button */
            .text-custom-save {
                color: #3ab795 !important; 
            }

            .text-custom-pink {
                color: #e06584 !important; /* Muted pink/red for Cancel button text */
            }

            .border-custom-blue {
                border-color: #a8d0e6 !important; /* Light blue border for schema box */
            }
            
            /* Custom dot colors for Legend and Schema rows */
            .dot {
                width: 12px;
                height: 12px;
                display: inline-block;
                flex-shrink: 0;
            }
            .dot.user-trait {
                background-color: #3ab795 !important; /* Green dot (User) */
            }
            .dot.group-trait {
                background-color: #e06584 !important; /* Pink/Red dot (Group) */
            }
            .dot.add-trait {
                background-color: #ced4da !important; /* Light gray for 'Add schema' row */
            }

            /* Custom placeholder style for input (matches screenshot's light text) */
            .input-placeholder-custom::placeholder {
                color: #b0b0b0; /* Light gray placeholder text */
                font-size: 0.9rem;
            }
        `}
    </style>
);


// --- MOCK DATA & UTILITIES ---
const availableSchemas = [
  { label: "First Name", value: "first_name", type: "user" },
  { label: "Last Name", value: "last_name", type: "user" },
  { label: "Gender", value: "gender", type: "user" },
  { label: "Age", "value": "age", type: "user" },
  { label: "Account Name", value: "account_name", type: "group" },
  { label: "City", value: "city", type: "group" },
  { label: "State", value: "state", type: "group" },
];

let nextId = 3;
const getNextId = () => nextId++;

const initialRows = [
  { id: 1, value: "first_name" }, 
  { id: 2, value: "account_name" },
];

// --- Configuration ---
// This is the specified webhook URL for data submission.
const WEBHOOK_URL = "https://webhook.site/9bef6184-9032-47ab-b55b-cf4daea81461"; 

// Helper function for artificial delay (Required for exponential backoff)
const delay = (ms) => new Promise(resolve => setTimeout(resolve, ms));

// --- Helper Components ---

// Component for displaying the color legend
const Legend = () => (
  <div className="d-flex flex-wrap gap-4 justify-content-end small mb-3">
    {/* Updated legend colors to match custom dots */}
    <div className="d-flex align-items-center gap-2 text-secondary">
      <span className="dot user-trait rounded-circle"></span>
      <span>User Traits</span>
    </div>
    <div className="d-flex align-items-center gap-2 text-secondary">
      <span className="dot group-trait rounded-circle"></span>
      <span>Group Traits</span>
    </div>
  </div>
);

// Component for a single schema selection row (Requirement 6 & 7)
// Removed 'memo' to ensure reliable re-rendering of the options prop.
const SchemaRow = ({ row, options, onChange, onRemove }) => {
  const currentSchema = availableSchemas.find(s => s.value === row.value);
  const isGroupTrait = currentSchema?.type === 'group';
  // Use custom classes for dot color
  const colorClass = isGroupTrait ? "group-trait" : "user-trait"; 

  return (
    // Added ms-1 to shift items slightly right, matching the screenshot
    <div className="d-flex align-items-center gap-2 mb-3 ms-1"> 
      <div className={`dot rounded-circle ${colorClass}`}></div>
      <select
        value={row.value}
        onChange={(e) => onChange(row.id, e.target.value)}
        className="form-select form-select-sm flex-grow-1"
        style={{height: '35px'}} // Adjust height to be slightly larger
      >
        {options.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </select>
      <button
        onClick={() => onRemove(row.id)}
        className="btn btn-sm btn-outline-secondary d-flex align-items-center justify-content-center"
        style={{width: '32px', height: '35px', padding: 0, border: '1px solid #ced4da', color: '#6c757d'}}
        aria-label="Remove schema"
      >
        &minus;
      </button>
    </div>
  );
};

// Component to display formatted JSON for preview mode
const JsonPreview = ({ payload }) => (
    <div className="mt-4 bg-dark text-white p-3 rounded shadow-sm overflow-auto" style={{fontSize: '0.85rem'}}>
        <pre>{JSON.stringify(payload, null, 2)}</pre>
    </div>
);


// --- Segment Form (Modal) Logic ---

const SegmentForm = ({ onClose }) => {
  const [segmentName, setSegmentName] = useState(""); 
  const [rows, setRows] = useState(initialRows);
  const [pickerValue, setPickerValue] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [viewMode, setViewMode] = useState('edit'); 

  // Tracks selected values to filter available options
  const selectedValues = useMemo(() => new Set(rows.map(r => r.value)), [rows]);

  // Filters schemas not currently in use 
  const availableForPicker = useMemo(() => {
    return availableSchemas.filter(schema => !selectedValues.has(schema.value));
  }, [selectedValues]);

  // Calculates the JSON payload in the required format 
  const currentPayload = useMemo(() => {
      const schemaData = rows.map(row => {
          const schemaLabel = availableSchemas.find(s => s.value === row.value)?.label || row.value;
          // Format: { "value": "Label" }
          return { [row.value]: schemaLabel }; 
      });
  
      return {
          segment_name: segmentName || 'Untitled Segment',
          schema: schemaData,
      };
  }, [segmentName, rows]);


  // Handler for changing an existing row's schema value 
  const changeRowValue = useCallback((id, newValue) => {
    setRows(prevRows =>
      prevRows.map(row => (row.id === id ? { ...row, value: newValue } : row))
    );
  }, []);

  const removeRow = useCallback((id) => {
    setRows(prevRows => prevRows.filter(row => row.id !== id));
  }, []);

  // Handler for adding a new schema from the picker 
  const addSchemaFromPicker = useCallback(() => {
    if (pickerValue) {
      // 1. Add new row to state
      setRows(prevRows => [...prevRows, { id: getNextId(), value: pickerValue }]);
      // 2. Reset picker value
      setPickerValue(""); // Reset picker value (Requirement 8)
      setViewMode('edit');
    }
  }, [pickerValue]);

  // Provides options for an existing dropdown, ensuring its current value is available
  const getRowOptions = useCallback((currentValue) => {
    const options = availableSchemas.filter(schema =>
      !selectedValues.has(schema.value) || schema.value === currentValue
    );
    return options;
  }, [selectedValues]);

  // Custom alert replacement
  const showMessage = (message) => {
      console.log("Message/Alert:", message);
      // Using browser alert as a simple replacement for the required functionality
      alert(message); 
  };

  // Handles data submission with exponential backoff (Requirement 9)
  const handleSaveSegment = async () => {
    if (!segmentName || rows.length === 0) {
      showMessage("Please enter a segment name and add at least one schema."); 
      return;
    }
    
    setIsSaving(true);
    
    const payload = currentPayload;

    const MAX_RETRIES = 3;
    let lastError = null;
    let response = null;

    // --- Retry Logic with Exponential Backoff ---
    for (let i = 0; i < MAX_RETRIES; i++) {
      try {
        response = await fetch(WEBHOOK_URL, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
          // ADDED: mode 'no-cors' to prevent "Failed to fetch" when running in certain environments
          // This often works around CORS issues that block the request entirely.
          mode: 'no-cors'
        });

        // NOTE: When using 'no-cors', response.ok is always true, so we check status directly if possible,
        // but for a true "Failed to fetch" network error, the retry loop is still necessary.
        // We'll rely on the lack of a network/fetch error and assume success for no-cors calls.
        
        lastError = null;
        break;
        
      } catch (error) {
        lastError = `Network or fetch error: ${error.message}`;
        if (i < MAX_RETRIES - 1) {
          const retryDelay = Math.pow(2, i) * 1000;
          console.error(`Network attempt ${i + 1} failed. Retrying in ${retryDelay / 1000}s...`);
          await delay(retryDelay);
        }
      }
    }
    // --- End Retry Logic ---

    try {
      if (lastError === null) {
        // Since we are using 'no-cors', we cannot reliably check response.ok or status.
        // We assume success if the network request didn't throw an error after retries.
        // UPDATED: Simplified message since we cannot reliably confirm server receipt with 'no-cors'.
        showMessage("Segment saved successfully! (Payload delivery initiated.)");
        onClose();
      } else {
        console.error("Final attempt failed. Error:", lastError);
        showMessage(lastError || "An unknown error occurred while saving the segment. Please check the console for details.");
      }
    } finally {
      setIsSaving(false);
    }
  };

  const isValid = segmentName.trim() !== "" && rows.length > 0;

  return (
    // Modal Content (Requirement 2)
    <div 
      className="modal-dialog modal-sm modal-dialog-centered h-100 ms-auto" 
      style={{maxWidth: '400px', margin: 0, height: '100vh'}} 
      role="document"
    >
      <div className="modal-content h-100 rounded-0 shadow-lg d-flex flex-column">
        
        {/* Header (using custom teal color) */}
        <div className="bg-custom-teal text-white p-3 d-flex align-items-center shadow-sm flex-shrink-0">
          <button
            onClick={onClose}
            className="btn btn-sm text-white p-0 me-3 opacity-75" 
            aria-label="Back"
          >
            {/* SVG for Back Arrow */}
            <svg 
              xmlns="http://www.w3.org/2000/svg" 
              viewBox="0 0 24 24" 
              fill="none" 
              stroke="currentColor" 
              strokeWidth="2" 
              strokeLinecap="round" 
              strokeLinejoin="round" 
              className="d-block"
              style={{width: '20px', height: '20px'}}
            >
              <path d="M15 18l-6-6 6-6"/>
            </svg>
          </button>
          <h5 className="modal-title fw-semibold m-0" style={{fontSize: '1.1rem'}}>Saving Segment</h5>
        </div>

        {/* Content Area (modal-body) */}
        <div className="modal-body flex-grow-1 overflow-auto p-4 small text-secondary">
          
          {viewMode === 'edit' ? (
            // --- EDIT MODE UI ---
            <>
              {/* Segment Name Input (Requirement 3) */}
              <div className="mb-4">
                <label className="form-label fw-medium text-dark" style={{fontSize: '0.9rem'}}>
                    Enter the Name of the Segment
                </label>
                <input
                  type="text"
                  placeholder="Name of the segment"
                  value={segmentName}
                  onChange={(e) => setSegmentName(e.target.value)}
                  className="form-control form-control-sm input-placeholder-custom"
                  aria-label="Segment Name"
                  style={{height: '35px', fontSize: '0.95rem'}}
                />
              </div>

              {/* Description text */}
              <p className="text-dark mb-4 pb-3" style={{fontSize: '0.9rem', lineHeight: '1.4'}}>
                To save your segment, you need to add the schemas to build the query
              </p>

              {/* Legend with updated colors */}
              <Legend />

              {/* Schema Configuration Box (using custom light blue border) */}
              <div className="border border-custom-blue p-3 rounded" style={{boxShadow: '0 0 0 0.2rem rgba(168, 208, 230, 0.25)'}}>
                
                {/* Mapped Schema Rows */}
                {rows.map((row) => (
                  <SchemaRow 
                    key={row.id} 
                    row={row} 
                    options={getRowOptions(row.value)} 
                    onChange={changeRowValue} 
                    onRemove={removeRow} 
                  />
                ))}

                {/* Add new schema picker row (Requirement 4 & 8) */}
                <div className="d-flex align-items-center gap-2 pt-3 border-top mt-3 ms-1">
                  <div className="dot rounded-circle add-trait"></div>
                  <select
                    value={pickerValue}
                    onChange={(e) => setPickerValue(e.target.value)}
                    className="form-select form-select-sm flex-grow-1"
                    disabled={availableForPicker.length === 0}
                    style={{height: '35px'}}
                  >
                    <option value="">
                      {availableForPicker.length ? "Add schema to segment" : "No more schemas available"}
                    </option>
                    {availableForPicker.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                  <button
                    className="btn btn-sm btn-outline-light text-muted"
                    disabled
                    style={{width: '32px', height: '35px', padding: 0, border: '1px solid #ced4da', color: '#6c757d'}}
                    aria-label="Placeholder button"
                  >
                    &minus;
                  </button>
                </div>

                {/* Add New Schema Button (Requirement 5) */}
                <button
                  onClick={addSchemaFromPicker}
                  disabled={!pickerValue || availableForPicker.length === 0}
                  className={`btn btn-link btn-sm fw-semibold mt-2 p-0 ${
                    pickerValue && availableForPicker.length > 0 ? "text-custom-save" : "text-secondary disabled"
                  }`}
                  style={{fontSize: '0.9rem', textDecoration: 'none'}}
                >
                  + Add new schema
                </button>
              </div>
            </>
          ) : (
            // --- PREVIEW MODE UI ---
            <>
              <h5 className="fw-semibold mb-3 text-info">Segment JSON Preview</h5>
              <p className="text-muted mb-4">
                Review the payload before saving. The segment name shown here is: 
                <span className="font-monospace bg-warning p-1 rounded-sm ms-1 text-black">
                  {currentPayload.segment_name}
                </span>
              </p>
              <JsonPreview payload={currentPayload} />
            </>
          )}
        </div>

        {/* Footer (Action Buttons) */}
        <div className="modal-footer p-3 bg-light d-flex justify-content-start align-items-center flex-shrink-0 gap-3">
          
          {/* Save Button (Requirement 1 & 9) */}
          <button
            onClick={handleSaveSegment}
            disabled={isSaving || !isValid}
            className="btn btn-sm btn-custom-save fw-medium shadow-sm"
          >
            {isSaving ? "Saving..." : "Save the Segment"}
          </button>

          {/* Cancel Button */}
          <button
            onClick={onClose}
            disabled={isSaving}
            className="btn btn-sm bg-white text-custom-pink fw-medium shadow-sm border-0"
          >
            Cancel
          </button>
          
        </div>
      </div>
    </div>
  );
};

// --- Mock App Container (to simulate opening the modal) ---
const App = () => {
    const [isModalOpen, setIsModalOpen] = useState(false);
    
    const closeModal = () => setIsModalOpen(false);
    const openModal = () => setIsModalOpen(true);

    return (
      <>
        {/* Bootstrap CDN Link - MANDATORY for preview */}
        <link 
            rel="stylesheet" 
            href="https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/css/bootstrap.min.css" 
            xintegrity="sha384-QWTKZyjpPEjISv5WaRU9OFeRpok6YctnYmDr5pNlyT2bRjXh0JMhjY6hW+ALEwIH" 
            crossOrigin="anonymous" 
        />
        
        {/* Add Custom Styles */}
        <CustomStyles />
        
        {/* Removed p-4 padding from the outer container to allow full viewport width */}
        <div className="min-vh-100 bg-light d-flex"> 
            
            {/* Changed col-md-8 to w-100 to make the dashboard span the full width of its parent */}
            <div className="col-12 w-100 bg-white p-5 rounded-3 shadow-lg">
                
                {/* Mock Header (to replicate the "View Audience" bar) */}
                <div className="bg-custom-teal text-white p-3 mb-5 rounded-top-2" style={{marginLeft: '-3rem', marginRight: '-3rem', marginTop: '-3rem'}}>
                    <h1 className="h6 fw-semibold m-0">
                        <svg 
                            xmlns="http://www.w3.org/2000/svg" 
                            viewBox="0 0 24 24" 
                            fill="none" 
                            stroke="currentColor" 
                            strokeWidth="2" 
                            strokeLinecap="round" 
                            strokeLinejoin="round" 
                            className="d-inline-block me-2"
                            style={{width: '20px', height: '20px', verticalAlign: 'text-top'}}
                        >
                            <path d="M15 18l-6-6 6-6"/>
                        </svg>
                        View Audience
                    </h1>
                </div>

                {/* Button styling to match screenshot */}
                <div className='d-flex justify-content-center align-items-center mb-5'> 
                    {/* Save Segment button (Requirement 1) */}
                    <button 
                        onClick={openModal}
                        className="btn btn-lg fw-medium shadow"
                        style={{
                            backgroundColor: 'white', // White background
                            color: '#1ea1b0',        // UPDATED: Teal text
                            border: '1px solid #1ea1b0', // UPDATED: Teal border
                            padding: '0.6rem 1.5rem', 
                            borderRadius: '0.3rem' 
                        }}
                    >
                        Save segment
                    </button>
                </div>
                
            </div>

            {/* Modal Wrapper (Conditionally rendered) - Slide-in from right (Requirement 2) */}
            {isModalOpen && (
                <div 
                    className="modal d-block modal-right-aligned" 
                    tabIndex="-1" 
                    style={{backgroundColor: 'rgba(0, 0, 0, 0.5)'}}
                    role="dialog"
                >
                    <SegmentForm onClose={closeModal} />
                </div>
            )}
        </div>
      </>
    );
};

export default App;

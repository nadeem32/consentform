/* eslint-disable no-unused-vars */
/* eslint-disable react-hooks/exhaustive-deps */

import React, { useState, useEffect } from 'react';
import './Appa.css';

const Appa = () => {
  // State for patients list
  const [patients, setPatients] = useState([]);
  // State for consents list
  const [consents, setConsents] = useState([]);
  // Loading state for initial load
  const [isLoading, setIsLoading] = useState(true);
  
  // Patient Registration Form State
  const [patientForm, setPatientForm] = useState({
    mrNo: '',
    name: '',
    cnic: '',
    contactNumber: '',
    consentPersonName: '',
    consentPersonCnic: '',
    consentPersonContact: '',
    relation: '',
    notes: ''
  });
  
  // Consent Form State
  const [consentForm, setConsentForm] = useState({
    patientMrNo: '',
    consentAllowed: false,
    pin: '',
    passkeyId: '',
    passkeyPublicKey: ''
  });
  
  // UI States
  const [message, setMessage] = useState({ text: '', type: '' });
  // const [showConsentForm, setShowConsentForm] = useState(false);
  const [selectedPatient, setSelectedPatient] = useState(null);
  const [sharedMode, setSharedMode] = useState(false);
  const [sharedPatient, setSharedPatient] = useState(null);
  const [consentSuccess, setConsentSuccess] = useState(false);
  const [pendingConsentMR, setPendingConsentMR] = useState(null);

  // Load data from localStorage on mount AND check URL
  useEffect(() => {
    const savedPatients = localStorage.getItem('patients');
    const savedConsents = localStorage.getItem('consents');
    
    let loadedPatients = [];
    if (savedPatients) {
      loadedPatients = JSON.parse(savedPatients);
      setPatients(loadedPatients);
    }
    if (savedConsents) setConsents(JSON.parse(savedConsents));
    
    // Check URL for consent parameter AFTER loading patients
    const urlParams = new URLSearchParams(window.location.search);
    const patientId = urlParams.get('consent');
    
    console.log('URL Consent Parameter:', patientId);
    console.log('Loaded Patients:', loadedPatients);
    
    if (patientId) {
      setPendingConsentMR(patientId);
      
      // If patients are already loaded, try to find the patient
      if (loadedPatients.length > 0) {
        const patient = loadedPatients.find(p => p.mrNo === patientId);
        if (patient) {
          console.log('Patient found:', patient);
          setSharedMode(true);
          setSharedPatient(patient);
          // setShowConsentForm(true);
          setConsentForm(prev => ({ ...prev, patientMrNo: patientId }));
        } else {
          console.log('Patient not found in loaded data');
          // Show message but don't enter shared mode yet
          setMessage({ text: `Loading consent form for MR: ${patientId}...`, type: 'info' });
        }
      } else {
        setMessage({ text: `Loading consent form for MR: ${patientId}...`, type: 'info' });
      }
    }
    
    setIsLoading(false);
  }, []);

  // If we have a pending consent MR and patients loaded later, try again
  useEffect(() => {
    if (pendingConsentMR && patients.length > 0 && !sharedPatient) {
      const patient = patients.find(p => p.mrNo === pendingConsentMR);
      if (patient) {
        console.log('Patient found after load:', patient);
        setSharedMode(true);
        setSharedPatient(patient);
        // setShowConsentForm(true);
        setConsentForm(prev => ({ ...prev, patientMrNo: pendingConsentMR }));
        setMessage({ text: `📋 Consent form for ${patient.name}. Please verify your information.`, type: 'info' });
        setPendingConsentMR(null);
      } else {
        setMessage({ text: `Patient with MR Number "${pendingConsentMR}" not found. Please contact administrator.`, type: 'error' });
        setPendingConsentMR(null);
      }
    }
  }, [patients, pendingConsentMR, sharedPatient]);

  // Save data to localStorage
  useEffect(() => {
    if (patients.length > 0) {
      localStorage.setItem('patients', JSON.stringify(patients));
    }
  }, [patients]);

  useEffect(() => {
    if (consents.length > 0) {
      localStorage.setItem('consents', JSON.stringify(consents));
    }
  }, [consents]);

  const showMessage = (text, type = 'success') => {
    setMessage({ text, type });
    setTimeout(() => setMessage({ text: '', type: '' }), 5000);
  };

  // Generate MR Number (format: 00800123456)
  const generateMRNumber = () => {
    const prefix = '00800';
    const randomNum = Math.floor(Math.random() * 100000000).toString().padStart(8, '0');
    return prefix + randomNum;
  };

  // Generate Passkey ID
  const generatePasskeyId = () => {
    return 'passkey_' + Date.now() + '_' + Math.random().toString(36).substr(2, 16);
  };

  // Hash PIN using SHA-256
  const hashPin = async (pin) => {
    const encoder = new TextEncoder();
    const data = encoder.encode(pin);
    const hash = await crypto.subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(hash)).map(b => b.toString(16).padStart(2, '0')).join('');
  };

  // Verify PIN
  const verifyPin = async (enteredPin, storedHash) => {
    const hashedEntered = await hashPin(enteredPin);
    return hashedEntered === storedHash;
  };

  // Generate shareable link
  const generateShareableLink = (mrNo) => {
    const baseUrl = window.location.origin + window.location.pathname;
    return `${baseUrl}?consent=${encodeURIComponent(mrNo)}`;
  };

  // Handle patient form input changes
  const handlePatientInputChange = (e) => {
    setPatientForm({ ...patientForm, [e.target.name]: e.target.value });
  };

  // Handle consent form input changes
  const handleConsentInputChange = (e) => {
    const value = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
    setConsentForm({ ...consentForm, [e.target.name]: value });
  };

  // ==================== FORM 1: PATIENT REGISTRATION ====================
  const registerPatient = async (e) => {
    e.preventDefault();
    
    // Validate required fields
    const requiredFields = ['name', 'cnic', 'contactNumber', 'consentPersonName', 'consentPersonCnic', 'consentPersonContact', 'relation'];
    for (const field of requiredFields) {
      if (!patientForm[field]) {
        showMessage(`Please fill ${field.replace(/([A-Z])/g, ' $1').toLowerCase()}`, 'error');
        return;
      }
    }

    // Generate MR number
    const mrNo = generateMRNumber();
    
    // Generate random PIN (6 digits)
    const pin = Math.floor(100000 + Math.random() * 900000).toString();
    const pinHash = await hashPin(pin);
    
    // Generate passkey
    const passkeyId = generatePasskeyId();
    const passkeyPublicKey = await hashPin(passkeyId + mrNo);

    const newPatient = {
      ...patientForm,
      mrNo,
      pinHash,
      pinCode: pin,
      passkeyId,
      passkeyPublicKey,
      registeredAt: new Date().toISOString()
    };

    const updatedPatients = [...patients, newPatient];
    setPatients(updatedPatients);
    
    // Generate shareable link
    const shareLink = generateShareableLink(mrNo);
    
    // Prepare WhatsApp message with complete details
    const whatsappMessage = `🔐 *CONSENT REQUEST - MEDICAL CONSENT FORM*\n\n` +
      `*PATIENT INFORMATION*\n` +
      `━━━━━━━━━━━━━━━━━━━━━\n` +
      `MR Number: ${mrNo}\n` +
      `Patient Name: ${patientForm.name}\n` +
      `CNIC: ${patientForm.cnic}\n` +
      `Contact: ${patientForm.contactNumber}\n\n` +
      `*CONSENT PERSON INFORMATION*\n` +
      `━━━━━━━━━━━━━━━━━━━━━\n` +
      `Name: ${patientForm.consentPersonName}\n` +
      `CNIC: ${patientForm.consentPersonCnic}\n` +
      `Contact: ${patientForm.consentPersonContact}\n` +
      `Relation: ${patientForm.relation}\n` +
      `${patientForm.notes ? `Notes: ${patientForm.notes}\n` : ''}\n` +
      `*SECURE CONSENT LINK*\n` +
      `━━━━━━━━━━━━━━━━━━━━━\n` +
      `Click the link below to grant your consent:\n` +
      `${shareLink}\n\n` +
      `*VERIFICATION PIN: ${pin}*\n\n` +
      `⚠️ *IMPORTANT*: You will need this PIN to complete the consent process.\n` +
      `Please keep this PIN secure and do not share it with anyone.\n\n` +
      `Thank you for your cooperation.`;
    
    // Reset form
    setPatientForm({
      mrNo: '',
      name: '',
      cnic: '',
      contactNumber: '',
      consentPersonName: '',
      consentPersonCnic: '',
      consentPersonContact: '',
      relation: '',
      notes: ''
    });
    
    showMessage(`Patient ${patientForm.name} registered successfully! PIN: ${pin}`, 'success');
    
    // Open WhatsApp to send link
    const whatsappUrl = `https://wa.me/${patientForm.consentPersonContact.replace(/\D/g, '')}?text=${encodeURIComponent(whatsappMessage)}`;
    window.open(whatsappUrl, '_blank');
  };

  // ==================== FORM 2: CONSENT FORM SUBMISSION ====================
  const submitConsent = async (e) => {
    e.preventDefault();
    
    if (!consentForm.patientMrNo) {
      showMessage('Patient MR Number is required', 'error');
      return;
    }
    
    if (!consentForm.consentAllowed) {
      showMessage('Please check the consent allow checkbox', 'error');
      return;
    }
    
    if (!consentForm.pin || consentForm.pin.length !== 6) {
      showMessage('Please enter a valid 6-digit PIN', 'error');
      return;
    }
    
    // Find patient
    const patient = patients.find(p => p.mrNo === consentForm.patientMrNo);
    if (!patient) {
      showMessage('Patient not found! Please check the MR Number.', 'error');
      return;
    }
    
    // Verify PIN
    const isValidPin = await verifyPin(consentForm.pin, patient.pinHash);
    
    if (!isValidPin) {
      showMessage('❌ Invalid PIN! Please check and try again.', 'error');
      setConsentForm({ ...consentForm, pin: '' });
      return;
    }
    
    // Save consent record with complete information
    const newConsent = {
      id: Date.now(),
      patientMrNo: patient.mrNo,
      patientName: patient.name,
      patientCnic: patient.cnic,
      patientContact: patient.contactNumber,
      consentPersonName: patient.consentPersonName,
      consentPersonCnic: patient.consentPersonCnic,
      consentPersonContact: patient.consentPersonContact,
      relation: patient.relation,
      notes: patient.notes,
      consentAllowed: consentForm.consentAllowed,
      pinVerified: true,
      passkeyId: consentForm.passkeyId || patient.passkeyId,
      passkeyPublicKey: consentForm.passkeyPublicKey || patient.passkeyPublicKey,
      grantedAt: new Date().toISOString(),
      userAgent: navigator.userAgent
    };
    
    setConsents([...consents, newConsent]);
    setConsentSuccess(true);
    
    showMessage('✅ Consent granted successfully! Thank you for your confirmation.', 'success');
    
    // Reset consent form after 3 seconds
    setTimeout(() => {
      if (sharedMode) {
        // In shared mode, just reset the success state but keep showing success screen
        // User can close the window
      } else {
        resetConsentForm();
      }
    }, 3000);
  };
  
  const resetConsentForm = () => {
    setConsentForm({
      patientMrNo: '',
      consentAllowed: false,
      pin: '',
      passkeyId: '',
      passkeyPublicKey: ''
    });
    // setShowConsentForm(false);
    setConsentSuccess(false);
    setSharedMode(false);
    setSharedPatient(null);
    setSelectedPatient(null);
    // Remove query param from URL
    window.history.pushState({}, '', window.location.pathname);
  };

  // Format CNIC for display
  const formatCNIC = (cnic) => {
    if (!cnic) return '';
    return cnic.replace(/(\d{5})(\d{7})(\d{1})/, '$1-$2-$3');
  };

  // ==================== RENDER CONSENT FORM (Shared Mode) ====================
  if (sharedMode && sharedPatient && !consentSuccess) {
    return (
      <div className="app-container consent-mode">
        <header className="app-header">
          <h1>🖐️ Digital Consent Form</h1>
          <p>Please review your information and grant consent</p>
          <span className="shared-badge">🔐 Secure Consent Request</span>
        </header>

        {message.text && (
          <div className={`message ${message.type}`}>
            {message.text}
          </div>
        )}

        <div className="consent-form-container">
          {/* Complete Patient Information */}
          <div className="card patient-info-card">
            <h3>📋 Patient Information</h3>
            <div className="info-grid">
              <div><strong>MR Number:</strong> {sharedPatient.mrNo}</div>
              <div><strong>Patient Name:</strong> {sharedPatient.name}</div>
              <div><strong>CNIC:</strong> {formatCNIC(sharedPatient.cnic)}</div>
              <div><strong>Contact Number:</strong> {sharedPatient.contactNumber}</div>
            </div>
          </div>

          {/* Complete Consent Person Information */}
          <div className="card consent-person-card">
            <h3>👤 Consent Person Information</h3>
            <div className="info-grid">
              <div><strong>Name:</strong> {sharedPatient.consentPersonName}</div>
              <div><strong>CNIC:</strong> {formatCNIC(sharedPatient.consentPersonCnic)}</div>
              <div><strong>Contact Number:</strong> {sharedPatient.consentPersonContact}</div>
              <div><strong>Relation with Patient:</strong> {sharedPatient.relation}</div>
            </div>
            {sharedPatient.notes && (
              <div className="notes-box">
                <strong>📝 Additional Notes:</strong> {sharedPatient.notes}
              </div>
            )}
          </div>

          {/* Consent Form */}
          <form onSubmit={submitConsent} className="card consent-form-card">
            <h3>🔏 Grant Your Consent</h3>
            
            <div className="verification-notice">
              <p>⚠️ Please verify that the above information is correct before granting consent.</p>
            </div>
            
            <div className="form-group checkbox-group">
              <label className="checkbox-label">
                <input
                  type="checkbox"
                  name="consentAllowed"
                  checked={consentForm.consentAllowed}
                  onChange={handleConsentInputChange}
                  required
                />
                <span> I hereby give my consent for the above-mentioned patient to receive medical treatment and procedures as recommended by the healthcare provider.</span>
              </label>
            </div>

            <div className="form-group">
             {sharedPatient.pinCode && (
  <div className="notes-box">
    <strong>📝 Verification PIN :  </strong> 
    <span className="pin-highlight">{sharedPatient.pinCode}</span>
  </div>
)}
              <label>Enter 6-Digit Verification PIN *</label>
              <input
                type="password"
                name="pin"
                value={consentForm.pin}
                onChange={handleConsentInputChange}
                maxLength="6"
                placeholder="Enter 6-digit PIN"
                className="pin-input-field"
                required
                autoFocus
              />
              <small>The PIN was provided to you via WhatsApp message from the healthcare provider</small>
            </div>

            <button type="submit" className="btn-grant-consent">
              🔐 Grant Consent
            </button>
          </form>
        </div>
      </div>
    );
  }

  // Success screen after consent
  if (consentSuccess && sharedMode) {
    return (
      <div className="app-container consent-mode">
        <div className="success-screen card">
          <div className="success-icon">✓</div>
          <h2>Consent Granted Successfully!</h2>
          <p>Thank you for providing your consent.</p>
          <div className="consent-details">
            <p><strong>Patient Name:</strong> {sharedPatient?.name}</p>
            <p><strong>MR Number:</strong> {sharedPatient?.mrNo}</p>
            <p><strong>Consent Person:</strong> {sharedPatient?.consentPersonName}</p>
            <p><strong>Date & Time:</strong> {new Date().toLocaleString()}</p>
          </div>
          <p className="success-note">A confirmation has been recorded in our system. You can now close this window.</p>
          <button onClick={resetConsentForm} className="btn-close">Close Window</button>
        </div>
      </div>
    );
  }

  // Loading state
  if (isLoading) {
    return (
      <div className="app-container">
        <div className="loading-screen">
          <div className="loader"></div>
          <p>Loading...</p>
        </div>
      </div>
    );
  }

  // ==================== MAIN ADMIN VIEW (Both Forms) ====================
  return (
    <div className="app-container">
      <header className="app-header">
        <h1>🖐️ Digital Consent Management System</h1>
        <p>Patient Registration | Consent Management | Secure PIN Verification</p>
      </header>

      {message.text && (
        <div className={`message ${message.type}`}>
          {message.text}
        </div>
      )}

      <div className="two-forms-grid">
        {/* FORM 1: PATIENT REGISTRATION */}
        <div className="card registration-form">
          <h2>📋 Form 1: Patient Registration</h2>
          <form onSubmit={registerPatient}>
            <div className="form-section">
              <h3>Patient Details</h3>
              <div className="form-row">
                <div className="form-group">
                  <label>Full Name *</label>
                  <input
                    type="text"
                    name="name"
                    value={patientForm.name}
                    onChange={handlePatientInputChange}
                    placeholder="Enter patient's full name"
                    required
                  />
                </div>
                <div className="form-group">
                  <label>CNIC *</label>
                  <input
                    type="text"
                    name="cnic"
                    value={patientForm.cnic}
                    onChange={handlePatientInputChange}
                    placeholder="1234567890123"
                    maxLength="13"
                    required
                  />
                </div>
              </div>
              <div className="form-row">
                <div className="form-group">
                  <label>Contact Number *</label>
                  <input
                    type="tel"
                    name="contactNumber"
                    value={patientForm.contactNumber}
                    onChange={handlePatientInputChange}
                    placeholder="+92 300 1234567"
                    required
                  />
                </div>
              </div>
            </div>

            <div className="form-section">
              <h3>Consent Person Details</h3>
              <div className="form-row">
                <div className="form-group">
                  <label>Consent Person Name *</label>
                  <input
                    type="text"
                    name="consentPersonName"
                    value={patientForm.consentPersonName}
                    onChange={handlePatientInputChange}
                    placeholder="Full name of person giving consent"
                    required
                  />
                </div>
                <div className="form-group">
                  <label>Consent Person CNIC *</label>
                  <input
                    type="text"
                    name="consentPersonCnic"
                    value={patientForm.consentPersonCnic}
                    onChange={handlePatientInputChange}
                    placeholder="1234567890123"
                    maxLength="13"
                    required
                  />
                </div>
              </div>
              <div className="form-row">
                <div className="form-group">
                  <label>Consent Person Contact *</label>
                  <input
                    type="tel"
                    name="consentPersonContact"
                    value={patientForm.consentPersonContact}
                    onChange={handlePatientInputChange}
                    placeholder="+92 300 1234567"
                    required
                  />
                </div>
                <div className="form-group">
                  <label>Relation with Patient *</label>
                  <select
                    name="relation"
                    value={patientForm.relation}
                    onChange={handlePatientInputChange}
                    required
                  >
                    <option value="">Select relation</option>
                    <option value="Self">Self</option>
                    <option value="Father">Father</option>
                    <option value="Mother">Mother</option>
                    <option value="Spouse">Spouse</option>
                    <option value="Son">Son</option>
                    <option value="Daughter">Daughter</option>
                    <option value="Brother">Brother</option>
                    <option value="Sister">Sister</option>
                    <option value="Guardian">Guardian</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
              </div>
              <div className="form-group">
                <label>Notes for Consent (Optional)</label>
                <textarea
                  name="notes"
                  value={patientForm.notes}
                  onChange={handlePatientInputChange}
                  rows="3"
                  placeholder="Any additional information for the consent person..."
                />
              </div>
            </div>

            <button type="submit" className="btn-register">
              ✅ Register Patient & Send Consent Link
            </button>
          </form>
        </div>

        {/* FORM 2: CONSENT FORM (Admin View) */}
        <div className="card consent-admin-form">
          <h2>🔏 Form 2: Record Consent (In-Person)</h2>
          <p className="form-note">Use this form when patient/consent person is present in person</p>
          
          <div className="form-group">
            <label>Search Patient by MR Number</label>
            <select
              value={consentForm.patientMrNo}
              onChange={(e) => {
                setConsentForm({ ...consentForm, patientMrNo: e.target.value, pin: '' });
                setSelectedPatient(patients.find(p => p.mrNo === e.target.value));
              }}
              className="patient-search"
            >
              <option value="">-- Select Patient --</option>
              {patients.map(patient => (
                <option key={patient.mrNo} value={patient.mrNo}>
                  {patient.mrNo} - {patient.name}
                </option>
              ))}
            </select>
          </div>

          {selectedPatient && (
            <>
              <div className="patient-summary">
                <h4>Patient Information</h4>
                <p><strong>Name:</strong> {selectedPatient.name}</p>
                <p><strong>MR No:</strong> {selectedPatient.mrNo}</p>
                <p><strong>CNIC:</strong> {formatCNIC(selectedPatient.cnic)}</p>
                <p><strong>Contact:</strong> {selectedPatient.contactNumber}</p>
                
                <h4 style={{ marginTop: '15px' }}>Consent Person Information</h4>
                <p><strong>Name:</strong> {selectedPatient.consentPersonName}</p>
                <p><strong>CNIC:</strong> {formatCNIC(selectedPatient.consentPersonCnic)}</p>
                <p><strong>Contact:</strong> {selectedPatient.consentPersonContact}</p>
                <p><strong>Relation:</strong> {selectedPatient.relation}</p>
                
                <div className="pin-display">
                  <strong>Verification PIN:</strong> 
                  <code>{selectedPatient.pinCode}</code>
                  <button 
                    onClick={() => navigator.clipboard.writeText(selectedPatient.pinCode)}
                    className="copy-pin-btn"
                  >
                    📋 Copy
                  </button>
                </div>
              </div>

              <form onSubmit={submitConsent}>
                <div className="form-group checkbox-group">
                  <label className="checkbox-label">
                    <input
                      type="checkbox"
                      name="consentAllowed"
                      checked={consentForm.consentAllowed}
                      onChange={handleConsentInputChange}
                      required
                    />
                    <span>✅ I confirm that consent has been obtained</span>
                  </label>
                </div>

                <div className="form-group">
                  <label>Enter PIN for Verification *</label>
                  <input
                    type="password"
                    name="pin"
                    value={consentForm.pin}
                    onChange={handleConsentInputChange}
                    maxLength="6"
                    placeholder="Enter 6-digit PIN"
                    className="pin-input-field"
                    required
                  />
                </div>

                <button type="submit" className="btn-record-consent">
                  📝 Record Consent
                </button>
              </form>
            </>
          )}

          {!selectedPatient && patients.length > 0 && (
            <p className="info-text">👆 Please select a patient from the dropdown above</p>
          )}
          {patients.length === 0 && (
            <p className="info-text">📋 No patients registered yet. Please register a patient first.</p>
          )}
        </div>
      </div>

      {/* Registered Patients Table */}
      <div className="card full-width">
        <h2>📇 Registered Patients</h2>
        <div className="table-responsive">
          <table className="data-table">
            <thead>
              <tr>
                <th>MR Number</th>
                <th>Patient Name</th>
                <th>Patient CNIC</th>
                <th>Patient Contact</th>
                <th>Consent Person</th>
                <th>Consent CNIC</th>
                <th>Consent Contact</th>
                <th>Relation</th>
                <th>PIN</th>
                <th>Registered On</th>
              </tr>
            </thead>
            <tbody>
              {patients.length === 0 ? (
                <tr><td colSpan="10">No patients registered</td></tr>
              ) : (
                patients.map(patient => (
                  <tr key={patient.mrNo}>
                    <td className="mr-cell">{patient.mrNo}</td>
                    <td>{patient.name}</td>
                    <td>{formatCNIC(patient.cnic)}</td>
                    <td>{patient.contactNumber}</td>
                    <td>{patient.consentPersonName}</td>
                    <td>{formatCNIC(patient.consentPersonCnic)}</td>
                    <td>{patient.consentPersonContact}</td>
                    <td>{patient.relation}</td>
                    <td className="pin-cell">
                      <span className="pin-badge">{patient.pinCode}</span>
                    </td>
                    <td>{new Date(patient.registeredAt).toLocaleDateString()}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Consent Records Table */}
      <div className="card full-width">
        <h2>📜 Consent Records</h2>
        <div className="table-responsive">
          <table className="data-table">
            <thead>
              <tr>
                <th>Patient MR</th>
                <th>Patient Name</th>
                <th>Consent Person</th>
                <th>Status</th>
                <th>PIN Verified</th>
                <th>Granted At</th>
              </tr>
            </thead>
            <tbody>
              {consents.length === 0 ? (
                <tr><td colSpan="6">No consents recorded</td></tr>
              ) : (
                consents.map(consent => (
                  <tr key={consent.id}>
                    <td>{consent.patientMrNo}</td>
                    <td>{consent.patientName}</td>
                    <td>{consent.consentPersonName}</td>
                    <td>
                      <span className="consent-badge granted">
                        {consent.consentAllowed ? '✅ Granted' : '❌ Denied'}
                      </span>
                    </td>
                    <td>{consent.pinVerified ? '✓ Verified' : '✗ Failed'}</td>
                    <td>{new Date(consent.grantedAt).toLocaleString()}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default Appa;
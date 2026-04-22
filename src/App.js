import React, { useState, useEffect, useRef } from 'react';
import './Appa.css';

const App = () => {
  // State for patients list
  const [patients, setPatients] = useState([]);
  // State for consents list
  const [consents, setConsents] = useState([]);
  // Patient form state
  const [patientForm, setPatientForm] = useState({
    mrNumber: '',
    name: '',
    phoneNumber: '',
    relationship: '',
    consentPerson: '',
    consentPersonPhone: ''
  });
  // Consent form state
  const [consentForm, setConsentForm] = useState({
    patientMrNo: '',
    consentAllow: 'allow',
    consentId: ''
  });
  // Selected patient for consent
  const [selectedPatient, setSelectedPatient] = useState(null);
  // UI messages
  const [message, setMessage] = useState({ text: '', type: '' });
  // WebAuthn loading state
  const [isWebAuthnLoading, setIsWebAuthnLoading] = useState(false);
  // Show consent form after registration
  const [showConsentSection, setShowConsentSection] = useState(false);
  // Track if we're on mobile
  const [isMobile, setIsMobile] = useState(false);
  // For thumb expression tracking
  const [thumbPosition, setThumbPosition] = useState(null);
  const thumbAreaRef = useRef(null);
  // PIN modal states
  const [showPinModal, setShowPinModal] = useState(false);
  const [pinInput, setPinInput] = useState('');
  const [pendingConsentData, setPendingConsentData] = useState(null);
  // Selected auth method
  const [selectedAuthMethod, setSelectedAuthMethod] = useState('pin');
  // Share states
  const [shareUrl, setShareUrl] = useState('');
  const [showQRCode, setShowQRCode] = useState(false);
  const [isSharedMode, setIsSharedMode] = useState(false);
  const [sharedPatient, setSharedPatient] = useState(null);
  // Consent granted status
  const [consentGranted, setConsentGranted] = useState(false);

  // Detect mobile device
  useEffect(() => {
    const checkMobile = () => {
      const mobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);
      setIsMobile(mobile);
      if (mobile) {
        setSelectedAuthMethod('pin');
      }
    };
    checkMobile();
  }, []);

  // Load data from localStorage on mount
  useEffect(() => {
    const savedPatients = localStorage.getItem('patients');
    const savedConsents = localStorage.getItem('consents');
    if (savedPatients) setPatients(JSON.parse(savedPatients));
    if (savedConsents) setConsents(JSON.parse(savedConsents));
  }, []);

  // Check URL for consent parameter - This is the key for shared links
  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    const patientId = urlParams.get('consent');
    
    console.log('Shared link opened with MR:', patientId);
    
    if (patientId && patients.length > 0) {
      const patient = patients.find(p => p.mrNumber === patientId);
      if (patient) {
        console.log('Patient found:', patient);
        setIsSharedMode(true);
        setSharedPatient(patient);
        setSelectedPatient(patient);
        setConsentForm({ ...consentForm, patientMrNo: patientId });
        setShowConsentSection(true);
        showMessage(`📋 Consent form for ${patient.name}. Please verify your information.`, 'info');
      } else {
        showMessage(`Patient with MR Number "${patientId}" not found. Please contact administrator.`, 'error');
      }
    }
  }, [patients]);

  // Save data to localStorage
  useEffect(() => {
    localStorage.setItem('patients', JSON.stringify(patients));
  }, [patients]);

  useEffect(() => {
    localStorage.setItem('consents', JSON.stringify(consents));
  }, [consents]);

  const showMessage = (text, type = 'success') => {
    setMessage({ text, type });
    setTimeout(() => setMessage({ text: '', type: '' }), 4000);
  };

  const generatePinCode = () => {
    return Math.floor(100000 + Math.random() * 900000).toString();
  };

  const hashPin = async (pin) => {
    const encoder = new TextEncoder();
    const data = encoder.encode(pin);
    const hash = await crypto.subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(hash)).map(b => b.toString(16).padStart(2, '0')).join('');
  };

  const verifyPin = async (enteredPin, storedHash) => {
    const hashedEntered = await hashPin(enteredPin);
    return hashedEntered === storedHash;
  };

  const handlePatientInputChange = (e) => {
    setPatientForm({ ...patientForm, [e.target.name]: e.target.value });
  };

  const handleConsentInputChange = (e) => {
    setConsentForm({ ...consentForm, [e.target.name]: e.target.value });
  };

  const registerPatient = async (e) => {
    e.preventDefault();
    const { mrNumber, name, phoneNumber, relationship, consentPerson, consentPersonPhone } = patientForm;
    
    if (!mrNumber || !name || !phoneNumber || !consentPerson || !consentPersonPhone) {
      showMessage('Please fill all required fields', 'error');
      return;
    }

    if (patients.find(p => p.mrNumber === mrNumber)) {
      showMessage(`Patient with MR Number ${mrNumber} already exists!`, 'error');
      return;
    }

    const generatedPin = generatePinCode();
    const hashedPin = await hashPin(generatedPin);

    const newPatient = {
      mrNumber,
      name,
      phoneNumber,
      relationship: relationship || 'Self',
      consentPerson,
      consentPersonPhone,
      pinHash: hashedPin,
      pinCode: generatedPin,
      registeredAt: new Date().toISOString()
    };

    const updatedPatients = [...patients, newPatient];
    setPatients(updatedPatients);
    
    setSelectedPatient(newPatient);
    setConsentForm({ ...consentForm, patientMrNo: mrNumber, consentId: '' });
    setShowConsentSection(true);
    
    setPatientForm({
      mrNumber: '',
      name: '',
      phoneNumber: '',
      relationship: '',
      consentPerson: '',
      consentPersonPhone: ''
    });
    
    alert(`🔐 PATIENT PIN GENERATED 🔐\n\nPatient: ${name}\nMR Number: ${mrNumber}\nPIN Code: ${generatedPin}\n\n⚠️ Please save this PIN.`);
    
    showMessage(`Patient ${name} registered successfully! PIN: ${generatedPin}`, 'success');
  };

  const handlePatientSelect = (mrNumber) => {
    const patient = patients.find(p => p.mrNumber === mrNumber);
    setSelectedPatient(patient);
    setConsentForm({ ...consentForm, patientMrNo: mrNumber });
    setShowConsentSection(true);
    setShowQRCode(false);
    setShareUrl('');
    setSelectedAuthMethod(isMobile ? 'pin' : 'pin');
  };

  const generateConsentId = () => {
    return 'CONS-' + Date.now() + '-' + Math.random().toString(36).substr(2, 6).toUpperCase();
  };

  const generateShareableLink = (mrNumber) => {
    if (!mrNumber) {
      showMessage('Please select a patient first!', 'error');
      return;
    }
    
    const baseUrl = window.location.origin + window.location.pathname;
    const fullUrl = `${baseUrl}?consent=${encodeURIComponent(mrNumber)}`;
    
    setShareUrl(fullUrl);
    setShowQRCode(true);
    showMessage('✅ Shareable link generated!', 'success');
    
    navigator.clipboard.writeText(fullUrl).then(() => {
      showMessage('✅ Link copied to clipboard!', 'success');
    }).catch(() => {});
  };

  const copyToClipboard = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      showMessage('✅ Link copied to clipboard!', 'success');
    } catch (err) {
      showMessage('Failed to copy link', 'error');
    }
  };

  const shareViaMobile = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: 'Consent Request',
          text: `Please provide consent for ${selectedPatient?.name}`,
          url: shareUrl
        });
        showMessage('Share dialog opened!', 'success');
      } catch (err) {
        console.error('Share failed:', err);
      }
    } else {
      copyToClipboard();
    }
  };

  const saveConsentRecord = async (patient, consentId, verificationMethod, credentialId = null, enteredPin = null) => {
    const newConsent = {
      id: Date.now(),
      patientMrNo: patient.mrNumber,
      patientName: patient.name,
      patientPhone: patient.phoneNumber,
      consentPersonName: patient.consentPerson,
      consentPersonPhone: patient.consentPersonPhone,
      consentAllow: consentForm.consentAllow,
      consentId: consentId,
      verificationMethod: verificationMethod,
      pinUsed: enteredPin,
      fingerprintCredentialId: credentialId,
      verifiedAt: new Date().toISOString(),
      deviceType: isMobile ? 'mobile' : 'desktop',
      sharedMode: isSharedMode
    };

    setConsents([...consents, newConsent]);
    setConsentGranted(true);
    
    const methodName = verificationMethod === 'fingerprint' ? 'Fingerprint' : 
                       verificationMethod === 'pin' ? `PIN` : 'Demo Mode';
    showMessage(`✓ Consent granted successfully via ${methodName}!`, 'success');
    
    // Reset form after 2 seconds in shared mode
    if (isSharedMode) {
      setTimeout(() => {
        resetConsentForm();
      }, 3000);
    } else {
      resetConsentForm();
    }
  };

  const resetConsentForm = () => {
    setConsentForm({ ...consentForm, consentId: '', patientMrNo: '' });
    setSelectedPatient(null);
    setShowConsentSection(false);
    setPinInput('');
    setShowPinModal(false);
    setPendingConsentData(null);
    setShowQRCode(false);
    setShareUrl('');
    setConsentGranted(false);
    
    if (isSharedMode) {
      setIsSharedMode(false);
      setSharedPatient(null);
      window.history.pushState({}, '', window.location.pathname);
    }
    
    const selectEl = document.querySelector('.patient-select');
    if (selectEl) selectEl.value = '';
  };

  const handlePinSubmit = async () => {
    if (!pendingConsentData) return;
    
    const { patient, consentId } = pendingConsentData;
    
    if (!pinInput || pinInput.length !== 6) {
      showMessage('Please enter a valid 6-digit PIN', 'error');
      return;
    }
    
    const isValid = await verifyPin(pinInput, patient.pinHash);
    
    if (isValid) {
      await saveConsentRecord(patient, consentId, 'pin', null, pinInput);
      setShowPinModal(false);
      setPinInput('');
      setPendingConsentData(null);
    } else {
      showMessage('❌ Invalid PIN! Please try again.', 'error');
      setPinInput('');
    }
  };

  const promptForPin = (patient, consentId) => {
    setPendingConsentData({ patient, consentId });
    setShowPinModal(true);
    setPinInput('');
  };

  const handleThumbMove = (e) => {
    if (!thumbAreaRef.current) return;
    const rect = thumbAreaRef.current.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 100;
    const y = ((e.clientY - rect.top) / rect.height) * 100;
    setThumbPosition({ x: Math.min(100, Math.max(0, x)), y: Math.min(100, Math.max(0, y)) });
  };

  const handleThumbEnd = () => {
    setThumbPosition(null);
  };

  const isWebAuthnSupported = () => {
    return typeof window !== 'undefined' && 
           window.PublicKeyCredential && 
           typeof window.PublicKeyCredential === 'function';
  };

  const captureFingerprintAndConsent = async () => {
    if (!consentForm.patientMrNo) {
      showMessage('Please select a patient first!', 'error');
      return;
    }

    const patient = patients.find(p => p.mrNumber === consentForm.patientMrNo);
    if (!patient) {
      showMessage('Selected patient not found!', 'error');
      return;
    }

    setIsWebAuthnLoading(true);
    
    try {
      if (!isWebAuthnSupported()) {
        throw new Error('WebAuthn not supported');
      }

      const challenge = new Uint8Array(32);
      window.crypto.getRandomValues(challenge);

      const publicKeyCredentialCreationOptions = {
        challenge: challenge,
        rp: {
          name: "Patient Consent System",
          id: window.location.hostname === 'localhost' ? 'localhost' : window.location.hostname
        },
        user: {
          id: new TextEncoder().encode(consentForm.patientMrNo + patient.consentPerson + Date.now()),
          name: patient.consentPerson,
          displayName: patient.name
        },
        pubKeyCredParams: [
          { type: "public-key", alg: -7 },
          { type: "public-key", alg: -257 }
        ],
        authenticatorSelection: {
          authenticatorAttachment: "platform",
          userVerification: "required",
          residentKey: "preferred"
        },
        timeout: 60000,
        attestation: "none"
      };

      const credential = await navigator.credentials.create({
        publicKey: publicKeyCredentialCreationOptions
      });

      if (!credential) {
        throw new Error('Authentication failed');
      }

      const consentId = consentForm.consentId || generateConsentId();
      await saveConsentRecord(patient, consentId, 'fingerprint', credential.id);

    } catch (error) {
      console.error('WebAuthn error:', error);
      const usePin = window.confirm(`Fingerprint failed. Would you like to use PIN code instead?`);
      if (usePin) {
        const consentId = consentForm.consentId || generateConsentId();
        promptForPin(patient, consentId);
      } else {
        showMessage(`Failed: ${error.message}`, 'error');
      }
    } finally {
      setIsWebAuthnLoading(false);
    }
  };

  const grantConsentWithPin = () => {
    if (!consentForm.patientMrNo) {
      showMessage('Please select a patient first!', 'error');
      return;
    }

    const patient = patients.find(p => p.mrNumber === consentForm.patientMrNo);
    if (!patient) {
      showMessage('Selected patient not found!', 'error');
      return;
    }

    const consentId = consentForm.consentId || generateConsentId();
    promptForPin(patient, consentId);
  };

  const getLatestPatients = () => {
    return [...patients].reverse().slice(0, 3);
  };

  const ShareButtons = ({ patient }) => {
    if (!patient) return null;
    
    return (
      <div className="share-section">
        <h3>📱 Send Consent Request to Mobile</h3>
        <p className="share-description">Generate a link to send to patient's mobile device for consent</p>
        <div className="share-buttons">
          <button className="btn-share" onClick={() => generateShareableLink(patient.mrNumber)}>
            🔗 Generate Shareable Link
          </button>
          {shareUrl && (
            <>
              <button className="btn-copy" onClick={copyToClipboard}>
                📋 Copy Link
              </button>
              {navigator.share && (
                <button className="btn-share-native" onClick={shareViaMobile}>
                  📱 Share via Mobile
                </button>
              )}
            </>
          )}
        </div>
        {showQRCode && shareUrl && (
          <div className="qr-section">
            <p><strong>Share this link with patient:</strong></p>
            <code className="share-url">{shareUrl}</code>
            <div className="qr-instruction">
              <strong>How it works:</strong><br/>
              1. Copy this link and send to patient<br/>
              2. Patient opens the link on their phone<br/>
              3. Patient information auto-loads for verification<br/>
              4. Patient provides PIN consent<br/>
              5. Consent is recorded instantly
            </div>
          </div>
        )}
      </div>
    );
  };

  const VerificationInfo = ({ patient }) => {
    if (!patient) return null;
    
    return (
      <div className="verification-info-box">
        <h3>✓ Verify Your Information</h3>
        <div className="verification-grid">
          <div className="verification-section">
            <h4>📋 Patient Details</h4>
            <p><strong>MR Number:</strong> {patient.mrNumber}</p>
            <p><strong>Full Name:</strong> {patient.name}</p>
            <p><strong>Phone Number:</strong> {patient.phoneNumber}</p>
            <p><strong>Relationship:</strong> {patient.relationship}</p>
          </div>
          <div className="verification-section">
            <h4>🤝 Consent Person Details</h4>
            <p><strong>Name:</strong> {patient.consentPerson}</p>
            <p><strong>Phone Number:</strong> {patient.consentPersonPhone}</p>
            <p><strong>Consent For:</strong> {patient.name}</p>
          </div>
        </div>
        <div className="verification-note">
          ⚠️ Please verify that the above information is correct before granting consent.
        </div>
      </div>
    );
  };

  // Shared Mode: Only show consent form
  if (isSharedMode && sharedPatient) {
    return (
      <div className="app-container shared-mode">
        <header className="app-header">
          <h1>🖐️ Digital Consent Manager</h1>
          <p>Please review your information and provide consent</p>
          <span className="shared-badge">🔗 Consent Request</span>
        </header>

        {message.text && (
          <div className={`message ${message.type}`}>
            {message.text}
          </div>
        )}

        {consentGranted ? (
          <div className="card success-card">
            <div className="success-icon">✓</div>
            <h2>Consent Granted Successfully!</h2>
            <p>Thank you for providing your consent.</p>
            <p>You can now close this window.</p>
          </div>
        ) : (
          <div className="consent-only-container">
            <div className="card consent-card">
              <h2>🔏 Provide Your Consent</h2>
              
              <VerificationInfo patient={sharedPatient} />

              <div className="form-group">
                <label>Consent Action *</label>
                <select 
                  name="consentAllow" 
                  value={consentForm.consentAllow} 
                  onChange={handleConsentInputChange}
                  className="consent-action"
                >
                  <option value="allow">✅ I Allow / Consent</option>
                  <option value="rework">🔄 I Need More Information / Rework</option>
                  <option value="other">📌 Other (Please specify in notes)</option>
                </select>
              </div>

              <div className="form-group">
                <label>Consent ID (Optional Reference)</label>
                <input
                  type="text"
                  name="consentId"
                  value={consentForm.consentId}
                  onChange={handleConsentInputChange}
                  placeholder="Leave empty for auto-generation"
                />
              </div>

              <div className="thumb-expression-area">
                <h3>🖐️ Verification Method</h3>
                <div 
                  ref={thumbAreaRef}
                  className={`thumb-sensor ${thumbPosition ? 'active' : ''}`}
                  onMouseMove={handleThumbMove}
                  onMouseLeave={handleThumbEnd}
                  onTouchMove={(e) => {
                    const touch = e.touches[0];
                    if (thumbAreaRef.current && touch) {
                      const rect = thumbAreaRef.current.getBoundingClientRect();
                      const x = ((touch.clientX - rect.left) / rect.width) * 100;
                      const y = ((touch.clientY - rect.top) / rect.height) * 100;
                      setThumbPosition({ x: Math.min(100, Math.max(0, x)), y: Math.min(100, Math.max(0, y)) });
                    }
                  }}
                  onTouchEnd={handleThumbEnd}
                >
                  <div className="thumb-icon">🖐️</div>
                  {thumbPosition && (
                    <div 
                      className="thumb-position-marker"
                      style={{ left: `${thumbPosition.x}%`, top: `${thumbPosition.y}%` }}
                    />
                  )}
                  <div className="thumb-instruction">
                    {isMobile ? 'Tap to verify with PIN' : 'Click to verify with PIN'}
                  </div>
                </div>
              </div>

              <button 
                onClick={grantConsentWithPin} 
                className="btn-pin"
                disabled={isWebAuthnLoading}
              >
                🔐 Verify with PIN & Grant Consent
              </button>

              <div className="webauthn-note">
                ℹ️ You will need the 6-digit PIN provided by the healthcare provider to grant consent.
              </div>
            </div>
          </div>
        )}

        {/* PIN Modal */}
        {showPinModal && (
          <div className="modal-overlay" onClick={() => setShowPinModal(false)}>
            <div className="modal-content" onClick={(e) => e.stopPropagation()}>
              <div className="modal-header">
                <span className="modal-icon">🔐</span>
                <h3>Enter 6-Digit PIN</h3>
              </div>
              <p>Enter the PIN provided by your healthcare provider for <strong>{pendingConsentData?.patient?.name}</strong></p>
              <input
                type="password"
                maxLength="6"
                className="pin-input"
                value={pinInput}
                onChange={(e) => setPinInput(e.target.value.replace(/\D/g, ''))}
                placeholder="••••••"
                autoFocus
                inputMode="numeric"
              />
              <div className="pin-dots">
                {[...Array(6)].map((_, i) => (
                  <div key={i} className={`pin-dot ${pinInput.length > i ? 'filled' : ''}`} />
                ))}
              </div>
              <div className="modal-buttons">
                <button onClick={handlePinSubmit} className="btn-primary">Verify & Grant Consent</button>
                <button onClick={() => {
                  setShowPinModal(false);
                  setPinInput('');
                  setPendingConsentData(null);
                }} className="btn-secondary">Cancel</button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // Normal Mode (Admin view) - Full application
  return (
    <div className="app-container">
      <header className="app-header">
        <h1>🖐️ Digital Consent Manager</h1>
        <p>Patient Registration | PIN Code | Fingerprint Consent | Mobile Share Ready</p>
        {isMobile && <span className="mobile-badge">📱 Mobile Mode</span>}
        {!isMobile && <span className="desktop-badge">💻 Desktop Mode - Admin</span>}
      </header>

      {message.text && (
        <div className={`message ${message.type}`}>
          {message.text}
        </div>
      )}

      {/* PIN Modal for Admin */}
      {showPinModal && (
        <div className="modal-overlay" onClick={() => setShowPinModal(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <span className="modal-icon">🔐</span>
              <h3>Enter 6-Digit PIN</h3>
            </div>
            <p>Enter PIN for <strong>{pendingConsentData?.patient?.name}</strong></p>
            <input
              type="password"
              maxLength="6"
              className="pin-input"
              value={pinInput}
              onChange={(e) => setPinInput(e.target.value.replace(/\D/g, ''))}
              placeholder="••••••"
              autoFocus
              inputMode="numeric"
            />
            <div className="pin-dots">
              {[...Array(6)].map((_, i) => (
                <div key={i} className={`pin-dot ${pinInput.length > i ? 'filled' : ''}`} />
              ))}
            </div>
            <div className="modal-buttons">
              <button onClick={handlePinSubmit} className="btn-primary">Verify & Grant Consent</button>
              <button onClick={() => {
                setShowPinModal(false);
                setPinInput('');
                setPendingConsentData(null);
              }} className="btn-secondary">Cancel</button>
            </div>
          </div>
        </div>
      )}

      <div className="main-grid">
        {/* Patient Registration Form */}
        <div className="card">
          <h2>📋 Register New Patient</h2>
          <form onSubmit={registerPatient}>
            <div className="form-row">
              <div className="form-group">
                <label>MR Number *</label>
                <input type="text" name="mrNumber" value={patientForm.mrNumber} onChange={handlePatientInputChange} placeholder="e.g., MR-001 or 12323232" required />
              </div>
              <div className="form-group">
                <label>Full Name *</label>
                <input type="text" name="name" value={patientForm.name} onChange={handlePatientInputChange} placeholder="Patient full name" required />
              </div>
            </div>
            <div className="form-row">
              <div className="form-group">
                <label>Phone Number *</label>
                <input type="tel" name="phoneNumber" value={patientForm.phoneNumber} onChange={handlePatientInputChange} placeholder="+91 9876543210" required />
              </div>
              <div className="form-group">
                <label>Relationship</label>
                <input type="text" name="relationship" value={patientForm.relationship} onChange={handlePatientInputChange} placeholder="e.g., Self, Son" />
              </div>
            </div>
            <div className="form-row">
              <div className="form-group">
                <label>Consent Person Name *</label>
                <input type="text" name="consentPerson" value={patientForm.consentPerson} onChange={handlePatientInputChange} placeholder="Consent giver" required />
              </div>
              <div className="form-group">
                <label>Consent Person Phone *</label>
                <input type="tel" name="consentPersonPhone" value={patientForm.consentPersonPhone} onChange={handlePatientInputChange} placeholder="Contact number" required />
              </div>
            </div>
            <button type="submit" className="btn-primary">✅ Register Patient & Generate PIN</button>
          </form>
        </div>

        {/* Consent Form - Admin */}
        <div id="consent-section" className={`card consent-card ${showConsentSection ? 'active' : ''}`}>
          <h2>🔏 Capture Consent</h2>
          
          <div className="form-group">
            <label>Select Patient (MR Number)</label>
            <select onChange={(e) => handlePatientSelect(e.target.value)} value={consentForm.patientMrNo} className="patient-select">
              <option value="">-- Choose registered patient --</option>
              {patients.map(patient => (
                <option key={patient.mrNumber} value={patient.mrNumber}>
                  {patient.mrNumber} - {patient.name}
                </option>
              ))}
            </select>
          </div>

          {selectedPatient && (
            <>
              <VerificationInfo patient={selectedPatient} />

              <div className="admin-pin-info">
                <div className="pin-info-header">
                  <span className="pin-info-icon">🔐</span>
                  <strong>SYSTEM PIN - {selectedPatient.name}</strong>
                </div>
                <div className="pin-code-display">
                  {selectedPatient.pinCode && selectedPatient.pinCode.split('').map((digit, i) => (
                    <span key={i} className="admin-pin-digit">{digit}</span>
                  ))}
                </div>
                <div className="pin-info-note">
                  ⚠️ Share this PIN with patient. They will need it to grant consent.
                </div>
              </div>

              <ShareButtons patient={selectedPatient} />
            </>
          )}

          <div className="form-group">
            <label>Consent Action *</label>
            <select name="consentAllow" value={consentForm.consentAllow} onChange={handleConsentInputChange}>
              <option value="allow">✅ Allow</option>
              <option value="rework">🔄 Rework</option>
              <option value="other">📌 Other</option>
            </select>
          </div>

          <div className="form-group">
            <label>Consent ID (optional)</label>
            <input type="text" name="consentId" value={consentForm.consentId} onChange={handleConsentInputChange} placeholder="Auto-generated if empty" />
          </div>

          <div className="thumb-expression-area">
            <h3>🖐️ Thumb / Fingerprint Sensor</h3>
            <div ref={thumbAreaRef} className={`thumb-sensor ${thumbPosition ? 'active' : ''}`} onMouseMove={handleThumbMove} onMouseLeave={handleThumbEnd}>
              <div className="thumb-icon">🖐️</div>
              {thumbPosition && <div className="thumb-position-marker" style={{ left: `${thumbPosition.x}%`, top: `${thumbPosition.y}%` }} />}
              <div className="thumb-instruction">Hover to simulate fingerprint</div>
            </div>
          </div>

          <button onClick={grantConsentWithPin} className="btn-pin" disabled={!consentForm.patientMrNo}>
            🔐 Grant Consent with PIN
          </button>
        </div>
      </div>

      {/* Latest Patients */}
      <div className="card full-width">
        <h2>🆕 Latest Registered Patients</h2>
        <div className="latest-patients">
          {getLatestPatients().length === 0 ? (
            <p>No patients registered yet</p>
          ) : (
            getLatestPatients().map(patient => (
              <div key={patient.mrNumber} className="latest-patient-card" onClick={() => handlePatientSelect(patient.mrNumber)}>
                <div className="patient-avatar">👤</div>
                <div className="patient-details">
                  <strong>{patient.name}</strong>
                  <small>MR: {patient.mrNumber}</small>
                  <small>📞 {patient.phoneNumber}</small>
                  <small className="pin-badge">🔐 PIN: {patient.pinCode}</small>
                </div>
                <button className="quick-consent-btn" onClick={(e) => {
                  e.stopPropagation();
                  handlePatientSelect(patient.mrNumber);
                  document.getElementById('consent-section')?.scrollIntoView({ behavior: 'smooth' });
                }}>Grant Consent →</button>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Patient Registry Table */}
      <div className="card full-width">
        <h2>📇 Patient Registry</h2>
        <div className="table-responsive">
          <table className="data-table">
            <thead>
              <tr>
                <th>MR Number</th>
                <th>Name</th>
                <th>Phone</th>
                <th>Relationship</th>
                <th>Consent Person</th>
                <th>Consent Phone</th>
                <th>PIN Code</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {patients.length === 0 ? (
                <tr><td colSpan="8">No patients registered</td></tr>
              ) : (
                patients.map(patient => (
                  <tr key={patient.mrNumber}>
                    <td>{patient.mrNumber}</td>
                    <td>{patient.name}</td>
                    <td>{patient.phoneNumber}</td>
                    <td>{patient.relationship}</td>
                    <td>{patient.consentPerson}</td>
                    <td>{patient.consentPersonPhone}</td>
                    <td className="pin-code-cell"><span className="pin-code-badge">{patient.pinCode}</span></td>
                    <td><button className="action-btn" onClick={() => handlePatientSelect(patient.mrNumber)}>Grant Consent</button></td>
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
                <th>Consent ID</th>
                <th>Patient MR</th>
                <th>Patient Name</th>
                <th>Consent Person</th>
                <th>Action</th>
                <th>Verification Method</th>
                <th>Timestamp</th>
              </tr>
            </thead>
            <tbody>
              {consents.length === 0 ? (
                <tr><td colSpan="7">No consents recorded</td></tr>
              ) : (
                consents.map(consent => (
                  <tr key={consent.id}>
                    <td className="consent-id">{consent.consentId}</td>
                    <td>{consent.patientMrNo}</td>
                    <td>{consent.patientName}</td>
                    <td>{consent.consentPersonName}</td>
                    <td><span className={`consent-badge consent-${consent.consentAllow}`}>{consent.consentAllow}</span></td>
                    <td><span className={`verification-badge ${consent.verificationMethod}`}>{consent.verificationMethod === 'fingerprint' ? '🖐️ Fingerprint' : '🔐 PIN'}</span></td>
                    <td className="timestamp">{new Date(consent.verifiedAt).toLocaleString()}</td>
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

export default App;
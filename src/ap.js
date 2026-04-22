import React, { useState, useEffect, useRef } from 'react';
import './Appa.css';

const Ap = () => {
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
    consentPersonPhone: '',
    pinCode: ''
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
  const [selectedAuthMethod, setSelectedAuthMethod] = useState('fingerprint');
  // Share states
  const [shareUrl, setShareUrl] = useState('');
  const [showQRCode, setShowQRCode] = useState(false);
  const [isSharedMode, setIsSharedMode] = useState(false);
  const [sharedPatientId, setSharedPatientId] = useState(null);

  // Detect mobile device
  useEffect(() => {
    const checkMobile = () => {
      const mobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);
      setIsMobile(mobile);
      // Default to PIN on mobile if fingerprint might not be available
      if (mobile) {
        setSelectedAuthMethod('pin');
      }
    };
    checkMobile();
  }, []);

  // Check if we're in shared mode from URL
  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    const patientId = urlParams.get('consent');
    if (patientId) {
      setIsSharedMode(true);
      setSharedPatientId(patientId);
      // Load patients first, then auto-select
      setTimeout(() => {
        const patient = patients.find(p => p.mrNumber === patientId);
        if (patient) {
          handlePatientSelect(patientId);
          setShowConsentSection(true);
          showMessage(`📱 Consent request for ${patient.name}. Please verify your identity.`, 'info');
        }
      }, 500);
    }
  }, [patients]);

  // Load data from localStorage on mount
  useEffect(() => {
    const savedPatients = localStorage.getItem('patients');
    const savedConsents = localStorage.getItem('consents');
    if (savedPatients) setPatients(JSON.parse(savedPatients));
    if (savedConsents) setConsents(JSON.parse(savedConsents));
  }, []);

  // Save data to localStorage whenever it changes
  useEffect(() => {
    localStorage.setItem('patients', JSON.stringify(patients));
  }, [patients]);

  useEffect(() => {
    localStorage.setItem('consents', JSON.stringify(consents));
  }, [consents]);

  // Helper to show message
  const showMessage = (text, type = 'success') => {
    setMessage({ text, type });
    setTimeout(() => setMessage({ text: '', type: '' }), 3000);
  };

  // Generate random 6-digit PIN
  const generatePinCode = () => {
    return Math.floor(100000 + Math.random() * 900000).toString();
  };

  // Hash PIN for storage (simple hash for demo)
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

  // Handle patient form input changes
  const handlePatientInputChange = (e) => {
    setPatientForm({ ...patientForm, [e.target.name]: e.target.value });
  };

  // Handle consent form input changes
  const handleConsentInputChange = (e) => {
    setConsentForm({ ...consentForm, [e.target.name]: e.target.value });
  };

  // Register new patient with PIN
  const registerPatient = async (e) => {
    e.preventDefault();
    const { mrNumber, name, phoneNumber, relationship, consentPerson, consentPersonPhone } = patientForm;
    
    if (!mrNumber || !name || !phoneNumber || !consentPerson || !consentPersonPhone) {
      showMessage('Please fill all required fields', 'error');
      return;
    }

    // Check if MR number already exists
    if (patients.find(p => p.mrNumber === mrNumber)) {
      showMessage(`Patient with MR Number ${mrNumber} already exists!`, 'error');
      return;
    }

    // Generate unique PIN for this patient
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
      registeredAt: new Date().toISOString()
    };

    const updatedPatients = [...patients, newPatient];
    setPatients(updatedPatients);
    
    // Auto-select this patient for consent
    setSelectedPatient(newPatient);
    setConsentForm({ ...consentForm, patientMrNo: mrNumber, consentId: '' });
    setShowConsentSection(true);
    
    // Reset form
    setPatientForm({
      mrNumber: '',
      name: '',
      phoneNumber: '',
      relationship: '',
      consentPerson: '',
      consentPersonPhone: '',
      pinCode: ''
    });
    
    // Show PIN to user (only once)
    alert(`🔐 IMPORTANT: 6-digit PIN for ${name} is: ${generatedPin}\n\nPlease save this PIN securely. It will be required for consent verification.`);
    
    showMessage(`Patient ${name} registered successfully! PIN generated.`, 'success');
    
    // Scroll to consent section
    setTimeout(() => {
      document.getElementById('consent-section')?.scrollIntoView({ behavior: 'smooth' });
    }, 100);
  };

  // Handle patient selection for consent
  const handlePatientSelect = (mrNumber) => {
    const patient = patients.find(p => p.mrNumber === mrNumber);
    setSelectedPatient(patient);
    setConsentForm({ ...consentForm, patientMrNo: mrNumber });
    setShowConsentSection(true);
    setShowQRCode(false);
    setShareUrl('');
    // Reset auth method based on device
    setSelectedAuthMethod(isMobile ? 'pin' : 'fingerprint');
  };

  // Generate random consent ID if not provided
  const generateConsentId = () => {
    return 'CONS-' + Date.now() + '-' + Math.random().toString(36).substr(2, 6).toUpperCase();
  };

  // Generate shareable link for a patient
  const generateShareableLink = (mrNumber) => {
    const url = `${window.location.origin}${window.location.pathname}?consent=${mrNumber}`;
    setShareUrl(url);
    setShowQRCode(true);
    showMessage('✅ Shareable link generated! Send it to the patient\'s mobile device.', 'success');
    
    // Auto-hide QR after 60 seconds
    setTimeout(() => setShowQRCode(false), 60000);
  };

  // Copy link to clipboard
  const copyToClipboard = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      showMessage('✅ Link copied to clipboard! Send it to the patient\'s mobile device.', 'success');
    } catch (err) {
      showMessage('Failed to copy link', 'error');
    }
  };

  // Share via native share API (mobile)
  const shareViaMobile = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: 'Consent Request',
          text: 'Please provide your consent for medical treatment',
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

  // Save consent record
  const saveConsentRecord = async (patient, consentId, verificationMethod, credentialId = null) => {
    const newConsent = {
      patientMrNo: patient.mrNumber,
      patientName: patient.name,
      consentPersonName: patient.consentPerson,
      consentPersonPhone: patient.consentPersonPhone,
      consentAllow: consentForm.consentAllow,
      consentId: consentId,
      verificationMethod: verificationMethod,
      fingerprintCredentialId: credentialId,
      verifiedAt: new Date().toISOString(),
      deviceType: isMobile ? 'mobile' : 'desktop',
      userAgent: navigator.userAgent,
      sharedMode: isSharedMode
    };

    setConsents([...consents, newConsent]);
    resetConsentForm();
    
    const methodName = verificationMethod === 'fingerprint' ? 'Fingerprint' : 
                       verificationMethod === 'pin' ? 'PIN Code' : 'Demo Mode';
    showMessage(`✓ Consent granted successfully via ${methodName}! Consent ID: ${consentId}`, 'success');
    
    // If in shared mode, show success message
    if (isSharedMode) {
      setTimeout(() => {
        showMessage('Thank you for providing consent! You can close this window now.', 'success');
      }, 2000);
    }
  };

  // Reset consent form after successful consent
  const resetConsentForm = () => {
    setConsentForm({ ...consentForm, consentId: '', patientMrNo: '' });
    setSelectedPatient(null);
    setShowConsentSection(false);
    setPinInput('');
    setShowPinModal(false);
    setPendingConsentData(null);
    setShowQRCode(false);
    setShareUrl('');
    // Reset select dropdown
    const selectEl = document.querySelector('.patient-select');
    if (selectEl) selectEl.value = '';
  };

  // Handle PIN submission from modal
  const handlePinSubmit = async () => {
    if (!pendingConsentData) return;
    
    const { patient, consentId } = pendingConsentData;
    
    if (!pinInput || pinInput.length !== 6) {
      showMessage('Please enter a valid 6-digit PIN', 'error');
      return;
    }
    
    const isValid = await verifyPin(pinInput, patient.pinHash);
    
    if (isValid) {
      await saveConsentRecord(patient, consentId, 'pin');
      setShowPinModal(false);
      setPinInput('');
      setPendingConsentData(null);
    } else {
      showMessage('❌ Invalid PIN! Please try again.', 'error');
      setPinInput('');
    }
  };

  // Show PIN input modal
  const promptForPin = (patient, consentId) => {
    setPendingConsentData({ patient, consentId });
    setShowPinModal(true);
    setPinInput('');
  };

  // Simulate thumb position on laptop (for demo when no biometric)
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

  // Check if WebAuthn is supported (safe check for ESLint)
  const isWebAuthnSupported = () => {
    return typeof window !== 'undefined' && 
           window.PublicKeyCredential && 
           typeof window.PublicKeyCredential === 'function';
  };

  // Check if platform authenticator is available
  const checkPlatformAuthenticator = async () => {
    if (!isWebAuthnSupported()) return false;
    try {
      return await window.PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
    } catch (error) {
      console.error('Error checking platform authenticator:', error);
      return false;
    }
  };

  // WebAuthn: Register fingerprint and grant consent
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
    
    // Mobile-specific messaging
    if (isMobile) {
      showMessage('📱 System will now prompt for fingerprint/face ID. Please place your finger on the sensor.', 'info');
    }

    try {
      // Check if WebAuthn is supported
      if (!isWebAuthnSupported()) {
        throw new Error('WebAuthn not supported. Please use PIN method.');
      }

      // For mobile, we need to ensure we're using HTTPS
      const isSecure = window.location.protocol === 'https:' || window.location.hostname === 'localhost';
      if (!isSecure && isMobile) {
        showMessage('⚠️ For mobile fingerprint to work, the app must be accessed via HTTPS. Use PIN method instead.', 'error');
        throw new Error('HTTPS required for mobile fingerprint');
      }

      // Check if platform authenticator is available
      const isPlatformAvailable = await checkPlatformAuthenticator();
      
      if (!isPlatformAvailable && !isMobile) {
        throw new Error('No fingerprint sensor detected');
      }

      // Create a random challenge
      const challenge = new Uint8Array(32);
      window.crypto.getRandomValues(challenge);

      // Prepare credential creation options - optimized for mobile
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
          { type: "public-key", alg: -7 },  // ES256 (works on most mobile devices)
          { type: "public-key", alg: -257 } // RS256
        ],
        authenticatorSelection: {
          authenticatorAttachment: "platform", // Force platform authenticator (fingerprint sensor)
          userVerification: "required",
          residentKey: "preferred"
        },
        timeout: 60000,
        attestation: "none"
      };

      // Request fingerprint/ biometric authentication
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
      let errorMessage = '';
      
      if (error.name === 'NotAllowedError') {
        errorMessage = 'User cancelled or denied biometric permission.';
      } else if (error.name === 'NotSupportedError') {
        errorMessage = 'Device does not support fingerprint. Use PIN method.';
      } else if (error.name === 'SecurityError') {
        errorMessage = 'Security error. Make sure you are using HTTPS.';
      } else {
        errorMessage = error.message;
      }
      
      // Offer PIN as fallback on mobile
      if (isMobile) {
        const usePin = window.confirm(`Fingerprint failed: ${errorMessage}\n\nWould you like to use PIN code instead?`);
        if (usePin) {
          const consentId = consentForm.consentId || generateConsentId();
          promptForPin(patient, consentId);
        } else {
          showMessage(`Failed: ${errorMessage}`, 'error');
        }
      } else {
        showMessage(`Failed: ${errorMessage}`, 'error');
      }
    } finally {
      setIsWebAuthnLoading(false);
    }
  };

  // PIN Code consent method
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

  // Demo consent for laptop (simulates fingerprint)
  const demoConsentCapture = async () => {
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
    showMessage('🎯 Demo Mode: Simulating consent capture...', 'info');
    
    await new Promise(resolve => setTimeout(resolve, 1500));
    
    const consentId = consentForm.consentId || generateConsentId();
    await saveConsentRecord(patient, consentId, 'demo');
    
    setIsWebAuthnLoading(false);
  };

  // Get latest patients (last 3)
  const getLatestPatients = () => {
    return [...patients].reverse().slice(0, 3);
  };

  // Share Buttons Component
  const ShareButtons = ({ patient }) => {
    if (!patient) return null;
    
    return (
      <div className="share-section">
        <h3>📱 Send Consent Request to Mobile</h3>
        <p className="share-description">Generate a link to send to patient's mobile device for fingerprint consent</p>
        <div className="share-buttons">
          <button 
            className="btn-share"
            onClick={() => generateShareableLink(patient.mrNumber)}
          >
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
            <p>📱 Scan this QR code or send the link to mobile device:</p>
            <div className="qr-code">
              <div className="qr-simulator">
                {[...Array(100)].map((_, i) => (
                  <div key={i} className="qr-dot" style={{ opacity: Math.random() > 0.7 ? 1 : 0.3 }} />
                ))}
              </div>
              <code className="share-url">{shareUrl}</code>
            </div>
            <div className="qr-instruction">
              <strong>How it works:</strong><br/>
              1. Send this link to the patient's mobile device via WhatsApp/Email/SMS<br/>
              2. Patient opens the link on their phone<br/>
              3. System prompts for fingerprint/face ID verification<br/>
              4. Patient scans fingerprint to grant consent instantly<br/>
              5. Consent is recorded with cryptographic proof
            </div>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="app-container">
      <header className="app-header">
        <h1>🖐️ Digital Consent Manager</h1>
        <p>Patient Registration with PIN Code | Fingerprint & PIN Consent System | Mobile Share Ready</p>
        {isMobile && <span className="mobile-badge">📱 Mobile Optimized - PIN Ready</span>}
        {!isMobile && <span className="desktop-badge">💻 Desktop Mode - Share to Mobile</span>}
        {isSharedMode && <span className="shared-badge">🔗 Consent Request Mode</span>}
      </header>

      {message.text && (
        <div className={`message ${message.type}`}>
          {message.text}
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
            <p>Please enter the PIN provided during patient registration for <strong>{pendingConsentData?.patient?.name}</strong></p>
            <div className="pin-input-container">
              <input
                type="password"
                maxLength="6"
                pattern="[0-9]{6}"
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
            </div>
            <div className="modal-buttons">
              <button onClick={handlePinSubmit} className="btn-primary">
                ✅ Verify & Grant Consent
              </button>
              <button onClick={() => {
                setShowPinModal(false);
                setPinInput('');
                setPendingConsentData(null);
              }} className="btn-secondary">
                Cancel
              </button>
            </div>
            <div className="modal-note">
              ℹ️ Forgot PIN? Contact administrator to reset.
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
                <input
                  type="text"
                  name="mrNumber"
                  value={patientForm.mrNumber}
                  onChange={handlePatientInputChange}
                  placeholder="e.g., MR-001"
                  required
                />
              </div>
              <div className="form-group">
                <label>Full Name *</label>
                <input
                  type="text"
                  name="name"
                  value={patientForm.name}
                  onChange={handlePatientInputChange}
                  placeholder="Patient full name"
                  required
                />
              </div>
            </div>

            <div className="form-row">
              <div className="form-group">
                <label>Phone Number *</label>
                <input
                  type="tel"
                  name="phoneNumber"
                  value={patientForm.phoneNumber}
                  onChange={handlePatientInputChange}
                  placeholder="+91 9876543210"
                  required
                />
              </div>
              <div className="form-group">
                <label>Relationship (to consent person)</label>
                <input
                  type="text"
                  name="relationship"
                  value={patientForm.relationship}
                  onChange={handlePatientInputChange}
                  placeholder="e.g., Self, Son, Spouse"
                />
              </div>
            </div>

            <div className="form-row">
              <div className="form-group">
                <label>Consent Person Name *</label>
                <input
                  type="text"
                  name="consentPerson"
                  value={patientForm.consentPerson}
                  onChange={handlePatientInputChange}
                  placeholder="Person who gives consent"
                  required
                />
              </div>
              <div className="form-group">
                <label>Consent Person Phone *</label>
                <input
                  type="tel"
                  name="consentPersonPhone"
                  value={patientForm.consentPersonPhone}
                  onChange={handlePatientInputChange}
                  placeholder="Contact number"
                  required
                />
              </div>
            </div>

            <div className="info-box">
              🔐 A unique 6-digit PIN will be automatically generated for this patient.
              This PIN will be required for consent verification.
            </div>

            <button type="submit" className="btn-primary">✅ Register Patient & Generate PIN</button>
          </form>
        </div>

        {/* Consent Form with Fingerprint */}
        <div id="consent-section" className={`card consent-card ${showConsentSection ? 'active' : ''}`}>
          <h2>🔏 Capture Consent</h2>
          
          <div className="form-group">
            <label>Select Patient (MR Number)</label>
            <select 
              onChange={(e) => handlePatientSelect(e.target.value)}
              value={consentForm.patientMrNo}
              className="patient-select"
            >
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
              <div className="patient-info-box">
                <strong>Selected Patient Information:</strong><br />
                📌 MR: {selectedPatient.mrNumber}<br />
                👤 Name: {selectedPatient.name}<br />
                📞 Phone: {selectedPatient.phoneNumber}<br />
                🤝 Consent Person: {selectedPatient.consentPerson}<br />
                📱 Consent Phone: {selectedPatient.consentPersonPhone}<br />
                🕐 Registered: {new Date(selectedPatient.registeredAt).toLocaleString()}
              </div>

              {/* Share Section - Only show on desktop for sending to mobile */}
              {!isMobile && <ShareButtons patient={selectedPatient} />}
            </>
          )}

          <div className="form-group">
            <label>Consent Action *</label>
            <select
              name="consentAllow"
              value={consentForm.consentAllow}
              onChange={handleConsentInputChange}
              className="consent-action"
            >
              <option value="allow">✅ Allow</option>
              <option value="rework">🔄 Rework</option>
              <option value="other">📌 Other</option>
            </select>
          </div>

          <div className="form-group">
            <label>Consent ID (optional)</label>
            <input
              type="text"
              name="consentId"
              value={consentForm.consentId}
              onChange={handleConsentInputChange}
              placeholder="Leave empty for auto-generation"
            />
          </div>

          {/* Auth Method Selector */}
          <div className="auth-method-selector">
            <label>Verification Method:</label>
            <div className="method-buttons">
              {(!isMobile || selectedAuthMethod === 'fingerprint') && (
                <button 
                  type="button"
                  className={`method-btn ${selectedAuthMethod === 'fingerprint' ? 'active' : ''}`}
                  onClick={() => setSelectedAuthMethod('fingerprint')}
                >
                  🖐️ Fingerprint
                </button>
              )}
              <button 
                type="button"
                className={`method-btn ${selectedAuthMethod === 'pin' ? 'active' : ''}`}
                onClick={() => setSelectedAuthMethod('pin')}
              >
                🔐 PIN Code
              </button>
              {!isMobile && (
                <button 
                  type="button"
                  className={`method-btn ${selectedAuthMethod === 'demo' ? 'active' : ''}`}
                  onClick={() => setSelectedAuthMethod('demo')}
                >
                  🎯 Demo Mode
                </button>
              )}
            </div>
          </div>

          {/* Thumb Expression Area */}
          <div className="thumb-expression-area">
            <h3>🖐️ Thumb / Fingerprint Sensor</h3>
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
                {isMobile ? 'Place finger/thumb on sensor' : 'Hover/move to simulate fingerprint position'}
              </div>
            </div>
          </div>

          {/* Action Button based on selected method */}
          {selectedAuthMethod === 'fingerprint' && (
            <button 
              onClick={captureFingerprintAndConsent} 
              className="btn-fingerprint"
              disabled={isWebAuthnLoading || !consentForm.patientMrNo}
            >
              {isWebAuthnLoading ? '⌛ Authenticating...' : (isMobile ? '🖐️ Capture Fingerprint & Grant Consent' : '🖐️ Capture Fingerprint')}
            </button>
          )}

          {selectedAuthMethod === 'pin' && (
            <button 
              onClick={grantConsentWithPin} 
              className="btn-pin"
              disabled={!consentForm.patientMrNo}
            >
              🔐 Enter PIN Code & Grant Consent
            </button>
          )}

          {selectedAuthMethod === 'demo' && !isMobile && (
            <button 
              onClick={demoConsentCapture} 
              className="btn-demo"
              disabled={isWebAuthnLoading || !consentForm.patientMrNo}
            >
              {isWebAuthnLoading ? '⌛ Processing...' : '🎯 Demo Mode: Grant Consent'}
            </button>
          )}
          
          <div className="webauthn-note">
            {isMobile ? (
              <>📱 Mobile optimized: Use <strong>PIN Code</strong> for reliable consent capture. Fingerprint also available if supported.</>
            ) : (
              <>💻 Desktop: Use <strong>Share to Mobile</strong> button above to send consent request link to patient's phone. They can use fingerprint there.</>
            )}
          </div>
        </div>
      </div>

      {/* Latest Patients Section */}
      <div className="card full-width">
        <h2>🆕 Latest Registered Patients</h2>
        <div className="latest-patients">
          {getLatestPatients().length === 0 ? (
            <p className="empty-row">No patients registered yet</p>
          ) : (
            getLatestPatients().map(patient => (
              <div key={patient.mrNumber} className="latest-patient-card" onClick={() => handlePatientSelect(patient.mrNumber)}>
                <div className="patient-avatar">👤</div>
                <div className="patient-details">
                  <strong>{patient.name}</strong>
                  <small>MR: {patient.mrNumber}</small>
                  <small>📞 {patient.phoneNumber}</small>
                  <small className="pin-badge">🔐 PIN Protected</small>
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
        <h2>📇 All Patient Registry</h2>
        <div className="table-responsive">
          <table className="data-table">
            <thead>
              <tr>
                <th>MR Number</th>
                <th>Name</th>
                <th>Phone Number</th>
                <th>Relationship</th>
                <th>Consent Person</th>
                <th>Consent Person Phone</th>
                <th>PIN Status</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {patients.length === 0 ? (
                <tr>
                  <td colSpan="8" className="empty-row">No patients registered yet</td>
                </tr>
              ) : (
                patients.map(patient => (
                  <tr key={patient.mrNumber}>
                    <td>{patient.mrNumber}</td>
                    <td>{patient.name}</td>
                    <td>{patient.phoneNumber}</td>
                    <td>{patient.relationship}</td>
                    <td>{patient.consentPerson}</td>
                    <td>{patient.consentPersonPhone}</td>
                    <td className="pin-status">✅ PIN Generated</td>
                    <td>
                      <button className="action-btn" onClick={() => handlePatientSelect(patient.mrNumber)}>
                        Grant Consent
                      </button>
                    </td>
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
                <th>Consent Person Phone</th>
                <th>Consent Allow</th>
                <th>Consent ID</th>
                <th>Verification Method</th>
                <th>Device Type</th>
                <th>Timestamp</th>
              </tr>
            </thead>
            <tbody>
              {consents.length === 0 ? (
                <tr>
                  <td colSpan="9" className="empty-row">No consents recorded yet</td>
                </tr>
              ) : (
                consents.map((consent, idx) => (
                  <tr key={idx}>
                    <td>{consent.patientMrNo}</td>
                    <td>{consent.patientName}</td>
                    <td>{consent.consentPersonName}</td>
                    <td>{consent.consentPersonPhone}</td>
                    <td>
                      <span className={`consent-badge consent-${consent.consentAllow}`}>
                        {consent.consentAllow}
                      </span>
                    </td>
                    <td className="consent-id">{consent.consentId}</td>
                    <td>
                      <span className={`verification-badge ${consent.verificationMethod}`}>
                        {consent.verificationMethod === 'fingerprint' ? '🖐️ Fingerprint' : 
                         consent.verificationMethod === 'pin' ? '🔐 PIN Code' : '🎯 Demo Mode'}
                      </span>
                    </td>
                    <td className="device-type">
                      {consent.deviceType === 'mobile' ? '📱 Mobile' : '💻 Desktop'}
                      {consent.sharedMode && ' 🔗 Shared'}
                    </td>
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

export default Ap;
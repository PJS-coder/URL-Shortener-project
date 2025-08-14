import React, { useState, useEffect } from 'react';
import axios from 'axios';
import './App.css';

const API_BASE = 'http://localhost:5000/api';

const App = () => {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(localStorage.getItem('token'));
  const [activeTab, setActiveTab] = useState('shorten');
  
  // Auth states
  const [authMode, setAuthMode] = useState('login');
  const [formData, setFormData] = useState({
    userName: '',
    email: '',
    password: '',
    confirmPassword: '',
  });
  
  // URL shortener states
  const [urlData, setUrlData] = useState({
    originalUrl: '',
    customCode: '',
    expiresIn: '',
    title: '',
  });
  const [shortenedUrl, setShortenedUrl] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  
  // User URLs
  const [userUrls, setUserUrls] = useState([]);
  
  // Stats
  const [statsCode, setStatsCode] = useState('');
  const [urlStats, setUrlStats] = useState(null);

  useEffect(() => {
    if (token) {
      axios.defaults.headers.common['Authorization'] = `Bearer ${token}`;
      fetchUserUrls();
    }
  }, [token]);

  const handleInputChange = (e, formType) => {
    const { name, value } = e.target;
    if (formType === 'auth') {
      setFormData(prev => ({ ...prev, [name]: value }));
    } else {
      setUrlData(prev => ({ ...prev, [name]: value }));
    }
  };

  const handleAuth = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    
    if (authMode === 'register' && formData.password !== formData.confirmPassword) {
      setError('Passwords do not match');
      setLoading(false);
      return;
    }
    
    try {
      const endpoint = authMode === 'login' ? '/auth/login' : '/auth/register';
      const payload = authMode === 'login' 
        ? { email: formData.email, password: formData.password }
        : formData;
        
      const response = await axios.post(`${API_BASE}${endpoint}`, payload);
      
      setToken(response.data.token);
      setUser(response.data.user);
      localStorage.setItem('token', response.data.token);
      axios.defaults.headers.common['Authorization'] = `Bearer ${response.data.token}`;
      
      setFormData({
        userName: '',
        email: '',
        password: '',
        confirmPassword: '',
      });
      fetchUserUrls();
    } catch (err) {
      setError(err.response?.data?.error || 'Authentication failed');
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = () => {
    setToken(null);
    setUser(null);
    localStorage.removeItem('token');
    delete axios.defaults.headers.common['Authorization'];
    setUserUrls([]);
    setActiveTab('shorten');
    setFormData({
      userName: '',
      email: '',
      password: '',
      confirmPassword: '',
    });
  };

  const handleShortenUrl = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    setShortenedUrl(null);
    
    try {
      const payload = {
        originalUrl: urlData.originalUrl,
        customCode: urlData.customCode || undefined,
        expiresIn: urlData.expiresIn || undefined,
        title: urlData.title || undefined,
      };
      
      const response = await axios.post(`${API_BASE}/shorten`, payload);
      
      setShortenedUrl(response.data);
      setUrlData({
        originalUrl: '',
        customCode: '',
        expiresIn: '',
        title: '',
      });
      
      fetchUserUrls();
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to shorten URL');
    } finally {
      setLoading(false);
    }
  };

  const fetchUserUrls = async () => {
    try {
      const response = await axios.get(`${API_BASE}/my-urls`);
      setUserUrls(response.data);
    } catch (err) {
      console.error('Failed to fetch user URLs:', err);
    }
  };

  const handleGetStats = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    setUrlStats(null);
    
    try {
      const response = await axios.get(`${API_BASE}/stats/${statsCode}`);
      setUrlStats(response.data);
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to get stats');
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteUrl = async (shortCode) => {
    if (!window.confirm('Are you sure you want to delete this URL?')) return;
    
    try {
      await axios.delete(`${API_BASE}/urls/${shortCode}`);
      fetchUserUrls();
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to delete URL');
    }
  };

  const copyToClipboard = (text) => {
    navigator.clipboard.writeText(text).then(() => {
      // Show success feedback
      const button = event.target;
      const originalText = button.textContent;
      button.textContent = 'Copied!';
      button.classList.add('copied');
      setTimeout(() => {
        button.textContent = originalText;
        button.classList.remove('copied');
      }, 2000);
    });
  };

  const downloadQR = (qrCode, shortCode) => {
    const link = document.createElement('a');
    link.download = `qr-${shortCode}.png`;
    link.href = qrCode;
    link.click();
  };

  return (
    <div className="app">
      <header className="header">
        <div className="header-content">
          <div className="logo">
            <div className="logo-icon">🔗</div>
            <div className="logo-text">
              <h1>Persevex</h1>
              <span>Professional URL Shortner</span>
            </div>
          </div>
          {user && (
            <div className="user-section">
              <div className="user-info">
                <div className="user-avatar">
                  {user.userName ? user.userName[0].toUpperCase() : user.email[0].toUpperCase()}
                </div>
                <div className="user-details">
                </div>
              </div>
              <button onClick={handleLogout} className="btn-logout">
                <span>Logout</span>
              </button>
            </div>
          )}
        </div>
      </header>

      <div className="container">
        {!user ? (
          <div className="auth-container">
            <div className="auth-card">
              <div className="auth-header">
                <h2>{authMode === 'login' ? 'Welcome Back' : 'Create Account'}</h2>
                <p>{authMode === 'login' ? 'Sign in to your account' : 'Join LinkForge today'}</p>
              </div>
              
              <div className="auth-tabs">
                <button 
                  className={`auth-tab ${authMode === 'login' ? 'active' : ''}`}
                  onClick={() => setAuthMode('login')}
                >
                  Sign In
                </button>
                <button 
                  className={`auth-tab ${authMode === 'register' ? 'active' : ''}`}
                  onClick={() => setAuthMode('register')}
                >
                  Sign Up
                </button>
              </div>
              
              {error && <div className="error-message">{error}</div>}
              
              <form onSubmit={handleAuth} className="auth-form">
                {authMode === 'register' && (
                  <>
                      <div className="form-group">
                        <label>User Name</label>
                        <input
                          type="text"
                          name="userName"
                          value={formData.userName}
                          onChange={(e) => handleInputChange(e, 'auth')}
                          required
                        />
                      </div>
                  </>
                )}
                
                <div className="form-group">
                  <label>Email Address</label>
                  <input
                    type="email"
                    name="email"
                    value={formData.email}
                    onChange={(e) => handleInputChange(e, 'auth')}
                    required
                  />
                </div>
                
                <div className="form-group">
                  <label>Password</label>
                  <input
                    type="password"
                    name="password"
                    value={formData.password}
                    onChange={(e) => handleInputChange(e, 'auth')}
                    required
                    minLength="6"
                  />
                </div>
                
                {authMode === 'register' && (
                  <div className="form-group">
                    <label>Confirm Password</label>
                    <input
                      type="password"
                      name="confirmPassword"
                      value={formData.confirmPassword}
                      onChange={(e) => handleInputChange(e, 'auth')}
                      required
                      minLength="6"
                    />
                  </div>
                )}
                
                <button type="submit" disabled={loading} className="btn-primary btn-auth">
                  {loading ? (
                    <span className="loading-spinner"></span>
                  ) : (
                    authMode === 'login' ? 'Sign In' : 'Create Account'
                  )}
                </button>
              </form>
            </div>
          </div>
        ) : (
          <>
            <div className="main-navigation">
              <nav className="nav-tabs">
                <button 
                  className={`nav-tab ${activeTab === 'shorten' ? 'active' : ''}`}
                  onClick={() => setActiveTab('shorten')}
                >
                  <span className="nav-icon">🔗</span>
                  Create Link
                </button>
                <button 
                  className={`nav-tab ${activeTab === 'my-urls' ? 'active' : ''}`}
                  onClick={() => setActiveTab('my-urls')}
                >
                  <span className="nav-icon">📊</span>
                  My Links
                </button>
                <button 
                  className={`nav-tab ${activeTab === 'analytics' ? 'active' : ''}`}
                  onClick={() => setActiveTab('analytics')}
                >
                  <span className="nav-icon">📈</span>
                  Analytics
                </button>
              </nav>
            </div>

            {error && <div className="error-message">{error}</div>}

            {activeTab === 'shorten' && (
              <div className="content-section">
                <div className="section-header">
                  <h2>Create Short Link</h2>
                  <p>Transform your long URLs into powerful, trackable short links</p>
                </div>
                
                <div className="shorten-card">
                  <form onSubmit={handleShortenUrl} className="shorten-form">
                    <div className="form-group primary">
                      <label>
                        <span className="label-text">URL to Shorten</span>
                        <span className="label-required">*</span>
                      </label>
                      <div className="input-with-icon">
                        <span className="input-icon">🌐</span>
                        <input
                          type="url"
                          name="originalUrl"
                          placeholder="https://www.example.com/your-long-url"
                          value={urlData.originalUrl}
                          onChange={(e) => handleInputChange(e, 'url')}
                          required
                        />
                      </div>
                    </div>
                    
                    <div className="advanced-section">
                      <div className="section-title">
                        <h3>Advanced Options</h3>
                        <span>Customize your short link</span>
                      </div>
                      
                      <div className="form-row">
                        <div className="form-group">
                          <label>Custom Back-half</label>
                          <div className="input-with-prefix">
                            <span className="input-prefix">persevex.io/</span>
                            <input
                              type="text"
                              name="customCode"
                              placeholder="my-custom-link"
                              value={urlData.customCode}
                              onChange={(e) => handleInputChange(e, 'url')}
                            />
                          </div>
                        </div>
                        
                        <div className="form-group">
                          <label>Expiration</label>
                          <select
                            name="expiresIn"
                            value={urlData.expiresIn}
                            onChange={(e) => handleInputChange(e, 'url')}
                          >
                            <option value="">Never expires</option>
                            <option value="1">1 day</option>
                            <option value="7">1 week</option>
                            <option value="30">1 month</option>
                            <option value="90">3 months</option>
                            <option value="180">6 months</option>
                            <option value="365">1 year</option>
                          </select>
                        </div>
                      </div>
                      
                      <div className="form-group">
                        <label>Title (Optional)</label>
                        <input
                          type="text"
                          name="title"
                          placeholder="Give your link a memorable title"
                          value={urlData.title}
                          onChange={(e) => handleInputChange(e, 'url')}
                        />
                      </div>
                      
                    </div>
                    
                    <button type="submit" disabled={loading} className="btn-primary btn-create">
                      {loading ? (
                        <span className="loading-spinner"></span>
                      ) : (
                        <>
                          <span className="btn-icon">✨</span>
                          Create Short Link
                        </>
                      )}
                    </button>
                  </form>

                  {shortenedUrl && (
                    <div className="result-card">
                      <div className="result-header">
                        <div className="success-icon">✅</div>
                        <div>
                          <h3>Link Created Successfully!</h3>
                          <p>Your short link is ready to use</p>
                        </div>
                      </div>
                      
                      <div className="result-content">
                        <div className="result-main">
                          <div className="url-display">
                            <label>Short URL</label>
                            <div className="url-box">
                              <span className="short-url">{shortenedUrl.shortUrl}</span>
                              <button 
                                onClick={() => copyToClipboard(shortenedUrl.shortUrl)}
                                className="btn-copy"
                              >
                                📋 Copy
                              </button>
                            </div>
                          </div>
                          
                          <div className="url-details">
                            <div className="detail-item">
                              <span className="detail-label">Original URL:</span>
                              <span className="detail-value">{shortenedUrl.originalUrl}</span>
                            </div>
                            {shortenedUrl.expiresAt && (
                              <div className="detail-item">
                                <span className="detail-label">Expires:</span>
                                <span className="detail-value">{new Date(shortenedUrl.expiresAt).toLocaleDateString()}</span>
                              </div>
                            )}
                          </div>
                        </div>
                        
                        <div className="result-qr">
                          <div className="qr-section">
                            <h4>QR Code</h4>
                            <div className="qr-container">
                              <img src={shortenedUrl.qrCode} alt="QR Code" />
                              <button 
                                onClick={() => downloadQR(shortenedUrl.qrCode, shortenedUrl.shortCode)}
                                className="btn-secondary"
                              >
                                📥 Download
                              </button>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}

            {activeTab === 'my-urls' && (
              <div className="content-section">
                <div className="section-header">
                  <h2>My Links</h2>
                  <p>Manage and track all your shortened URLs</p>
                </div>
                
                {userUrls.length === 0 ? (
                  <div className="empty-state">
                    <div className="empty-icon">🔗</div>
                    <h3>No links created yet</h3>
                    <p>Create your first short link to get started</p>
                    <button 
                      onClick={() => setActiveTab('shorten')} 
                      className="btn-primary"
                    >
                      Create Link
                    </button>
                  </div>
                ) : (
                  <div className="urls-grid">
                    {userUrls.map((url) => (
                      <div key={url.shortCode} className="url-card">
                        <div className="card-header">
                          <div className="card-title">
                            <h4>{url.title || url.shortCode}</h4>
                            <span className="card-code">{url.shortCode}</span>
                          </div>
                          <div className="card-actions">
                            <button 
                              onClick={() => copyToClipboard(url.shortUrl)}
                              className="btn-icon-small"
                              title="Copy Link"
                            >
                              📋
                            </button>
                            <button 
                              onClick={() => handleDeleteUrl(url.shortCode)}
                              className="btn-icon-small btn-danger"
                              title="Delete Link"
                            >
                              🗑️
                            </button>
                          </div>
                        </div>
                        
                        <div className="card-content">
                          <div className="url-info">
                            <div className="info-item">
                              <span className="info-label">Original URL:</span>
                              <span className="info-value">{url.originalUrl}</span>
                            </div>
                            <div className="info-item">
                              <span className="info-label">Short URL:</span>
                              <span className="info-value short-link">{url.shortUrl}</span>
                            </div>
                          </div>
                          
                          <div className="card-stats">
                            <div className="stat-item">
                              <div className="stat-number">{url.clicks}</div>
                              <div className="stat-label">Clicks</div>
                            </div>
                            <div className="stat-item">
                              <div className="stat-number">{new Date(url.createdAt).toLocaleDateString()}</div>
                              <div className="stat-label">Created</div>
                            </div>
                            {url.expiresAt && (
                              <div className="stat-item">
                                <div className="stat-number">{new Date(url.expiresAt).toLocaleDateString()}</div>
                                <div className="stat-label">Expires</div>
                              </div>
                            )}
                          </div>
                        </div>
                        
                        <div className="card-footer">
                          <div className="qr-mini">
                            <img src={url.qrCode} alt="QR Code" />
                            <button 
                              onClick={() => downloadQR(url.qrCode, url.shortCode)}
                              className="btn-qr"
                            >
                              Download QR
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {activeTab === 'analytics' && (
              <div className="content-section">
                <div className="section-header">
                  <h2>Analytics</h2>
                  <p>View detailed statistics for any short link</p>
                </div>
                
                <div className="analytics-card">
                  <form onSubmit={handleGetStats} className="stats-form">
                    <div className="form-group">
                      <label>Enter Short Code</label>
                      <div className="input-with-button">
                        <input
                          type="text"
                          placeholder="Enter short code (e.g., abc123)"
                          value={statsCode}
                          onChange={(e) => setStatsCode(e.target.value)}
                          required
                        />
                        <button type="submit" disabled={loading} className="btn-primary">
                          {loading ? <span className="loading-spinner"></span> : 'Get Stats'}
                        </button>
                      </div>
                    </div>
                  </form>

                  {urlStats && (
                    <div className="stats-result">
                      <div className="stats-header">
                        <h3>Analytics for: {urlStats.shortCode}</h3>
                        <span className="stats-url">{urlStats.originalUrl}</span>
                      </div>
                      
                      <div className="stats-grid">
                        <div className="stats-card primary">
                          <div className="stats-icon">👆</div>
                          <div className="stats-info">
                            <div className="stats-number">{urlStats.clicks}</div>
                            <div className="stats-label">Total Clicks</div>
                          </div>
                        </div>
                        
                        <div className="stats-card">
                          <div className="stats-icon">📅</div>
                          <div className="stats-info">
                            <div className="stats-number">{new Date(urlStats.createdAt).toLocaleDateString()}</div>
                            <div className="stats-label">Created Date</div>
                          </div>
                        </div>
                        
                        {urlStats.expiresAt && (
                          <div className="stats-card">
                            <div className="stats-icon">⏰</div>
                            <div className="stats-info">
                              <div className="stats-number">{new Date(urlStats.expiresAt).toLocaleDateString()}</div>
                              <div className="stats-label">Expires</div>
                            </div>
                          </div>
                        )}
                        
                        {urlStats.owner && (
                          <div className="stats-card">
                            <div className="stats-icon">👤</div>
                            <div className="stats-info">
                              <div className="stats-number">{urlStats.owner}</div>
                              <div className="stats-label">Owner</div>
                            </div>
                          </div>
                        )}
                      </div>
                      
                      <div className="qr-analytics">
                        <div className="qr-display">
                          <h4>QR Code</h4>
                          <div className="qr-container">
                            <img src={urlStats.qrCode} alt="QR Code" />
                            <button 
                              onClick={() => downloadQR(urlStats.qrCode, urlStats.shortCode)}
                              className="btn-secondary"
                            >
                              📥 Download QR Code
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};

export default App;
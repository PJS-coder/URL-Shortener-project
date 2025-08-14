// Import dependencies (top of file)
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const { nanoid } = require('nanoid');
const QRCode = require('qrcode');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
require('dotenv').config();

// URL Schema
const urlSchema = new mongoose.Schema({
  originalUrl: { type: String, required: true },
  shortCode: { type: String, required: true, unique: true },
  title: { type: String, default: '' },
  description: { type: String, default: '' },
  tags: { type: String, default: '' },
  clicks: { type: Number, default: 0 },
  createdAt: { type: Date, default: Date.now },
  expiresAt: { type: Date, default: null },
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  qrCode: { type: String } // Base64 encoded QR code
});


const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
app.use(cors());
app.use(express.json());

// MongoDB Connection
mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/urlshortener', {
  useNewUrlParser: true,
  useUnifiedTopology: true,
});

// User Schema (for authentication)
const userSchema = new mongoose.Schema({
  email: { type: String, required: true, unique: true },
  password: { type: String, required: true },
  firstName: { type: String, required: true },
  lastName: { type: String, required: true },
  company: { type: String, default: '' },
  phone: { type: String, default: '' },
  createdAt: { type: Date, default: Date.now }
});

userSchema.pre('save', async function(next) {
  if (!this.isModified('password')) return next();
  this.password = await bcrypt.hash(this.password, 12);
  next();
});

const User = mongoose.model('User', userSchema);

const Url = mongoose.model('Url', urlSchema);

// Auth middleware
const authenticateToken = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    req.user = null;
    return next();
  }

  jwt.verify(token, process.env.JWT_SECRET || 'your-secret-key', (err, user) => {
    if (err) {
      req.user = null;
    } else {
      req.user = user;
    }
    next();
  });
};

// Helper function to validate URL
const isValidUrl = (string) => {
  try {
    new URL(string);
    return true;
  } catch (_) {
    return false;
  }
};

// Routes

// User Registration
app.post('/api/auth/register', async (req, res) => {
  try {
    const { email, password, firstName, lastName, company, phone } = req.body;

    if (!email || !password || !firstName || !lastName) {
      return res.status(400).json({ error: 'Email, password, first name, and last name are required' });
    }

    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return res.status(400).json({ error: 'User already exists' });
    }

    const user = new User({ 
      email, 
      password, 
      firstName, 
      lastName, 
      company: company || '', 
      phone: phone || '' 
    });
    await user.save();

    const token = jwt.sign({ userId: user._id }, process.env.JWT_SECRET || 'your-secret-key');
    res.status(201).json({ 
      token, 
      user: { 
        id: user._id, 
        email: user.email, 
        firstName: user.firstName, 
        lastName: user.lastName,
        company: user.company,
        phone: user.phone
      } 
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// User Login
app.post('/api/auth/login', async (req, res) => {
  try {
    const { email, password } = req.body;

    const user = await User.findOne({ email });
    if (!user || !(await bcrypt.compare(password, user.password))) {
      return res.status(400).json({ error: 'Invalid credentials' });
    }

    const token = jwt.sign({ userId: user._id }, process.env.JWT_SECRET || 'your-secret-key');
    res.json({ 
      token, 
      user: { 
        id: user._id, 
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        company: user.company,
        phone: user.phone
      } 
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Shorten URL
app.post('/api/shorten', authenticateToken, async (req, res) => {
  try {
    // Require authentication for URL shortening
    if (!req.user) {
      return res.status(401).json({ error: 'Authentication required to shorten URLs' });
    }

    const { originalUrl, customCode, expiresIn, title, description, tags } = req.body;

    if (!originalUrl) {
      return res.status(400).json({ error: 'Original URL is required' });
    }

    if (!isValidUrl(originalUrl)) {
      return res.status(400).json({ error: 'Invalid URL format' });
    }

    let shortCode = customCode;
    
    if (customCode) {
      // Check if custom code already exists
      const existingUrl = await Url.findOne({ shortCode: customCode });
      if (existingUrl) {
        return res.status(400).json({ error: 'Custom code already exists' });
      }
    } else {
      // Generate unique short code
      do {
        shortCode = nanoid(8);
      } while (await Url.findOne({ shortCode }));
    }

    // Calculate expiration date
    let expiresAt = null;
    if (expiresIn) {
      expiresAt = new Date();
      expiresAt.setDate(expiresAt.getDate() + parseInt(expiresIn));
    }

    // Generate QR code
    const shortUrl = `${req.protocol}://${req.get('host')}/${shortCode}`;
    const qrCode = await QRCode.toDataURL(shortUrl);

    const url = new Url({
      originalUrl,
      shortCode,
      title: title || '',
      description: description || '',
      tags: tags || '',
      expiresAt,
      userId: req.user.userId,
      qrCode
    });

    await url.save();

    res.status(201).json({
      originalUrl,
      shortUrl,
      shortCode,
      title: url.title,
      description: url.description,
      tags: url.tags,
      qrCode,
      createdAt: url.createdAt,
      expiresAt: url.expiresAt
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Redirect to original URL
app.get('/:shortCode', async (req, res) => {
  try {
    const { shortCode } = req.params;

    const url = await Url.findOne({ shortCode });

    if (!url) {
      return res.status(404).json({ error: 'URL not found' });
    }

    // Check if URL has expired
    if (url.expiresAt && new Date() > url.expiresAt) {
      return res.status(410).json({ error: 'URL has expired' });
    }

    // Increment click count
    await Url.findByIdAndUpdate(url._id, { $inc: { clicks: 1 } });

    res.redirect(url.originalUrl);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get URL stats
app.get('/api/stats/:shortCode', async (req, res) => {
  try {
    const { shortCode } = req.params;

    const url = await Url.findOne({ shortCode }).populate('userId', 'email');

    if (!url) {
      return res.status(404).json({ error: 'URL not found' });
    }

    res.json({
      shortCode: url.shortCode,
      originalUrl: url.originalUrl,
      clicks: url.clicks,
      createdAt: url.createdAt,
      expiresAt: url.expiresAt,
      qrCode: url.qrCode,
      owner: url.userId ? url.userId.email : null
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get user's URLs (authenticated route)
app.get('/api/my-urls', authenticateToken, async (req, res) => {
  try {
    if (!req.user) {
      return res.status(401).json({ error: 'Authentication required' });
    }

    const urls = await Url.find({ userId: req.user.userId })
      .sort({ createdAt: -1 });

    res.json(urls.map(url => ({
      shortCode: url.shortCode,
      originalUrl: url.originalUrl,
      shortUrl: `${req.protocol}://${req.get('host')}/${url.shortCode}`,
      title: url.title,
      description: url.description,
      tags: url.tags,
      clicks: url.clicks,
      createdAt: url.createdAt,
      expiresAt: url.expiresAt,
      qrCode: url.qrCode
    })));
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Delete URL (authenticated route)
app.delete('/api/urls/:shortCode', authenticateToken, async (req, res) => {
  try {
    if (!req.user) {
      return res.status(401).json({ error: 'Authentication required' });
    }

    const { shortCode } = req.params;
    const url = await Url.findOneAndDelete({ 
      shortCode, 
      userId: req.user.userId 
    });

    if (!url) {
      return res.status(404).json({ error: 'URL not found or not authorized' });
    }

    res.json({ message: 'URL deleted successfully' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'OK', timestamp: new Date().toISOString() });
});

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const dbConfig = require('../config/db');
const User = require('../models/User');

const JWT_SECRET = process.env.JWT_SECRET || 'urbanheatsecretkey';

exports.register = async (req, res) => {
  const { username, password } = req.body;

  if (!username || !password) {
    return res.status(400).json({ message: 'Username and password are required' });
  }

  try {
    const hashedPassword = await bcrypt.hash(password, 10);

    if (dbConfig.isMongo()) {
      // MongoDB
      const existingUser = await User.findOne({ username });
      if (existingUser) {
        return res.status(400).json({ message: 'Username already exists' });
      }

      const user = new User({ username, password: hashedPassword });
      await user.save();

      const token = jwt.sign({ userId: user._id, username: user.username }, JWT_SECRET, { expiresIn: '7d' });
      return res.status(201).json({ token, username: user.username });
    } else {
      // Local JSON DB
      const db = dbConfig.getLocalDb();
      const existingUser = db.users.find(u => u.username === username);
      if (existingUser) {
        return res.status(400).json({ message: 'Username already exists' });
      }

      const userId = 'user_' + Date.now();
      const newUser = {
        _id: userId,
        username,
        password: hashedPassword,
        createdAt: new Date()
      };

      db.users.push(newUser);
      dbConfig.saveLocalDb(db);

      const token = jwt.sign({ userId: newUser._id, username: newUser.username }, JWT_SECRET, { expiresIn: '7d' });
      return res.status(201).json({ token, username: newUser.username });
    }
  } catch (error) {
    console.error('Registration error:', error);
    res.status(500).json({ message: 'Server error during registration' });
  }
};

exports.login = async (req, res) => {
  const { username, password } = req.body;

  if (!username || !password) {
    return res.status(400).json({ message: 'Username and password are required' });
  }

  try {
    let user = null;

    if (dbConfig.isMongo()) {
      // MongoDB
      user = await User.findOne({ username });
    } else {
      // Local JSON DB
      const db = dbConfig.getLocalDb();
      user = db.users.find(u => u.username === username);
    }

    if (!user) {
      return res.status(400).json({ message: 'Invalid credentials' });
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(400).json({ message: 'Invalid credentials' });
    }

    const token = jwt.sign({ userId: user._id, username: user.username }, JWT_SECRET, { expiresIn: '7d' });
    res.status(200).json({ token, username: user.username });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ message: 'Server error during login' });
  }
};

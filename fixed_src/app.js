require('dotenv').config();
const express = require('express');
const cors = require('cors');
const { initDB } = require('./config/db');
const cookieParser = require('cookie-parser');
const { requireAuth } = require('./middleware/auth');

const app = express();
app.use(cors({
 origin:'http://localhost:3000',
 credentials:true
}));  
app.use(express.json());
app.use(cookieParser());

app.use('/api/auth',   require('./routes/auth'));
app.use('/api/images', require('./routes/images'));
app.use('/api/chat',   require('./routes/chat'));
app.use('/api/premium', require('./routes/premium'));

app.get('/health', (_, res) => res.json({ status: 'ok' }));

app.get('/profile', requireAuth, (req, res) => {
  res.json(req.user);
});

app.post('/logout', (req, res) => {
  res.clearCookie('token');
  res.json({ message: 'Logged out' });
});

initDB().then(() => {
  app.listen(process.env.PORT || 5000, () =>
    console.log(`Server running on port ${process.env.PORT || 5000}`)
  );
});
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const { pool } = require("../config/db");

exports.register = async (req, res) => {
  const { name, email, password } = req.body;
  // console.log("Registering user:", { name, email });
  try {
    const hashed = await bcrypt.hash(password, 10);
    const { rows } = await pool.query(
      "INSERT INTO users (username, email, password) VALUES ($1, $2, $3) RETURNING id, username, email",
      [name, email, hashed],
    );
    const token = jwt.sign({ id: rows[0].id }, process.env.JWT_SECRET, {
      expiresIn: "7d",
    });
    res.status(201).json({ user: rows[0], token });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
};

// exports.login = async (req, res) => {

//  const { email, password } = req.body;

//  try {

//    const { rows } = await pool.query(
//      "SELECT * FROM users WHERE email=$1",
//      [email]
//    );

//    if (!rows.length) {
//       return res.status(400).json({
//         error:'User not found'
//       });
//    }

//    const user = rows[0];

//    const valid = await bcrypt.compare(
//       password,
//       user.password
//    );

//    if(!valid){
//       return res.status(400).json({
//          error:'Invalid credentials'
//       });
//    }

//    // ADD SESSION HERE
//    req.session.user = {
//       id: user.id,
//       email: user.email,
//       name: user.name
//    };

//    return res.status(200).json({
//       message:'Login successful',
//       user:req.session.user
//    });

//  }
//  catch(err){
//    console.error(err);

//    res.status(500).json({
//       error:'Server error'
//    });
//  }

// };

exports.login = async (req, res) => {
  const { email, password } = req.body;

  try {
    // check user from postgres
    const { rows } = await pool.query("SELECT * FROM users WHERE email=$1", [
      email,
    ]);

    if (!rows.length) {
      return res.status(400).json({
        error: "User not found",
      });
    }

    const user = rows[0];

    const valid = await bcrypt.compare(password, user.password);

    if (!valid) {
      return res.status(400).json({
        error: "Invalid credentials",
      });
    }

    // CREATE JWT
    const token = jwt.sign(
      {
        id: user.id,
        email: user.email,
      },
      process.env.JWT_SECRET,
      {
        expiresIn: "1d",
      },
    );

    // STORE JWT IN HTTPONLY COOKIE
    res.cookie("token", token, {
      httpOnly: true,
      secure: false, // true in production
      sameSite: "lax",
      maxAge: 1000 * 60 * 60 * 24,
    });

    return res.json({
      message: "Login success",
      user: {
        id: user.id,
        email: user.email,
      },
    });
  } catch (err) {
    console.error(err);

    res.status(500).json({
      error: "Server error",
    });
  }
};

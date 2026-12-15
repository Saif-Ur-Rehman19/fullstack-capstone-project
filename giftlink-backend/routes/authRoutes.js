//Step 1 - Task 2: Import necessary packages
const express = require("express");
const app = express();
const bcryptjs = require("bcryptjs");
const jwt = require("jsonwebtoken");
const { body, validationResult } = require("express-validator");
const connectToDatabase = require("../models/db");
const router = express.Router();
const dotenv = require("dotenv");
const pino = require("pino"); // Import Pino logger

//Step 1 - Task 3: Create a Pino logger instance
const logger = pino(); // Create a Pino logger instance

dotenv.config();

//Step 1 - Task 4: Create JWT secret
const JWT_SECRET = process.env.JWT_SECRET;

router.post("/register", async (req, res) => {
  try {
    const db = await connectToDatabase();

    // Task 2: Access MongoDB collection
    // {{insert code here}}
    const collection = db.collection("users");

    //Task 3: Check for existing email
    // {{insert code here}}
    const existingEmail = await collection.findOne({ email: req.body.email });
    if (existingEmail) {
      logger.error("Email already exists");
      return res.status(400).json({ error: "Email already exists" });
    }
    const salt = await bcryptjs.genSalt(10);
    const hash = await bcryptjs.hash(req.body.password, salt);
    const email = req.body.email;

    // {{insert code here}} //Task 4: Save user details in database
    const newUser = await collection.insertOne({
      email: req.body.email,
      firstName: req.body.firstName,
      lastName: req.body.lastName,
      password: hash,
      createdAt: new Date(),
    });

    // {{insert code here}} //Task 5: Create JWT authentication with user._id as payload
    const payload = {
      user: {
        id: newUser.insertedId,
      },
    };
    const authtoken = jwt.sign(payload, JWT_SECRET);
    logger.info("User registered successfully");
    res.json({ authtoken, email });
  } catch (e) {
    return res.status(500).send("Internal server error");
  }
});

router.post("/login", async (req, res) => {
  try {
    const db = await connectToDatabase();
    const collection = db.collection("users");
    const theUser = await collection.findOne({ email: req.body.email });
    if (theUser) {
      let result = await bcryptjs.compare(req.body.password, theUser.password);
      if (!result) {
        logger.error("Passwords do not match");
        return res.status(404).json({ error: "Wrong Password" });
      }
      let payload = {
        user: {
          id: theUser._id.toString(),
        },
      };
      const userName = theUser.firstName;
      const userEmail = theUser.email;
      const authtoken = jwt.sign(payload, JWT_SECRET);
      logger.info("User logged in successfully");
      return res.status(200).json({ authtoken, userName, userEmail });
    } else {
      logger.error("User not found");
      return res.status(404).json({ error: "User not found" });
    }
  } catch (error) {
    logger.error(error);
    return res.status(500).send("Internal Server Error");
  }
});

router.put("/update", async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    logger.error("Validation errors in update request", errors.array());
    return res.status(400).json({ errors: errors.array() });
  }
  try {
    const email = req.headers.email;
    if (!email) {
      logger.error("Email not found in the request headers");
      return res.status(400).json({ error: "Email not found in the request headers"})
    }
    const db = await connectToDatabase();
    const collection = db.collection("users");
    const existingUser = await collection.finOne({ email });
    if (!existingUser) {
      logger.error("User not found");
      return res.status(404).json({ error: "User not found" });
    }
    existingUser.firstName = req.body.name;
    existingUser.updatedAt = new Date();
    const updatedUser = await collection.findOneAndUpdate(
      { email },
      { $set: existingUser },
      { returnDocument: "after" }
    );
    const payload = {
      user: {
        id: updatedUser._id.toString()
      }
    };
    const authtoken = jwt.sign(payload, JWT_SECRET);
    logger.info("User updated successfully");
    res.json({ authtoken });
  } catch (error) {
    logger.error(error);
    return res.status(500).send("Internal Server Error");
  }
});

module.exports = router;

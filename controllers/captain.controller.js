const captainModel = require("../models/captain.models");
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const blacklisttokenModel = require("../models/blacklist.models");
const { subscribeToQueue } = require("../service/rabbitmq");

const pendingRequests = [];
module.exports.register = async (req, res) => {
  const { name, email, password } = req.body;
  console.log(req.body);
  try {
    const existingCaptain = await captainModel.findOne({ email });
    if (existingCaptain) {
      return res.status(400).json({ message: "User already exists" });
    }
    const hashedPassword = await bcrypt.hash(password, 10);
    const newCaptain = new captainModel({
      name,
      email,
      password: hashedPassword,
    });
    await newCaptain.save();
    const token = jwt.sign(
      { newCaptainId: newCaptain._id },
      process.env.JWT_SECRET,
      {
        expiresIn: "1h",
      }
    );
    console.log(token);
    res.cookie("token", token);
    res
      .status(201)
      .json({ message: "User registered successfully", captain: newCaptain });
  } catch (error) {
    res.status(500).json({ message: "Server error" });
  }
};
module.exports.login = async (req, res) => {
  try {
    const { email, password } = req.body;
    const captain = await captainModel.findOne({ email });
    if (!captain) {
      return res.status(401).json({ message: "Invalid credentials" });
    }
    const isPasswordValid = await bcrypt.compare(password, captain.password);
    if (!isPasswordValid) {
      return res.status(401).json({ message: "Invalid credentials" });
    }
    const token = jwt.sign({ captainId: captain._id }, process.env.JWT_SECRET, {
      expiresIn: "1h",
    });
    res.cookie("token", token);
    res.status(200).json({ token, captain });
  } catch (error) {
    res.status(500).json({ message: "Server error" });
  }
};

module.exports.logout = async (req, res) => {
  try {
    const token = req.cookies.token;
    await blacklisttokenModel.create({ token });
    res.clearCookie("token");
    res.send({ message: "User logged out successfully" });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};
module.exports.profile = async (req, res) => {
  try {
    const captain = req.captain;
    res.status(200).json({ captain });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

module.exports.updateAvailability = async (req, res) => {
  try {
    const captain = req.captain;
    captain.isAvailable = !captain.isAvailable;
    await captain.save();

    res.status(200).json({ message: "Availability updated successfully" });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

module.exports.waitForNewRide = async (req, res) => {
  req.setTimeout(30000, () => {
    res.status(204).end();
  });

  pendingRequests.push(res);
};

subscribeToQueue("new-ride", (data) => {
  const rideData = JSON.parse(data);

  pendingRequests.forEach((res) => {
    res.json(rideData);
  });

  pendingRequests.length = 0;
});

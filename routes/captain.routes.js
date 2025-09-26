const express = require("express");
const router = express.Router();
const captainController = require("../controllers/captain.controller");
const authmiddleware = require("../middleware/captainAuth");
router.post("/register", captainController.register);
router.post("/login", captainController.login);
router.get("/logout", captainController.logout);
router.get("/profile", authmiddleware.captainAuth, captainController.profile);
router.patch(
  "/updateAvailability",
  authmiddleware.captainAuth,
  captainController.updateAvailability
);
router.get(
  "/new-ride",
  authmiddleware.captainAuth,
  captainController.waitForNewRide
);
module.exports = router;

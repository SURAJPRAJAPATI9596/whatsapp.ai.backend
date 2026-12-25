const express = require("express");
const contactController = require("../controllers/contact.controller");
const { requireAuth } = require("../middlewares/auth.middleware");
const requireWhatsAppConnected = require("../middlewares/whatsapp.middleware");

const router = express.Router();

router.get(
  "/",
  requireAuth,
  requireWhatsAppConnected,
  contactController.getContacts,
);

module.exports = router;
